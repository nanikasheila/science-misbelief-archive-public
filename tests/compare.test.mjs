import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/archive.mjs';
import {graph} from '../scripts/discovery.mjs';
import {publicRecords,exportData} from '../scripts/public-data.mjs';
import {articleLayout} from '../scripts/passages.mjs';
import {trace} from '../scripts/trace.mjs';
import {explorerData,explorerScript,explorerPage,exploreViews} from '../scripts/explore.mjs';
import finder from '../site/finder.js';
import X from '../site/compare.js';

const archive=loadArchive(fileURLToPath(new URL('..',import.meta.url)));
const records=publicRecords(archive,graph(archive.cases));
const {articles,definitions}=explorerData(records);
const ids=new Set(articles.map(a=>a.slug));
const byId=new Map(articles.map(a=>[a.slug,a]));
const find=finder.prepare(X.searchIndex(articles));

test('Reported discrepancies keep their own citations and anchors across trace, downloads and comparison',()=>{
  const files=exportData(records);
  const output=files.get('data/differences.csv');
  const list=articles.filter(a=>a.evidence?.differences);
  assert(list.length>0);
  assert.deepEqual(X.evidenceList(articles,articles,{difference:'all'},definitions).filtered,list);
  let rows=0;
  for(const a of list){
    const original=archive.cases.find(c=>c.slug===a.slug);
    const {passages}=articleLayout(original);
    const lines=original.text.split('\n');
    for(const r of a.evidence.differences){
      rows++;
      assert(output.includes('"'+a.slug+'","'+r.anchor+'","'+r.kind+'"'));
      for(const k of ['first','second','handling']){
        const p=passages.find(p=>p.anchor===r.anchor+'-'+k);
        assert.equal(p.kind,'difference');
        assert.deepEqual(p.sources,r[k].sources);
        assert(lines[p.line-1].includes(p.text));
        for(const n of p.sources){
          const result=trace([original],[a.slug,'--source='+n]);
          assert(result.passages.some(q=>q.anchor===p.anchor));
        }
      }
    }
    for(const p of passages.filter(p=>p.kind==='groups'||p.kind==='matrix')){
      assert(lines[p.line-1].includes(p.kind==='groups'?'- 群別表:':'- 判定表:'));
    }
  }
  assert.equal(output.trimEnd().split('\r\n').length,rows+1);
});
test('a later-supported case records what changed without assuming all such cases were rejected',()=>{
  const supported=articles.filter(a=>a.types.includes('後に支持'));
  assert(supported.length);
  assert(supported.every(a=>a.evidence?.path&&a.evidence.checks.length));
  const listed=state=>X.evidenceList(articles,articles,state,definitions);
  const {filtered}=listed({path:'objections'});
  assert(filtered.length&&filtered.length<supported.length);
  for(const a of filtered) assert(['本人の転換','異論の後に支持'].includes(a.evidence.path));
  for(const path of Object.keys(definitions.supportPaths)) {
    assert.deepEqual(listed({path}).filtered,supported.filter(a=>a.evidence.path===path));
  }
  const path='異論の後に支持',relation='独立した観測';
  assert.deepEqual(listed({path,relation}).filtered,filtered.filter(a=>a.evidence.path===path&&
    a.evidence.checks.some(c=>c.relation===relation)));
  assert.deepEqual(listed({path:'toString',relation:'__proto__'}).filtered,listed({}).filtered);
});
test('comparison keeps two different articles when narrowing or emptying the picking list',()=>{
  const left=byId.get('continental-drift'),right=byId.get('helicobacter-pylori');
  const choose=(a,b)=>X.evidenceList([],articles,{case:a,pair:b},definitions);
  assert.equal(choose(left.slug,right.slug).left,left);
  assert.equal(choose(left.slug,right.slug).right,right);
  assert.equal(choose(left.slug,left.slug).right,undefined);
  assert.equal(choose('missing',right.slug).right,undefined);
  assert.equal(choose(left.slug,'constructor').right,undefined);
  const index=X.searchIndex([left])[left.slug].text;
  assert(index.includes(left.evidence.turn.note));
  assert(index.includes(left.evidence.checks[0].note));
});
test('a reading stage is selected only for a complete pair and does not change the picking list',()=>{
  const pick=(stage,pair='helicobacter-pylori')=>X.evidenceList(articles,articles,
    {case:'continental-drift',pair,stage,path:'objections'},definitions);
  for(const stage of ['before','turn','assessment','checks']) {
    assert.equal(pick(stage).stage,stage);
    assert.deepEqual(pick(stage).filtered,pick('').filtered);
    assert.equal(pick(stage,'').stage,'');
    assert.equal(pick(stage,'continental-drift').stage,'');
  }
  for(const invalid of ['toString','__proto__','evil']) assert.equal(pick(invalid).stage,'');
});
test('evidence shortcuts distinguish explicit references, backlinks, examples and automatic suggestions',async()=>{
  const {evidencePanel}=await import('../scripts/annotations.mjs');
  const sample=byId.get('continental-drift');
  const item=slug=>({...sample,slug,title:slug,editorial:[],automatic:[]});
  const [a,b,c,d,f]=[...'abcdf'].map(item);
  const all=[a,b,c,d,f];
  const guide=[{left:'b',right:'a',question:'何を比較するか',leftLabel:'b',rightLabel:'a'}];
  a.editorial=[{slug:'b',note:'別名 — 比較の理由 <確認>'},{slug:'f',note:'説明'}];
  c.editorial=[{slug:'a',note:'逆方向の比較'}];
  a.automatic=[{slug:'d',reasons:['同じ出典URL']}];
  f.evidence=null;
  const manual=X.evidencePeers(all,a);
  assert.deepEqual(manual.map(p=>[p.kind,p.a.slug,p.why]),[
    ['out','b','比較の理由 <確認>'],['in','c','逆方向の比較']]);
  const html=evidencePanel(a,[],manual);
  assert(html.includes('比較の理由 &lt;確認&gt;'));
  assert(!html.includes('<確認>'));
  assert(html.includes('pair=c#ex-output'));
  const peers=X.evidencePeers(all,a,guide);
  assert.deepEqual(peers.map(p=>p.kind),['guide','in']);
  assert.equal(evidencePanel(a,guide,peers).split('pair=b#ex-output').length,2);
  assert.deepEqual(X.evidencePeers(all,f),[]);
  b.evidence=null;
  c.evidence=null;
  const [fallback]=X.evidencePeers(all,a,guide);
  assert.deepEqual([fallback.a.slug,fallback.kind,fallback.why],['d','auto','同じ出典URL']);
  d.evidence=null;
  assert.deepEqual(X.evidencePeers(all,a,guide),[]);
});
test('all comparative views have public routes, no-JS fallback and confirmed cases only',()=>{
  const page=explorerPage(records);
  for (const [view,title] of exploreViews) {
    assert(page.includes('data-view="'+view+'"'));
    assert(page.includes(title));
  }
  assert(page.includes('id="ex-fallback"'));
  assert(page.includes('href="data.html#download"'));
  assert.equal(ids.size,records.counts.confirmed);
  for (const a of records.articles) {
    assert.equal(ids.has(a.slug),a.status==='出典確認済み');
    if (!ids.has(a.slug)) continue;
    assert.deepEqual(byId.get(a.slug).events,a.comparison.events);
    for (const ref of [...byId.get(a.slug).automatic,...byId.get(a.slug).editorial]) {
      assert(ids.has(ref.slug),'candidate data must not enter the graph');
    }
  }
  const copy=structuredClone(records);
  copy.articles.find(a=>a.comparison).title='</script><script>private()</script>';
  assert(!explorerScript(copy).includes('<'));
});
test('comparison search matches questions, aliases, multiple classifications and location',()=>{
  const select=filters=>X.select(articles,filters,find);
  assert.equal(select({q:'火星の運河'})[0].slug,'mars-canals');
  assert.equal(select({q:'ﾀｺﾏ橋'})[0].slug,'tacoma-narrows-1940');
  const example=byId.get('continental-drift');
  assert(select({q:example.focus,topic:example.topic,subject:example.subjects[0],
    type:'後に支持',category:example.tags[0]}).includes(example));
  assert(!select({type:'主張の否定'}).includes(example));
  for (const place of definitions.regions) {
    const selected=select({place:place.code});
    assert(selected.length);
    assert(selected.every(a=>a.places.some(p=>p.code===place.code)));
  }
  assert.equal(select({q:'no-article-000995'}).length,0);
});
test('a timeline preserves event order and source identity, including missing dates and blank decades',()=>{
  const events=X.timeline(articles);
  assert.equal(events.length,articles.reduce((n,c)=>n+c.events.length,0));
  for (const [i,e] of events.entries()) {
    assert(!i||e.year>=events[i-1].year);
    assert.equal(e.a.events[e.n-1].label,e.label);
    assert(e.sources.length);
    for(const n of e.sources) assert(e.a.refs.some(r=>r.number===n));
  }
  const fixture=[{year:-1},{year:1847},{year:1899},{year:1900},{year:1923},{year:1923}];
  assert.deepEqual(X.bands(fixture).map(b=>b.count),[3,1,0,2]);
  assert.equal(X.decade(1899),'early');
  assert.equal(X.decade(2026),'2020');
  assert.equal(X.year(-100),'紀元前100年');
  assert.deepEqual(X.timeline([{events:[]}]),[]);
});
test('event filters handle BCE, early ranges, direct links and out-of-scope years',()=>{
  const events=[-1000,-1,1,999,1000,1499,1500,1599,1600,1699,1700,1799,1800,1899,1900,1999].map(year=>({year}));
  const select=state=>X.timelineSelection(events,state);
  const early={band:'early'};
  const input={...early,epoch:'bce'};
  const first=select(early);
  assert.equal(first.result.length,14);
  assert.equal(first.result[0],events[0]);
  assert.deepEqual(first.periods.map(p=>p.entries.length),Array(7).fill(2));
  assert.deepEqual(first.periods.flatMap(p=>p.entries),first.result);
  assert.deepEqual(select(input).years,[-1000,-1]);
  assert.deepEqual(select({...input,year:'-1'}).result,[events[1]]);
  assert.deepEqual(select({...input,year:'1'}).result,events.slice(0,2));
  assert.deepEqual(select({...early,epoch:'1700',newest:'yes'}).result,[events[11],events[10]]);
  assert.deepEqual(select({...input,band:'1900'}).years,[1900]);
  assert.deepEqual(select({year:'-1000'}).result,[events[0]]);
  assert.deepEqual(select({...input,epoch:'unknown'}).result,first.result);
  assert.deepEqual(X.timelineSelection([],input).result,[]);
});
test('the comparison page can search for a timeline year and distinguish BCE from CE',()=>{
  const select=q=>X.select(articles,{q},find).map(a=>a.slug);
  for(const q of ['紀元前585年の日食','紀元前 ５８５ 年 タレス','774年の太陽嵐','79年のポンペイ']) {
    assert(select(q).length,q);
  }
  assert(!select('585年の日食').includes('thales-eclipse'));
  assert(!select('紀元前79年のポンペイ').includes('pompeii-lime-clasts'));
});
test('same-year, missing and long intervals are kept distinct',()=>{
  assert.deepEqual([0,1,4,5,9,10,19,20,49,50,200].map(X.duration),
    ['zero','short','short','medium','medium','long','long','longer','longer','extended','extended']);
  assert.equal(X.duration(undefined),undefined);
  for(const a of articles) if(a.interval) {
    const t=a.interval;
    assert.equal(a.events[t.from-1].year,t.start);
    assert.equal(a.events[t.to-1].year,t.end);
    assert(X.duration(t.years));
    assert(definitions.intervals.includes(t.label));
  }
});
test('region bubbles do not overlap, double-count countries or hide any point at high zoom',()=>{
  const regions=X.regions(articles,definitions);
  assert.equal(regions.length,definitions.regions.length);
  assert.equal(regions.reduce((n,r)=>n+r.count,0),articles.reduce((n,a)=>n+a.places.length,0));
  for(const width of [264,320,540,930,1160,264*32]) {
    const groups=X.markers(regions,width);
    const codes=groups.flatMap(g=>g.items.map(r=>r.code));
    assert.deepEqual(codes.sort(),regions.map(r=>r.code).sort());
    for(const [i,a] of groups.entries()) {
      assert(a.px-a.w/2>=0 && a.px+a.w/2<=width);
      assert(a.py-a.h/2>=0 && a.py+a.h/2<=width/2);
      for (const b of groups.slice(i+1)) {
        assert(Math.abs(a.px-b.px)>=(a.w+b.w)/2 || Math.abs(a.py-b.py)>=(a.h+b.h)/2);
      }
    }
  }
  // The neighboring centres of these two countries must become separately selectable.
  const adjacent=regions.filter(p=>p.code==='BE'||p.code==='NL');
  assert.equal(X.markers(adjacent,300).length,1);
  assert.equal(X.markers(adjacent,300*32).length,2);
});
test('network distinguishes editorial directions, automatic links and subject changes',()=>{
  const a={slug:'a',subjects:['甲'],editorial:[{slug:'b',note:'理由1'}],automatic:[{slug:'c',reasons:['比較軸']}]};
  const b={slug:'b',subjects:['甲'],editorial:[{slug:'a',note:'理由2'}],automatic:[]};
  const c={slug:'c',subjects:['乙'],editorial:[],automatic:[]};
  const d={...b,slug:'d'};
  const edges=X.neighbors([a,b,c,d],a);
  assert.deepEqual(edges.map(e=>[e.a.slug,e.kind,e.cross]),[['b','out',false],['c','auto',true],['d','in',false]]);
  assert.equal(edges[0].back,'理由2');
  assert.deepEqual(edges[1].reasons,['比較軸']);
  for (const a of articles) {
    const related=X.neighbors(articles,a);
    const slugs=related.map(e=>e.a.slug);
    assert.equal(slugs.length,new Set(slugs).size);
    assert(!slugs.includes(a.slug));
    for(const e of related) assert(e.out||e.back||e.reasons?.length,a.slug+' comparison reason');
  }
});
test('open questions narrow the list without hiding the current assessment or the other pin', async()=>{
  const open=articles.filter(a=>a.types.includes('未決着'));
  assert(open.length>0);
  assert.deepEqual(articles.filter(a=>a.evidence?.issue),open);
  const listed=state=>X.evidenceList(articles,articles,state,definitions);
  for(const issue of Object.keys(definitions.issueKinds)) {
    const {filtered,issueOptions}=listed({issue});
    assert.deepEqual(filtered,open.filter(a=>a.evidence.issue.kind===issue));
    assert.equal(new Map(issueOptions).get(issue)??0,filtered.length);
  }
  const left=byId.get('chicxulub-extinction'),right=byId.get('cosmological-constant');
  const {issue,assessment,path}=left.evidence;
  const result=listed({issue:issue.kind,path,stage:'assessment',case:left.slug,pair:right.slug});
  assert.equal(result.left,left);
  assert.equal(result.right,right);
  assert.equal(result.stage,'assessment');
  assert(result.filtered.includes(left)&&!result.filtered.includes(right));
  assert.deepEqual(listed({issue:'constructor'}),listed({}));
  const none=X.evidenceList([],articles,{issue:issue.kind},definitions);
  assert.deepEqual(none.issueOptions,[[issue.kind,0]]);
  assert(X.searchIndex([left])[left.slug].text.includes(issue.note));
  assert(X.select(articles,{q:issue.kind},find).includes(left));
  const {exportData}=await import('../scripts/public-data.mjs');
  const csv=exportData(records).get('data/issues.csv');
  assert.equal(csv.trim().split('\r\n').length,open.length+1);
  assert(csv.includes([left.slug,issue.kind,assessment.note,assessment.sources.join(' '),issue.note,issue.sources.join(' ')]
    .map(s=>'"'+s+'"').join(',')));
  const {dataPage,evidencePanel}=await import('../scripts/annotations.mjs');
  assert(dataPage(records).includes('<h3 id="issues">'));
  const block=evidencePanel(archive.cases.find(a=>a.slug===left.slug));
  assert(block.includes('issue='+encodeURIComponent(issue.kind)+'&amp;case='+left.slug+'#ex-output'));
  assert(block.includes(assessment.note)&&block.includes(issue.note));
});
test('misconduct filters select the article without dropping the other findings or either pin', async()=>{
  const cases=articles.filter(a=>a.types.includes('研究不正の認定'));
  assert(cases.length>0);
  assert.deepEqual(articles.filter(a=>a.evidence?.findings?.length),cases);
  const filter=intent=>X.evidenceList(articles,articles,{case:'stap-cells',pair:'continental-drift',intent},definitions);
  for(const intent of Object.keys(definitions.intentFindings)) {
    const {filtered,left,right}=filter(intent);
    assert.deepEqual(filtered,cases.filter(a=>a.evidence.findings.some(f=>f.intent===intent)));
    assert.equal(left.slug,'stap-cells');
    assert.equal(right.slug,'continental-drift');
  }
  for(const key of ['__proto__','not a label','constructor']) assert.deepEqual(filter(key),filter(''));
  const stap=byId.get('stap-cells');
  assert(filter('認定に至らず').filtered.includes(stap));
  assert(filter('故意を認定').filtered.includes(stap));
  assert(X.select(articles,{q:'故意を認定'},find).includes(stap));
  assert(X.searchIndex([stap])[stap.slug].text.includes(stap.evidence.findings[1].note));
  const {exportData}=await import('../scripts/public-data.mjs');
  const csv=exportData(records).get('data/findings.csv');
  assert.equal(csv.trim().split('\r\n').length,cases.flatMap(a=>a.evidence.findings).length+1);
  assert(csv.includes('"stap-cells","認定に至らず","'+stap.evidence.findings[1].note+'","7"'));
});
test('each reading pair leads from a real judgement to a second case with evidence in either order',async()=>{
  const {readingPairs}=await import('../scripts/reading-pairs.mjs');
  const {dataPage,evidencePanel}=await import('../scripts/annotations.mjs');
  const pairs=records.readingPairs;
  assert.deepEqual(explorerData(records).readingPairs,pairs);
  assert.deepEqual(pairs.map(r=>r.type).sort(),Object.keys(definitions.outcomes).sort());
  const data=dataPage(records);
  assert.equal(new Set(pairs.flatMap(r=>[r.left,r.right])).size,pairs.length*2);
  for(const {left,right,type,question,leftLabel,rightLabel} of pairs) {
    assert(question&&leftLabel&&rightLabel);
    assert(byId.get(left).types.includes(type));
    assert(data.includes(question+'？'));
    assert(data.includes('view=evidence&amp;case='+left+'&amp;pair='+right));
    for(const [a,b] of [[left,right],[right,left]]) {
      const c=byId.get(a);
      assert(c.evidence);
      assert(data.includes('href="cases/'+a+'.html#evidence"'));
      assert(evidencePanel(c,pairs).includes('view=evidence&amp;case='+a+'&amp;pair='+b));
    }
  }
  const a=records.articles.find(a=>a.slug===pairs[0].left);
  const b=records.articles.find(a=>a.slug===pairs[0].right);
  assert.deepEqual(readingPairs([a,{...b,evidence:null}]),[]);
  assert.deepEqual(readingPairs([b]),[]);
  assert.deepEqual(readingPairs([{...a,comparison:{types:[]}},b]),[]);
});
