import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {focData,focRecords,focSeries,focIndex} from '../scripts/foc.mjs';
import {studies,plotMetadata,buildPlots,plotIndex,plotPassages} from '../scripts/article-plots.mjs';
import plot from '../site/foc.js';

const raw=readFileSync(new URL('../site/foc/table8.csv',import.meta.url),'utf8');
const {rows,csv}=focRecords(raw);
const article={slug:'hubble-mirror-tests',status:'出典確認済み',references:[
  {number:8,scope:'原資料',urls:['https://ntrs.nasa.gov/api/citations/19940032288/downloads/19940032288.pdf']}
]};

test('FOC table uses printed radii and reports two discrepancies, without silently changing them',()=>{
  const series=focSeries(article);
  assert.equal(rows.length,series.rows);
  assert.deepEqual(series.filters,plot.filters);
  assert.equal(series.filters.length,9);
  assert.equal(series.normalizationArcsec,1);
  assert.equal(series.source,8);
  const [head,...data]=csv.trimEnd().split('\r\n');
  assert.equal(data.length,24);
  assert.equal(head,series.columns.join(','));
  assert.equal(data[6],'137,0.095,0.578,0.657,0.739,0.768,0.832,0.809,0.830,0.831,0.807,0.095,0');
  assert.deepEqual(rows.filter(r=>r.differs).map(r=>[r.n,r.radius,r.computed]),[[1,0,'0.008'],[1085,260,'0.267']]);
  assert.deepEqual(rows.filter(r=>r.differs).map(r=>r.n),series.radiusDifferences);
  for(const [i,row] of rows.entries()){
    const fields=data[i].split(',');
    assert.equal(fields.length,series.columns.length);
    assert.equal(fields[1],plot.radius(row));
    assert.equal(fields.at(-2),(Math.sqrt(row.n/Math.PI)*series.arcsecPerPixel).toFixed(3));
    assert.equal(+fields.at(-1),Number(row.differs));
    for(const [j,f] of plot.filters.entries()){
      assert.equal(fields[j+2],(row[f]/1000).toFixed(3));
      assert(row[f]>0&&row[f]<1000);
    }
  }
  assert.equal(focRecords(raw.replaceAll('\n','\r\n')).csv,csv);
  assert.throws(()=>focRecords(raw.replace('0.260','0.267')),/Recheck/);
});

test('FOC picks tabulated rows only and identifies the first measured point to reach 80%',()=>{
  const state=plot.settings(rows);
  assert.equal(state.selected.n,137);
  assert.equal(state.left,'F550M');
  assert.equal(plot.threshold(rows,state.left).n,137);
  assert.equal(plot.threshold(rows,state.right).n,1457);
  assert.match(plot.summary(state),/22\.9 ポイント/);
  assert.match(plot.guide(rows,state),/0\.309 秒角/);
  assert.match(plot.summary(plot.settings(rows,'F550M','F486N',1)),/5\.4%/);
  assert.equal(plot.nearest(rows,-2),rows[0]);
  assert.equal(plot.nearest(rows,1.2),rows.at(-1));
  assert.equal(plot.nearest(rows,0.1/0.35),rows[6]);
  for(const row of rows){
    assert.equal(plot.nearest(rows,row.radius/350),row);
    assert.equal(plot.settings(rows,'F550M','F486N',String(row.n)).selected,row);
  }
  assert.equal(plot.settings(rows,'F550M','F550M',0).right,'F120M');
  assert.equal(plot.settings(rows,'F120M','F120M',0).right,'F550M');
  const untrusted=plot.settings(rows,'toString','<script>','__proto__');
  assert.deepEqual(untrusted,state);
  assert.equal(plot.url(untrusted),'?first=F550M&second=F120M&pixels=137#foc');
  assert.equal((plot.table(rows,state).match(/aria-current/g)??[]).length,1);
  assert(!plot.table(rows,state).includes('<script>'));
});

test('Plots require a confirmed case and the corresponding source to publish',()=>{
  const unverified={...article,status:'未検証候補'};
  for(const field of ['name','anchor','section','field'])
    assert.equal(new Set(studies.map(s=>s[field])).size,studies.length);
  assert.deepEqual(plotMetadata(article),{focSeries:focSeries(article)});
  assert.deepEqual(plotPassages(article)[0].sources,[focSeries(article).source]);
  for(const study of studies) if(!study.inEvidence) assert.equal(typeof study.passage,'function');
  assert.deepEqual(plotMetadata(unverified),{});
  assert.equal(focData('',[unverified]).files.size,0);
  assert.equal(focIndex([unverified]),'');
  assert.equal(buildPlots('',[]).files.size,0);
  assert.deepEqual(plotIndex([]),[]);
  assert.throws(()=>focSeries({...article,references:[]}),/citation/);
  assert.throws(()=>focSeries({...article,references:[{...article.references[0],scope:'要旨'}]}),/citation/);
});
