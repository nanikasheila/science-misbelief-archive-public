import test from 'node:test';
import assert from 'node:assert/strict';
import {rates,fraction} from '../scripts/matrices.mjs';
import {matrixPanel} from '../scripts/annotations.mjs';
import {parseEvidence} from '../scripts/evidence.mjs';

const input='- 判定表: A & B｜件｜高／低｜該当／非該当｜10,4,2,15｜31｜図2の件数。[1]';
const notes=['- 当初: 結果。[1]','- 転機: 検証。[2]','- 現在: 評価。[2]',
  '- 照合: 問いの違い｜二つの方法。[1][2]'];
function parse(line=input,scope='原資料'){
  return parseEvidence({types:[]},[{number:1,scope},{number:2,scope:'要旨'}],
    [...notes,line].join('\n'),message=>{throw new Error(message);});
}
test('the denominator follows the question and both axes retain their original values',()=>{
  const evidence=parse(input+'\n'+input.replace('A & B','C'));
  assert.equal(evidence.matrices.length,2);
  const [row]=evidence.matrices;
  assert.deepEqual(row.predicted,['高','低']);
  assert.deepEqual(row.observed,['該当','非該当']);
  assert.deepEqual(row.sources,[1]);
  for(const [key,numerator,denominator] of [['ppv',10,14],['sensitivity',10,12],['fpr',4,19],
      ['fnr',2,12],['accuracy',25,31]]) assert.deepEqual(fraction(row,rates[key]),{numerator,denominator});
  const panel=matrixPanel({evidence});
  assert(panel.includes('A &amp; B')&&panel.includes('10 ÷ 14')&&panel.includes('25 ÷ 31'));
  assert(panel.includes('href="#source-1"')&&panel.includes('id="matrix-2" tabindex="-1"'));
  assert.equal(matrixPanel({evidence:{}}),'');
});
test('matrix input requires labelled counts, nonempty margins and source evidence',()=>{
  for(const [orig,sub] of [['｜31｜','｜32｜'],['10,4,2,15','10,4,2'],['高／低','高／高'],
    ['10,4,2,15','0,0,10,21'],['10,4,2,15','0,10,0,21'],['10,4','-1,15'],
    ['10,4','9.5,4.5'],['｜件｜','｜｜'],['該当／非該当','該当'],
    ['A & B','<b>'],['[1]',''],['[1]','[2]'],['[1]','[3]']])
    assert.throws(()=>parse(input.replace(orig,sub)),/判定表/);
  assert.throws(()=>parse(input,'要旨'),/判定表/);
  assert.throws(()=>parse(input+'\n'+input),/重複/);
  const perfect=parse(input.replace('10,4,2,15','10,0,0,21'));
  assert(matrixPanel({evidence:perfect}).includes('100%'));
});
