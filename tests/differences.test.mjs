import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEvidence,differenceKinds} from '../scripts/evidence.mjs';
import {reviewQueue} from '../scripts/review.mjs';
import {differencePanel} from '../scripts/annotations.mjs';
import X from '../site/compare.js';

const refs=['原著本文','要旨','書誌のみ','原資料'].map((scope,i)=>({
  number:i+1,scope,urls:['https://example.org/'+i]
}));
const comparison={types:['範囲・解釈の修正']};
const pre=`- 当初: 発表した。[1]
- 転機: 測り直した。[4]
- 現在: 照合した。[1][4]
- 照合: 史料の照合｜同じ報告の概要と結果を照合。[1][2]
`;
const entry='- 記載差: sample｜人数と件数｜標本の数｜図で32件。[1]｜表で35件。[1]｜保留した。[1]';
const other='- 記載差: day｜日時と場所｜観測日｜要旨で1日。[2]｜記録は2日。[4]｜日を補わなかった。[2][4]';
const read=(lines,fail=assert.fail)=>parseEvidence(comparison,refs,pre+lines,fail);
const evidence=read(entry+'\n'+other);
const article={title:'例',slug:'sample',references:refs,evidence,comparison,
  meta:{検証状態:'出典確認済み',分野:'物理学',最終確認日:'2026-12-30'},history:[]};

test('A single work can supply contradictory numbers. Cite both locations and the handling separately.',()=>{
  const [r,s]=evidence.differences;
  assert.equal(r.anchor,'difference-sample');
  assert.deepEqual(r.first,{note:'図で32件。',sources:[1]});
  assert.deepEqual(r.second,{note:'表で35件。',sources:[1]});
  assert.deepEqual(s.handling.sources,[2,4]);
  const rendered=differencePanel(article);
  assert.equal(rendered.match(/href="#source-1"/g).length,3);
  assert.match(rendered,/id="difference-day-second"/);
  assert.equal(differencePanel({}), '');
  assert.match(differencePanel({evidence:read(entry.replace('表で','表&本文で'))}),/表&amp;本文/);
});

test('Reject ambiguous anchors, invented categories, missing sources, duplicate text, metadata and abstract-only pairs',()=>{
  for(const row of [
    entry.replace('sample','other-second'),entry.replace('sample','bad link'),entry.replace('sample','a'.repeat(49)),
    entry.replace('人数と件数','憶測'),entry.replace('標本の数',''),entry.replace('標本の数','<x>'),
    entry.replace('[1]',''),entry.replace('[1]','[1][1]'),entry.replace('[1]','[3]'),entry.replace('[1]','[5]'),
    entry.slice(0,-3),entry.replace('表で35件','図で32件'),entry.replaceAll('[1]','[2]'),entry+'｜追加',
    entry+'\n'+entry.replace('標本','人数'),entry+'\n'+entry.replace('sample','another')
  ]) {
    let message='';
    assert.equal(read(row,m=>{message=m;}),null,row);
    assert.match(message,/記載差/);
  }
});

test('Filtering counts distinct articles and retains both records in the same category',()=>{
  const row={...article,evidence:read(entry+'\n'+other.replace('日時と場所','人数と件数'))};
  const rows=[row,{slug:'none',evidence:{...evidence,differences:undefined}}];
  const filter=difference=>X.evidenceList(rows,rows,{difference},{supportPaths:{},evidenceRelations:{},differenceKinds});
  const result=filter('人数と件数');
  assert.deepEqual(result.differenceOptions,[['all',1],['人数と件数',1]]);
  assert.deepEqual(result.filtered,[row]);
  assert.deepEqual(filter('all').filtered,[row]);
  assert.deepEqual(filter('日時と場所').filtered,[]);
  assert.deepEqual(filter('invalid').filtered,rows);
  assert.match(X.searchIndex(rows).sample.text,/図で32件/);
});

test('Review distinguishes affected source numbers from paper numbers and does not mark unrelated rows',()=>{
  const cases=[article,{...article,slug:'other',evidence:undefined}];
  const report=(n,referenceKind)=>({referenceKind,pages:[{state:'retrieved',changed:true,textChanged:true,
    references:[{slug:article.slug,number:n}]}]});
  const run=(...reports)=>reviewQueue(cases,{asOf:'2026-12-30',differencesOnly:true,reports});
  const result=run(report(1),report(4,'paper'),report(1));
  assert.equal(result.counts.differenceArticles,1);
  assert.equal(result.counts.differenceRows,2);
  assert.equal(result.counts.alertedDifferences,1);
  assert.equal(result.queue.length,1);
  assert.deepEqual(result.queue[0].differences.map(d=>d.alertedSources),[[1],[]]);
  assert.deepEqual(result.queue[0].sources.map(r=>r.number),[1,2,4]);
  assert.equal(run(report(3)).counts.alertedDifferences,0);
  assert.equal(run(report(4,'paper')).counts.alertedDifferences,0);
  assert.equal(run().counts.alertedDifferences,0);
  const unchanged=report(1);
  unchanged.pages[0].changed=false;
  assert.equal(run(unchanged).counts.alertedDifferences,0);
  const expired=reviewQueue(cases,{asOf:'2027-12-31'});
  assert(expired.queue.find(c=>c.slug==='sample').reasons.includes('記載差を再照合'));
});
