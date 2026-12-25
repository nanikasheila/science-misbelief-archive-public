// Optional, on-demand bibliographic lookups. No requests from site builds,
// tests or the public site. Results are metadata, never a verification verdict.
import {setTimeout as delay} from 'node:timers/promises';
import {cleanDoi,recordKeys,sourceIndex,uniq} from './identity.mjs';

const europe='https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const crossref='https://api.crossref.org/works';
const clean=value=>String(value??'').replace(/<[^>]*>/g,' ').replaceAll('&amp;','&')
  .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replace(/\s+/g,' ').trim();
const isImportant=label=>/retract|erratum|correct|concern|withdraw|update|republi|replac/i.test(label);
const typeAlerts=/^(?:Retracted Publication|Published Erratum|Expression of Concern|Retraction of Publication|Corrected and Republished Article)$/i;
const doiInCitation=s=>cleanDoi(String(s??'').match(/doi:\s*(10[.]\d{4,9}\/[^\s]+)/i)?.[1]?.replace(/[.,;]+$/,''));
const pubUrl=pmid=>'https://europepmc.org/article/MED/'+pmid;
const doiUrl=doi=>'https://doi.org/'+doi;

export function europeRecord(row) {
  const pmid=String(row.pmid??(row.source==='MED'?row.id:'')??'');
  const types=(row.pubTypeList?.pubType??[]).filter(t=>typeAlerts.test(t));
  const notices=(row.commentCorrectionList?.commentCorrection??[])
    .filter(c=>isImportant(c.type)).map(c=>({
      type:c.type,relation:/ (?:in|by)$/i.test(c.type)?'received':/ (?:of|for)$/i.test(c.type)?'issued':'related',
      pmid:c.source==='MED'&&/^\d+$/.test(c.id)?String(c.id):'',doi:doiInCitation(c.reference),reference:clean(c.reference)
    }));
  return {provider:'europepmc',title:clean(row.title),authors:clean(row.authorString).slice(0,220),
    year:row.pubYear??null,pmid,pmcid:row.pmcid??'',doi:cleanDoi(row.doi),url:pmid?pubUrl(pmid):row.pmcid?'https://pmc.ncbi.nlm.nih.gov/articles/'+row.pmcid+'/':'',
    types,notices,hasAbstract:Boolean(row.abstractText)};
}
export function crossrefRecord(row) {
  const doi=cleanDoi(row.DOI);
  const notices=[];
  for (const [field,relation] of [['update-to','issued'],['updated-by','received']]) {
    for (const item of row[field]??[]) notices.push({type:clean(item.type??item.label??'update'),
      relation,doi:cleanDoi(item.DOI),reference:clean(item.label)});
  }
  for (const [key,related] of Object.entries(row.relation??{})) {
    if(!isImportant(key)||!Array.isArray(related)) continue;
    for(const item of related) notices.push({type:key,relation:key.startsWith('is-')?'issued':'related',
      doi:cleanDoi(item.id),reference:''});
  }
  const types=[row.subtype].filter(t=>t&&isImportant(t));
  return {provider:'crossref',title:clean(row.title?.[0]),year:row.published?.['date-parts']?.[0]?.[0]??null,
    authors:(row.author??[]).slice(0,6).map(a=>clean(a.family??a.name)).filter(Boolean).join(', '),
    doi,url:doi?doiUrl(doi):'',types,notices,hasAbstract:Boolean(row.abstract)};
}

export async function readJSON(url) {
  const target=new URL(url);
  if (target.protocol!=='https:' || target.username || target.password ||
    !((target.origin===new URL(europe).origin&&target.pathname===new URL(europe).pathname) ||
      (target.origin===new URL(crossref).origin&&/^\/works(?:\/10\.\d{4,9}\/[^?#]+)?$/.test(target.pathname))))
    throw new Error('unexpected bibliography endpoint');
  for(let attempt=0;attempt<2;attempt++) {
    const r=await fetch(target,{redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{accept:'application/json','user-agent':'ScienceMisbeliefArchive/1.0 (https://github.com/nanikasheila/science-misbelief-archive-public)'}});
    if(!attempt && (r.status===429||r.status===503)) {
      await r.body?.cancel();
      const seconds=Number(r.headers.get('retry-after'))||3;
      if (seconds>20) throw new Error('HTTP '+r.status+' (retry later)');
      await delay(Math.max(1000,seconds*1000));
      continue;
    }
    if (!r.ok) {
      await r.body?.cancel();
      throw new Error('HTTP '+r.status);
    }
    const parts=[];
    let length=0;
    for await (const part of r.body) {
      length+=part.length;
      if (length>12*1024*1024) throw new Error('metadata response too large');
      parts.push(part);
    }
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  }
}
const epUrl=(query,n)=>europe+'?'+new URLSearchParams({query,
  format:'json',resultType:'core',pageSize:String(n)});
async function searchEurope(request,query,limit) {
  const d=await request(epUrl(query,limit));
  if(!Array.isArray(d?.resultList?.result)) throw new Error('invalid Europe PMC response');
  return d.resultList.result.map(europeRecord);
}
const errorText=e=>e.message+(e.cause?.code?' ('+e.cause.code+')':'');
export async function collectOnline(query,providers,limit,request=readJSON) {
  if (typeof query!=='string'||!query.trim()||query.length>450||/[\u0000-\u001f]/.test(query)||
      !Number.isInteger(limit)||limit<1||limit>30) throw new Error('検索語または取得件数を確認してください');
  const records=[],errors=[];
  for (const provider of providers) {
    try {
      if(provider==='europepmc') records.push(...await searchEurope(request,'SRC:MED AND ('+query+')',limit));
      else if(provider==='crossref') {
        const d=await request(crossref+'?'+new URLSearchParams({'query.bibliographic':query,rows:String(limit)}));
        if(!Array.isArray(d.message?.items)) throw new Error('invalid Crossref response');
        records.push(...d.message.items.map(crossrefRecord));
      } else throw new Error('unknown provider');
    } catch(e) { errors.push({provider,message:errorText(e)}); }
  }
  return {records:records.filter(r=>r.title&&r.url),errors};
}

export function evaluateNotices(index,found,aliases=index) {
  const keys=uniq(found.flatMap(recordKeys));
  const refs=new Map(keys.flatMap(k=>index.get(k)??[]).map(r=>[r.slug+':'+r.number,r]));
  const notices=found.flatMap(r=>r.notices);
  const types=uniq(found.flatMap(r=>r.types));
  if (!notices.length&&!types.length) return [];
  return [...refs.values()].map(({slug,number})=>{
    const links=notices.map(n=>{
      const targets=uniq(recordKeys(n).flatMap(k=>(aliases.get(k)??[]).filter(r=>r.slug===slug).map(r=>r.number)));
      return {...n,citedAs:targets};
    });
    const review=!links.length||links.some(l=>!l.citedAs.length);
    return {slug,number,title:found[0].title,types,links,review};
  });
}

function combine(rows) {
  // Multiple keys can name a single record. A provider may return that record
  // in different batches. Keep distinct works even when a title is shared.
  const distinct=new Map();
  for(const r of rows) {
    const identifier=r.provider+':'+(r.pmid||r.doi||r.pmcid);
    if (!distinct.has(identifier)) distinct.set(identifier,r);
  }
  const groups=new Map();
  for (const r of distinct.values()) {
    const id=(r.doi?'doi:'+r.doi:recordKeys(r)[0]);
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(r);
  }
  return [...groups.values()];
}
export async function monitor(cases,{request=readJSON,pause=delay}={}) {
  const index=sourceIndex(cases);
  const ids=[...index.keys()].filter(k=>/^(pmid|pmcid|doi):/.test(k)).sort();
  const errors=[],rows=[],failed=new Set();
  for (let i=0;i<ids.length;i+=25) {
    const batch=ids.slice(i,i+25);
    const query=batch.map(k=>k.startsWith('pmid:')?'(SRC:MED AND EXT_ID:'+k.slice(5)+')':
      k.startsWith('pmcid:')?'PMCID:'+k.slice(6):'DOI:"'+k.slice(4)+'"').join(' OR ');
    try {
      if(i) await pause(400);
      rows.push(...await searchEurope(request,query,batch.length*2));
    } catch(e) {
      batch.forEach(k=>failed.add(k));
      errors.push({provider:'europepmc',ids:batch,message:errorText(e)});
    }
  }
  for(const id of ids.filter(k=>k.startsWith('doi:'))) {
    try {
      await pause(850);
      const doi=id.slice(4);
      const path=doi.split('/').map(encodeURIComponent).join('/');
      const d=await request(crossref+'/'+path);
      if (!d?.message?.DOI||cleanDoi(d.message.DOI)!==doi) throw new Error('DOI mismatch');
      rows.push(crossrefRecord(d.message));
    } catch(e) {
      failed.add(id);
      errors.push({provider:'crossref',ids:[id],message:errorText(e)});
    }
  }
  const matches=new Map(),alerts=[],versions=[];
  const groups=combine(rows);
  const aliases=new Map(index);
  for(const group of groups) {
    const keys=uniq(group.flatMap(recordKeys));
    const targets=keys.flatMap(k=>index.get(k)??[]);
    for(const key of keys) if(targets.length) aliases.set(key,targets);
  }
  for (const group of groups) {
    const idsForRecord=uniq(group.flatMap(recordKeys));
    const linked=idsForRecord.filter(id=>index.has(id));
    if (!linked.length) continue;
    const record={identifiers:idsForRecord.filter(k=>!k.startsWith('url:')),title:group[0].title};
    for(const key of linked) matches.set(key,record);
    const refs=new Map();
    for(const key of linked) for(const r of index.get(key)) {
      if(!refs.has(r.slug)) refs.set(r.slug,new Set());
      refs.get(r.slug).add(r.number);
    }
    for (const [slug,items] of refs) if (items.size>1) versions.push({slug,sources:[...items],...record});
    alerts.push(...evaluateNotices(index,group,aliases));
  }
  const noMatch=ids.filter(id=>!matches.has(id)).map(id=>({
    id,reason:failed.has(id)?'request-failed':'not-indexed-or-unmatched',references:index.get(id)
  }));
  const totalReferences=cases.reduce((sum,c)=>sum+c.references.length,0);
  const matchedReferences=new Set([...matches.keys()].flatMap(k=>index.get(k).map(r=>r.slug+':'+r.number)));
  return {counts:{identifiers:ids.length,matchedIdentifiers:matches.size,totalReferences,
    linkedReferences:matchedReferences.size,unmatchedIdentifiers:noMatch.length,
    noticeReferences:alerts.length,review:alerts.filter(a=>a.review).length,requestErrors:errors.length},
    guidance:'訂正・撤回などの関連書誌が記事内に見当たらない場合は review が true です。通知の方向と本文への影響は各資料で確認してください。未照合には対象外の資料も含まれます。',
    alerts,versions,noMatch,errors,matched:[...new Set(matches.values())]};
}
