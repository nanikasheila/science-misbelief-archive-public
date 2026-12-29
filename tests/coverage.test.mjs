import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {coverage} from '../scripts/coverage.mjs';
import {research} from '../scripts/research.mjs';
import {loadArchive,readInput} from '../scripts/archive.mjs';
import {pilotMarkdown} from '../scripts/pilot.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const sample={subject:'天文・宇宙',topic:'信号と背景',title:'測光と空の明るさ'};
const present={slug:'origin',title:'対象の同定',references:[],aliases:[],comparison:{topic:sample.topic},
  meta:{分野:'物理学、化学、心理学',検証状態:'出典確認済み'}};
const pending={...present,slug:'pending',comparison:null,meta:{分野:'天文学',検証状態:'未検証候補'}};
const stream=r=>({stream:Readable.from([JSON.stringify(r)])});

test('分野を重複させず比較し、未検証候補は重複調査にだけ含める',()=>{
  const result=coverage([present,pending],[sample,{...sample,decision:'新規候補'},
    {...sample,decision:'保留',subject:'環境・安全'},
    {...sample,decision:'既存記事の補強',subject:'AI・情報'},
    {...sample,subject:'物理・化学'},{...sample,subject:'心理・行動'},
    {...sample,title:pending.title,subject:'心理・行動'}]);
  assert.equal(result.confirmed,1);
  assert.equal(result.coveredPairs,2);
  assert.equal(result.count,7);
  assert.equal(result.candidates,5);
  assert.equal(result.uncoveredItems,2);
  assert.equal(result.uncoveredPairs,1);
  assert.deepEqual(result.uncovered,[{subject:sample.subject,topic:sample.topic,items:[1,2]}]);
  assert.deepEqual(result.items[1].similarItems,[1]);
  assert.deepEqual(result.items[4].current,['origin']);
  assert.deepEqual(result.items[5].current,['origin']);
  assert.ok(result.items[6].checkExisting.some(c=>c.slug==='pending'));
});

test('照合の誤集計につながる未知の項目や入力の不足を検出する',async()=>{
  for(const r of [{subject:'対象外'},{topic:'信号と背景 '},{decision:''}]) {
    assert.throws(()=>coverage([present],[{...sample,...r}]),/確認|指定/);
  }
  await assert.rejects(research(root,'gaps',[]),/stdin/);
  await assert.rejects(research(root,'gaps',['--stdin'],stream([])),/件/);
  await assert.rejects(research(root,'gaps',['--stdin'],stream({...sample,aliases:'略称'})),/配列/);
  const result=await research(root,'gaps',['--stdin'],stream(sample));
  assert.equal(result.count,1);
  assert.ok(result.items[0].current.includes('mars-canals'));
});

test('追加調査の出典と確認範囲、比較先、調査順を検証し、公開した記録と照合する',()=>{
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  const archive=loadArchive(root);
  const actual=pilotMarkdown(archive,records);
  const committed=readInput(root,'docs/collection-pilot.md');
  assert.ok(actual===committed,'node scripts/pilot.mjs > docs/collection-pilot.md で再生成してください');
  const row=records.find(r=>r.rank===1);
  for(const bad of [{scopes:[]},{scopes:row.urls.map(()=> '未定')},{closest:'unknown'},{rank:2},
    {urls:row.urls.map((_,i)=>'file:///'+i)},{subject:'未分類'}]) {
    assert.throws(()=>pilotMarkdown(archive,[{...row,...bad}]));
  }
  assert.throws(()=>pilotMarkdown(archive,[row,row]));
});
