// Each study owns its source checks, data files and panels. Register it once
// to connect the article, data page, JSON, asset allowlist and site checks.
import {cloudData,cloudIndex,cloudSeries} from './clouds.mjs';
import {leadData,leadIndex,leadSeries} from './lead.mjs';
import {skyData,skyIndex} from './sky-panel.mjs';
import {ephemeris} from './horizons.mjs';
import {focData,focIndex,focSeries} from './foc.mjs';
import {touchData,touchIndex,touchSeries} from './touch.mjs';
import {mercuryData,mercuryIndex,mercurySeries} from './mercury.mjs';
import {salmonData,salmonIndex,salmonSeries} from './salmon.mjs';
import {measureData,measureIndex} from './measure-panel.mjs';

export const studies=[
  {name:'measure',anchor:'measurements',label:'条件別の測定値',section:'measurements',
   field:'measurements',inEvidence:true,build:measureData,index:measureIndex},
  {name:'clouds',anchor:'windows',label:'雲と地震の時刻',section:'clouds',
   field:'cloudSeries',series:cloudSeries,build:cloudData,index:cloudIndex},
  {name:'lead',anchor:'lead',label:'深さと鉛濃度',section:'gi04',title:'白鳳丸の鉛濃度',
   field:'leadSeries',series:leadSeries,build:leadData,index:leadIndex},
  {name:'sky',anchor:'sky',label:'天体暦で確かめる',section:'horizons',
   field:'ephemeris',series:ephemeris,build:skyData,index:skyIndex},
  {name:'foc',anchor:'foc',label:'星の光の集まり方',section:'foc',
   field:'focSeries',series:focSeries,build:focData,index:focIndex},
  {name:'touch',anchor:'touch',label:'手の位置と正答数',section:'touch',
   field:'touchSeries',series:touchSeries,build:touchData,index:touchIndex},
  {name:'mercury',anchor:'mercury',label:'魚の水銀濃度',section:'mercury',
   field:'mercurySeries',series:mercurySeries,build:mercuryData,index:mercuryIndex},
  {name:'salmon',anchor:'salmon',label:'サケの遡上と濃度',section:'salmon',title:'遡上と残留汚染物質',
   field:'salmonSeries',series:salmonSeries,build:salmonData,index:salmonIndex}
];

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
