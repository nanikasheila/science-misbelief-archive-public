import test from 'node:test';
import assert from 'node:assert/strict';
import {rates,fraction} from '../scripts/matrices.mjs';
import {matrixPanel,groupPanel,selectionPanel} from '../scripts/annotations.mjs';
import {shareText} from '../scripts/selections.mjs';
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

const group='- 群別表: A & B｜人｜あり／なし｜甲=3,0／乙=0,2／丙=0,1｜3,3｜表1の内訳。[1][2]';
const selection='- 選定表: homes｜A & B｜件｜届出=379／依頼=269／面接=167／適格=133｜回答=4/2-34／面接の割合=3/2／全体=4/1｜図1から。[1][2]';
test('nested counts retain the original units, exclusions, stages and source order',()=>{
  const evidence=parse([input,group,selection,selection.replace('homes','second').replace('A & B','別')].join('\n'));
  assert.equal(evidence.selections.length,2);
  const [r]=evidence.selections;
  assert.equal(r.anchor,'selection-homes');
  assert.deepEqual(r.sources,[1,2]);
  assert.deepEqual(r.stages.map(s=>s.drop),[null,110,102,34]);
  assert.deepEqual(r.shares.map(shareText),['56.6%','62.1%','35.1%']);
  assert.deepEqual(r.shares.map(s=>s.denominator),[235,269,379]);
  const html=selectionPanel({evidence});
  assert(html.includes('A &amp; B')&&html.includes('133 ÷ (269 − 34)')&&html.includes('133 ÷ 235'));
  assert(html.includes('href="#source-1"')&&html.includes('235件'));
  assert.equal(selectionPanel({}), '');
  const zero=parse(selection.replace('133','0').replace('4/2-34','4/2'));
  assert.equal(shareText(zero.selections[0].shares[0]),'0.0%');
  for(const [n,d,value] of [[1,16,'6.3%'],[5,5,'100.0%'],[1,100000,'0.1%未満'],[999999999998,999999999999,'99.9%超']])
    assert.equal(shareText({numerator:n,denominator:d}),value);
});
test('review full texts support their own documented literature selection, not other studies’ participant counts',()=>{
  const line='- 選定表: articles｜調査した論文｜件｜検索=3470／候補=564／採用=58｜候補から採用=3/2／全体から採用=3/1｜文献選定（図1）。著者による選別。[1]';
  const full='総説・論評本文';
  assert.equal(parse(line,full).selections[0].shares[1].denominator,3470);
  assert.throws(()=>parse(line,'要旨'),/選定表/);
  assert.throws(()=>parse(line.replace('件｜検索','人｜検索'),full),/選定表/);
  assert.throws(()=>parse(line.replace('（図1）','（）'),full),/選定表/);
  assert.throws(()=>parse(selection,full),/選定表/);
  assert.throws(()=>parse(input,full),/判定表/);
});
test('selection requires a count source, nested counts and identifiable exclusions',()=>{
  for(const [orig,sub] of [['homes','-bad'],['homes','x y'],['A & B',''],['件｜届出','%｜届出'],
    ['依頼=269','届出=269'],['適格=133','適格=0133'],['379','9'.repeat(13)],['=167','=-1'],
    ['269','999'],['167','16.7'],['4/2-34','4/2-33'],['4/2-34','4/2-110'],['4/2-34','4/2-0'],
    ['4/2-34','4/2-34+5'],['4/2-34','2/2'],['4/2-34','2/3'],['4/2-34','5/3'],['4/2-34','3/2'],
    ['全体=','回答='],['／面接の割合=3/2／全体=4/1',''],
    ['[1][2]','[2][1]'],['[1][2]','[1][1]'],['[1][2]',''],['[1][2]','[3]']]) {
    assert.throws(()=>parse(selection.replace(orig,sub)),/選定表/,orig+' → '+sub);
  }
  assert.throws(()=>parse(selection,'要旨'),/選定表/);
  assert.throws(()=>parse(selection+'\n'+selection.replace('homes','new')),/重複/);
  assert.throws(()=>parse(selection+'\n'+selection.replace('A & B','別')),/重複/);
  assert.throws(()=>parse(selection+'\n'+group),/選定表/);
  assert.throws(()=>parse(selection.replace('167','235').replace('133','201')),/選定表/);
});
test('exact tests include equally likely tables and use a separate correction for each outcome',()=>{
  const example=group.replace('A & B','術後').replace('3,0／乙=0,2／丙=0,1｜3,3','42,8／乙=56,0／丙=185,10／丁=185,23｜468,41');
  const evidence=parse([input.replace('A & B','観測'),group,example].join('\n'));
  const [a,b]=evidence.groupTables;
  assert.deepEqual(a.sources,[1,2]);
  assert.equal(a.groups[0].p,2/20);
  assert.equal(a.groups[0].bonferroni,6/20);
  assert.equal(a.groups[2].bonferroni,1);
  assert.equal(b.total,509);
  assert(Math.abs(b.groups[1].p-0.015454999236471723)<1e-14);
  assert(Math.abs(b.groups[0].bonferroni-4*0.04875837756710381)<1e-14);
  assert(b.groups[1].below05&&!b.groups[1].correctedBelow05);
  const panel=groupPanel({evidence});
  assert(panel.includes('A &amp; B')&&panel.includes('id="groups-2"')&&panel.includes('href="#source-2"'));
  assert.equal(groupPanel({evidence:{}}),'');
  const testFirst=(yes,no)=>parse(group.replace('3,0／乙=0,2／丙=0,1｜3,3',
    `${yes},0／乙=0,1／丙=0,${no-1}｜${yes},${no}`)).groupTables[0].groups[0];
  assert.equal(testFirst(1,19).p,0.05);
  assert(!testFirst(1,19).below05);
  assert(!testFirst(1,59).correctedBelow05);
  assert(testFirst(1,60).correctedBelow05);
  assert(testFirst(500,500).p>0);
});
test('group totals, labels, order and the source for the counts are checked',()=>{
  for(const [orig,sub] of [['3,3','3,4'],['3,3','6'],['乙','甲'],['あり','なし'],['人',''],
      ['甲=',''],['A & B','<b>'],['0,1｜3,3','0,0｜3,2'],['0,2','1.2,2'],
      ['／丙=0,1｜3,3','｜3,2'],['3,0／乙=0,2／丙=0,1｜3,3','1,0／乙=2,0／丙=1,0｜4,0'],
      ['3,0／乙=0,2／丙=0,1｜3,3','998,0／乙=0,2／丙=0,1｜998,3'],
      ['[1][2]','[2][1]'],['[1][2]',''],['[1][2]','[1][3]']])
    assert.throws(()=>parse(group.replace(orig,sub)),/群別表/);
  assert.throws(()=>parse(group,'要旨'),/群別表/);
  assert.throws(()=>parse(group+'\n'+group),/重複/);
  assert.throws(()=>parse(group+'\n'+input),/群別表/);
});
