import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseClouds,cloudSeries,cloudData} from '../scripts/clouds.mjs';
import tools from '../site/clouds.js';
const csv=readFileSync(new URL('../site/clouds.csv',import.meta.url),'utf8').replaceAll('\r\n','\n');
const data=parseClouds(csv);

test('A sequence in Table 1 can include two images. Keep both earthquakes on May 20.',()=>{
  assert.equal(data.clouds.length,23);
  assert.equal(data.quakes.length,14);
  const may=data.clouds[5];
  assert.equal(may.from,Date.parse('2012-05-05T21:00Z'));
  assert.equal(may.to,Date.parse('2012-05-06T06:00Z'));
  assert.deepEqual(data.quakes.slice(5,7),[
    {time:Date.parse('2012-05-20T02:03:52Z'),mag:6},
    {time:Date.parse('2012-05-20T13:18:02Z'),mag:5}
  ]);
  const article={slug:'earthquake-clouds-japan',status:'出典確認済み',references:[]};
  assert.throws(()=>cloudSeries(article),/citation/);
  const unchecked={...article,status:'未検証候補'};
  assert.equal(cloudSeries(unchecked),undefined);
  assert.equal(cloudData('',[unchecked]).files.size,0);
  for(const bad of [
    csv.replace('2011-06-08','2011-02-30'),
    csv.replace('08:00:00Z','01:00:00Z'),
    csv.replace('5.2,2,2','4.9,2,2'),
    csv.replace('5.5,2,1','5.5,2,2'),
    csv.replace('10.5194','10.5199'),
    csv.replace('cloud,','cloud,,'),
    csv.trim().split('\n').slice(0,-1).join('\n')
  ]) assert.throws(()=>parseClouds(bad),/cloud study/);
});

test('Count unique earthquakes, separate censored observation windows, merge overlapping time',()=>{
  for(const [days,mag,n,unique,hours,complete,positive,clipped] of [
    [1,5,14,1,547,23,1,0],[10,5,14,1,4132,22,0,1],
    [30,5,14,10,9392,22,6,1],[30,5.5,4,3,9392,22,2,0],
    [30,6,1,1,9392,22,2,0],[90,5,14,12,18782,15,13,8]
  ]) {
    const r=tools.count(data,days,mag);
    assert.deepEqual([r.selected.length,r.covered.size,r.duration/36e5,r.complete,r.positive,r.clipped],
      [n,unique,hours,complete,positive,clipped]);
  }
  assert.match(tools.view(data,30,5).summary,/26\.8%/);
  assert.equal(tools.count(data,30,5).rows.flatMap(r=>r.hits).length,13);
  // The end of 2013 is exclusive. The last observation is exactly three days before it.
  assert.equal(tools.count(data,3,5).complete,22);
});

test('Windows are open on the left and closed on the right, options use exact public values',()=>{
  const from=Date.UTC(2012,1,28),day=86400000;
  const r=tools.count({clouds:[{from}],quakes:[0,1,day,day+1].map(d=>({time:from+d,mag:5}))},1,5);
  assert.deepEqual([...r.covered],[from+1,from+day]);
  for(const d of ['-1','0','91',null,'5x','09','6.0']) assert.equal(tools.choices(d,'5').days,30);
  assert.deepEqual(tools.choices('90','5.5'),{days:90,mag:5.5});
  assert.deepEqual(tools.choices('1','6.0'),{days:1,mag:6});
  assert.deepEqual(tools.choices('81','5.5x'),{days:81,mag:5});
});
