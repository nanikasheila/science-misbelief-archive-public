import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {parseEvidence} from '../scripts/evidence.mjs';
import {measureData,measureIndex} from '../scripts/measure-panel.mjs';
import plot from '../site/measure.js';

const input='- 測定表: road｜A & B｜g/km｜基準=0.043｜機器A／機器B／機器C｜試験=0.022,0.016,-／コース1=0.614,0.344,0.048／コース2=0.989,0,0.070｜表1の平均。[1][2]';
const base=['- 当初: 結果。[1]','- 転機: 検証。[2]','- 現在: 評価。[2]','- 照合: 問いの違い｜二つの方法。[1][2]'];
function parse(line=input,scope='原資料'){
  return parseEvidence({types:[]},[{number:1,scope},{number:2,scope:'要旨'}],
    [...base,line].join('\n'),message=>{throw new Error(message);});
}
const [table]=parse().measurements;

test('measurements retain source precision and record missing observations explicitly',()=>{
  assert.equal(plot.format('157680.070'),'157,680.070');
  assert.equal(plot.format(null),'値なし');
  assert.equal(plot.compare(parse(input.replace('0.614','123456789123.999999999')).measurements[0]).peak,'123456789123.999999999');
  assert.equal(table.anchor,'measure-road');
  assert.deepEqual(table.sources,[1,2]);
  assert.deepEqual(table.rows[2].values,['0.989','0','0.070']);
  assert.equal(table.rows[0].values[2],null);
  const t=parse(input.replace('基準=0.043','なし')).measurements[0];
  assert.equal(t.benchmark,null);
  assert.equal(plot.compare(t,'1.0').query,'1.1');
  for(const invalid of ['要旨','機関解説','二次資料']) assert.throws(()=>parse(input,invalid),/測定表/);
  for(const [before,after] of [['road','road--id'],['road','測定'],['A & B','<a>'],['km','km／s'],
    ['基準=0.043','基準=0.0'],['基準=0.043','-'],['基準=','試験='],['機器C','機器B'],['機器C',''],
    ['機器C','機器C／機器D'],['コース2','コース1'],['0.070',''],['0.070','0.07,0'],['0.070','0.0000000001'],
    ['0.070','1e4'],['0.070','NaN'],['0.070','-0.3'],['0.070','=NOW()'],['0.070','<4'],
    ['0.344,0.048','0.344,-'],['0.022,0.016','-,-'],['0.989,0,0.070','-,-,-'],['[1][2]','[2][1]']]){
    let line=input.replace(before,after);
    if(before==='0.344,0.048') line=line.replace('0.070','-');
    assert.throws(()=>parse(line),/測定表/,line);
  }
  assert.throws(()=>parse(input+'\n'+input.replace('road','road2')),/重複/);
  assert.throws(()=>parse(input+'\n'+input.replace('A & B','別の表')),/重複/);
});

test('shared measurement links only select existing columns and references',()=>{
  const initial=plot.compare(table);
  assert.equal(initial.query,'1.0');
  assert.equal(initial.bars[1].ratio,'14.28倍');
  assert.equal(initial.max,0.989);
  const selected=plot.compare(table,'1.1');
  assert.equal(selected.bars[1].ratio,'27.91倍');
  assert.equal(selected.bars[2].width,100);
  assert.equal(selected.bars[1].width,initial.bars[1].width);
  for(const [query,expected] of [['2.3',/0では割れない/],['3.1',/記載がない/]]){
    const result=plot.compare(table,query);
    assert.match(result.warning,expected);
    assert(result.bars.every(b=>b.ratio==='—'));
  }
  for(const bad of [undefined,'','2.10','0.1','3.0.1','not an id','8.2','01.03','1.01','0.-1','2.1<script>'])
    assert.deepEqual(plot.compare(table,bad),initial);
  assert.equal(plot.ratio('0.009','1'),'0.01倍');
  assert.equal(plot.ratio('0.005','1'),'0.01倍');
  assert.equal(plot.ratio('0.004','1'),'0.01倍未満');
  assert.equal(plot.ratio('1','1.001'),'1倍未満');
  assert.equal(plot.ratio('1.003','1'),'1倍超');
  assert.equal(plot.ratio('1.10','1.1'),'1倍');
  assert.equal(plot.ratio('1.015','1'),'1.02倍');
  assert.equal(plot.ratio('0','1'),'0倍');
  assert.equal(plot.ratio('1','0.00'),'—');
  assert.equal(plot.ratio(null,'2'),'—');
});

test('multiple source tables share one set of assets and work without scripts',()=>{
  const root=resolve(import.meta.dirname,'..');
  const short=input.replace('road','long').replace('A & B','別の表').replace('／コース2=0.989,0,0.070','');
  const a={slug:'sample',title:'A&B',url:'cases/sample.html',evidence:parse(input+'\n'+short)};
  const b={slug:'other'};
  assert.equal(measureData(root,[b]).files.size,0);
  assert.equal(measureIndex([b]),'');
  const {files,panels}=measureData(root,[a,b]);
  assert.deepEqual([...files.keys()],['measure.js','measure.css']);
  assert.equal(panels.size,1);
  const page=panels.get('sample');
  assert.match(page,/A &amp; B/);
  assert.match(page,/id="measure-long"/);
  assert.match(page,/<td>0\.070<\/td>/);
  assert.match(page,/<td>値なし<\/td>/);
  assert.match(page,/href="#source-1"/);
  assert.match(page,/<th scope="row">機器C<\/th><td>値なし<\/td><td>0\.048<\/td>/);
  assert.match(measureIndex([a,b]),/href="cases\/sample.html#measure-road"/);
});
