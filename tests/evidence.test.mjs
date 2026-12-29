import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEvidence,checkEvidenceLinks} from '../scripts/evidence.mjs';
import {parseTable} from '../scripts/identifier-table.mjs';
import {sourceKey} from '../scripts/identity.mjs';

const refs=['原著本文','原資料','要旨','書誌のみ'].map((scope,i)=>({number:i+1,scope}));
const comparison={types:['後に支持','範囲・解釈の修正']};
const original=[
  '- 経緯: 本人の転換',
  '- 当初: 説を疑った。[2]',
  '- 転機: 異なる観測を比較した。[1][3]',
  '- 現在: 一部で成立する。[1]',
  '- 照合: 独立した観測｜異なる観測者と対象。[1][3]'
].join('\n');
const read=(text,c=comparison)=>parseEvidence(c,refs,text,message=>{throw new Error(message);});
test('stages retain citation order, and only later-supported cases specify a path',()=>{
  assert.equal(read(undefined),null);
  assert.throws(()=>read(original,null),/出典確認済み/);
  assert.deepEqual(read(original).turn,{note:'異なる観測を比較した。',sources:[1,3]});
  const without=original.slice(original.indexOf('\n')+1);
  assert.throws(()=>read(without),/経緯/);
  const open={types:['未決着']};
  assert.throws(()=>read(original,open),/当初/);
  assert.equal(Object.hasOwn(read(without,open),'path'),false);
  for(const path of ['constructor','__proto__','予定','']) assert.throws(()=>read(original.replace('本人の転換',path)),/経緯/);
});
test('every statement requires a non-bibliographic citation and one comparison needs two distinct sources',()=>{
  for(const fact of ['', '[1]', '引用なし', '説明。[0]', '説明。[04]', '説明。[1][1]', '説明。[4]',
    '説明。[1][9]', '説明。[3]後半', '未確認[X]。[1]', '<a>断定。[1]', '説明。[2](https://invalid/)']) {
    assert.throws(()=>read(original.replace('説を疑った。[2]',fact)),/当初/,fact);
  }
  assert.throws(()=>read(original.split('\n').slice(0,-1).join('\n')),/照合/);
  for(const pair of ['解説。[1]','解説。[1][1]','解説。[1][2][3]','解説。[1][4]','解説。[2][9]','[1][3]'])
    assert.throws(()=>read(original.replace('異なる観測者と対象。[1][3]',pair)),/照合/);
  assert.throws(()=>read(original.replace('独立した観測','toString')),/照合/);
  assert.throws(()=>read(original+'\n- 照合: 別の方法｜同じ組。[3][1]'),/組み合わせ/);
  assert.equal(read(original+'\n- 照合: 別の方法｜別の組。[2][1]').checks.length,2);
});
test('known shared works cannot be independent even under alternate identifiers, versions or tracking URLs',()=>{
  const table=parseTable('PMID\tPMCID\tDOI\n123\tPMC999\t10.1234/abc\n');
  function check(url1,url2,relation='独立した観測') {
    const evidence=read(original.replace('独立した観測',relation));
    const references=[{number:1,urls:[url1]},{number:3,urls:['https://example.org/extra',url2]}];
    checkEvidenceLinks([{slug:'example',evidence,references}],table,sourceKey);
  }
  for(const [a,b] of [
    ['https://doi.org/10.1234/AbC','https://europepmc.org/articles/PMC999?pdf=render'],
    ['https://pubmed.ncbi.nlm.nih.gov/123/','https://pmc.ncbi.nlm.nih.gov/articles/PMC999/'],
    ['https://europepmc.org/article/MED/123','https://pubmed.ncbi.nlm.nih.gov/123/'],
    ['https://arxiv.org/abs/2301.01234v1','https://arxiv.org/pdf/2301.01234v2.pdf'],
    ['https://example.org/a#title','https://example.org/a?utm_source=z']
  ]) {
    assert.throws(()=>check(a,b),/example.*重複 \[1\]\[3\]/);
    check(a,b,'根拠の重なり');
  }
  check('https://doi.org/10.1234/abc','https://doi.org/10.1234/abcd');
});
