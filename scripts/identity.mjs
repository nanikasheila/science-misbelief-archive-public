// Bibliographic identifiers and local duplicate suggestions. These are review
// leads. One source can cover several cases, and several URLs can be one work.
import finder from '../site/finder.js';
import {markdownLink,plain} from './archive.mjs';
import {publicationSources} from './publications.mjs';

export const {cleanDoi,doiLiteral,sourceKey}=finder;
const {pubmed,pubcentral}=finder;
export const uniq=list=>[...new Set(list.filter(Boolean))];
export function printedIdentifiers(description) {
  const out=[];
  // A PubMed link can be accompanied by an explicitly printed DOI. Preserve
  // both angle brackets in older Wiley records and skip URL destinations.
  const text=description.replace(markdownLink,'$1').normalize('NFKC');
  const doi=/\b10\.\d{4,9}\/[\w./():;+%<>-]+/gi;
  const other=/\b(?:PMID\s*:?\s*\d+|PMC\d+|(?:NCT|ISRCTN)\s*:?\s*\d{8}|KCT\s*:?\s*\d{7}|IRCT\s*:?\s*\d{14}N[1-9]\d{0,3}|arxiv\s*:?\s*(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?)\b/gi;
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
