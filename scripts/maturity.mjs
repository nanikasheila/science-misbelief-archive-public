import {validDate,topics,outcomes} from './comparison.mjs';
import {classify,subjectNames} from './presentation.mjs';
import {daysSince,readBeyondAbstract} from './review.mjs';
import {patternKinds} from './intake.mjs';
import {supportPaths} from './evidence.mjs';

// Use the same divisions as the 500-case survey. It is the first documented
// event in this article, not the date a belief first appeared in the world.
export const periods=[
  {code:'early',name:'1500年より前',until:1499},
  {code:'1500',name:'1500〜1799年',until:1799},
  {code:'1800',name:'1800〜1899年',until:1899},
  {code:'1900',name:'1900〜1999年',until:1999},
  {code:'2000',name:'2000年以降'},
  {code:'undated',name:'年の記録なし'}
];
export function firstPeriod(events) {
  const year=events?.[0]?.year;
  return year===undefined?'undated':periods.find(p=>p.until===undefined||year<=p.until).code;
}
const unique=list=>[...new Set(list)];
const count=(items,match)=>items.filter(match).length;
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const bySlug=(a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:0;

// Count each combination at most once, including within a single intake.
// Neither source counts nor metadata combinations assign an editorial label.
function growth(rows) {
  const groups=new Map([[0,[]]]);
  for(const row of rows) {
    if(!groups.has(row.wave)) groups.set(row.wave,[]);
    groups.get(row.wave).push(row);
  }
  const matched=new Set(),structures=new Set();
  function additions(items,key,seen) {
    const added=new Map();
    for(const row of items) for(const pair of key(row)) {
      const id=JSON.stringify(pair);
      if(seen.has(id)) continue;
      if(!added.has(id)) added.set(id,{pair,articles:[]});
      added.get(id).articles.push(row.slug);
    }
    for(const id of added.keys()) seen.add(id);
    return [...added.values()];
  }
  return [...groups].sort(([a],[b])=>a-b).map(([wave,items])=>{
    items.sort(bySlug);
    const pairs=additions(items,r=>r.topic?r.subjects.map(s=>[s,r.topic]):[],matched);
    const cross=additions(items,r=>r.categories.flatMap(c=>r.types.map(t=>[c,t])),structures);
    const base={wave,articles:items.length,subjectTopicCount:matched.size,categoryTypeCount:structures.size};
    if(!wave) return base;
    const comparisons=items.map(({slug,pattern})=>({slug,pattern}));
    const byKind=Object.fromEntries(patternKinds.map(k=>[k,count(items,r=>r.pattern?.kind===k)]));
    return {...base,date:items[0].date,newSubjectTopics:pairs,newCategoryTypes:cross,
      assessed:count(items,r=>r.pattern),byKind,comparisons};
  });
}

// A wave is one editorial intake, not one unit of time or a fixed sample size.
// Pool the article counts, never the per-wave percentages. Keep a short last group.
function collection(waves) {
  const batches=waves.slice(1),groupSize=5,groups=[];
  function tally(items) {
    const articles=sum(items,r=>r.articles),assessed=sum(items,r=>r.assessed);
    const byKind=Object.fromEntries(patternKinds.map(k=>[k,sum(items,r=>r.byKind[k])]));
    return {articles,assessed,unassessed:articles-assessed,byKind};
  }
  for(let start=0;start<batches.length;start+=groupSize) {
    const slice=batches.slice(start,start+groupSize);
    groups.push({waves:slice.map(r=>r.wave),...tally(slice)});
  }
  return {...tally(batches),groupSize,groups};
}

function metrics(rows) {
  return {
    articles:rows.length,
    multipleSources:count(rows,r=>r.sources>=2),
    multipleBeyondAbstract:count(rows,r=>r.beyond>=2),
    withEvidence:count(rows,r=>r.checks.length),
    withIndependentObservation:count(rows,r=>r.independent),
    withHistory:count(rows,r=>r.history.length),
    multipleHistoryDates:count(rows,r=>new Set(r.history.map(h=>h.date)).size>=2),
    stale:count(rows,r=>r.stale)
  };
}
export function maturity(archive,{asOf,days=180}={}) {
  const confirmed=archive.cases.filter(c=>c.meta['検証状態']==='出典確認済み');
  const latest=confirmed.map(c=>c.meta['最終確認日']).sort().at(-1)??null;
  if(asOf===undefined) asOf=latest;
  if(((asOf!==null||latest)&&!validDate(asOf))||!Number.isSafeInteger(days)||days<1)
    throw new Error('日付・日数を確認してください');
  const rows=confirmed.map(c=>{
    const events=c.comparison?.events??[],checks=c.evidence?.checks??[];
    const age=daysSince(c.meta['最終確認日'],asOf);
    return {
      slug:c.slug,categories:c.tags,subjects:classify(c.meta['分野']).subjects,
      types:c.comparison?.types??[],topic:c.comparison?.topic,period:firstPeriod(events),events,
      interval:c.comparison?.interval,places:c.comparison?.places??[],
      sources:c.references.length,beyond:readBeyondAbstract(c.references),
      checks,path:c.evidence?.path,independent:checks.some(x=>x.relation==='独立した観測'),
      history:c.history,stale:age>=days,future:age<0,
      wave:c.intake?.wave??0,date:c.intake?.date,pattern:c.pattern??null
    };
  });
  const by=(names,test)=>names.map(name=>({name,...metrics(rows.filter(row=>test(row,name)))}));
  const waves=growth(rows);
  const subjects=unique([...subjectNames,...rows.flatMap(r=>r.subjects)]).map(name=>{
    const items=rows.filter(r=>r.subjects.includes(name));
    return {name,...metrics(items),periods:periods.map(p=>count(items,r=>r.period===p.code))};
  });
  return {
    schemaVersion:1,asOf,days,latestReview:latest,
    totals:{...metrics(rows),candidates:archive.cases.length-rows.length,
      events:sum(rows,r=>r.events.length),intervals:count(rows,r=>r.interval),
      placed:count(rows,r=>r.places.length),regions:unique(rows.flatMap(r=>r.places.map(p=>p.code))).length,
      references:sum(rows,r=>r.sources),beyondAbstract:sum(rows,r=>r.beyond),
      noneBeyondAbstract:count(rows,r=>!r.beyond),oneBeyondAbstract:count(rows,r=>r.beyond===1),
      checks:sum(rows,r=>r.checks.length),histories:sum(rows,r=>r.history.length),
      reviewedAfterAsOf:count(rows,r=>r.future),
      withRecentHistory:count(rows,r=>r.history.some(h=>h.date<=asOf&&daysSince(h.date,asOf)<days))},
    categories:by(archive.categories.map(c=>c.name),(r,name)=>r.categories.includes(name)),
    subjects,
    periods:periods.map(({code,name})=>({code,name,...metrics(rows.filter(r=>r.period===code))})),
    types:by(Object.keys(outcomes),(r,name)=>r.types.includes(name)),
    supportPaths:by(Object.keys(supportPaths),(r,name)=>r.path===name),
    topics:by(topics,(r,name)=>r.topic===name),
    waves,collection:collection(waves)
  };
}
