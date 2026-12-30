import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {touchData,touchIndex,touchRecords,touchSeries} from '../scripts/touch.mjs';
import plot from '../site/touch.js';

const raw=readFileSync(new URL('../site/touch.csv',import.meta.url),'utf8').replaceAll('\r\n','\n');
const {rows,csv}=touchRecords(raw);
const article={slug:'therapeutic-touch',status:'出典確認済み',references:[
  {scope:'原資料',number:5,urls:['https://quackwatch.org/related/ttdata/']}
]};

test('hand-position records reproduce both published margins, treating a row as ten trials',()=>{
  const info=touchSeries(article);
  const blocks=info.margins;
  assert.deepEqual(blocks.map(b=>[b.rows,b.correct]),[[15,70],[13,53]]);
  assert.deepEqual([info.rows,info.participants,info.tableCorrect,info.narrativeCorrect],[28,21,123,122]);
  assert.equal(rows.flatMap(r=>r.marks).length,280);
  assert.equal(rows.flatMap(r=>r.marks).reduce((a,b)=>a+b),info.tableCorrect);
  assert.equal(csv,raw.replaceAll('\n','\r\n'));
  assert.equal(touchRecords(csv).csv,csv);
  assert.deepEqual(plot.measure(rows).counts,[0,1,1,8,5,7,2,3,1,0,0]);
  assert.deepEqual(rows.filter(r=>r.correct>=8).map(r=>[r.phase,r.label]),[['initial','RN 5']]);
});

test('check marks, row sums, individual trial totals and order independently',()=>{
  assert.throws(()=>touchRecords(raw.replace('CMT 1,0','CMT 1,1')),/row total/);
  assert.throws(()=>touchRecords(raw.replace('CMT 1,0,1','CMT 1,1,0')),/column totals/);
  const lines=raw.split('\n');
  [lines[1],lines[2]]=[lines[2],lines[1]];
  assert.throws(()=>touchRecords(lines.join('\n')),/transcription/);
  assert.throws(()=>touchRecords(raw.replace('CMT 1','<script>')),/Invalid/);
  assert.throws(()=>touchRecords(raw.replace('trial_2','trial_1')),/header/);
});

test('every cutoff counts the same rows as direct filtering and fair binary sequences as enumeration',()=>{
  const outcomes=Array.from({length:1024},(_,i)=>i.toString(2).split('1').length-1);
  for(const phase of ['all','initial','followup']){
    for(let k=0;k<=10;k++){
      const state=plot.measure(rows,phase,String(k));
      assert.equal(state.n,phase==='all'?28:phase==='initial'?15:13);
      assert.equal(state.matches,rows.filter(r=>(phase==='all'||r.phase===phase)&&r.correct>=k).length);
      assert.equal(state.possible,outcomes.filter(n=>n>=k).length);
      assert.equal((plot.bars(state).match(/is-in/g)??[]).length,11-k);
      const query=new URL(plot.url(state),'https://example.org/').searchParams;
      assert.deepEqual(plot.measure(rows,query.get('phase'),query.get('minimum')),state);
    }
  }
  assert.equal(plot.measure(rows).possible,56);
  assert.match(plot.result(plot.measure(rows)),/平均 1\.53 行/);
  assert.deepEqual(plot.measure(rows,'__proto__','-1'),plot.measure(rows));
  assert.deepEqual(plot.measure(rows,'<script>',''),plot.measure(rows));
});

test('only a checked article that still cites the actual tables may publish this comparison',()=>{
  const unchecked={...article,status:'未検証候補'};
  assert.equal(touchData('',[unchecked]).files.size,0);
  assert.equal(touchIndex([unchecked]),'');
  assert.throws(()=>touchSeries({...article,references:[]}),/citation/);
  assert.throws(()=>touchSeries({...article,references:[{...article.references[0],scope:'要旨'}]}),/citation/);
  const data=touchData(resolve(import.meta.dirname,'..'),[article]);
  assert.equal(data.files.get('data/touch.csv'),csv);
  const html=data.panels.get(article.slug);
  assert.equal(html.match(/class="touch-ok"/g).length,123);
  assert.equal(html.match(/<td>–<\/td>/g).length,157);
  assert.match(html,/123 \/ 280/);
  assert.match(html,/href="#source-5"/);
});
