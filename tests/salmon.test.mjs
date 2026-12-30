import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {salmonData,salmonIndex,salmonRecords,salmonSeries} from '../scripts/salmon.mjs';
import plot from '../site/salmon.js';

const raw=readFileSync(new URL('../site/salmon.csv',import.meta.url),'utf8').replaceAll('\r\n','\n');
const {rows}=salmonRecords(raw);
const article={slug:'salmon-upstream-pcbs',status:'出典確認済み',
  references:[{scope:'原資料',number:2,urls:['https://ndownloader.figshare.com/files/4141645']}]};

test('Table S4 row positions, composite counts and exclusion flag stay auditable',()=>{
  const info=salmonSeries(article);
  assert.equal(info.sourceRows-info.omittedSalmonAndEggs,rows.length);
  assert.deepEqual(rows.filter(r=>r.n==='').map(r=>r.key),['10-20','10-23']);
  assert.deepEqual(rows.filter(r=>r.excluded).map(r=>r.key),['9-37']);
  assert.equal(salmonRecords(raw.replaceAll('\n','\r\n')).csv,raw);
  assert.throws(()=>salmonRecords(raw.replace(',7,1,2290',',7,0,2290')),/outlier/);
  assert.throws(()=>salmonRecords(raw.replace('2007-10-08,,','2007-10-08,1,')),/composite/);
  assert.throws(()=>salmonRecords(raw.replace('2290','2291')),/transcription/);
});

test('equal weights for composites recover all six published group means',()=>{
  for(const [compound,a,b] of [['PCB','93.5','4.1'],['DDE','24.0','3.1'],['PBDE','8.5','1.0']]){
    const {yes,no}=plot.compare(rows,{compound});
    assert.deepEqual([yes.mean.toFixed(1),no.mean.toFixed(1)],[a,b]);
    assert.deepEqual([yes.n,no.n],[84,62]);
    for(const g of [yes,no]) assert.equal(g.counts.reduce((x,y)=>x+y,0),g.n);
  }
  const result=plot.compare(rows);
  assert.equal(result.yes.median,36.8);
  assert.equal(result.no.median,3.16);
  assert.deepEqual(result.yes.counts,[0,12,12,25,10,23,2]);
  assert.equal(plot.compare(rows,{include:'1'}).yes.mean.toFixed(2),'119.31');
  assert.equal(plot.compare(rows,{include:'1'}).yes.median,37);
});

test('basins, tributaries, units and sparse groups are preserved in shared comparisons',()=>{
  const s=plot.compare(rows,{area:'Superior',species:'Brook trout',compound:'PBDE',include:'1'});
  assert.equal(s.yes.n,5);
  assert.equal(s.no.n,9);
  assert.equal(s.optional,false);
  assert.equal(plot.url(s),'?area=Superior&species=Brook+trout&compound=PBDE#salmon');
  const r=plot.compare(rows,{area:'Root River',species:'White sucker',include:'1'});
  assert.equal(r.yes.mean,1229.5);
  assert.equal(r.no.mean,6.68);
  assert.match(plot.url(r),/include=1/);
  const single=plot.compare(rows,{area:'Elliott Creek'});
  assert.equal(single.yes.n,9);
  assert.equal(single.no.median,null);
  assert.equal(single.no.mean,null);
  assert.match(plot.metrics(single),/試料なし/);
  const empty=plot.compare(rows,{area:'Elliott Creek',species:'White sucker'});
  assert.equal(plot.chart(empty),'');
  assert.match(plot.metrics(empty),/この組み合わせの試料はありません/);
  assert.deepEqual(plot.compare(rows,{area:'constructor',species:'__proto__',compound:'<b>'}),plot.compare(rows));
  const values=[0.23,1,5,10,50,100,500].map(v=>({...rows[0],amount:[v*100]}));
  assert.deepEqual(plot.compare(values).yes.counts,[1,1,1,1,1,1,1]);
});

test('the plot requires the original citation and exposes all rows without scripts',()=>{
  const unchecked={...article,status:'未検証候補'};
  assert.equal(salmonData('',[unchecked]).files.size,0);
  assert.equal(salmonIndex([unchecked]),'');
  assert.throws(()=>salmonSeries({...article,references:[]}),/citation/);
  assert.throws(()=>salmonSeries({...article,references:[{...article.references[0],scope:'要旨'}]}),/citation/);
  const data=salmonData(resolve(import.meta.dirname,'..'),[article]);
  assert.equal(data.files.get('data/salmon.csv'),raw);
  const html=data.panels.get(article.slug);
  assert.equal((html.match(/<small>/g)||[]).length,147);
  assert.match(html,/href="#source-2"/);
  assert.match(html,/S9-37（外れ値）/);
  assert.match(salmonIndex([{...article,salmonSeries:salmonSeries(article)}]),/data\/salmon.csv/);
});
