import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/archive.mjs';
import {coverage} from '../scripts/coverage.mjs';
import {searchData} from '../scripts/discovery.mjs';
import {parsePattern,checkIntakes} from '../scripts/intake.mjs';
import {firstPeriod,maturity} from '../scripts/maturity.mjs';
import {maturityPage} from '../scripts/maturity-page.mjs';
import {research} from '../scripts/research.mjs';
import {reviewQueue} from '../scripts/review.mjs';
import X from '../site/compare.js';

const root=fileURLToPath(new URL('..',import.meta.url));
const sample=(slug,overrides={})=>({
  slug,file:slug+'.md',tags:['観測誤認'],meta:{検証状態:'出典確認済み',分野:'天文学、天文学、物理学',最終確認日:'2024-03-01'},
  comparison:{types:['主張の否定'],topic:'信号と背景',events:[{year:1700},{year:2016}]},
  references:[{scope:'要旨'},{scope:'原資料'}],history:[],...overrides
});
const group=cases=>({cases,categories:[{name:'観測誤認'},{name:'未収録'}]});
const intake={date:'2024-03-01',wave:1,candidate:'A09'};

test('periods use the first recorded year including BCE, missing dates and century boundaries',()=>{
  for(const [year,code] of [[-220,'early'],[1499,'early'],[1500,'1500'],[1799,'1500'],[1800,'1800'],[1899,'1800'],
    [1900,'1900'],[1999,'1900'],[2000,'2000']]) assert.equal(firstPeriod([{year},{year:2010}]),code);
  assert.equal(firstPeriod([]),'undated');
  const rows=[{slug:'a',period:'1800'},{slug:'b',period:'early'}];
  assert.deepEqual(X.select(rows,{period:'1800'}),[rows[0]]);
  assert.deepEqual(X.select(rows,{period:'1998'}),[]);
});

test('exclude candidates and keep zero groups, independent findings, sources and review dates separate',()=>{
  const examples=group([
    sample('unverified',{meta:{検証状態:'未検証候補',最終確認日:'2026-12-20'}}),
    sample('separate',{references:[{scope:'原著本文'},{scope:'原資料'}],history:[{date:'2024-02-28'},{date:'2024-02-29'}],
      evidence:{checks:[{relation:'独立した観測'},{relation:'独立した観測'}]}}),
    sample('related',{history:[{date:'2024-02-28'},{date:'2024-02-28'}],evidence:{checks:[{relation:'根拠の重なり'}]}}),
    sample('unknown',{references:[{scope:'要旨'},{scope:'書誌のみ'}],comparison:null})
  ]);
  const report=maturity(examples,{days:2});
  assert.equal(report.asOf,'2024-03-01');
  for(const [k,v] of Object.entries({articles:3,candidates:1,multipleSources:3,multipleBeyondAbstract:1,
    noneBeyondAbstract:1,oneBeyondAbstract:1,withHistory:2,multipleHistoryDates:1,histories:4,
    withRecentHistory:1,withEvidence:2,checks:3,withIndependentObservation:1,stale:0})) assert.equal(report.totals[k],v,k);
  assert.equal(report.categories[1].articles,0);
  assert.equal(report.periods.at(-1).articles,1);
  assert.equal(report.subjects.find(r=>r.name==='物理・化学').articles,3);
  assert.equal(report.subjects.find(r=>r.name==='天文・宇宙').periods[1],2);
  assert.equal(maturity(examples,{asOf:'2024-03-03',days:2}).totals.stale,3);
  assert.equal(maturity(examples,{asOf:'2024-02-29'}).totals.reviewedAfterAsOf,3);
  assert.equal(maturity(group([])).asOf,null);
  assert.throws(()=>maturity(examples,{asOf:'2023-02-29'}),/日付/);
  assert.throws(()=>maturity(examples,{days:0}),/日数/);
});

test('growth is cumulative, stable within a wave, and independent of mechanism assessments',()=>{
  const base=sample('base'),extra=sample('new');
  const pattern={kind:'既出の仕組み',prior:'base',note:'同じ問い。'};
  const comparison={...extra.comparison,topic:'比較対照'};
  const examples=group([sample('z',{intake,comparison}),base,sample('a',{intake,comparison,pattern}),
    sample('b',{intake:{wave:3,date:'2024-03-02'},pattern:{...pattern,kind:'新しい仕組み'}})]);
  const rows=maturity(examples).waves;
  assert.deepEqual(rows,maturity(group([...examples.cases].reverse())).waves);
  assert.deepEqual(rows.map(w=>w.subjectTopicCount),[2,4,4]);
  assert.deepEqual(rows.map(w=>w.categoryTypeCount),[1,1,1]);
  assert.equal(rows[1].assessed,1);
  assert.equal(rows[1].byKind['新しい仕組み'],0);
  assert.deepEqual(rows[1].newSubjectTopics[0].articles,['a','z']);
  assert.equal(rows[2].byKind['新しい仕組み'],1);
  assert.equal(rows[2].newSubjectTopics.length,0);
  assert(!JSON.stringify(rows).includes('A09'));
});

test('collection groups recorded waves in order, excluding the baseline and pooling only assessed articles',()=>{
  const pattern={kind:'新しい仕組み',prior:'base',note:'判断。'};
  const cases=[sample('base'),...[1,2,4,5,6,7].map(wave=>sample('w'+wave,{
    intake:{...intake,wave},pattern:wave===7?null:pattern})),sample('a',{intake,pattern:{...pattern,kind:'対照・検証'}})];
  const {collection}=maturity(group(cases));
  assert.deepEqual(collection,maturity(group([...cases].reverse())).collection);
  assert.deepEqual(collection.byKind,{'新しい仕組み':5,'既出の仕組み':0,'対照・検証':1});
  assert.equal(collection.groupSize,5);
  assert.deepEqual(collection.groups.map(r=>r.waves),[[1,2,4,5,6],[7]]);
  assert.deepEqual([collection,...collection.groups].map(r=>[r.articles,r.assessed,r.unassessed]),[[7,6,1],[6,6,0],[1,0,1]]);
  assert.deepEqual(maturity(group([sample('base')])).collection.groups,[]);
});

test('featured comparisons deep-link only when both judgments are available and escape editorial text',()=>{
  const pattern={kind:'新しい仕組み',prior:'base',note:'判断 <b>1</b>。'};
  const evidence={checks:[{relation:'問いの違い'}]};
  const cases=[sample('base',{evidence}),sample('next',{intake,pattern,evidence}),sample('missing',{intake})];
  const articles=cases.map(({slug,evidence})=>({slug,evidence,title:'「'+slug+'」<img>',status:'出典確認済み'}));
  const html=()=>maturityPage(maturity(group(cases)),{articles});
  const link='explore.html?view=evidence&amp;case=next&amp;pair=base#ex-output';
  assert(html().includes(link));
  assert.match(html(),/id="discoveries"/);
  assert.match(html(),/id="wave-1"/);
  assert.match(html(),/判断 &lt;b&gt;1&lt;\/b&gt;。/);
  assert.doesNotMatch(html(),/<img>|NaN|Infinity/);
  delete articles[0].evidence;
  assert(!html().includes(link));
  delete cases[1].pattern;
  assert.doesNotMatch(html(),/id="discoveries"|viewBox="0 0 0 1"|NaN|Infinity/);
  assert.match(html(),/未判定/);
});

test('the comparison must cite a related, previously confirmed case from an earlier intake',()=>{
  const fail=(...parts)=>{throw new Error(parts.join(' '));};
  const line='対照・検証｜base｜別の観測と照合。';
  const parse=text=>parsePattern({収録比較:text},fail);
  for(const s of ['不明｜base｜説明','対照・検証｜base｜','既出の仕組み｜/base｜<img>']) assert.throws(()=>parse(s),/収録比較/);
  const base=sample('base'),sections={'関連事件（Related Cases）':'- [既存](base.md)'};
  const row=sample('new',{intake,sections,pattern:parse(line)});
  checkIntakes([row,base],fail);
  for(const bad of [{...base,intake:{...intake,wave:1,candidate:null}},{...base,intake:{wave:2,date:intake.date}},
    {...base,meta:{検証状態:'未検証候補'}},{...base,slug:'missing'}])
    assert.throws(()=>checkIntakes([row,bad],fail),/収録比較/);
  for(const bad of [{...row,sections:{}},{...row,intake:null}])
    assert.throws(()=>checkIntakes([bad,base],fail),/収録比較/);
});

test('CLI agrees with the published counts, review queue and field/topic survey',async()=>{
  const archive=loadArchive(root),report=maturity(archive);
  const actual=await research(root,'maturity',['--as-of='+report.asOf,'--days=180']);
  assert.deepEqual(actual,report);
  assert.equal(report.waves.at(-1).subjectTopicCount,coverage(archive.cases,[]).coveredPairs);
  const rev=reviewQueue(archive.cases,{asOf:report.asOf}).counts;
  for(const key of ['withHistory','oneBeyondAbstract','stale']) assert.equal(report.totals[key],rev[key]);
  const notes=archive.cases.filter(c=>c.pattern),index=searchData(notes);
  for(const c of notes) assert(!index[c.slug].text.includes(c.meta['収録比較']));
  assert(!JSON.stringify(report).includes('"candidate":'));
  for(const args of [['--days=0'],['--as-of=2026-02-29'],['--stdin'],['abc']])
    await assert.rejects(research(root,'maturity',args));
});
