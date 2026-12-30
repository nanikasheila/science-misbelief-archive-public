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
test('an open question has its own citations and can coexist with a supported result',()=>{
  const open={types:['後に支持','未決着']};
  const row='測り方と集計｜どの集団で差が残るか。[3][1]';
  const add=text=>original.replace('- 照合:', '- 争点: '+text+'\n- 照合:');
  const value=read(add(row),open);
  assert.deepEqual(value.issue,{kind:'測り方と集計',note:'どの集団で差が残るか。',sources:[3,1]});
  assert.deepEqual(value.assessment,read(original).assessment);
  assert.equal(value.path,'本人の転換');
  assert.throws(()=>read(add(row)),/争点は未決着/);
  for(const invalid of ['constructor｜何か。[1]','分類外｜何か。[1]','検出と再現｜[2]','検出と再現｜何か。',
    '検出と再現｜一部で成立する。[2]','検出と再現｜何か。[1][1]','検出と再現｜何か。[1][9]',
    '検出と再現｜何か。[4]',row+'\n- 争点: '+row]) assert.throws(()=>read(add(invalid),open),/争点/);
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
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC999.1/','https://pmc.ncbi.nlm.nih.gov/articles/PMC999.2/'],
    ['https://pmc.ncbi.nlm.nih.gov/articles/PMC999.1/','https://doi.org/10.1234/abc'],
    ['https://europepmc.org/article/MED/123','https://pubmed.ncbi.nlm.nih.gov/123/'],
    ['https://arxiv.org/abs/2301.01234v1','https://arxiv.org/pdf/2301.01234v2.pdf'],
    ['https://example.org/a#title','https://example.org/a?utm_source=z']
  ]) {
    assert.throws(()=>check(a,b),/example.*重複 \[1\]\[3\]/);
    check(a,b,'根拠の重なり');
  }
  check('https://doi.org/10.1234/abc','https://doi.org/10.1234/abcd');
});
test('intent is a cited finding about a particular act, with stricter sourcing for intentional misconduct',()=>{
  const type={types:['研究不正の認定']};
  const findings=['故意を認定｜図の差し替え。[2][3]','故意を認定｜図の転用。[2]','認定に至らず｜別の図。[1]'];
  const insert=rows=>original.split('\n').slice(1,-1).concat(rows.map(r=>'- 故意の扱い: '+r),original.split('\n').at(-1)).join('\n');
  const ok=insert(findings);
  const {findings:result}=read(ok,type);
  assert.deepEqual(result[0],{intent:'故意を認定',note:'図の差し替え。',sources:[2,3]});
  assert.equal(result.length,3);
  assert.equal(result[2].intent,'認定に至らず');
  assert.throws(()=>read(ok,{types:['未決着']}),/研究不正の認定/);
  for(const row of ['constructor｜図。[2]','故意｜図。[2]','資料では不明｜[2]','資料では不明｜説明。','資料では不明｜説明。[9]',
    '資料では不明｜説明。[4]','資料では不明｜図の転用。[3]',findings[0]]) {
    assert.throws(()=>read(insert([...findings,row]),type),/故意の扱い/);
  }
  for(const src of ['[3]','[1][3]']) {
    assert.throws(()=>read(insert(['故意を認定｜捏造。'+src]),type),/原資料か調査結果/);
  }
  assert.throws(()=>read(insert([findings[2]]),type),/行為の故意/);
});
