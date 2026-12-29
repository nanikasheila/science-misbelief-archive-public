// Bibliographic identifiers and local duplicate suggestions. These are review
// leads. One source can cover several cases, and several URLs can be one work.
import finder from '../site/finder.js';
import {markdownLink,plain} from './archive.mjs';
import {publicationSources} from './publications.mjs';

// Some Wiley DOIs include a Serial Item and Contribution Identifier.
// The delimiters are literal in Crossref work records and escaped in URLs
// and Retraction Watch. A version with missing delimiters is not equivalent.
const wiley=/^10\.1002\/(?:\(sici\))?\d{4}-\d{3}[\dx]\(\d{6,8}\)\d+:\d+<\d+::aid-[a-z\d-]+>3\.\d\.co;2-[a-z\d]$/;
export function doiLiteral(doi) {
  const decoded=doi.replaceAll('%3c','<').replaceAll('%3e','>');
  return wiley.test(decoded)?decoded:doi;
}
export function cleanDoi(value='') {
  const text=String(value).trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i,'').toLowerCase();
  if(wiley.test(text)) return text.replace('<','%3c').replace('>','%3e');
  if (/^10\.\d{4,9}\/[^\s<>"?#]+$/u.test(text)) return text;
  return '';
}
const pubmed=id=>/^[1-9]\d{0,9}$/.test(id)?'pmid:'+id:'';
const pubcentral=id=>/^PMC[1-9]\d{0,9}$/i.test(id)?'pmcid:'+id.toUpperCase():'';
export const uniq=list=>[...new Set(list.filter(Boolean))];
export function sourceKey(raw) {
  if (typeof raw!=='string') return '';
  if (/^(?:doi:|10\.)/i.test(raw)) {
    const doi=cleanDoi(raw);
    return doi?'doi:'+doi:'';
  }
  let u;
  try { u=new URL(raw); } catch { return ''; }
  if (!/^https?:$/.test(u.protocol)||u.username||u.password) return '';
  const host=u.hostname;
  let path;
  try { path=decodeURIComponent(u.pathname); } catch { path=u.pathname; }
  if (['doi.org','dx.doi.org'].includes(host)) {
    const doi=cleanDoi(path.slice(1));
    if (doi) return 'doi:'+doi;
  }
  // Only extract a publisher DOI from a canonical article path. Do not
  // treat a search result, attachment or a DOI in an arbitrary query as the work.
  if (u.searchParams.getAll('id').length===1) {
    const doi=cleanDoi(u.searchParams.get('id'));
    if (host==='journals.plos.org' && /^\/[a-z]+\/article\/?$/.test(path) && doi.startsWith('10.1371/')) return 'doi:'+doi;
    if (host==='www.aeaweb.org' && /^\/articles\/?$/.test(path) && doi.startsWith('10.1257/')) return 'doi:'+doi;
  }
  const rule=publisherPaths.get(host);
  if (rule) {
    const match=path.match(rule[0]);
    const doi=match&&cleanDoi((rule[1]??'')+match[1]);
    if(doi) return 'doi:'+doi;
  }
  let id;
  if (host==='pubmed.ncbi.nlm.nih.gov') id=path.match(/^\/(\d+)\/?$/)?.[1];
  if (['europepmc.org','www.europepmc.org'].includes(host)) id=path.match(/^\/article\/MED\/(\d+)\/?$/i)?.[1];
  if (host==='www.ncbi.nlm.nih.gov') id=path.match(/^\/pubmed\/(\d+)\/?$/i)?.[1];
  if (pubmed(id)) return pubmed(id);
  if (['pmc.ncbi.nlm.nih.gov','www.ncbi.nlm.nih.gov','europepmc.org','www.europepmc.org'].includes(host)) {
    const pmc=path.match(/\/(?:articles|article\/PMC)\/(PMC\d+)(?:\/|$)/i)?.[1];
    if (pubcentral(pmc)) return pubcentral(pmc);
  }
  if (['arxiv.org','www.arxiv.org'].includes(host)) {
    const arxiv=path.match(/^\/(?:abs|pdf|html)\/((?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7}))(?:v\d+)?(?:\.pdf)?\/?$/i);
    if (arxiv) return 'arxiv:'+arxiv[1].toLowerCase();
  }
  u.hash='';
  for (const key of [...u.searchParams.keys()]) if (/^(utm_.*|gclid|fbclid)$/i.test(key)) u.searchParams.delete(key);
  // The language of the J-STAGE interface and the PDF/abstract view can
  // differ for one work. Keep the journal, volume, issue and article ID.
  if (host==='www.jstage.jst.go.jp'&&!u.port&&!u.search) {
    const item=u.pathname.match(/^(\/article\/[\w.-]+\/[\w.-]+\/[\w.-]+\/[\w.-]+)\/_(?:article|pdf|html)(?:\/-char\/(?:en|ja))?\/?$/);
    if(item) return 'url:https://www.jstage.jst.go.jp'+item[1]+'/_article';
  }
  u.searchParams.sort();
  return 'url:'+u.href;
}
const publisherPaths=new Map([
  ['www.bmj.com',[/^\/content\/\d+\/(bmj\.[a-z]\d+)\/?$/i,'10.1136/']],
  ['www.nature.com',[/^\/articles\/(s\d{5}-\d{3}-\d{4,5}-[a-z0-9]|nature\d+|news\d{6}-\d+|\d{8}|\d{6}[a-z]\d?)(?:\.pdf|\/)?$/i,'10.1038/']],
  ['api.crossref.org',[/^\/works\/(10\.\d{4,9}\/.+)$/i]],
  ['iopscience.iop.org',[/^\/article\/(10\.\d{4,9}\/.+?)(?:\/(?:meta|pdf))?\/?$/i]],
  ['www.annualreviews.org',[/^\/content\/journals\/(10\.1146\/[^/]+)\/?$/i]],
  ['www.frontiersin.org',[/^\/journals\/[\w-]+\/articles\/(10\.3389\/[^/]+)(?:\/full)?\/?$/i]],
  ['onlinelibrary.wiley.com',[/^\/doi\/(?:pdf\/|full\/|abs\/)?(10\.1111\/[^/]+)\/?$/i]]
]);
export function printedIdentifiers(description) {
  const out=[];
  // A PubMed link can be accompanied by an explicitly printed DOI. Preserve
  // both angle brackets in older Wiley records and skip URL destinations.
  const text=description.replace(markdownLink,'$1').normalize('NFKC');
  const doi=/\b10\.\d{4,9}\/[\w./():;+%<>-]+/gi;
  const other=/\b(?:PMID\s*:?\s*\d+|PMC\d+|NCT\d{8}|arxiv\s*:?\s*(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?)\b/gi;
  for(const [id] of text.matchAll(other)) out.push(id);
  for(const [id] of text.matchAll(doi)) {
    let value=id.replace(/[.;]+$/,'');
    if(value.endsWith(')')&&value.split(')').length>value.split('(').length) value=value.slice(0,-1);
    if(value.endsWith('>')&&!value.includes('<')) value=value.slice(0,-1);
    out.push(value);
  }
  return out;
}

export function recordKeys(row) {
  const doi=cleanDoi(row.doi);
  const urls=Array.isArray(row.urls)?row.urls:[];
  return uniq([pubmed(row.pmid),pubcentral(row.pmcid),doi?'doi:'+doi:'',sourceKey(row.url),...urls.map(sourceKey)]);
}
export function sourceIndex(cases) {
  const index=new Map();
  for(const c of cases) {
    for(const r of c.references) {
      for (const id of uniq(r.urls.map(sourceKey))) {
        if (!index.has(id)) index.set(id,[]);
        index.get(id).push({slug:c.slug,number:r.number,scope:r.scope});
      }
    }
  }
  return index;
}

const key=text=>finder.normalize(text).replace(/[^\p{L}\p{N}]/gu,'');
const grams=text=>new Set(Array.from({length:Math.max(0,text.length-2)},(_,i)=>text.slice(i,i+3)));
function similarity(a,b) {
  if (!a.size||!b.size) return 0;
  if(a.size>b.size) [a,b]=[b,a];
  let shared=0;
  for (const part of a) if (b.has(part)) shared++;
  return 2*shared/(a.size+b.size);
}
const longEnough=s=>s.length>=(/^[a-z0-9]+$/.test(s)?8:4);
export function matchCandidates(cases,records,table) {
  const index=sourceIndex(cases);
  const papers=sourceIndex(publicationSources(cases));
  // A notice can name a different article in its description. A printed
  // identifier is a lead, never an alias for a URL or a monitoring target.
  const printed=new Map();
  for(const c of cases) for(const ref of c.references) {
    const direct=new Set(ref.urls.map(finder.identifier));
    for(const id of uniq(printedIdentifiers(ref.description).map(finder.identifier))) {
      if(direct.has(id)) continue;
      if(!printed.has(id)) printed.set(id,[]);
      printed.get(id).push({slug:c.slug,number:ref.number});
    }
  }
  const byId=new Map(cases.map(c=>[c.slug,c]));
  const prepared=cases.map(c=>{
    const title=key(c.title),aliases=c.aliases.map(key);
    return {slug:c.slug,title,aliases,grams:grams(title),
      refs:c.references.map(r=>[r.number,key(plain(r.description))]),
      papers:c.publications?.items.map(p=>[p.number,key(p.title)])??[],topic:c.comparison?.topic};
  });
  const seen=new Map();
  return records.map((record,i)=>{
    const title=key(record.title??'');
    const aliases=(record.aliases??[]).map(key).filter(longEnough);
    const terms=grams(title);
    const keys=recordKeys(record);
    const matching=new Map();
    function add(slug,reason,score,number=null,paper=null) {
      if(!matching.has(slug)) matching.set(slug,{slug,title:byId.get(slug).title,status:byId.get(slug).meta['検証状態'],
        sources:[],reasons:[],priority:0});
      const entry=matching.get(slug);
      entry.priority=Math.max(entry.priority,score);
      if (!entry.reasons.includes(reason)) entry.reasons.push(reason);
      if(number&&!entry.sources.includes(number)) entry.sources.push(number);
      if(paper&&!(entry.papers??=[]).includes(paper)) entry.papers.push(paper);
    }
    for(const id of keys) for(const {slug,number} of index.get(id)??[]) add(slug,'同一出典の識別子',100,number);
    for(const id of keys) for(const {slug,number} of papers.get(id)??[]) add(slug,'論文別の記録と識別子が一致',100,null,number);
    for(const id of uniq(keys.map(k=>finder.identifier(k.startsWith('url:')?k.slice(4):k)))) {
      for(const {slug,number} of printed.get(id)??[]) add(slug,'出典の記述に同じ識別子',89,number);
    }
    const alternate=uniq(keys.flatMap(k=>table?.get(k)??[])).filter(id=>!keys.includes(id));
    for(const id of alternate) {
      for(const {slug,number} of index.get(id)??[]) add(slug,'出典の書誌上の別番号が一致',98,number);
      for(const {slug,number} of papers.get(id)??[]) add(slug,'論文別の記録の書誌上の別番号が一致',98,null,number);
    }
    for(const c of prepared) {
      for(const [n,paper] of c.papers) if (longEnough(title)&&paper===title) add(c.slug,'論文別の記録と題名が一致',97,null,n);
      if (title && title===c.title) add(c.slug,'題名の一致',100);
      else if (longEnough(title) && c.aliases.includes(title)) add(c.slug,'別名と題名の一致',93);
      else if (longEnough(title) && (title.includes(c.title)||c.title.includes(title))) add(c.slug,'題名の部分一致',77);
      else if (longEnough(title)&&similarity(terms,c.grams)>=.62) add(c.slug,'題名が類似',70);
      if (title.length>=15) for(const [n,desc] of c.refs) {
        if(desc.includes(title)) add(c.slug,'出典の記述に題名が一致',90,n);
      }
      if (aliases.some(s=>c.title===s||c.aliases.includes(s))) add(c.slug,'共通の別名',64);
      if (record.topic && c.topic===record.topic) add(c.slug,'同じ比較軸',20);
    }
    const ranked=[...matching.values()].sort((a,b)=>b.priority-a.priority||a.slug.localeCompare(b.slug));
    const sameBatch=uniq([...keys,...alternate,...(title?['title:'+title]:[])]);
    const earlier=[...new Set(sameBatch.flatMap(k=>seen.has(k)?[seen.get(k)]:[]))];
    for (const k of sameBatch) if (!seen.has(k)) seen.set(k,i+1);
    const candidates=ranked.filter(x=>x.priority>=70);
    const omitScore=({priority,...entry})=>entry;
    return {item:i+1,record,identifiers:keys,similarItems:earlier,
      checkExisting:candidates.map(omitScore),compareWith:ranked.filter(x=>x.priority<70).slice(0,5).map(omitScore)};
  });
}
