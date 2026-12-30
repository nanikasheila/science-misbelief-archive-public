import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {mercuryData,mercuryIndex,mercuryRecords,mercurySeries} from '../scripts/mercury.mjs';
import plot from '../site/mercury.js';

const raw=readFileSync(new URL('../site/mercury.csv',import.meta.url),'utf8').replaceAll('\r\n','\n');
const {rows}=mercuryRecords(raw);
const article={slug:'lake-658-mercury',status:'出典確認済み',references:[
  {scope:'原著本文',number:3,urls:['https://static-content.springer.com/esm/art%3A10.1038%2Fs41586-021-04222-7/MediaObjects/41586_2021_4222_MOESM4_ESM.xlsx']}
]};

test('Figure 2 retains reported zeros, the missing perch year, species order and concentration sums',()=>{
  const info=mercurySeries(article);
  assert.equal(rows.length,info.rows);
  assert.equal(rows.filter(r=>r.spike===0).length,2);
  assert.deepEqual(rows.filter(r=>r.sum===null),[{fish:'perch',year:2009,ambient:null,spike:null,sum:null}]);
  assert.equal(mercuryRecords(raw.replaceAll('\n','\r\n')).csv,raw);
  assert.throws(()=>mercuryRecords(raw.replace('pike,2007','perch,2007')),/order/);
  assert.throws(()=>mercuryRecords(raw.replace('2009,,,','2009,0.0000,0.0000,0.0000')),/blank/);
  assert.throws(()=>mercuryRecords(raw.replace('254.6498','254.6497')),/sum/);
  assert.throws(()=>mercuryRecords(raw.replace('254.6498','254.6497').replace('870.1735','870.1734')),/transcription/);
});

test('year comparisons distinguish changes in lake additions from changes in their sum with ambient mercury',()=>{
  for(const [key,spike,sum] of [['pike','-76.0','-14.9'],['perch','-87.6','-19.1'],['whitefish','-38.0','6.7']]){
    const state=plot.compare(rows,key);
    assert.equal(state.spike.toFixed(1),spike);
    assert.equal(state.sum.toFixed(1),sum);
    for(let i=2001;i<2015;i++) for(let j=i+1;j<=2015;j++){
      const s=plot.compare(rows,key,String(i),String(j));
      assert.equal(s.first.year,i);assert.equal(s.last.year,j);
      const missing=key==='perch'&&(i===2009||j===2009);
      assert.equal(s.sum===null,missing);
      assert.equal(s.spike===null,missing||key!=='perch'&&i===2001);
      assert.doesNotMatch(plot.metrics(s)+plot.chart(s),/NaN|Infinity|undefined/);
      const q=new URL(plot.url(s),'https://example.org/').searchParams;
      assert.deepEqual(plot.compare(rows,q.get('fish'),q.get('start'),q.get('end')),s);
    }
  }
  for(const [f,a,b] of [['__proto__',2011,2008],['<svg>',2004,2004],['x','1e3','2010']])
    assert.deepEqual(plot.compare(rows,f,a,b),plot.compare(rows));
});

test('mercury plot only accompanies its verified source, with all 45 rows readable without JavaScript',()=>{
  const unchecked={...article,status:'未検証候補'};
  assert.equal(mercuryData('',[unchecked]).files.size,0);
  assert.equal(mercuryIndex([unchecked]),'');
  assert.throws(()=>mercurySeries({...article,references:[]}),/citation/);
  assert.throws(()=>mercurySeries({...article,references:[{...article.references[0],scope:'要旨'}]}),/citation/);
  const data=mercuryData(resolve(import.meta.dirname,'..'),[article]);
  assert.equal(data.files.get('data/mercury.csv'),raw);
  const html=data.panels.get(article.slug);
  assert.equal(html.match(/<tr data-year=/g).length,45);
  assert.match(html,/href="#source-3"/);
  assert.match(html,/−76.0%/);
  assert.match(mercuryIndex([{...article,mercurySeries:mercurySeries(article)}]),/data\/mercury.csv/);
});
