// Daily geocentric observer tables. Exact queries only, shared by import,
// optional source checks, and the article build. No online build dependency.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';

export const skies=[
  {
    slug:'planet-retrograde',body:'Mars',name:'火星',target:499,start:'2024-09-01',end:'2025-06-30',
    quantities:'18,20,31',labels:'hEcl-Lon,hEcl-Lat,delta,deldot,ObsEcLon,ObsEcLat',
    fields:['ObsEcLon','hEcl-Lon'],header:'earth_apparent_lon_deg,sun_geometric_lon_deg',ranges:[[0,360],[0,360]]
  },{
    slug:'ptolemy-lunar-size',body:'Moon',name:'月',target:301,start:'2024-01-01',end:'2025-01-01',
    quantities:'13,20,10',labels:'Ang-diam,delta,deldot,Illu%',
    fields:['Ang-diam','delta','Illu%'],header:'diameter_arcsec,distance_au,illuminated_percent',ranges:[[1600,2200],[0.002,0.003],[0,100]]
  },{
    slug:'saturn-three-bodies',body:'Saturn',name:'土星',target:699,start:'1994-12-01',end:'1996-03-01',
    quantities:'14,17,13',labels:'ObsSub-LON,ObsSub-LAT,NP.ang,NP.dist,Ang-diam',
    fields:['ObsSub-LAT','Ang-diam'],header:'sub_observer_planetodetic_lat_deg,diameter_arcsec',ranges:[[-36,36],[12,24]]
  }
];
export function horizonQuery({target,start,end,quantities}) {
  const api='https://ssd.jpl.nasa.gov/api/horizons.api?format=json';
  const params={COMMAND:target,OBJ_DATA:'NO',MAKE_EPHEM:'YES',EPHEM_TYPE:'OBSERVER',CENTER:'500@399',
    START_TIME:start,STOP_TIME:end,STEP_SIZE:'1d',QUANTITIES:quantities,CSV_FORMAT:'YES',EXTRA_PREC:'YES'};
  return api+'&'+new URLSearchParams(Object.entries(params).map(([k,v])=>[k,"'"+v+"'"]));
}
export const skyByURL=new Map(skies.map(s=>[horizonQuery(s),s]));
export const skyFile=s=>'data/'+s.body.toLowerCase()+'.csv';
const bySlug=new Map(skies.map(s=>[s.slug,s]));
export function ephemeris(article) {
  const s=bySlug.get(article.slug);
  if(!s||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const query=horizonQuery(s);
  const ref=article.references.find(r=>r.urls.includes(query));
  if(!ref||ref.scope!=='原資料') throw Error(s.slug+': missing Horizons citation');
  return {body:s.name,start:s.start,end:s.end,days:count(s),timeUT:'00:00',center:'500@399',
    file:skyFile(s),columns:['date_ut',...s.header.split(',')],source:ref.number};
}
const day=86400000;
const dateAt=(sky,i)=>new Date(Date.parse(sky.start)+i*day).toISOString().slice(0,10);
const month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const count=s=>(Date.parse(s.end)-Date.parse(s.start))/day+1;

function requireField(test,sky,detail) {
  if (!test) throw Error(`${sky.slug}: unexpected Horizons ${detail}`);
}

// Validate the local excerpt separately. No free text, expressions, missing days
// or extra source columns can be published. Keep the original decimal places.
export function samples(sky,csv) {
  const [head,...rows]=csv.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
  requireField(head==='date_ut,'+sky.header&&rows.length===count(sky),sky,'CSV header or length');
  return rows.map((line,i)=>{
    const [date,...cells]=line.split(',');
    requireField(date===dateAt(sky,i)&&cells.length===sky.fields.length&&cells.every((v,j)=>{
      const [lo,hi]=sky.ranges[j];
      return /^-?\d{1,4}\.\d{1,16}$/.test(v)&&+v>=lo&&+v<=hi;
    }),sky,'row '+(i+1));
    return cells.map(Number);
  });
}

// Exclude the API request timestamp. Compare exactly the values used for the
// articles, and reject valid HTTP responses containing a different ephemeris.
export function extractTable(sky,response) {
  requireField(response?.signature?.source==='NASA/JPL Horizons API'&&response.signature.version==='1.2'&&
    !response.error&&typeof response.result==='string',sky,'response');
  const [preamble,start,body,end,after,...extra]=response.result.replace(/\r\n/g,'\n').split(/(\$\$(?:SOE|EOE))/);
  requireField(body&&after&&!extra.length&&start==='$$SOE'&&end==='$$EOE'&&
    preamble.includes(`Target body name: ${sky.body} (${sky.target})`)&&
    preamble.includes('Center body name: Earth (399)')&&preamble.includes('Center-site name: GEOCENTRIC')&&
    preamble.includes('Step-size       : 1440 minutes'),sky,'identity or cadence');
  if(sky.body==='Saturn') requireField(preamble.includes('60268.0, 60268.0, 54364.0 km'),sky,'radii');
  const header=preamble.trimEnd().split('\n').at(-2)?.replace(/\s/g,'');
  requireField(header==='Date__(UT)__HR:MN,,,'+sky.labels+',',sky,'columns');
  const indexes=sky.fields.map(f=>sky.labels.split(',').indexOf(f)+3);
  const data=body.trim().split('\n').map((line,i)=>{
    const cells=line.split(',').map(v=>v.trim());
    const date=dateAt(sky,i);
    const stamp=date.slice(0,5)+month[+date.slice(5,7)-1]+date.slice(7)+' 00:00';
    requireField(cells[0]===stamp&&!cells[1]&&!cells[2]&&cells.at(-1)===''&&
      cells.length===sky.labels.split(',').length+4,sky,'columns at '+date);
    return [date,...indexes.map(j=>cells[j])].join(',');
  });
  const csv=['date_ut,'+sky.header,...data,''].join('\n');
  samples(sky,csv);
  return csv;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const sky=skies.find(s=>s.body.toLowerCase()===process.argv[2]);
  if(!sky||!['--url','--stdin'].includes(process.argv[3])) throw Error('node scripts/horizons.mjs mars|moon|saturn --url|--stdin');
  process.stdout.write(process.argv[3]==='--url'?horizonQuery(sky)+'\n':extractTable(sky,JSON.parse(readFileSync(0,'utf8'))));
}
