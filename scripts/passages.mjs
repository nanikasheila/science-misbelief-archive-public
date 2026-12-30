// A passage identifies a place in an article, not the extent to which
// the cited work supports the text. Never infer citations across paragraphs.
import {plain} from './archive.mjs';
import {citations,historyTitle} from './comparison.mjs';
import {stages,evidenceTitle} from './evidence.mjs';
import {publicationTitle} from './publications.mjs';
import {cloudSeries} from './clouds.mjs';
import {leadSeries} from './lead.mjs';
import {ephemeris} from './horizons.mjs';

export const sourceTitle='出典（Sources）';
const relatedTitle='関連事件（Related Cases）';
export const titleLabel=s=>s.replace(/（[A-Za-z ]+）$/, '');
const lines=s=>s.split('\n').length-1;

// Keep item boundaries identical in the reader, the downloads and the CLI.
// A wrapped line is part of the same paragraph or list item.
export function blocks(markdown,offset=0) {
  let cursor=0,line=1+offset;
  return markdown.trim().split(/\n\s*\n/).map(block=>{
    const start=markdown.indexOf(block,cursor);
    line+=lines(markdown.slice(cursor,start));
    cursor=start+block.length;
    const first=line;
    line+=lines(block);
    if(/^## /.test(block)) return {type:'heading',title:block.slice(3).trim(),line:first};
    if(/^(?:#|\||```)/.test(block)) throw new Error('Unsupported public Markdown block: '+block.slice(0,50));
    const type=/^- /.test(block)?'ul':/^\d+\. /.test(block)?'ol':/^> /.test(block)?'blockquote':'p';
    const parts=type==='ul'?block.split(/\n(?=- )/):type==='ol'?block.split(/\n(?=\d+\. )/):[block];
    let at=first;
    const items=parts.map(part=>{
      const item={line:at};
      at+=lines(part)+1;
      if(type==='ol') item.number=part.match(/^(\d+)\. /)[1];
      const text=type==='ol'?part.slice(item.number.length+2):type==='ul'?part.slice(2):
        type==='blockquote'?part.replace(/^> ?/gm,''):part;
      return {...item,text:text.replaceAll('\n',' ')};
    });
    return {type,items};
  });
}

// Use the original line numbers, including the header removed from c.body.
// Public HTML and downloads use anchors within one version of an article.
export function articleLayout(c) {
  const preface=s=>s.slice(0,s.search(/^## /m));
  const header=preface(c.text).split('\n');
  const rows=blocks(c.body,header.length-1-lines(preface(c.body)));
  const passages=[],sourceLines=new Map();
  const add=(anchor,kind,label,line,text,sources)=>{
    passages.push({anchor,kind,label,line,text,sources:[...new Set(sources)]});
  };
  const d=c.comparison,e=c.evidence;
  const sky=ephemeris(c);
  const observations=cloudSeries(c);
  const profile=leadSeries(c);
  let heading='',section=0,index=0,annotationsAdded=false;
  // The panels follow the overview, even when their input is elsewhere.
  function panels(){
    if(annotationsAdded) return;
    annotationsAdded=true;
    if(e) {
      const first=rows.findIndex(r=>r.title===evidenceTitle)+1;
      let line=rows[first].items[0].line+(e.path?1:0);
      for(const [key,label] of Object.entries(stages))
        add('evidence-'+key,'stage','判断の変化・'+label,line++,e[key].note,e[key].sources);
      if(e.issue) add('evidence-issue','issue','争点・'+e.issue.kind,line++,e.issue.note,e.issue.sources);
      e.findings?.forEach((r,i)=>add('finding-'+(i+1),'finding',r.intent,line++,r.note,r.sources));
      e.checks.forEach((r,i)=>add('check-'+(i+1),'check','照合・'+r.relation,line++,r.note,r.sources));
      e.differences?.forEach(r=>{
        for(const [part,label] of [['first','記載1'],['second','記載2'],['handling','記事での扱い']])
          add(r.anchor+'-'+part,'difference',r.title+'・'+label,line,r[part].note,r[part].sources);
        line++;
      });
      e.matrices?.forEach((r,i)=>add('matrix-'+(i+1),'matrix','判定表・'+r.title,line++,
        r.note+'（全'+r.total+r.unit+'）',r.sources));
      e.groupTables?.forEach((r,i)=>add('groups-'+(i+1),'groups','群別表・'+r.title,line++,
        r.note+'（全'+r.total+r.unit+'）',r.sources));
      e.selections?.forEach(r=>add(r.anchor,'selection','選定表・'+r.title,line++,
        r.stages.map(s=>s.name+' '+s.count+r.unit).join(' → ')+'。'+r.note,r.sources));
      e.measurements?.forEach(r=>add(r.anchor,'measurement','測定表・'+r.title,line++,
        [r.unit,r.benchmark&&r.benchmark.name+' '+r.benchmark.value,r.columns.join('／'),
          ...r.rows.map(s=>s.name+' '+s.values.map((v,j)=>v??s.notation?.[j]??'値なし').join('／')),r.note].filter(Boolean).join('。'),r.sources));
    }
    if(observations) add('windows','cloudSeries','雲と地震の時刻',null,'イタリア周辺の雲23期間と地震14件（2010〜2013年）',[observations.source]);
    if(profile) add('lead','leadSeries','深さと鉛濃度',null,'白鳳丸の11地点、185試料と論文表の照合',[profile.source,profile.table,profile.report]);
    if(sky) add('sky','ephemeris','天体暦で確かめる',null,sky.body+'の地心天体暦（'+sky.start+'〜'+sky.end+'）',[sky.source]);
    if(d) {
      const eventLine=header.findIndex(s=>s.startsWith('- 年表:'))+1;
      const placeLine=header.findIndex(s=>s.startsWith('- 関連地域:'))+1;
      d.events.forEach((r,i)=>add('event-'+(i+1),'event','年表・'+(r.year<0?'紀元前':'')+Math.abs(r.year)+'年',eventLine,r.label,r.sources));
      for(const r of d.places) add('place-'+r.code,'place','関連地域',placeLine,r.name,r.sources);
    }
  }
  for(const row of rows) {
    if(row.type==='heading'){
      heading=row.title;
      if(heading===evidenceTitle) continue;
      if(++section===2) panels();
      index=0;
      continue;
    }
    if(!heading||heading===evidenceTitle) continue;
    if(heading===publicationTitle) {
      const p=c.publications;
      if(!index++) add('publication-basis','publications','論文別の確認記録',row.items[0].line,p.checked+' 全'+p.items.length+'編',p.sources);
      continue;
    }
    for(const item of row.items) {
      if(heading===sourceTitle) {
        if(item.number) sourceLines.set(+item.number,item.line);
        const ids=citations(item.text);
        if(item.number&&ids.length) add('source-'+item.number,'sourceNote','出典 '+item.number+' の注記',
          item.line,plain(item.text.replace(/^〔[^〕]+〕/,'')),ids);
        continue;
      }
      const ids=citations(item.text);
      if(heading===relatedTitle&&!ids.length) continue;
      const history=heading===historyTitle;
      const kind=history?'history':heading===relatedTitle?'related':'body';
      index++;
      item.anchor=history?'review-'+index:'part-'+section+'-'+index;
      add(item.anchor,kind,titleLabel(heading),item.line,plain(item.text),ids);
    }
  }
  // The daily plot is generated from the cited query in the sources section.
  if(observations) passages.find(p=>p.kind==='cloudSeries').line=sourceLines.get(observations.source);
  if(profile) passages.find(p=>p.kind==='leadSeries').line=sourceLines.get(profile.source);
  if(sky) passages.find(p=>p.kind==='ephemeris').line=sourceLines.get(sky.source);
  return {rows,passages,sourceLines};
}

export function bySource(passages) {
  const index=new Map();
  for(const p of passages) for(const n of p.sources) {
    if(!index.has(n)) index.set(n,[]);
    index.get(n).push(p);
  }
  return index;
}
