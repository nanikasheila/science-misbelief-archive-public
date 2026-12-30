import {classify,subjectIndex} from './presentation.mjs';
import {links,markdownLink,plain} from './archive.mjs';
import {printedIdentifiers,sourceKey} from './identity.mjs';
import finder from '../site/finder.js';

export {plain};

// First index the article's own links and printed identifiers. Add public
// alternative IDs only for URLs present in this article. One notice can span
// several papers, and an ID in prose may describe a different paper.
export function identifierLinks(article,table,indirect=new Set(),sourceURLs=new Map()) {
  const found=new Map();
  const other=[];
  function index(value,fragment) {
    const id=finder.identifier(value);
    if(!id) return;
    if(!found.has(id)) found.set(id,new Set());
    found.get(id).add(fragment);
  }
  function url(value,fragment) {
    const key=sourceKey(value);
    if(key.startsWith('url:')&&!finder.identifier(value)) {
      if(!sourceURLs.has(key)) sourceURLs.set(key,new Set());
      sourceURLs.get(key).add(fragment);
    } else index(key.startsWith('url:')?value:key,fragment);
    for(const alias of table?.get(key)??[]) if(alias!==key) other.push([alias,fragment]);
  }
  for(const r of article.references) {
    const target='source-'+r.number;
    for(const href of r.urls) url(href,target);
    for(const id of printedIdentifiers(r.description)) index(id,target);
  }
  for(const p of article.publications?.items??[]) {
    url(p.url,'paper-'+p.number);
    if(p.noticeUrl) url(p.noticeUrl,'paper-'+p.number);
  }
  for(const [alias,fragment] of other) {
    const id=finder.identifier(alias);
    if(id&&!found.get(id)?.has(fragment)) indirect.add(id);
    index(alias,fragment);
  }
  return Object.fromEntries([...found].map(([id,set])=>[id,[...set]]));
}

export function searchIdentifiers(article,table,compact=false) {
  const indirect=new Set(),urls=new Map();
  const identifiers=identifierLinks(article,table,indirect,urls);
  if(compact) return {identifiers:Object.keys(identifiers),...(urls.size?{sourceURLs:[...urls.keys()]}:{})};
  return {identifiers,...(indirect.size?{indirect:[...indirect]}:{}),
    ...(urls.size?{sourceURLs:Object.fromEntries([...urls].map(([id,set])=>[id,[...set]]))}:{})};
}
// Names repeated only in the related list are about another case. Keep the
// editor's explanation of the connection and all source link labels.
function searchableBody(c) {
  const related=c.sections?.['関連事件（Related Cases）'];
  return related?.includes('](') ? c.body.replace(related,()=>related.replace(markdownLink,' ')) : c.body;
}
export function searchData(cases,table) {
  return Object.fromEntries(cases.map(c=>[c.slug,{
    title:c.title, aliases:c.aliases, tags:c.tags, status:c.meta['検証状態'],
    ...subjectIndex(c.meta['分野']),
    types:c.comparison?.types??[],topic:c.comparison?.topic??'',
    years:[...new Set(c.comparison?.events.map(e=>e.year)??[])],
    places:c.comparison?.places.map(p=>p.code)??[],
    ...searchIdentifiers(c,table),
    scopes:[...new Set(c.references.map(r=>r.scope).filter(Boolean))],
    meta:[c.meta['分野'],c.meta['年代'],c.meta['事例区分'],...c.tags,...(c.comparison?.types??[]),
      c.comparison?.topic,...(c.comparison?.places.map(p=>p.name)??[])].join(' '),
    // Acquisition dates and candidate codes are editorial bookkeeping, not search terms.
    text:plain(c.title+'\n'+Object.entries(c.meta).filter(([k])=>!['追加収録','収録比較'].includes(k)).map(([,v])=>v).join(' ')+'\n'+searchableBody(c))
  }]));
}

const compare=(a,b)=>a<b?-1:a>b?1:0;
const common=(a,b)=>a.filter(x=>b.includes(x));

// Direct links are editorial. Only their reverse edges and topic suggestions are inferred.
export function graph(cases) {
  const nodes=new Map(cases.map(c=>[c.slug,{
    article:c, outgoing:[], incoming:[], suggestions:[], subject:classify(c.meta['分野']).subject,
    fields:c.meta['分野'].split(/[,、]/).map(x=>x.trim()),
    sources:links(c.sections['出典（Sources）']).filter(url=>url.startsWith('http'))
  }]));
  for (const [slug,node] of nodes) {
    for (const file of new Set(links(node.article.body))) {
      if (!/^[a-z0-9-]+\.md$/.test(file)) continue;
      const other=file.slice(0,-3);
      if (other===slug) continue;
      node.outgoing.push(other);
      nodes.get(other).incoming.push(slug);
    }
  }
  const edges=[];
  const entries=[...nodes.values()];
  for (const [i,a] of entries.entries()) {
    for (let j=i+1;j<entries.length;j++) {
      const b=entries[j], x=a.article, y=b.article;
      if (x.meta['検証状態']!=='出典確認済み' || y.meta['検証状態']!=='出典確認済み') continue;
      if (a.outgoing.includes(y.slug)||b.outgoing.includes(x.slug)) continue;
      const tags=common(x.tags,y.tags);
      const fields=common(a.fields,b.fields);
      const aliases=common(x.aliases,y.aliases);
      const source=common(a.sources,b.sources).length>0;
      const via=common(a.outgoing,b.outgoing).filter(id=>nodes.get(id).article.meta['検証状態']==='出典確認済み');
      const topic=x.comparison?.topic===y.comparison?.topic && x.comparison?.topic;
      if (!topic && !aliases.length && !fields.length && !source && !via.length && tags.length<2) continue;
      const reasons=[];
      if (topic) reasons.push('比較軸「'+topic+'」');
      if (aliases.length) reasons.push('検索語「'+aliases[0]+'」');
      if (fields.length) reasons.push('分野「'+fields[0]+'」');
      if (source) reasons.push('同じ出典URL');
      if (tags.length) reasons.push('分類「'+tags[0]+'」');
      if (via.length) reasons.push('共通の参照先「'+nodes.get(via[0]).article.title+'」');
      if (!reasons.length) continue;
      const score=(topic?5:0) + aliases.length*6 + fields.length*4 + Number(source)*3 + tags.length*2 + Math.min(via.length,2);
      edges.push({a,b,score,cross:Boolean(topic)&&a.subject!==b.subject,reasons:reasons.slice(0,2)});
    }
  }
  // Select pairs together so every displayed suggestion has a way back.
  edges.sort((x,y)=>y.score-x.score || compare(x.a.article.slug,y.a.article.slug) || compare(x.b.article.slug,y.b.article.slug));
  // Reserve one comparison across fields first. Use spare slots to reach
  // nodes still missing such a link. Fill the rest by relevance.
  function add(edge) {
    const {a,b,reasons}=edge;
    a.suggestions.push({slug:b.article.slug,reasons});
    b.suggestions.push({slug:a.article.slug,reasons});
    edge.used=true;
  }
  for (const limit of [1,2,3]) {
    for (const edge of edges) {
      const {a,b,cross}=edge;
      const x=a.suggestions.length,y=b.suggestions.length;
      if (cross && Math.max(x,y)<limit && Math.min(x,y)===0) add(edge);
    }
  }
  for (const edge of edges) {
    if (!edge.used && edge.a.suggestions.length<3 && edge.b.suggestions.length<3) add(edge);
  }
  return nodes;
}
