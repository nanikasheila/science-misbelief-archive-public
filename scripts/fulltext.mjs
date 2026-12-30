// Produce leads for a human reader. Never fetch an article or update the scope.
import {setTimeout as delay} from 'node:timers/promises';
import {validDate} from './comparison.mjs';
import {sourceKey,uniq,cleanDoi} from './identity.mjs';
import {pmcLookup,readJSON} from './literature.mjs';

const schema='pmc-fulltext/1';
const validId=id=>typeof id==='string'&&/^[1-9]\d{0,9}$/.test(id);
const validPMC=id=>typeof id==='string'&&/^PMC[1-9]\d{0,9}$/.test(id);
const field=(keys,prefix)=>keys.filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length));
function index(cases,table){
  const jobs=new Map(),unmapped=[];
  let total=0;
  for(const c of cases) for(const ref of c.references){
    if(!['要旨','書誌のみ'].includes(ref.scope)) continue;
    total++;
    const reference={slug:c.slug,number:ref.number,scope:ref.scope};
    const ids=uniq(ref.urls.map(sourceKey).flatMap(key=>table.get(key)??[key]));
    const pmids=field(ids,'pmid:');
    if(pmids.length!==1||!validId(pmids[0])){
      unmapped.push({...reference,reason:pmids.length?'multiple-pmids':'no-pmid'});
      continue;
    }
    const [id]=pmids;
    if(!jobs.has(id)) jobs.set(id,{pmid:id,references:[],ids:[]});
    const job=jobs.get(id);
    job.references.push(reference);
    job.ids=uniq([...job.ids,...ids]);
  }
  return {jobs,total,unmapped};
}

function baseline(previous){
  const state=new Map();
  if(previous===undefined) return state;
  const bad=()=>{throw Error('前回の fulltext の正常な結果を指定してください')};
  if(previous?.schema!==schema||!Array.isArray(previous.errors)||previous.errors.length) bad();
  for(const status of ['candidate','scheduled','check','notFound']){
    const list=previous[status];
    if(!Array.isArray(list)) bad();
    for(const row of list){
      const id=status==='notFound'?row:row?.pmid;
      if(!validId(id)||state.has(id)||(['candidate','scheduled'].includes(status)&&!validPMC(row.pmcid))) bad();
      if(status==='scheduled'&&(typeof row.releaseDate!=='string'||!validDate(row.releaseDate))) bad();
      state.set(id,{status,pmcid:row?.pmcid,releaseDate:row?.releaseDate});
    }
  }
  return state;
}

function identify(job,row,table) {
  const pending=reason=>({status:'check',reason});
  const pmcs=field(job.ids,'pmcid:'),dois=field(job.ids,'doi:');
  if(pmcs.length>1||dois.length>1) return pending('ambiguous-citation');
  if(row.status==='error'&&row.errmsg==='Identifier not found in PMC'&&!row.pmcid)
    return pmcs.length?pending('previously-linked'): {status:'notFound'};
  const pmcid=row.pmcid;
  const owner=table.get('pmcid:'+pmcid);
  const doi=cleanDoi(row.doi);
  if(!validPMC(pmcid)||row.status==='error'||!Array.isArray(row.versions)||
     !row.versions.length) throw Error('invalid PMC record');
  if((pmcs.length&&pmcs[0]!==pmcid)||(owner&&!owner.includes('pmid:'+job.pmid))) return pending('pmcid-mismatch');
  if((row.doi&&(typeof row.doi!=='string'||!doi))||(dois.length&&doi&&dois[0]!==doi)) return pending('doi-mismatch');
  const versions=row.versions;
  if(versions.some(v=>typeof v?.pmcid!=='string'||!v.pmcid.startsWith(pmcid+'.')||
    !/^[1-9]\d*$/.test(v.pmcid.slice(pmcid.length+1))||
    (v.doi&&(!cleanDoi(v.doi)||cleanDoi(v.doi)!==(doi||dois[0]))))) return pending('version-mismatch');
  const current=versions.filter(v=>v.current===true);
  const date=row['release-date'];
  // Never infer release just because a previously announced date has passed.
  if(row.live===false){
    if(current.length||typeof date!=='string'||!validDate(date)||versions.some(v=>v['release-date']&&v['release-date']!==date))
      return pending('unknown-availability');
    return {status:'scheduled',pmcid,releaseDate:date};
  }
  if(current.length!==1||current[0].live===false||date||
     (row.live!==undefined&&row.live!==true)) return pending('unknown-availability');
  return {status:'candidate',pmcid,url:'https://pmc.ncbi.nlm.nih.gov/articles/'+pmcid+'/'};
}

export async function fulltext(cases,table,{previous,request=readJSON,pause=delay}={}){
  const prior=baseline(previous);
  const {jobs,total,unmapped}=index(cases,table);
  const out={schema,candidate:[],scheduled:[],check:[],notFound:[],unmapped,errors:[]};
  const ordered=[...jobs.keys()].sort((a,b)=>Number(a)-Number(b));
  const records=new Map(),seen=new Map();
  for(let i=0;i<ordered.length;i+=80){
    const batch=ordered.slice(i,i+80);
    try {
      if(i) await pause(1250);
      const data=await request(pmcLookup(batch));
      if(data?.status!=='ok'||!Array.isArray(data.records)) throw Error('invalid PMC ID Converter response');
      const grouped=new Map();
      for(const row of data.records){
        const id=row?.['requested-id'];
        if(!validId(id)||!batch.includes(id)||!['number','string'].includes(typeof row.pmid)||
          String(row.pmid)!==id||grouped.has(id)) throw Error('unexpected or duplicate PMID');
        grouped.set(id,row);
      }
      for(const id of batch){
        if(!grouped.has(id)) {out.errors.push({pmids:[id],message:'missing PMID'});continue;}
        try{
          const item=identify(jobs.get(id),grouped.get(id),table);
          records.set(id,item);
          if(!item.pmcid) continue;
          if(!seen.has(item.pmcid)) seen.set(item.pmcid,[]);
          seen.get(item.pmcid).push(id);
        }catch{out.errors.push({pmids:[id],message:'invalid PMC record'});}
      }
    }catch(error){
      const stop=error?.status===429||/HTTP 429/.test(error?.message);
      out.errors.push({pmids:batch,message:String(error?.message??error).slice(0,200)});
      if(stop){
        if(i+80<ordered.length) out.errors.push({pmids:ordered.slice(i+80),message:'deferred after rate limit'});
        break;
      }
    }
  }
  for(const ids of seen.values()) if(ids.length>1)
    for(const id of ids) records.set(id,{status:'check',reason:'shared-pmcid'});
  for(const [id,record] of records){
    const before=prior.get(id);
    if(!['candidate','scheduled'].includes(before?.status)) continue;
    if(record.status==='notFound') records.set(id,{status:'check',reason:'previously-linked'});
    else if(record.pmcid&&record.pmcid!==before.pmcid) records.set(id,{status:'check',reason:'pmcid-changed'});
  }
  for(const [pmid,{status,...item}] of records){
    if(status==='notFound'){out.notFound.push(pmid);continue;}
    const before=prior.get(pmid);
    const row={pmid,...item,references:jobs.get(pmid).references};
    if(previous) row.change=!before?'not-in-baseline':
      before.status!==status?before.status+'-to-'+status:
      before.pmcid!==item.pmcid||before.releaseDate!==item.releaseDate?'changed':'unchanged';
    out[status].push(row);
  }
  out.scheduled.sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate));
  return {...out,counts:{references:total,unmappedReferences:unmapped.length,pmids:jobs.size,
    candidates:out.candidate.length,scheduled:out.scheduled.length,check:out.check.length,
    notFound:out.notFound.length,failed:jobs.size-records.size},
    guidance:'本文候補はPMCの登録状況です。掲載先で版・内容・訂正を確認してください。公開予定日を過ぎても自動で確認済みにはしません。該当なしはPMCの照合結果に限ります。'};
}
