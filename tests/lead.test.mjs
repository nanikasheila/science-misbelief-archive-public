import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {leadData,leadRecords,leadSeries} from '../scripts/lead.mjs';
import plot from '../site/lead.js';

const read=name=>readFileSync(new URL('../site/gi04/'+name,import.meta.url),'utf8').replaceAll('\r\n','\n');
const raw=read('Pb.csv'),overlap=read('overlap.csv');
const {rows,csv}=leadRecords(raw,overlap);
const item=id=>rows.find(r=>r.id===id);

test('Keep every source line and separate a duplicate, concentration flags and station metadata',()=>{
  const lines=csv.trim().split('\n');
  assert.equal(lines.length,187);
  assert.ok(lines.every(line=>line.split(',').length===15));
  assert.equal(rows.length,185);
  assert.equal(new Set(rows.map(r=>r.id)).size,185);
  assert.equal(item('ER1648').index,131);
  assert.equal(item('ER1648').repeatedAt,132);
  assert.match(lines[131],/^132,ER-11,ER1648,.*,131,,,,,0$/);
  assert.equal(lines.filter(l=>l.endsWith(',1')).length,175);
  assert.deepEqual(rows.filter(r=>r.reason==='quality').map(r=>r.id),['ER1367','ER1352','ER1887']);
  assert.deepEqual(rows.filter(r=>r.reason==='station').map(r=>r.id),['ER1072']);
  assert.equal(item('ER1072').flag,1);
  assert.equal(item('ER1072').station,'ER-10');
  assert.equal(item('ER1072').date,'off_schedule');
  assert.equal(item('ER1367').date,'reversed');
  assert.equal(item('ER0946').date,'off_schedule');
});

test('Compare only the shared station/depth labels and keep a gap of exactly 0.05',()=>{
  assert.equal(rows.filter(r=>r.amount).length,29);
  assert.deepEqual(rows.filter(r=>r.reason==='difference').map(r=>[r.id,r.gap]),[
    ['ER0473',1437],['ER1049',2483],['ER1047',937],['ER1045',380],['ER1669',736],['ER1667',321]
  ]);
  assert.match(csv,/ER0118,200,29\.4,1,.*,42,29\.35,0\.05,,1\n/);
  assert.equal(item('ER0033').amount,undefined);
  assert.equal(item('ER0033').depth,3653);
  assert.equal(item('ER0033').value,8.1);
  assert.match(plot.detail(item('ER1049')),/表1（44頁）は 66\.93。差は 24\.83/);
});

test('All 66 station, depth and inclusion combinations have usable points, a table and a fixed scale',()=>{
  assert.deepEqual(plot.choices('"','other','1'),{station:'ER-2',mode:'base',depth:6000});
  assert.equal(plot.stations.length,11);
  for(const [limit,counts] of [['6000',[175,182,185]],['200',[55,61,61]]]){
    for(const [i,mode] of ['base','source','all'].entries()){
      let n=0;
      for(const station of plot.stations){
        const result=plot.view(rows,plot.choices(station,mode,limit));
        const local=result.visible;
        assert.ok(local.length>0);
        assert.ok(local.every((r,j)=>r.depth<=+limit && r.station===station &&
          r.value>=0 && r.value<=90 && (!j||r.depth>=local[j-1].depth)));
        assert.equal(result.list.match(/<tr>/g).length,local.length);
        assert.equal(result.graph.match(/data-i=/g).length,local.length);
        assert.equal((result.graph.match(/data-pair=/g)||[]).length,local.filter(r=>r.gap>5).length);
        assert.doesNotMatch(result.graph,/undefined|NaN/);
        n+=local.length;
      }
      assert.equal(n,counts[i]);
    }
  }
});

test('Publishing a profile needs both unmodified inputs and all three checked citations',()=>{
  assert.throws(()=>leadRecords(raw.replace('ER1072','ER9999'),overlap),/changed GI04/);
  assert.throws(()=>leadRecords(raw,overlap.replace('66.93','42.10')),/changed GI04/);
  const article={slug:'ocean-lead-depth',status:'出典確認済み',references:[]};
  assert.throws(()=>leadSeries(article),/citation/);
  assert.equal(leadSeries({...article,slug:'another'}),undefined);
  const unchecked={...article,status:'未検証候補'};
  assert.equal(leadSeries(unchecked),undefined);
  assert.equal(leadData('',[unchecked]).files.size,0);
});
