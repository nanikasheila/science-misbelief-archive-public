import {explorerScript,explorerData,exploreViews} from './explore.mjs';
import compare from '../site/compare.js';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive, catalogMarkdown, nonPublic, links} from './archive.mjs';
import {searchData, graph} from './discovery.mjs';
import {readTable} from './identifier-table.mjs';
import {exportNames,exportData,publicRecords} from './public-data.mjs';
import {publicationTitle} from './publications.mjs';
import {checkEvidenceLinks,stages} from './evidence.mjs';
import {maturity} from './maturity.mjs';
import {maturityPage} from './maturity-page.mjs';
import {sourceKey} from './identity.mjs';
import {bySource} from './passages.mjs';
import {matrixPanel,groupPanel,differencePanel} from './annotations.mjs';
import {cloudData,cloudIndex} from './clouds.mjs';
import {leadData,leadIndex} from './lead.mjs';
import {skyData,skyIndex} from './sky-panel.mjs';
const root=path.resolve(process.argv[2]??fileURLToPath(new URL('..',import.meta.url)));
const out=path.join(root,'_site');
const archive=loadArchive(root);
const table=readTable(root);
checkEvidenceLinks(archive.cases,table,sourceKey);
const slugs=archive.cases.map(c=>c.slug);
const sky=skyData(root,archive.cases);
const clouds=cloudData(root,archive.cases);
const lead=leadData(root,archive.cases);
const expected=['.nojekyll','explore.html','explore-data.js','compare.js','explore.js','explore.css','land.svg','data.html',
  'coverage.html','coverage.css','data/coverage.json',...exportNames,'index.html','catalog.md','about.html','style.css',
  'observatory.webp','plates.webp','finder.js','search.js','search-data.js',...sky.files.keys(),...clouds.files.keys(),...lead.files.keys(),...slugs.map(s=>'cases/'+s+'.html')].sort();
function walk(dir){return fs.readdirSync(path.join(out,dir),{withFileTypes:true}).flatMap(e=>{assert(!e.isSymbolicLink(),'No output symlinks');const p=path.posix.join(dir,e.name);return e.isDirectory()?walk(p):[p];});}
assert.deepEqual(walk('').sort(),expected,'Only allowlisted output files may be published');
const anchors=new Map();
function anchorIds(target) {
  if (!anchors.has(target)) {
    const html=fs.readFileSync(target,'utf8');
    anchors.set(target,new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1])));
  }
  return anchors.get(target);
}
let checkedLinks=0;
for(const file of expected){
 if(file.endsWith('.webp')){
   const bytes=fs.readFileSync(path.join(out,file));
   assert.equal(bytes.toString('ascii',8,12),'WEBP',file+' image');
   continue;
 }
 const text=fs.readFileSync(path.join(out,file),'utf8');
 assert(!nonPublic.test(text),'No internal data: '+file);
 if(!file.endsWith('.html'))continue;
 assert(text.includes('<html lang="ja">')&&text.includes('name="viewport"'),file+' language and viewport');
 assert.equal((text.match(/<h1[ >]/g)||[]).length,1,file+' single H1');
 const ids=[...text.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size,file+' unique IDs');
 for(const m of text.matchAll(/(?:href|src)="([^"]+)"/g)){
   const url=m[1].replaceAll('&amp;','&');
   if(/^https?:\/\//.test(url))continue;
   assert(!/^(?:[a-z]+:|\/\/)/i.test(url),'Unexpected URL scheme');
   const [page,fragment]=url.split('#');
   const [relative]=page.split('?');
   const target=relative?path.resolve(out,path.dirname(file),relative):path.resolve(out,file);
   assert(target.startsWith(out+path.sep)&&fs.existsSync(target),file+' broken link '+url);
   if(fragment)assert(anchorIds(target).has(fragment),file+' missing anchor '+url);
   checkedLinks++;
 }
}
const index=fs.readFileSync(path.join(out,'index.html'),'utf8');
assert.equal((index.match(/data-slug=/g)||[]).length,slugs.length);
const data=JSON.parse(fs.readFileSync(path.join(out,'search-data.js'),'utf8').replace(/^window\.archiveSearch = /,'').replace(/;\s*$/,''));
assert.deepEqual(Object.keys(data).sort(),[...slugs].sort());
assert.deepEqual(data,searchData(archive.cases,table),'Index matches the current articles');
const network=graph(archive.cases);
const records=publicRecords(archive,network);
for(const [file,content] of clouds.files)
  assert.equal(fs.readFileSync(path.join(out,file),'utf8'),content,file+' stale cloud study data or asset');
assert(fs.readFileSync(path.join(out,'data.html'),'utf8').includes(cloudIndex(records.articles)),'Missing cloud study links');
for(const [file,content] of lead.files)
  assert.equal(fs.readFileSync(path.join(out,file),'utf8'),content,file+' stale GI04 file');
assert(fs.readFileSync(path.join(out,'data.html'),'utf8').includes(leadIndex(records.articles)),'Missing GI04 links');
for(const [file,content] of sky.files)
  assert.equal(fs.readFileSync(path.join(out,file),'utf8'),content,file+' stale sky data or asset');
assert(fs.readFileSync(path.join(out,'data.html'),'utf8').includes(skyIndex(records.articles)),'Missing Horizons links');
const passageSets=new Map(records.articles.map(c=>[c.slug,c.passages]));
const report=maturity(archive);
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out,'data/coverage.json'),'utf8')),report,'Coverage data is stale');
assert(fs.readFileSync(path.join(out,'coverage.html'),'utf8').includes(maturityPage(report,records)),'Coverage page is stale');
assert.equal(report.periods.reduce((n,r)=>n+r.articles,0),records.counts.confirmed,'Every case has one first period');
assert.equal(report.waves.reduce((n,r)=>n+r.articles,0),records.counts.confirmed,'Every case has one intake');
const explorer=fs.readFileSync(path.join(out,'explore.html'),'utf8');
const payload=fs.readFileSync(path.join(out,'explore-data.js'),'utf8');
assert(payload===explorerScript(records,table),'Comparison data is stale');
const extra=explorerData(records,table);
assert.deepEqual(JSON.parse(payload.replace(/^window\.archiveCompare = /,'').replace(/;\s*$/,'')),extra);
const comparable=new Set(extra.articles.map(a=>a.slug));
const judgments=extra.articles.filter(a=>a.evidence);
for (const [key] of exploreViews) assert(explorer.includes('data-view="'+key+'"'));
for (const a of extra.articles) {
  const ids=anchorIds(path.join(out,'cases',a.slug+'.html'));
  assert.deepEqual(a.identifiers,Object.keys(data[a.slug].identifiers),a.slug+' search identifiers');
  assert.deepEqual(a.sourceURLs??[],Object.keys(data[a.slug].sourceURLs??{}),a.slug+' search URLs');
  for (const r of a.refs) assert(ids.has('source-'+r.number),a.slug+' source anchor');
  for (const item of [...a.editorial,...a.automatic]) assert(comparable.has(item.slug),a.slug+' comparison link');
}
for (const [name,content] of exportData(records)) {
  assert(fs.readFileSync(path.join(out,name),'utf8')===content,name+' export is out of date');
}
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out,'data/archive.json'),'utf8')),records,'Complete machine-readable data');
for(const c of archive.cases){
 const article=fs.readFileSync(path.join(out,'cases',c.slug+'.html'),'utf8');
 assert.equal(article.includes('src="../sky.js"'),sky.panels.has(c.slug),c.slug+' Horizons script');
 assert.equal(article.includes('href="../sky.css"'),sky.panels.has(c.slug),c.slug+' Horizons CSS');
 assert.equal(article.includes('src="../clouds.js"'),clouds.panels.has(c.slug),c.slug+' cloud study script');
 assert.equal(article.includes('href="../clouds.css"'),clouds.panels.has(c.slug),c.slug+' cloud study CSS');
 if(clouds.panels.has(c.slug)) assert(article.includes(clouds.panels.get(c.slug)),c.slug+' stale cloud plot');
 assert.equal(article.includes('src="../lead.js"'),lead.panels.has(c.slug),c.slug+' GI04 script');
 assert.equal(article.includes('href="../lead.css"'),lead.panels.has(c.slug),c.slug+' GI04 stylesheet');
 if(lead.panels.has(c.slug)) assert(article.includes(lead.panels.get(c.slug)),c.slug+' stale GI04 plot');
 if(sky.panels.has(c.slug)) assert(article.includes(sky.panels.get(c.slug)),c.slug+' stale Horizons dates or plots');
 for(const targets of Object.values({...data[c.slug].identifiers,...data[c.slug].sourceURLs})) {
   assert(targets.length && targets.length===new Set(targets).size,c.slug+' identifier targets');
   for(const id of targets) {
     assert(/^(source|paper)-[1-9]\d*$/.test(id)&&anchorIds(path.join(out,'cases',c.slug+'.html')).has(id),
       c.slug+' identifier points to missing anchor '+id);
   }
 }
 assert.equal(comparable.has(c.slug),Boolean(c.comparison),c.slug+' comparison eligibility');
 assert.equal(article.includes('explore.html?view=network&amp;case='+c.slug+'"'),Boolean(c.comparison),c.slug+' network');
 assert.equal(article.includes('id="comparison"'),Boolean(c.comparison),c.slug+' comparison');
 assert.equal(article.includes('id="evidence"'),Boolean(c.evidence),c.slug+' judgement');
 assert.equal(article.includes('id="differences"'),Boolean(c.evidence?.differences),c.slug+' discrepancy notes');
 if(c.evidence?.differences) assert(article.includes(differencePanel(c)),c.slug+' discrepancy sources and text');
 assert.equal(article.includes('id="counts"'),Boolean(c.evidence?.matrices),c.slug+' decision tables');
 assert.equal((article.match(/<details class="matrix"/g)??[]).length,c.evidence?.matrices?.length??0,c.slug+' table count');
 if(c.evidence?.matrices) assert(article.includes(matrixPanel(c)),c.slug+' decision table results');
 assert.equal(article.includes('id="many-tests"'),Boolean(c.evidence?.groupTables),c.slug+' multiple comparisons');
 if(c.evidence?.groupTables) assert(article.includes(groupPanel(c)),c.slug+' group test calculations');
 if(c.evidence) {
   const block=article.match(/<section class="evidence-box"[^>]*>([\s\S]*?)<\/section>/)?.[1]??'';
   const cited=[...block.matchAll(/href="#source-(\d+)"/g)].map(m=>+m[1]);
   const rows=[...Object.keys(stages).map(k=>c.evidence[k]),...(c.evidence.issue?[c.evidence.issue]:[]),...(c.evidence.findings??[]),...c.evidence.checks];
   assert.deepEqual(cited,rows.flatMap(row=>row.sources),c.slug+' evidence citations');
   assert(block.includes('view=evidence&amp;case='+c.slug+'"'),c.slug+' evidence navigation');
   const first=judgments.find(a=>a.slug===c.slug);
   const links=[...block.matchAll(/href="\.\.\/explore\.html\?view=evidence&amp;case=([\w-]+)&amp;pair=([\w-]+)#ex-output"/g)];
   const peers=compare.evidencePeers(judgments,first,extra.readingPairs);
   assert.deepEqual(links.map(m=>m.slice(1)),peers.map(p=>[c.slug,p.a.slug]),c.slug+' evidence peers');
   assert.equal(new Set(links.map(m=>m[2])).size,links.length,c.slug+' duplicate evidence shortcut');
 }
 assert.equal(article.includes('id="review-history"'),Boolean(c.history.length),c.slug+' history');
 // In the generated markup a new focusable destination starts each
 // cited passage, including the issue nested in the current assessment.
 const destinations=new Map(),returns=new Map();
 let active;
 for(const m of article.matchAll(/id="([^"]+)" tabindex="-1"|href="#source-(\d+)"|<details class="source-uses">([\s\S]*?)<\/details>/g)){
   if(m[1]) {
     active=m[1];
     destinations.set(active,[]);
   } else if(m[2]) destinations.get(active)?.push(+m[2]);
   else returns.set(active,Array.from(m[3].matchAll(/href="#([^"]+)"/g),link=>link[1]));
 }
 const passages=passageSets.get(c.slug),uses=bySource(passages);
 for(const p of passages) {
   assert(destinations.has(p.anchor),c.slug+' missing passage '+p.anchor);
   assert.deepEqual([...new Set(destinations.get(p.anchor))],p.sources,c.slug+' citations in '+p.anchor);
 }
 for(const ref of c.references)
   assert.deepEqual(returns.get('source-'+ref.number)??[],(uses.get(ref.number)??[]).map(p=>p.anchor),c.slug+' return links for '+ref.number);
 assert.equal(article.includes('id="publications"'),Boolean(c.publications),c.slug+' publication list');
 assert.equal((article.match(/id="paper-\d+"/g)??[]).length,c.publications?.items.length??0,c.slug+' paper count');
 assert.equal((article.match(/class="scope-label"/g)??[]).length,c.references.filter(r=>r.scope).length,c.slug+' source labels');
 assert.equal((article.match(/id="event-/g)??[]).length,c.comparison?.events.length??0,c.slug+' events');
 const {outgoing,incoming,suggestions}=network.get(c.slug);
 const actual=[...article.matchAll(/href="([a-z0-9-]+)\.html"/g)].map(m=>m[1]);
 const external=html=>[...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map(m=>m[1]);
 const escapedURL=url=>url.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll("'",'&#39;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 // The site groups rows by outcome. Check each pair by paper number, then
 // check the original order and multiplicity of all other external links.
 const rows=new Set();
 const rest=article.replace(/<li id="paper-(\d+)"[^>]*>([\s\S]*?)<\/li>/g,(_,id,row)=>{
   const paper=c.publications?.items[Number(id)-1];
   assert(paper&&!rows.has(id),c.slug+' unexpected paper '+id);
   rows.add(id);
   assert.deepEqual(external(row),[paper.noticeUrl,paper.url].filter(Boolean).map(escapedURL),c.slug+' paper '+id);
   return '';
 });
 assert.equal(rows.size,c.publications?.items.length??0,c.slug+' paper pairs');
 const body=c.publications?c.body.replace(c.sections[publicationTitle],''):c.body;
 assert.deepEqual(external(rest),links(body).filter(url=>/^https?:\/\//.test(url)).map(escapedURL),c.slug+' source URLs');
 const expectedLinks=new Set([...outgoing,...incoming,...suggestions.map(s=>s.slug)]);
 assert.deepEqual(new Set(actual),expectedLinks,c.slug+' reciprocal links');
 for(const slug of expectedLinks) if(!outgoing.includes(slug))
   assert.equal(actual.filter(s=>s===slug).length,1,c.slug+' duplicate automatic link to '+slug);
 assert(data[c.slug].text&&data[c.slug].status===c.meta['検証状態'],c.slug+' searchable metadata');
 assert.deepEqual(data[c.slug].tags,c.tags,c.slug+' current categories');
 const facets=[...article.matchAll(/<a class="tag" href="\.\.\/index\.html\?(category|subject)=([^"#]+)#browse"/g)];
 assert.deepEqual(facets.map(([,key,value])=>[key,decodeURIComponent(value)]),[
   ...c.tags.map(t=>['category',t]),...data[c.slug].subjects.map(s=>['subject',s])
 ],c.slug+' links to matching categories and subjects');
}
const catalog=fs.readFileSync(path.join(out,'catalog.md'),'utf8');
assert.equal(catalog,catalogMarkdown(archive),'Catalog is generated from the same article source');
for(const dest of links(catalog))assert(fs.existsSync(path.join(out,dest)),'Catalog link: '+dest);
console.log(`OK: ${slugs.length} articles, ${expected.length} public files, ${checkedLinks} local links and anchors; generated catalog, output allowlist and search coverage valid.`);
