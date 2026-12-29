// Opt-in, local resumption of one bibliography run. Never store article
// decisions, abstracts, arbitrary URLs, or the provider's full response.
import {createHash,randomUUID} from 'node:crypto';
import {lstatSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {cleanDoi,recordKeys} from './identity.mjs';

const maxAge=24*60*60*1000;
const maxSize=4*1024*1024;
const strings=values=>Array.isArray(values)&&values.every(v=>typeof v==='string');
const validDoi=v=>typeof v==='string'&&cleanDoi(v)===v;
const validPmid=v=>typeof v==='string'&&/^(?:[1-9]\d{0,9})?$/.test(v);

function project(row) {
  const {title,doi,types,venue,notices,provider,pmid='',pmcid=''}=row;
  if(!title||typeof title!=='string'||!validDoi(doi)||!validPmid(pmid)||typeof pmcid!=='string'||
    !/^(?:PMC[1-9]\d{0,9})?$/.test(pmcid)||!strings(types)||!Array.isArray(notices)) return;
  const data={provider,title,doi,types,notices:[]};
  if(provider==='europepmc') Object.assign(data,{pmid,pmcid});
  if(venue!==undefined) {
    if(!venue||!strings([venue.journal,venue.volume,venue.page])||!strings(venue.issn)) return;
    const {journal,volume,page,issn}=venue;
    data.venue={journal,volume,page,issn};
  }
  for(const link of notices) {
    if(!link||!strings([link.type,link.reference])||!validDoi(link.doi)||
       !['received','issued','related'].includes(link.relation)) return;
    const {type,relation,doi,reference}=link;
    if(provider==='europepmc'&&!validPmid(link.pmid)) return;
    data.notices.push({type,relation,...(provider==='europepmc'?{pmid:link.pmid}:{}),doi,reference});
  }
  return data;
}

function checked(provider,ids,rows) {
  if(!Array.isArray(rows)||!rows.length||rows.length>ids.length*2||
    (provider!=='europepmc'&&rows.length!==1)||rows.some(r=>r?.provider!==provider)) return;
  const data=rows.map(project);
  if(data.some(r=>!r||!recordKeys(r).some(k=>ids.includes(k)))) return;
  // Europe PMC need not index every DOI. The DOI registry is checked separately.
  // Missing PubMed and PMC identifiers should be tried again on resumption.
  const keys=new Set(data.flatMap(recordKeys));
  if(ids.every(k=>(provider==='europepmc'&&k.startsWith('doi:'))||keys.has(k))) return data;
}

function directory(path) {
  try {mkdirSync(path,{mode:0o700});}
  catch(e) {if(e.code!=='EEXIST') throw e;}
  if(!lstatSync(path).isDirectory()) throw new Error('作業用ディレクトリを確認してください '+path);
  return path;
}
function existing(path) {
  const file=lstatSync(path,{throwIfNoEntry:false});
  if(file&&(!file.isFile()||file.nlink!==1)) throw new Error('作業ファイルを確認してください '+path);
  return file;
}

export function openProgress(root,name,clock=Date.now) {
  if(typeof name!=='string'||!/^[a-z0-9][a-z0-9_-]{0,59}$/.test(name))
    throw new Error('--checkpoint は半角小文字・数字から始まる60文字以内の英小文字、数字、-、_ です');
  const path=directory(join(directory(join(root,'.drafts')),'monitor-'+name));
  const stats={name,reused:0,saved:0,oldestReusedAt:null};
  const key=(provider,ids)=>JSON.stringify([1,provider,ids]);
  const file=k=>join(path,createHash('sha256').update(k).digest('hex')+'.json');
  return {
    stats,
    load(provider,ids) {
      const k=key(provider,ids),target=file(k),entry=existing(target);
      if(!entry||entry.size>maxSize) return;
      const text=readFileSync(target,'utf8');
      let value;
      try {value=JSON.parse(text);} catch {return;}
      const age=clock()-value?.time;
      if(value?.key!==k||!Number.isSafeInteger(value.time)||age<0||age>=maxAge) return;
      const rows=checked(provider,ids,value.rows);
      if(!rows) return;
      const date=new Date(value.time).toISOString();
      stats.reused++;
      if(!stats.oldestReusedAt||date<stats.oldestReusedAt) stats.oldestReusedAt=date;
      return rows;
    },
    save(provider,ids,records) {
      const rows=checked(provider,ids,records);
      if(!rows) return;
      const k=key(provider,ids),target=file(k);
      const payload=JSON.stringify({key:k,time:clock(),rows});
      if(Buffer.byteLength(payload)>maxSize) return;
      existing(target);
      const temp=join(path,randomUUID()+'.tmp');
      writeFileSync(temp,payload,{flag:'wx',mode:0o600});
      renameSync(temp,target);
      stats.saved++;
    }
  };
}
