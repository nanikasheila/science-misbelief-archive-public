// Each study owns its source checks, data files and panels. Register it once
// to connect the article, data page, JSON, asset allowlist and site checks.
import {cloudData,cloudIndex,cloudSeries} from './clouds.mjs';
import {leadData,leadIndex,leadSeries} from './lead.mjs';
import {skyData,skyIndex} from './sky-panel.mjs';
import {ephemeris} from './horizons.mjs';
import {focData,focIndex,focSeries} from './foc.mjs';
import {touchData,touchIndex,touchSeries} from './touch.mjs';
import {mercuryData,mercuryIndex,mercurySeries} from './mercury.mjs';
import {firasData,firasIndex,firasSeries} from './firas.mjs';
import {salmonData,salmonIndex,salmonSeries} from './salmon.mjs';
import {measureData,measureIndex} from './measure-panel.mjs';
import {ratesData,ratesIndex} from './rates-panel.mjs';

export const studies=[
  {name:'rates',anchor:'rates',label:'実数と割合',section:'rates',
   field:'rateTables',inEvidence:true,build:ratesData,index:ratesIndex},
  {name:'measure',anchor:'measurements',label:'条件別の測定値',section:'measurements',
   field:'measurements',inEvidence:true,build:measureData,index:measureIndex},
  {name:'clouds',anchor:'windows',label:'雲と地震の時刻',section:'clouds',
   field:'cloudSeries',series:cloudSeries,build:cloudData,index:cloudIndex,
   passage:()=> 'イタリア周辺の雲23期間と地震14件（2010〜2013年）'},
  {name:'lead',anchor:'lead',label:'深さと鉛濃度',section:'gi04',title:'白鳳丸の鉛濃度',
   field:'leadSeries',series:leadSeries,build:leadData,index:leadIndex,
   passage:()=> '白鳳丸の11地点、185試料と論文表の照合',sources:r=>[r.source,r.table,r.report]},
  {name:'sky',anchor:'sky',label:'天体暦で確かめる',section:'horizons',
   field:'ephemeris',series:ephemeris,build:skyData,index:skyIndex,
   passage:r=>r.body+'の地心天体暦（'+r.start+'〜'+r.end+'）'},
  {name:'foc',anchor:'foc',label:'星の光の集まり方',section:'foc',
   field:'focSeries',series:focSeries,build:focData,index:focIndex,
   passage:r=>'ハッブルの星像の中心からの距離と光の割合（表'+r.table+'、'+r.rows+'段階）'},
  {name:'touch',anchor:'touch',label:'手の位置と正答数',section:'touch',
   field:'touchSeries',series:touchSeries,build:touchData,index:touchIndex,
   passage:r=>r.participants+'人が見えない手の位置を当てた記録（延べ'+(r.rows*r.trialsPerRow)+'回）'},
  {name:'firas',anchor:'firas',label:'背景放射と黒体',section:'firas',
   field:'firasSeries',series:firasSeries,build:firasData,index:firasIndex,
   passage:r=>'COBEが観測した背景放射の'+r.rows+'点と'+r.temperatureK+' Kの黒体との差',
   sources:r=>[r.source,r.description,r.table]},
  {name:'mercury',anchor:'mercury',label:'魚の水銀濃度',section:'mercury',
   field:'mercurySeries',series:mercurySeries,build:mercuryData,index:mercuryIndex,
   passage:r=>'湖番号658の魚のメチル水銀と添加分（'+r.start+'〜'+r.end+'年）'},
  {name:'salmon',anchor:'salmon',label:'サケの遡上と濃度',section:'salmon',title:'遡上と残留汚染物質',
   field:'salmonSeries',series:salmonSeries,build:salmonData,index:salmonIndex,
   passage:r=>'五大湖でサケが来る川と来ない川の比較（川にすむ魚'+r.rows+'試料）'}
];

// Links in both directions. Cite each input used by the figure, including
// calibration notes. Table and figure numbers alone are not source numbers.
export function plotPassages(article){
  const records=plotMetadata(article);
  return studies.filter(s=>records[s.field]).map(s=>{
    const r=records[s.field];
    return {anchor:s.anchor,kind:s.field,label:s.label,text:s.passage(r),
      sources:s.sources?s.sources(r):[r.source]};
  });
}

export function plotMetadata(article){
  const metadata={};
  for(const {series,field,inEvidence} of studies){
    if(inEvidence) continue; // Already included in the source article's evidence.
    const record=series(article);
    if(record) metadata[field]=record;
  }
  return metadata;
}

export function plotIndex(articles){
  return studies.map(({index,section,label,title})=>({
    section,title:title??label,html:index(articles)
  })).filter(item=>item.html);
}

export function buildPlots(root,articles){
  const files=new Map(),panels=new Map();
  for(const {name,label,anchor,build} of studies){
    const data=build(root,articles);
    for(const [path,value] of data.files){
      if(files.has(path)) throw Error('Duplicate plot file '+path);
      files.set(path,value);
    }
    for(const [slug,html] of data.panels){
      if(!panels.has(slug)) panels.set(slug,[]);
      panels.get(slug).push({name,label,id:anchor,html});
    }
  }
  return {files,panels};
}
