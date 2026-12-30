import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {skies,horizonQuery,extractTable,samples,ephemeris} from '../scripts/horizons.mjs';
import skyTools from '../site/sky.js';
import {monitorReports,reportURL} from '../scripts/check-reports.mjs';

const local=sky=>readFileSync(new URL('../site/horizons/'+sky.body.toLowerCase()+'.csv',import.meta.url),'utf8');
function fixture(sky,csv=local(sky)) {
  const columns=sky.labels.split(',');
  const rows=csv.trim().split('\n').slice(1).map(line=>{
    const [iso,...fields]=line.split(',');
    const stamp=iso.slice(0,5)+'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(iso.slice(5,7))-1]+iso.slice(7)+' 00:00';
    return [stamp,' ',' ',...columns.map(c=>fields[sky.fields.indexOf(c)]??'1.0'),''].join(', ');
  });
  const result=['Request A','Target body name: '+sky.body+' ('+sky.target+')',
    'Center body name: Earth (399)','Center-site name: GEOCENTRIC','Step-size       : 1440 minutes',
    sky.body==='Saturn'?'60268.0, 60268.0, 54364.0 km':'',
    'Date__(UT)__HR:MN, , , '+columns.join(', ')+',','*******','$$SOE',...rows,'$$EOE','****'].join('\n');
  return {signature:{source:'NASA/JPL Horizons API',version:'1.2'},result};
}
test('only the three exact daily geocentric queries are eligible for monitoring',()=>{
  for(const sky of skies){
    const url=horizonQuery(sky);
    assert.equal(reportURL(url),url);
    for(const bad of [url+'&other=1',url+'#x',url.replace('399','301'),url.replace('1d','1m'),url.replace('https:','http:')])
      assert.equal(reportURL(bad),'');
    const csv=local(sky),f=fixture(sky);
    assert.equal(extractTable(sky,f),csv);
    assert.equal(extractTable(sky,{...f,result:f.result.replaceAll('\n','\r\n')}),csv);
    const rows=csv.split('\n');
    for(const bad of [csv.replace(rows[1],rows[2]),csv.replace(rows[1],''),csv.replace('date_ut','date'),
      ...['NaN','1e3','=1+2','-1800.0',''].map(v=>csv.replace(rows[1].split(',')[1],v))])
      assert.throws(()=>samples(sky,bad),/unexpected Horizons/);
    for(const [a,b] of [['00:00','12:00'],[sky.fields[0],'other'],['GEOCENTRIC','POINT'],['Earth (399)','Sun (10)'],
      [sky.body+' (','wrong ('],['1440','60'],['$$SOE',()=> '$$EOE'],['$$EOE',()=> '$$EOE\n$$SOE']])
      assert.throws(()=>extractTable(sky,{...f,result:f.result.replace(a,b)}),/unexpected Horizons/);
    assert.throws(()=>extractTable(sky,{...f,error:'no data'}),/unexpected Horizons/);
  }
});
test('a Horizons request timestamp does not count as a change to the published table',async()=>{
  const sky=skies[0],url=horizonQuery(sky),data=local(sky),f=fixture(sky);
  const run=(result,previous)=>monitorReports([{slug:sky.slug,references:[{number:4,urls:[url]}]}],
    {request:async()=>Response.json({...f,result}),previous});
  const baseline=await run(f.result);
  assert.equal(baseline.pages[0].sha256,createHash('sha256').update(data).digest('hex'));
  assert.equal((await run(f.result.replace('Request A','Request B'),baseline)).pages[0].changed,false);
  assert.equal((await run(f.result.replace('126.1710502','126.1720502'),baseline)).pages[0].changed,true);
  assert.equal((await run('Error. No data available',baseline)).pages[0].state,'unexpected-content');
});

test('sky metadata points to its exact source and every shared date resolves in UT',()=>{
  for(const s of skies){
    const a={slug:s.slug,status:'出典確認済み',references:[{scope:'原資料',urls:[horizonQuery(s)],number:5}]};
    const meta=ephemeris(a),rows=samples(s,local(s));
    assert.equal(meta.source,5);
    assert.equal(meta.days,rows.length);
    assert.deepEqual(meta.columns,local(s).split('\n')[0].split(','));
    assert.equal(ephemeris({...a,status:'未検証候補'}),undefined);
    assert.throws(()=>ephemeris({...a,references:[]}),/citation/);
    for(const i of rows.keys()){
      const iso=skyTools.iso(s.start,i);
      assert.equal(skyTools.index(s.start,rows.length,iso),i);
      const r=skyTools.reading(s.body,rows,i);
      assert(!/undefined|NaN|Infinity/.test(r.note));
    }
    for(const bad of ['2024-02-31','2025-02-29','2024-3-7','1995-05-22T02:00Z','',null,skyTools.iso(s.start,-1),skyTools.iso(s.end,1)])
      assert.equal(skyTools.index(s.start,rows.length,bad),-1);
  }
});
test('the three plotted series support the specific comparisons made in the articles',()=>{
  const [mars,moon,saturn]=skies;
  const values=s=>samples(s,local(s));
  const m=values(mars),l=values(moon),r=values(saturn);
  const turn=[];
  for(const [i,[,sun]] of m.entries()){
    if(i) assert(sun>m[i-1][1]);
    if(skyTools.reading('Mars',m,i).note.includes('折り返し')) turn.push(skyTools.iso(mars.start,i));
  }
  assert.deepEqual(turn,['2024-12-07','2025-02-24']);
  const picked=skyTools.index(mars.start,m.length,'2025-01-16');
  assert.match(skyTools.reading('Mars',m,picked).note,/逆行中/);
  const sizes=l.map(row=>row[0]),max=sizes.indexOf(Math.max(...sizes)),min=sizes.indexOf(Math.min(...sizes));
  assert.equal(skyTools.iso(moon.start,max),'2024-03-10');
  assert.equal(skyTools.iso(moon.start,min),'2024-10-03');
  assert.equal(skyTools.reading('Moon',l,min).ratio,1);
  assert.equal(skyTools.reading('Moon',l,max).ratio.toFixed(2),'1.14');
  assert(l[min][2]<1&&l[max][2]<1);
  const crossings=[];
  for(const [i,[lat]] of r.entries()){
    const {projection}=skyTools.reading('Saturn',r,i);
    assert.equal(Math.sign(lat),Math.sign(projection));
    assert(Math.abs(projection)<=Math.abs(Math.sin(lat*Math.PI/180)));
    if(i&&lat*r[i-1][0]<0) crossings.push(skyTools.iso(saturn.start,i));
  }
  assert.deepEqual(crossings,['1995-05-23','1995-08-11','1996-02-13']);
});
