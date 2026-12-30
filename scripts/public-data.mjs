// Only fields explicitly selected here are exported. No private working files.
import {outcomes,scopes,topics,intervals} from './comparison.mjs';
import {plotMetadata} from './article-plots.mjs';
import {regions} from './geography.mjs';
import {supportPaths,evidenceRelations,stages,intentFindings,issueKinds,differenceKinds} from './evidence.mjs';
import {readingPairs} from './reading-pairs.mjs';
import {classify} from './presentation.mjs';
import {plain} from './discovery.mjs';
import {articleLayout} from './passages.mjs';
import {rates} from './matrices.mjs';

export const csvFiles = {
  'articles.csv':'事例一覧', 'events.csv':'出典付き年表', 'sources.csv':'出典と確認範囲',
  'links.csv':'手動リンクと自動推薦', 'history.csv':'再評価履歴', 'places.csv':'関連地域の根拠',
  'publications.csv':'論文別の確認記録', 'evidence.csv':'判断の変化と出典の照合',
  'findings.csv':'研究不正と故意の扱い','issues.csv':'未決着の争点','passages.csv':'記述と出典番号の対応',
  'matrices.csv':'判定の内訳と分母','groups.csv':'群別の件数と多重比較の試算',
  'selections.csv':'調査対象を絞った各段階の件数','shares.csv':'調査の割合と分子・分母',
  'differences.csv':'資料の記載の違いと記事での扱い','measurements.csv':'条件別の測定値と比較値',
  'rates.csv':'2群の割合を比べる分子と分母'
};
export const exportNames=['archive.json',...Object.keys(csvFiles)].map(name=>'data/'+name);

function cell(value) {
  let text=String(value??'');
  // CSV quoting alone does not prevent spreadsheet formulas. Preserve numbers.
  if (typeof value==='string' && (/^[\t\r\n]/.test(text)||/^[\s\u200b]*[=+@-]/u.test(text.normalize('NFKC')))) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function csv(header,rows) {
  return '\uFEFF'+[header,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
const join=list=>(list??[]).join(' | ');
const ids=list=>list.join(' ');
const relatedNote=(article,slug)=>{
  const entries=article.sections['関連事件（Related Cases）'].split(/\n(?=- )/);
  const line=entries.find(s=>s.includes(']('+slug+'.md)'));
  return line ? plain(line.replace(/^- /,'').trim()) : '';
};
export function publicRecords(archive,network) {
  const articles=archive.cases.map(c=>{
    const node=network.get(c.slug);
    return {
      slug:c.slug,url:'cases/'+c.slug+'.html',title:c.title,status:c.meta['検証状態'],reviewed:c.meta['最終確認日'],
      era:c.meta['年代'],field:c.meta['分野'],subjects:classify(c.meta['分野']).subjects,
      kind:c.meta['事例区分']??null,categories:c.tags,aliases:c.aliases,
      summary:plain(c.sections['概要（Overview）']),
      comparison:c.comparison,history:c.history,references:c.references,
      passages:articleLayout(c).passages.map(({anchor,kind,label,text,sources})=>({anchor,kind,label,text,sources})),
      ...(c.evidence?{evidence:c.evidence}:{}),
      ...plotMetadata(c),
      ...(c.publications?{publications:c.publications}:{}),
      links:{
        editorial:node.outgoing.map(slug=>({slug,note:relatedNote(c,slug)})),
        incoming:node.incoming,automatic:node.suggestions
      }
    };
  });
  const confirmed=articles.filter(a=>a.status==='出典確認済み');
  const used=new Set(confirmed.flatMap(a=>a.comparison?.places.map(p=>p.code)??[]));
  return {
    schemaVersion:1,
    latestReview:articles.map(a=>a.reviewed).sort().at(-1),
    counts:{total:articles.length,confirmed:confirmed.length,candidates:articles.length-confirmed.length},
    definitions:{outcomes,scopes,topics,intervals,supportPaths,evidenceRelations,intentFindings,issueKinds,differenceKinds,stages,rates,categories:archive.categories,
      regions:[...regions.values()].filter(r=>used.has(r.code))},
    readingPairs:readingPairs(confirmed),articles
  };
}

export function exportData(data) {
  const a=data.articles;
  const files=new Map([['data/archive.json',JSON.stringify(data,null,2)+'\n']]);
  files.set('data/passages.csv',csv(['slug','status','anchor','kind','label','text','sourceNumbers'],
    a.flatMap(c=>c.passages.map(p=>[c.slug,c.status,p.anchor,p.kind,p.label,p.text,ids(p.sources)]))));
  files.set('data/articles.csv',csv(
    ['slug','url','title','status','reviewed','era','field','subjects','kind','categories','aliases','summary',
      'types','topic','focus','places','sourceCount','scopes','interval','fromEvent','toEvent','startYear','endYear','yearDifference'],
    a.map(item=>{
      const c=item.comparison, p=c?.interval;
      return [item.slug,item.url,item.title,item.status,item.reviewed,item.era,item.field,join(item.subjects),
        item.kind,join(item.categories),join(item.aliases),item.summary,join(c?.types),c?.topic,c?.focus,
        join(c?.places.map(t=>t.code)),item.references.length,join([...new Set(item.references.map(r=>r.scope))]),
        p?.label,p?.from,p?.to,p?.start,p?.end,p?.years];
    })));
  files.set('data/events.csv',csv(['slug','event','year','label','sourceNumbers'],
    a.flatMap(c=>c.comparison?.events.map((event,i)=>[c.slug,i+1,event.year,event.label,ids(event.sources)])??[])));
  files.set('data/places.csv',csv(['slug','code','name','sourceNumbers'],
    a.flatMap(c=>c.comparison?.places.map(p=>[c.slug,p.code,p.name,ids(p.sources)])??[])));
  files.set('data/sources.csv',csv(['slug','status','number','scope','description','urls'],
    a.flatMap(c=>c.references.map(r=>[c.slug,c.status,r.number,r.scope,plain(r.description),join(r.urls)]))));
  files.set('data/history.csv',csv(['slug','status','date','note','sourceNumbers'],
    a.flatMap(c=>c.history.map(r=>[c.slug,c.status,r.date,r.note,ids(r.sources)]))));
  files.set('data/evidence.csv',csv(['slug','path','stage','relation','note','sourceNumbers'],
    a.flatMap(({slug,evidence:e})=>e?[
      ...Object.entries(stages).map(([key,label])=>[slug,e.path,label,'',e[key].note,ids(e[key].sources)]),
      ...e.checks.map(row=>[slug,e.path,'照合',row.relation,row.note,ids(row.sources)])
    ]:[])));
  files.set('data/findings.csv',csv(['slug','intent','note','sourceNumbers'],
    a.flatMap(item=>item.evidence?.findings?.map(r=>[item.slug,r.intent,r.note,ids(r.sources)])??[])));
  files.set('data/differences.csv',csv(
    ['slug','anchor','kind','title','first','firstSources','second','secondSources','handling','handlingSources'],
    a.flatMap(item=>item.evidence?.differences?.map(r=>[item.slug,r.anchor,r.kind,r.title,
      r.first.note,ids(r.first.sources),r.second.note,ids(r.second.sources),r.handling.note,ids(r.handling.sources)])??[])));
  files.set('data/matrices.csv',csv(
    ['slug','anchor','title','unit','predictedYes','predictedNo','observedYes','observedNo','tp','fp','fn','tn','total','note','sourceNumbers'],
    a.flatMap(c=>c.evidence?.matrices?.map((r,i)=>[c.slug,'matrix-'+(i+1),r.title,r.unit,
      ...r.predicted,...r.observed,r.tp,r.fp,r.fn,r.tn,r.total,r.note,ids(r.sources)])??[])));
  files.set('data/groups.csv',csv(
    ['slug','anchor','title','unit','firstLabel','secondLabel','group','first','second','totalFirst','totalSecond',
      'tests','p','bonferroni','below05','correctedBelow05','note','sourceNumbers'],
    a.flatMap(c=>c.evidence?.groupTables?.flatMap((r,i)=>r.groups.map(g=>[c.slug,'groups-'+(i+1),r.title,r.unit,
      ...r.outcomes,g.name,g.first,g.second,r.first,r.second,r.groups.length,g.p,g.bonferroni,
      g.below05,g.correctedBelow05,r.note,ids(r.sources)]))??[])));
  files.set('data/rates.csv',csv(
    ['slug','anchor','title','outcome','unit','row','rowName','group','groupName','numerator','denominator','total','note','sourceNumbers'],
    a.flatMap(c=>c.evidence?.rateTables?.flatMap(t=>t.rows.flatMap((r,i)=>r.cells.map((v,j)=>
      [c.slug,t.anchor,t.title,t.outcome,t.unit,i+1,r.name,j+1,t.groups[j],v.numerator,v.denominator,t.total,t.note,ids(t.sources)])))??[])));
  files.set('data/measurements.csv',csv(
    ['slug','anchor','title','unit','row','rowLabel','column','columnLabel','value','reported',
      'benchmark','benchmarkValue','note','sourceNumbers','notation','rangeIssue'],
    a.flatMap(c=>c.evidence?.measurements?.flatMap(t=>t.rows.flatMap((r,i)=>r.values.map((v,j)=>
      [c.slug,t.anchor,t.title,t.unit,i+1,r.name,j+1,t.columns[j],v,v!==null,
        t.benchmark?.name,t.benchmark?.value,t.note,ids(t.sources),r.notation?.[j],t.rangeIssues?.[j]])))??[])));
  files.set('data/selections.csv',csv(
    ['slug','anchor','title','unit','stage','name','count','drop','note','sourceNumbers'],
    a.flatMap(c=>c.evidence?.selections?.flatMap(r=>r.stages.map((s,i)=>[c.slug,r.anchor,r.title,r.unit,
      i+1,s.name,s.count,s.drop,r.note,ids(r.sources)]))??[])));
  files.set('data/shares.csv',csv(
    ['slug','anchor','title','unit','share','name','outcome','base','excluded','numerator','denominator','ratio','note','sourceNumbers'],
    a.flatMap(c=>c.evidence?.selections?.flatMap(r=>r.shares.map((s,i)=>[c.slug,r.anchor,r.title,r.unit,
      i+1,s.name,s.outcome,s.base,s.excluded,s.numerator,s.denominator,s.numerator/s.denominator,r.note,ids(r.sources)]))??[])));
  files.set('data/issues.csv',csv(['slug','kind','assessment','assessmentSources','issue','issueSources'],
    a.filter(c=>c.evidence?.issue).map(({slug,evidence:{assessment,issue}})=>
      [slug,issue.kind,assessment.note,ids(assessment.sources),issue.note,ids(issue.sources)])));
  files.set('data/publications.csv',csv(
    ['slug','status','checked','sourceNumbers','number','year','journal','title','url','outcome','evidence','noticeUrl'],
    a.flatMap(c=>c.publications?.items.map(r=>[c.slug,c.status,c.publications.checked,ids(c.publications.sources),
      r.number,r.year,r.journal,r.title,r.url,r.outcome,r.evidence,r.noticeUrl])??[])));
  files.set('data/links.csv',csv(['from','to','kind','note'],
    a.flatMap(c=>[
      ...c.links.editorial.map(r=>[c.slug,r.slug,'editorial',r.note]),
      // Only one row per undirected suggestion. Reverse editorial links are derivable.
      ...c.links.automatic.filter(r=>c.slug<r.slug).map(r=>[c.slug,r.slug,'automatic',join(r.reasons)])
    ])));
  return files;
}
