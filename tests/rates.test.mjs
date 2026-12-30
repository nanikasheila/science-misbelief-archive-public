import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEvidence} from '../scripts/evidence.mjs';
import {ratesData} from '../scripts/rates-panel.mjs';
import plot from '../site/rates.js';

const example='- 割合表: loss｜条件別の消失｜匹｜消失数｜黒／白｜1年目=31/101,162/706／2年目=6/34,145/774｜1615｜表2の年別の実数。[1][2]';
function parse(line=example){
  const e=parseEvidence({types:[]},[{number:1,scope:'原著本文'},{number:2,scope:'要旨'}],
    ['- 当初: 結果。[1]','- 転機: 検証。[2]','- 現在: 評価。[2]','- 照合: 問いの違い｜二つの方法。[1][2]',line].join('\n'),
    msg=>{throw Error(msg);});
  return e.rateTables[0];
}

test('group differences compare unrounded proportions, separately from raw counts',()=>{
  const t=parse(),a=plot.compare(t),b=plot.compare(t,'count');
  assert.equal(t.total,1615);
  assert.deepEqual(t.groups,['黒','白']);
  assert.deepEqual(a.rows.map(r=>r.flip),[true,false]);
  assert.deepEqual(b.rows.map(r=>r.flip),[true,false]);
  assert.equal(a.rows[0].comparison,'黒が7.75ポイント高い');
  assert.equal(b.rows[0].comparison,'白が131匹多い');
  assert.equal(a.rows[1].comparison,'白が1.09ポイント高い');
  assert.equal(b.rows[0].values[1].width,100);
  assert.deepEqual(plot.compare(t,'count<script>'),a);
  const body=ratesData(process.cwd(),[{slug:'two',evidence:{rateTables:[t]}}]).panels.get('two');
  assert.equal(body.split('実数と割合で逆転').length-1,1);
  assert.match(body,/31 \/ 101/);
  assert(body.includes('href="#source-2"'));
});

test('zeroes, exact ties, tiny differences and missing totals do not need pseudo-counts',()=>{
  const table=parse(example.replace('1615','なし')
    .replace('31/101,162/706','0/1,0/2').replace('6/34,145/774','1/3,3333/10000'));
  assert.equal(table.total,null);
  const {rows}=plot.compare(table);
  assert.equal(rows[0].comparison,'同じ割合');
  assert.equal(rows[1].comparison,'黒が0.01ポイント未満高い');
  assert(rows[1].flip);
  assert.equal(plot.percent({numerator:1,denominator:20000}),'0.01%');
  assert.equal(plot.percent({numerator:999999998,denominator:999999999}),'99.99%超');
  assert.equal(plot.percent({numerator:1,denominator:999999999}),'0.01%未満');
  table.rows[1].cells=[{numerator:0,denominator:3},{numerator:0,denominator:4}];
  assert(plot.compare(table,'count').rows.every(r=>r.values.every(v=>v.width===0)));
  const close=parse(example.replace('1615','なし')
    .replace('31/101,162/706','999999998/999999999,999999997/999999998'));
  assert.equal(plot.compare(close).rows[0].comparison,'黒が0.01ポイント未満高い');
});

test('no duplicate series, impossible counts or accidental denominators',()=>{
  for(const [pattern,bad] of [['黒／白','黒／黒'],['loss','Bad'],['1615','1614'],
      ['1年目','2年目'],['31/101','31/0'],['31/101','102/101'],['31/101','31.0/101'],
      ['31/101','031/101'],['31/101','-'],[',145/774',''],['[1][2]','[2]'],['[1][2]','']]){
    assert.throws(()=>parse(example.replace(pattern,bad)),/割合表/);
  }
  assert.throws(()=>parse(example+'\n'+example),/重複/);
});
