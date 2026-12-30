import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {firasData,firasIndex,firasRecords,firasSeries,sourceURL} from '../scripts/firas.mjs';
import plot from '../site/firas.js';
import {plotPassages} from '../scripts/article-plots.mjs';

const raw=readFileSync(new URL('../site/firas.csv',import.meta.url),'utf8').replaceAll('\r\n','\n');
const {rows}=firasRecords(raw);
const article={slug:'cmb-sky-temperature',status:'出典確認済み',references:[
  {scope:'原著本文',number:7,urls:['https://arxiv.org/pdf/astro-ph/9605054']},
  {scope:'機関解説',number:8,urls:['https://lambda.gsfc.nasa.gov/product/cobe/firas_monopole_spect.html']},
  {scope:'原資料',number:9,urls:[sourceURL]}
]};

test('FIRAS v1 preserves the intensity precision and units, signed residuals and Galactic model',()=>{
  assert.equal(rows.length,43);
  assert.deepEqual(rows[2],{wave:3.18,intensity:293024,residual:15,error:25,galaxy:-1});
  assert.equal(firasRecords(raw.replaceAll('\n','\r\n')).csv,raw);
  assert.throws(()=>firasRecords(raw.replace('249.508','249.58')),/cell/);
  assert.throws(()=>firasRecords(raw.replace(',5,14,',',5,0,')),/cell/);
  assert.throws(()=>firasRecords(raw.replace('2.72,','2.27,')),/order/);
  assert.throws(()=>firasRecords(raw.replace('249.508','249.509')),/data changed/);
  assert.throws(()=>firasRecords(raw.trimEnd().split('\n').slice(0,43).join('\n')),/count/);
});

test('FIRAS compares residual magnitude and scaled deviations at distinct wavenumbers',()=>{
  assert.deepEqual(plot.highlights(rows),{peak:7,raw:42,sigma:21});
  const peak=plot.select(rows,'abc','no');
  assert.equal(peak.query,'wave=5.45&units=sigma');
  assert.equal(peak.frequency,'163.4 GHz');
  assert.equal(plot.amount(peak.r.intensity-peak.r.residual),'383.488');
  assert.equal(plot.select(rows,'11.80').z,58/23);
  assert.equal(plot.sign(plot.select(rows,'21.33').z,2),'−1.53');
  for(const [i,r] of rows.entries()){
    for(const mode of ['sigma','raw']){
      const s=plot.select(rows,r.wave.toFixed(2),mode);
      assert.equal(s.index,i);
      assert.equal(plot.nearest(rows,parseFloat(s.position)/100),i);
      assert.equal(s.normalized,mode==='sigma');
      assert.ok(r.residual-r.error>=-800&&r.residual+r.error<=400&&Math.abs(s.z)+1<=4);
      assert.ok(r.intensity>0&&r.intensity<=400000);
      const chart=plot.chart(rows,s,false);
      assert.equal(chart.match(/fr-interval/g).length,43);
      assert.equal(chart.match(/fr-picked/g).length,1);
      assert.doesNotMatch(chart,/NaN|Infinity/);
    }
  }
});

test('FIRAS plot requires the article, calibration and source table, with a static fallback',()=>{
  assert.equal(firasSeries({...article,status:'未検証'}),undefined);
  assert.equal(firasIndex([article]),'');
  for(const omit of article.references)
    assert.throws(()=>firasSeries({...article,references:article.references.filter(r=>r!==omit)}),/citation/);
  const info=firasSeries(article);
  assert.deepEqual([info.table,info.description,info.source],[7,8,9]);
  const [passage]=plotPassages(article);
  assert.equal(passage.anchor,'firas');
  assert.deepEqual(passage.sources,[9,8,7]);
  assert.deepEqual(plotPassages({...article,status:'未検証候補'}),[]);
  assert.match(firasIndex([{...article,firasSeries:info}]),/firas\.csv/);
  const {files,panels}=firasData(resolve('.'),[article]);
  assert.equal(files.get(info.file),raw);
  const h=panels.get(article.slug);
  assert.equal(h.match(/scope="row"/g).length,43);
  assert.equal(h.match(/fr-dot/g).length,86);
  for(const n of [7,8,9]) assert.ok(h.includes('href="#source-'+n+'"'));
});
