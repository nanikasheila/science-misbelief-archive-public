import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {coverage} from '../scripts/coverage.mjs';
import {research} from '../scripts/research.mjs';
import {loadArchive,readInput} from '../scripts/archive.mjs';
import {pilotMarkdown,priorityReview,pilotQueue,writePilotReports} from '../scripts/pilot.mjs';
import {parseIntake,checkIntakes} from '../scripts/intake.mjs';
import {searchData} from '../scripts/discovery.mjs';
import {classify,fieldGroups,subjectIndex} from '../scripts/presentation.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const sample={subject:'天文・宇宙',topic:'信号と背景',title:'測光と空の明るさ'};
const present={slug:'origin',title:'対象の同定',references:[],aliases:[],comparison:{topic:sample.topic},
  meta:{分野:'物理学、化学、心理学',検証状態:'出典確認済み'}};
const pending={...present,slug:'pending',comparison:null,meta:{分野:'天文学',検証状態:'未検証候補'}};
const stream=r=>({stream:Readable.from([JSON.stringify(r)])});

test('複合分野を横断して検索し、同じ分野は1件にまとめる',()=>{
  assert.deepEqual(classify('環境経済学、環境政策、行政評価').subjects,['環境・安全','経済・政策']);
  assert.deepEqual(classify('産業安全、港湾史、リスクコミュニケーション').subjects,
    ['環境・安全','考古・歴史','法科学・社会']);
  assert.deepEqual(classify('教育経済学').subjects,['経済・政策','法科学・社会']);
  assert.deepEqual(classify('生物統計、整形外科、医療情報').subjects,['科学史・方法論','医学・健康']);
  assert.deepEqual(classify('医学、医療情報学').subjects,['医学・健康','AI・情報']);
  assert.deepEqual(classify('AIDSと医療情報').subjects,['医学・健康']);
  assert.deepEqual(classify('生成AI、AI評価').subjects,['AI・情報']);
  assert.equal(classify('海洋学、自然史').subject,'生物・地球');
  assert.equal(classify('写真史、科学と社会').subject,'考古・歴史');
  assert.equal(classify('未知の分野').subject,'その他');
  assert.deepEqual(subjectIndex(' 生物統計，整形外科、医療情報'),{
    subjects:['科学史・方法論','医学・健康'],subjectTerms:['生物統計','整形外科']
  });
  assert.deepEqual(subjectIndex('環境経済学、行政評価').subjectTerms,['環境経済学','環境経済学']);
  assert.deepEqual(fieldGroups(' 経済学、,  未整理，未整理、'),[
    {term:'経済学',names:['経済・政策']},{term:'未整理',names:[]}
  ]);
});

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
  for(const command of ['gaps','collect']) {
    const empty=await research(root,command,['--stdin'],stream([]));
    assert.equal(empty.count,0);
    assert.deepEqual(empty.items,[]);
    await assert.rejects(research(root,command,['--stdin'],stream(Array(501).fill(sample))),/500/);
  }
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
  assert.ok(actual===committed,'node scripts/pilot.mjs --write で再生成してください');
  const row=records.find(r=>r.rank===1);
  for(const bad of [{scopes:[]},{scopes:row.urls.map(()=> '未定')},{closest:'unknown'},{rank:2},
    {urls:row.urls.map((_,i)=>'file:///'+i)},{subject:'未分類'}]) {
    assert.throws(()=>pilotMarkdown(archive,[{...row,...bad}]));
  }
  assert.throws(()=>pilotMarkdown(archive,[row,row]));
});

test('再調査の結果を候補IDで対応させ、執筆可能な候補だけを追加資料とともに照合できる',()=>{
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  const reviews=JSON.parse(readInput(root,'docs/priority-review.json'));
  const archive=loadArchive(root);
  const {markdown,ready,reviewed}=priorityReview(archive,records,reviews.toReversed());
  assert.ok(markdown===readInput(root,'docs/priority-review.md'),
    'node scripts/pilot.mjs --write で再生成してください');
  assert.deepEqual(reviewed.map(r=>r.id),reviews.filter(r=>r.decision==='執筆に進める').map(r=>r.id));
  const first=reviews.find(v=>v.id===reviewed[0].id);
  assert.deepEqual(reviewed[0].urls,[...first.initialUrls,...first.additional.map(a=>a.url)]);
  assert.equal(reviewed[0].urls.length,reviewed[0].scopes.length);
  const published=new Set(archive.cases.map(c=>c.intake?.candidate));
  assert.deepEqual(ready,reviewed.filter(r=>!published.has(r.id)));
  assert.equal(coverage(archive.cases,ready).candidates,ready.length);
});

test('調査一覧は両方の検証と出力先の確認が済むまで変更せず、変更分だけを書き込む',t=>{
  const dir=fs.mkdtempSync(path.join(tmpdir(),'pilot-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const docs=path.join(dir,'docs');
  fs.mkdirSync(docs);
  const archive=loadArchive(root);
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  const reviews=JSON.parse(readInput(root,'docs/priority-review.json'));
  const write=()=>writePilotReports(dir,archive,records,reviews);
  const one='docs/collection-pilot.md',two='docs/priority-review.md';
  fs.writeFileSync(path.join(dir,one),'保持');
  assert.throws(()=>writePilotReports(dir,archive,records,[]),/優先候補/);
  assert.equal(readInput(dir,one),'保持');
  fs.symlinkSync(path.join(dir,one),path.join(dir,two));
  assert.throws(write,/通常のファイル/);
  assert.equal(readInput(dir,one),'保持');
  fs.unlinkSync(path.join(dir,two));
  const rename=fs.renameSync;
  const failure=t.mock.method(fs,'renameSync',(source,target)=>{
    if(target===path.join(dir,two)) throw new Error('2件目の書き込み失敗');
    rename(source,target);
  });
  assert.throws(write,/2件目/);
  failure.mock.restore();
  assert.equal(readInput(dir,one),'保持');
  assert.equal(fs.existsSync(path.join(dir,two)),false);
  assert.deepEqual(write(),[one,two]);
  for(const file of [one,two]) assert.equal(readInput(dir,file),readInput(root,file));
  assert.deepEqual(write(),[]);
  fs.writeFileSync(path.join(dir,two),'更新前');
  assert.deepEqual(write(),[two]);
  assert.deepEqual(fs.readdirSync(docs).sort(),['collection-pilot.md','priority-review.md']);
});

test('候補の調査時点の判定と収録後の状態を分け、記事の改題や主題の重複で採否を決めない',()=>{
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  const reviews=JSON.parse(readInput(root,'docs/priority-review.json'));
  const archive=loadArchive(root);
  const doc=archive.cases.find(c=>c.intake?.candidate==='R01');
  assert(!searchData([doc])[doc.slug].text.includes(doc.meta['追加収録']));
  const q=pilotQueue(archive,records,reviews);
  assert(q.published.some(r=>r.id==='R01'&&r.slug===doc.slug));
  assert.equal(q.priority.total,reviews.length);
  assert.equal(q.priority.published,q.published.filter(c=>reviews.some(r=>r.id===c.id)).length);
  assert.equal(Object.values(q.counts).reduce((x,y)=>x+y),records.length);
  assert.equal(new Set(Object.keys(q.counts).flatMap(k=>q[k].map(r=>r.id))).size,records.length);
  const variant=candidate=>({...archive,cases:archive.cases.map(c=>c===doc?
    {...c,title:records.find(r=>r.id==='R01').title,intake:{...c.intake,candidate}}:c)});
  const unmatched=pilotQueue(variant(null),records,reviews);
  assert(unmatched.ready.some(r=>r.id==='R01'&&r.checkExisting.includes(doc.slug)));
  assert.equal(unmatched.priority.published,q.priority.published-1);
  assert(!unmatched.priority.items.some(r=>r.id==='R01'));
  assert.throws(()=>pilotQueue(variant('Z99'),records,reviews),/候補ID/);
});

test('優先候補の根拠は現在の記事から数え、一つの論点の独立性を記事全体に広げない',()=>{
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  const reviews=JSON.parse(readInput(root,'docs/priority-review.json'));
  const archive=loadArchive(root);
  const doc=archive.cases.find(c=>c.intake?.candidate==='R01');
  function changed(updates) {
    const cases=archive.cases.map(c=>c===doc?{...c,...updates}:c);
    return priorityReview({...archive,cases},records,reviews);
  }
  const {priority:a,markdown}=changed({references:[{scope:'要旨'},{scope:'書誌のみ'}],evidence:null});
  const before=a.items.find(c=>c.id==='R01');
  assert.equal(before.beyondAbstract,0);
  assert.deepEqual(before.relations,[]);
  assert(!markdown.includes(doc.slug+'.html#evidence'));
  const {priority:b}=changed({references:[{scope:'原著本文'},{scope:'原資料'}],
    evidence:{checks:[{relation:'独立した観測'},{relation:'独立した観測'},{relation:'根拠の重なり'}]}});
  assert.deepEqual(b.items.find(c=>c.id==='R01').relations,['独立した観測','根拠の重なり']);
  for(const key of ['multipleBeyondAbstract','withEvidence','withIndependentObservation'])
    assert.equal(b[key],a[key]+1);
});

test('収録回は任意。重複・日付の前後・未検証候補への誤記を検知する',()=>{
  const fail=(...args)=>{throw new Error(args.join(' '));};
  const parse=(value,verified=true)=>parseIntake({検証状態:verified?'出典確認済み':'未検証候補',追加収録:value},fail);
  assert.equal(parse(),null);
  const a={file:'a',intake:parse('1 2026-12-28 R02')};
  const b={file:'b',intake:parse('2 2026-12-29')};
  assert.deepEqual(a.intake,{wave:1,date:'2026-12-28',candidate:'R02'});
  assert.equal(b.intake.candidate,null);
  checkIntakes([b,a,{}],fail);
  for(const value of ['0 2026-12-29','1 2025-02-29','1 2026-12-29 r2','1 2026-12-29 R09 D04']) {
    assert.throws(()=>parse(value),/収録/);
  }
  assert.throws(()=>parse('2 2026-12-29',false),/収録/);
  for(const value of ['2 2026-12-29 R02','1 2026-12-29','2 2026-12-27']) {
    assert.throws(()=>checkIntakes([a,{file:'c',intake:parse(value)}],fail),/収録/);
  }
});

test('初回資料の順序変更、候補の欠落や重複、範囲外の出典番号、未引用の追加資料を拒む',()=>{
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  const archive=loadArchive(root);
  const reviews=JSON.parse(readInput(root,'docs/priority-review.json'));
  const [first,...rest]=reviews;
  const render=change=>priorityReview(archive,records,[{...first,...change},...rest]);
  assert.throws(()=>priorityReview(archive,records,rest),/件数/);
  assert.throws(()=>render({id:rest[0].id}),/判定/);
  assert.throws(()=>render({initialUrls:first.initialUrls.toReversed()}),/初回調査/);
  assert.throws(()=>render({decision:'公開済み'}),/判定/);
  assert.throws(()=>render({boundary:''}),/留保/);
  const added=first.additional[0];
  assert.throws(()=>render({additional:[{...added,url:first.initialUrls[0]}]}),/重複/);
  assert.throws(()=>render({additional:[{...added,scope:'不明'}]}),/確認範囲/);
  assert.throws(()=>render({additional:[{...added,url:'file:///tmp/doc'}]}),/調査先/);
  assert.throws(()=>render({additional:[...first.additional,{...added,url:'https://example.org/new'}]}),/未引用/);
  for(const references of [[],[0],[1,1],[1.5],['2'],[first.initialUrls.length+first.additional.length+1]]) {
    assert.throws(()=>render({findings:[{...first.findings[0],references}]}),/出典番号/);
  }
});
