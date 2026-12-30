// Optional, on-demand bibliographic lookups. No requests from site builds,
// tests or the public site. Results are metadata, never a verification verdict.
import {setTimeout as delay} from 'node:timers/promises';
import {cleanDoi,doiLiteral,recordKeys,sourceIndex,uniq} from './identity.mjs';
import {japanEndpoint,searchJapan} from './japan.mjs';

const europe='https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const crossref='https://api.crossref.org/works';
const datacite='https://api.datacite.org/dois/';
const jalc='https://api.japanlinkcenter.org/v2/dois/';
// The canonical v2 URL encodes the DOI twice, including the prefix separator.
const jalcURL=doi=>jalc+encodeURIComponent(encodeURIComponent(doiLiteral(doi)));
function jalcEndpoint(url) {
  if(!url.startsWith(jalc)) return false;
  try {
    const doi=cleanDoi(decodeURIComponent(decodeURIComponent(url.slice(jalc.length))));
    return Boolean(doi)&&!doi.split('/').some(s=>s==='.'||s==='..')&&jalcURL(doi)===url;
  } catch {return false;}
}
export const citationRoot='https://api.opencitations.net/index/v2/citations/';
// Keep the identifier a single, literal OpenCitations query. Exclude lists,
// filters, encoded slashes and traversal even for invalid publisher metadata.
export const citationId=value=>typeof value==='string'&&value.length<=220&&
  /^(?:pmid:[1-9]\d{0,9}|doi:10\.\d{4,9}\/[\w.+():=-]+(?:\/[\w.+():=-]+)*)$/.test(value)&&
  !value.split('/').some(segment=>segment==='.'||segment==='..');
const idConverter='https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/';
export const pmcLookup=ids=>idConverter+'?ids='+ids.join(',')+'&format=json&versions=yes&tool=ScienceMisbeliefArchive';
function lookupEndpoint(target) {
  const ids=target.searchParams.get('ids')?.split(',');
  return ids?.length<=80&&ids.every(id=>/^[1-9]\d{0,9}$/.test(id))&&target.href===pmcLookup(ids);
}
export const pubmedSummary='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&tool=ScienceMisbeliefArchive&id=';
const clean=value=>String(value??'').replace(/<[^>]*>/g,' ').replaceAll('&amp;','&')
  .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replace(/\s+/g,' ').trim();
const isImportant=label=>/retract|erratum|correct|concern|withdraw|update|republi|replac/i.test(label);
const typeAlerts=/^(?:Retracted Publication|Published Erratum|Expression of Concern|Retraction of Publication|Corrected and Republished Article)$/i;
const doiInCitation=s=>cleanDoi(String(s??'').match(/doi:\s*(10[.]\d{4,9}\/[^\s]+)/i)?.[1]?.replace(/[.,;]+$/,''));
const pubUrl=pmid=>'https://europepmc.org/article/MED/'+pmid;
const doiUrl=doi=>'https://doi.org/'+doi;

function venue(journal,issns,volume,pages) {
  const issn=uniq(issns.filter(id=>/^\d{4}-\d{3}[\dX]$/i.test(id)).map(id=>id.toUpperCase())).sort();
  const page=clean(pages).match(/^(\d+)(?:[-–,]|$)/)?.[1];
  return issn.length&&/^\d+$/.test(clean(volume))&&page?
    {venue:{journal:clean(journal),issn,volume:clean(volume),page}}:{};
}

// A provider can attach the DOI of a notice to a similarly titled article in
// another journal. Do not let that join the notice to an unrelated PMID.
function separateConflicts(rows,index=new Map()) {
  const crossref=new Map(rows.filter(r=>r.provider==='crossref'&&r.venue&&r.doi).map(r=>[r.doi,r]));
  const conflicts=new Map();
  const records=rows.map(r=>{
    const other=r.provider==='europepmc'&&r.venue&&crossref.get(r.doi);
    if(!other||r.venue.volume===other.venue.volume||r.venue.page===other.venue.page||
      r.venue.issn.some(id=>other.venue.issn.includes(id))) return r;
    const refs=new Map(recordKeys(r).flatMap(k=>index.get(k)??[]).map(ref=>[ref.slug+':'+ref.number,ref]));
    const key=[r.doi,r.pmid,r.pmcid].join('|');
    conflicts.set(key,{doi:r.doi,pmid:r.pmid,pmcid:r.pmcid,
      europepmc:r.venue,crossref:other.venue,references:[...refs.values()]});
    return {...r,doi:''};
  });
  return {records,conflicts:[...conflicts.values()]};
}

export function europeRecord(row) {
  const pmid=String(row.pmid??(row.source==='MED'?row.id:'')??'');
  const journal=row.journalInfo?.journal;
  const types=(row.pubTypeList?.pubType??[]).filter(t=>typeAlerts.test(t));
  const notices=(row.commentCorrectionList?.commentCorrection??[])
    .filter(c=>isImportant(c.type)).map(c=>({
      type:c.type,relation:/ (?:in|by)$/i.test(c.type)?'received':/ (?:of|for)$/i.test(c.type)?'issued':'related',
      pmid:c.source==='MED'&&/^\d+$/.test(c.id)?String(c.id):'',doi:doiInCitation(c.reference),reference:clean(c.reference)
    }));
  return {provider:'europepmc',title:clean(row.title),authors:clean(row.authorString).slice(0,220),
    ...venue(journal?.title,[journal?.issn,journal?.essn],row.journalInfo?.volume,row.pageInfo),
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
    ...venue(row['container-title']?.[0],Array.isArray(row.ISSN)?row.ISSN:[],row.volume,row.page),
    authors:(row.author??[]).slice(0,6).map(a=>clean(a.family??a.name)).filter(Boolean).join(', '),
    doi,url:doi?doiUrl(doi):'',types,notices,hasAbstract:Boolean(row.abstract)};
}

// Digital editions and datasets may be registered with DataCite. A version
// link is a review lead, never by itself a correction or a retraction.
const versionRelations=new Map([
  ['IsNewVersionOf','issued'],['IsPreviousVersionOf','received'],
  ['Obsoletes','issued'],['IsObsoletedBy','received']
]);
function dataCiteRecord(data,doi) {
  const attributes=data?.attributes;
  if(data?.type!=='dois'||cleanDoi(data.id)!==doi||cleanDoi(attributes?.doi)!==doi)
    throw new Error('DataCite DOI mismatch');
  const {titles,relatedIdentifiers=[],state}=attributes;
  const title=Array.isArray(titles)&&titles.find(t=>typeof t?.title==='string'&&clean(t.title))?.title;
  if(!title||!Array.isArray(relatedIdentifiers)||(state&&state!=='findable'))
    throw new Error('invalid DataCite response');
  const notices=[];
  for(const item of relatedIdentifiers) {
    const type=item?.relationType,relation=versionRelations.get(type);
    if(!relation||item.relatedIdentifierType!=='DOI') continue;
    const target=cleanDoi(item.relatedIdentifier);
    if(!target) throw new Error('invalid DataCite version DOI');
    if(target!==doi) notices.push({type,relation,doi:target,reference:''});
  }
  return {provider:'datacite',doi,title:clean(title),types:[],notices};
}

// JaLC also exposes records deposited with other registries. Only use its
// own registrations here. A fullTextPdf relation is not a notice.
function jalcRecord(reply,doi) {
  const data=reply?.data;
  if(reply?.status!=='OK'||reply.apiType!=='doi'||reply.apiVersion!=='v2'||
    reply.message?.total!==1||data?.ra!=='JaLC'||cleanDoi(data.doi)!==doi)
    throw new Error('invalid JaLC DOI response');
  const titles=Array.isArray(data.title_list)&&data.title_list.filter(t=>typeof t?.title==='string'&&clean(t.title));
  if(!titles?.length) throw new Error('missing JaLC title');
  return {provider:'jalc',doi,title:clean((titles.find(t=>t.lang==='ja')??titles[0]).title),
    types:[],notices:[]};
}

function retryWait(value,attempt) {
  const raw=value?.trim();
  if (!raw) return 3000*2**attempt;
  const ms=/^\d+$/.test(raw)?Number(raw)*1000:Date.parse(raw)-Date.now();
  return Number.isNaN(ms)?3000*2**attempt:Math.max(1000,ms);
}
export const readJSON=(url,options)=>readMetadata(url,options,false);
export async function readMetadata(url,{request=fetch,pause=delay}={},search=true) {
  const target=new URL(url);
  const catalogue=search&&japanEndpoint(target);
  if (target.protocol!=='https:' || target.username || target.password ||
    !(catalogue||(target.origin===new URL(europe).origin&&target.pathname===new URL(europe).pathname) ||
      (target.href.startsWith(citationRoot)&&citationId(target.href.slice(citationRoot.length))&&String(url)===target.href) ||
      (target.href.startsWith(pubmedSummary)&&String(url)===target.href&&
       /^[1-9]\d{0,9}(?:,[1-9]\d{0,9}){0,79}$/.test(target.href.slice(pubmedSummary.length))) ||
      (target.origin+target.pathname===idConverter&&target.searchParams.getAll('ids').length===1&&
       (/^PMC[1-9]\d{0,9}(?:,PMC[1-9]\d{0,9}){0,24}$/.test(target.searchParams.get('ids'))||
        (String(url)===target.href&&lookupEndpoint(target)))) ||
      (target.href.startsWith(datacite)&&String(url)===target.href&&
       /^10\.\d{4,9}\/[^?#]+$/.test(target.href.slice(datacite.length))) ||
      (String(url)===target.href&&jalcEndpoint(target.href)) ||
      (target.origin===new URL(crossref).origin&&/^\/works(?:\/10\.\d{4,9}\/[^?#]+)?$/.test(target.pathname))))
    throw new Error('unexpected bibliography endpoint');
  for(let attempt=0;attempt<3;attempt++) {
    const r=await request(target,{redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{accept:catalogue==='jstage'?'application/atom+xml, application/xml, text/xml':'application/json',
        'user-agent':'ScienceMisbeliefArchive/1.0 (https://github.com/nanikasheila/science-misbelief-archive-public)'}});
    if(attempt<2 && (r.status===429||r.status===503)) {
      await r.body?.cancel();
      const wait=Math.max(catalogue?3100:0,retryWait(r.headers.get('retry-after'),attempt));
      if (wait>20000) throw new Error('HTTP '+r.status+' (retry later)');
      await pause(wait);
      continue;
    }
    if (!r.ok) {
      await r.body?.cancel();
      throw Object.assign(new Error('HTTP '+r.status),{status:r.status});
    }
    const parts=[];
    let length=0;
    for await (const part of r.body) {
      length+=part.length;
      if (length>12*1024*1024) throw new Error('metadata response too large');
      parts.push(part);
    }
    const data=Buffer.concat(parts).toString('utf8');
    return catalogue==='jstage'?data:JSON.parse(data);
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
export async function collectOnline(query,providers,limit,request=readMetadata) {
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
      } else if(provider==='jstage'||provider==='kokkai') {
        records.push(...await searchJapan(request,provider,query,limit));
      } else throw new Error('unknown provider');
    } catch(e) { errors.push({provider,message:errorText(e)}); }
  }
  const separated=separateConflicts(records.filter(r=>r.title&&r.url));
  return {...separated,errors};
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
    return {slug,number,title:found[0].title,identifiers:keys.filter(k=>!k.startsWith('url:')),types,links,review};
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
// Europe PMC sometimes lacks a PMCID even though a MED record exists. Only
// augment it when the NLM mapping and the independently fetched record agree.
async function lookupMissingPMC(ids,rows,{request,pause,failed,errors}) {
  const known=new Set(rows.flatMap(recordKeys));
  const missing=ids.filter(k=>k.startsWith('pmcid:')&&!known.has(k)&&!failed.has(k));
  const resolved=[];
  for (let i=0;i<missing.length;i+=25) {
    const batch=missing.slice(i,i+25);
    const pmcids=batch.map(k=>k.slice(6));
    let provider='idconv';
    try {
      await pause(400);
      const data=await request(idConverter+'?'+new URLSearchParams({ids:pmcids.join(','),format:'json',tool:'ScienceMisbeliefArchive'}));
      if(!Array.isArray(data?.records)) throw new Error('invalid PMC ID Converter response');
      const pairs=data.records.filter(r=>pmcids.includes(r.pmcid)&&r['requested-id']===r.pmcid&&
        ['number','string'].includes(typeof r.pmid)&&/^[1-9]\d{0,9}$/.test(r.pmid)&&
        r.status!=='error'&&(!r.doi||cleanDoi(r.doi)));
      if(!pairs.length) continue;
      provider='europepmc';
      const query=uniq(pairs.map(r=>'(SRC:MED AND EXT_ID:'+r.pmid+')')).join(' OR ');
      await pause(400);
      const found=await searchEurope(request,query,pairs.length*2);
      for (const r of pairs) {
        const record=found.find(item=>item.pmid===String(r.pmid));
        if (!record?.title || (record.pmcid && record.pmcid!==r.pmcid) ||
            (r.doi && cleanDoi(r.doi)!==record.doi)) continue;
        const existing=rows.find(item=>item.pmid===record.pmid);
        if (existing && (existing.doi!==record.doi || (existing.pmcid&&existing.pmcid!==r.pmcid))) continue;
        if (existing) existing.pmcid=r.pmcid;
        else rows.push({...record,pmcid:r.pmcid});
        resolved.push({pmcid:r.pmcid,pmid:record.pmid,doi:record.doi,title:record.title});
      }
    } catch(e) {
      batch.forEach(k=>failed.add(k));
      errors.push({provider,ids:batch,message:errorText(e)});
    }
  }
  return resolved;
}

// Compare only the same article and work, even when citations were renumbered.
// A partial provider failure must not look like a disappearing correction.
function noticeState(report) {
  const blocked=new Set(report.errors.flatMap(e=>e.ids));
  const alerts=new Map(report.alerts.flatMap(a=>a.identifiers.map(k=>[a.slug+':'+a.number+':'+k,a])));
  const index=new Map(),entries=[];
  for (const work of report.matched) {
    if (work.identifiers.some(k=>blocked.has(k))) continue;
    for (const {slug,number} of work.references) {
      const keys=work.identifiers.map(k=>slug+':'+k);
      const row=alerts.get(slug+':'+number+':'+work.identifiers[0]);
      const signature=!row?'':JSON.stringify([
        uniq(row.types).sort(),
        uniq(row.links.map(n=>JSON.stringify([n.type,n.relation,n.pmid??'',n.doi??'',n.reference??'']))).sort()
      ]);
      const registry=Array.isArray(work.providers)&&work.providers.find(p=>p==='datacite'||p==='jalc')||'default';
      const entry={slug,number,keys,signature,registry};
      entries.push(entry);
      for(const key of keys) index.set(key,entry);
    }
  }
  return {index,entries};
}
function validatePrevious(previous) {
  if (!Array.isArray(previous?.matched)||!previous.matched.every(w=>Array.isArray(w?.identifiers)&&Array.isArray(w?.references))||
      !Array.isArray(previous.alerts)||!previous.alerts.every(a=>Array.isArray(a?.identifiers)&&Array.isArray(a?.links)&&Array.isArray(a?.types))||
      !Array.isArray(previous.errors)||!previous.errors.every(e=>Array.isArray(e?.ids))) {
    throw new Error('出典番号付きの monitor のJSONを指定してください。古い形式の場合は初回の結果を取り直してください');
  }
}
function compareNotices(current,previous) {
  const {index}=noticeState(previous);
  const {entries}=noticeState(current);
  const changes=[];
  for (const {slug,number,keys,signature,registry} of entries) {
    // A switch of DOI registry should not look like a withdrawn notice.
    const before=uniq(keys.map(k=>index.get(k))).filter(row=>row.registry===registry).map(row=>row.signature);
    if (!before.length||new Set(before).size!==1||signature===before[0]) continue;
    changes.push({slug,number,change:!before[0]?'appeared':!signature?'not-seen':'updated'});
  }
  return changes;
}

// Rows, citation numbers and articles are different units. A numbered
// reference can list several works and a single notice can cover many works.
export function noticeCounts(alerts) {
  const pending=alerts.filter(row=>row.review);
  const sources=rows=>new Set(rows.map(row=>row.slug+':'+row.number)).size;
  const articles=rows=>new Set(rows.map(row=>row.slug)).size;
  return {noticeReferences:alerts.length,noticeSources:sources(alerts),noticeArticles:articles(alerts),
    review:pending.length,reviewSources:sources(pending),reviewArticles:articles(pending)};
}

export async function monitor(cases,{request=readJSON,pause=delay,previous=null,progress=null}={}) {
  if(progress&&previous!==null) throw new Error('前回との比較では書誌を新たに取得してください');
  if(previous!==null) validatePrevious(previous);
  const index=sourceIndex(cases);
  const ids=[...index.keys()].filter(k=>/^(pmid|pmcid|doi):/.test(k)).sort();
  const errors=[],rows=[],failed=new Set();
  async function receive(batch,...sources) {
    for(const {provider} of sources) {
      const saved=progress?.load(provider,batch);
      if(saved) {rows.push(...saved);return;}
    }
    for(const source of sources) {
      const {provider,lookup}=source;
      let records;
      try {
        records=await lookup();
      } catch(e) {
        if(e?.status===404&&source!==sources.at(-1)) continue;
        batch.forEach(k=>failed.add(k));
        errors.push({provider,ids:batch,message:errorText(e)});
        return;
      }
      progress?.save(provider,batch,records);
      rows.push(...records);
      return;
    }
  }
  // Bound long OR queries. Keep the same grouping across restarts.
  for (let i=0;i<ids.length;i+=20) {
    const batch=ids.slice(i,i+20);
    const query=batch.map(k=>k.startsWith('pmid:')?'(SRC:MED AND EXT_ID:'+k.slice(5)+')':
      k.startsWith('pmcid:')?'PMCID:'+k.slice(6):'DOI:"'+doiLiteral(k.slice(4))+'"').join(' OR ');
    await receive(batch,{provider:'europepmc',lookup:async()=>{
      if(i) await pause(400);
      return searchEurope(request,query,batch.length*2);
    }});
  }
  const resolvedPMC=await lookupMissingPMC(ids,rows,{request,pause,failed,errors});
  for(const id of ids.filter(k=>k.startsWith('doi:'))) {
    const doi=id.slice(4);
    const path=doiLiteral(doi).split('/').map(encodeURIComponent).join('/');
    await receive([id],{provider:'crossref',lookup:async()=>{
      await pause(1800);
      const d=await request(crossref+'/'+path);
      if (!d?.message?.DOI||cleanDoi(d.message.DOI)!==doi) throw new Error('DOI mismatch');
      return [crossrefRecord(d.message)];
    }},{provider:'datacite',lookup:async()=>{
      const d=await request(datacite+path);
      return [dataCiteRecord(d?.data,doi)];
    }},{provider:'jalc',lookup:async()=>{
      return [jalcRecord(await request(jalcURL(doi)),doi)];
    }});
  }
  const matches=new Map(),alerts=[],versions=[];
  const {records,conflicts}=separateConflicts(rows,index);
  const groups=combine(records);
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
    const record={identifiers:idsForRecord.filter(k=>!k.startsWith('url:')),title:group[0].title,
      providers:uniq(group.map(r=>r.provider)),references:[]};
    for(const key of linked) matches.set(key,record);
    const refs=new Map();
    for(const key of linked) for(const r of index.get(key)) {
      if(!refs.has(r.slug)) refs.set(r.slug,new Set());
      refs.get(r.slug).add(r.number);
    }
    for (const [slug,items] of refs) {
      for(const number of items) record.references.push({slug,number});
      if (items.size>1) versions.push({slug,sources:[...items],title:record.title,identifiers:record.identifiers});
    }
    alerts.push(...evaluateNotices(index,group,aliases));
  }
  const noMatch=ids.filter(id=>!matches.has(id)).map(id=>({
    id,reason:failed.has(id)?'request-failed':'not-indexed-or-unmatched',references:index.get(id)
  }));
  const totalReferences=cases.reduce((sum,c)=>sum+c.references.length,0);
  const matchedReferences=new Set([...matches.keys()].flatMap(k=>index.get(k).map(r=>r.slug+':'+r.number)));
  const result={counts:{identifiers:ids.length,matchedIdentifiers:matches.size,totalReferences,
    linkedReferences:matchedReferences.size,unmatchedIdentifiers:noMatch.length,
    ...noticeCounts(alerts),requestErrors:errors.length,metadataConflicts:conflicts.length},
    guidance:'訂正・撤回などの関連書誌が記事内に見当たらない場合は review が true です。通知の方向と本文への影響は各資料で確認してください。未照合には対象外の資料も含まれます。',
    alerts,versions,noMatch,errors,resolvedPMC,conflicts,matched:[...new Set(matches.values())]};
  if(progress) result.checkpoint={...progress.stats};
  if (previous) {
    result.changes=compareNotices(result,previous);
    result.counts.changed=result.changes.length;
  }
  return result;
}
