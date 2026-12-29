import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/archive.mjs';
import {coverage} from '../scripts/coverage.mjs';
import {searchData} from '../scripts/discovery.mjs';
import {parsePattern,checkIntakes} from '../scripts/intake.mjs';
import {firstPeriod,maturity} from '../scripts/maturity.mjs';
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
