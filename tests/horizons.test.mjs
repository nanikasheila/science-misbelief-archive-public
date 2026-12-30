import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {skies,horizonQuery,extractTable,samples} from '../scripts/horizons.mjs';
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
