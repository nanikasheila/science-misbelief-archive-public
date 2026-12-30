import {validDate,outcomes} from './comparison.mjs';
import {supportPaths} from './evidence.mjs';
import X from '../site/compare.js';
import {classify} from './presentation.mjs';
import {sourceKey,recordKeys} from './identity.mjs';
import {noticeKinds} from './publications.mjs';
import {checkNotice,noteIndex} from './notice-notes.mjs';

function counts(list) {
  const values=new Map();
  for(const key of list) values.set(key,(values.get(key)??0)+1);
  return Object.fromEntries([...values].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0],'ja')));
}
const dayMs=86400000;
const weak=new Set(['書誌のみ','要旨']);
export const readBeyondAbstract=refs=>refs.filter(r=>r.scope&&!weak.has(r.scope)).length;
export const daysSince=(date,asOf)=>Math.floor((Date.parse(asOf)-Date.parse(date))/dayMs);
const sameText='公開資料に変化（抽出テキストに差なし）';
const sameTrial='臨床試験の登録情報に変化（計画・結果・文書情報に差なし）';

// A citation may be the notice for several papers in the article's separate
// table. Require the current URLs and the reciprocal records from --papers.
// Never infer identity from a shared title, journal, date, or row number.
function matchPublicationNotices(cases,reports) {
  const paperChecks=reports.filter(r=>r?.referenceKind==='paper');
  if(paperChecks.length!==1||paperChecks[0].errors?.length) return ()=>null;
  const articles=new Map(cases.filter(c=>c.publications).map(c=>[c.slug,c]));
  const checked=new Map();
  for(const row of paperChecks[0].alerts??[]) {
    const paper=articles.get(row.slug)?.publications.items[row.number-1];
    if(!paper?.noticeUrl||!Array.isArray(row.identifiers)||!Array.isArray(row.links)) continue;
    const key=row.slug+':'+row.number;
    if(!checked.has(key)) checked.set(key,[]);
    checked.get(key).push(row);
  }
  const refers=(link,record)=>{
    const keys=recordKeys(link);
    return keys.length>0&&keys.every(k=>record.identifiers.includes(k));
  };
  return row=>{
    const article=articles.get(row.slug);
    const source=article?.references.find(r=>r.number===row.number);
    if(!source||!row.links?.length||!Array.isArray(row.identifiers)||
      !source.urls.some(url=>row.identifiers.includes(sourceKey(url)))) return null;
    const papers=[],allLinks=[...row.links];
    for(const paper of article.publications.items) {
      if(!paper.noticeUrl||!row.identifiers.includes(sourceKey(paper.noticeUrl))) continue;
      const match=noticeKinds.get(paper.outcome);
      if(!match) return null;
      const {relation:expected,type}=match;
      if(row.types?.some(t=>!type.test(t))) return null;
      const records=checked.get(row.slug+':'+paper.number)??[];
      const original=records.filter(a=>a.identifiers.includes(sourceKey(paper.url)));
      const issued=records.filter(a=>a.identifiers.includes(sourceKey(paper.noticeUrl)));
      if(original.length!==1||issued.length!==1||issued[0].review!==false||issued[0]===original[0]) return null;
      if(!row.identifiers.every(k=>issued[0].identifiers.includes(k))||issued[0].types?.some(t=>!type.test(t))) return null;
      if(!original[0].links.some(l=>l.relation==='received'&&expected.test(l.type)&&refers(l,row))) return null;
      const matches=l=>l.relation==='issued'&&expected.test(l.type)&&refers(l,original[0]);
      if(!issued[0].links.some(matches)||!row.links.some(matches)) return null;
      allLinks.push(...issued[0].links);
      papers.push({number:paper.number,matches});
    }
    if(!papers.length||allLinks.some(l=>papers.filter(p=>p.matches(l)).length!==1)) return null;
    return {slug:row.slug,number:row.number,identifiers:row.identifiers,papers:papers.map(p=>p.number)};
  };
}

function pageReason(row) {
  if(row.state!=='retrieved') return '公開資料の再取得が必要';
  if(Array.isArray(row.trialChanges)) {
    if(!row.trialChanges.length) return sameTrial;
    const sections=[['protocolSection','試験計画'],['resultsSection','結果'],['documentSection','文書情報']];
    const changed=sections.filter(([key])=>row.trialChanges.includes(key)).map(([,label])=>label);
    if(changed.length) return '臨床試験の登録情報に変化（'+changed.join('・')+'）';
  }
  if(row.textChanged===true) return '公開資料の抽出テキストに変化';
  return row.textChanged===false?sameText:'公開資料に変化';
}
export function reviewQueue(cases,{asOf=new Date().toISOString().slice(0,10),days=180,limit=25,reports=[],notes=[],
  differencesOnly=false,type='',path='',withoutHistory=false}={}) {
  if(!validDate(asOf)||!Number.isInteger(days)||days<1||!Number.isInteger(limit)||limit<1) {
    throw new Error('日付・日数・表示件数を確認してください');
  }
  if(type&&!Object.hasOwn(outcomes,type)) throw new Error('類型を確認してください '+type);
  if(path&&!X.supportPath(path,supportPaths)) throw new Error('支持の経緯を確認してください '+path);
  const focused=!!(type||path||withoutHistory);
  const notifications=new Map();
  // Article sources and a paper-level register may reuse the same numbers.
  const sourceAlerts=new Map();
  const reconcile=matchPublicationNotices(cases,reports);
  const linkedPaperNotices=[];
  const noticeChecks=[];
  const prior=noteIndex(notes);
  const articles=new Map(cases.map(c=>[c.slug,c]));
  const addNote=(slug,why,number)=>{
    if(!notifications.has(slug)) notifications.set(slug,new Map());
    const notes=notifications.get(slug);
    if(!notes.has(why)) notes.set(why,new Set());
    notes.get(why).add(number);
  };
  for (const report of reports) {
    if(!report||(!Array.isArray(report.alerts)&&!Array.isArray(report.pages))) throw new Error('monitor のJSONが必要です');
    const note=(slug,why,number)=>{
      if(report.referenceKind!=='paper') {
        if(!sourceAlerts.has(slug)) sourceAlerts.set(slug,new Set());
        sourceAlerts.get(slug).add(number);
      }
      addNote(slug,report.referenceKind==='paper'?'論文番号別の'+why:why,number);
    };
    for (const row of report.alerts??[]) if (row.review) {
      const match=report.referenceKind==='paper'?null:reconcile(row);
      if(match) linkedPaperNotices.push(match);
      else {
        note(row.slug,'関連書誌の確認',row.number);
        const kind=report.referenceKind==='paper'?'paper':'source';
        noticeChecks.push(checkNotice(articles.get(row.slug),row,kind,prior,asOf,!report.errors?.length));
      }
    }
    for (const row of report.changes??[]) note(row.slug,'訂正・撤回などの通知に変化',row.number);
    for (const row of report.errors??[]) for (const work of report.matched??[]) {
      if(work.identifiers.some(id=>row.ids.includes(id))) {
        for(const r of work.references??[]) note(r.slug,'書誌の一部を取得できず',r.number);
      }
    }
    for (const row of report.versions??[]) for (const n of row.sources) note(row.slug,'同じ論文の別表記',n);
    for (const row of report.conflicts??[]) for (const ref of row.references??[])
      note(ref.slug,'同じDOIで掲載誌・巻・開始頁が不一致',ref.number);
    for (const row of report.noMatch??[]) for (const r of row.references) note(r.slug,'書誌を照合できず',r.number);
    for (const row of report.pages??[]) if(row.changed||row.state!=='retrieved') {
      const why=pageReason(row);
      for (const r of row.references) note(r.slug,why,r.number);
    }
  }
  const checked=cases.filter(c=>c.meta['検証状態']==='出典確認済み');
  const candidates=cases.filter(c=>c.meta['検証状態']==='未検証候補');
  const queue=[];
  let differenceArticles=0,differenceRows=0,alertedDifferences=0;
  let one=0,onlyAbstract=0,oneAbstract=0,oneBeyondAbstract=0,stale=0;
  for (const c of checked) {
    const refs=c.references;
    const age=daysSince(c.meta['最終確認日'],asOf);
    const beyond=readBeyondAbstract(refs);
    const limited=beyond===0;
    const single=refs.length===1;
    const pending=c.comparison?.types.includes('未決着');
    if(single) one++;
    if(limited) onlyAbstract++;
    if(beyond===1) oneBeyondAbstract++;
    if(single&&refs[0].scope==='要旨') oneAbstract++;
    if(age>=days) stale++;
    const reasons=[];
    let priority=0;
    function flag(points,label) { priority+=points; reasons.push(label); }
    const alerts=notifications.get(c.slug)??[];
    const differences=c.evidence?.differences?.map(r=>{
      const sources=[...new Set([...r.first.sources,...r.second.sources,...r.handling.sources])];
      const alertedSources=sources.filter(n=>sourceAlerts.get(c.slug)?.has(n));
      if(alertedSources.length) alertedDifferences++;
      return {...r,sources,alertedSources};
    });
    if(differences?.length) {
      differenceArticles++;
      differenceRows+=differences.length;
      if(differences.some(r=>r.alertedSources.length)) flag(10,'記載差の出典に通知あり。該当箇所を再照合');
      else if(age>=days) flag(3,'記載差を再照合');
      else if(differencesOnly) flag(0,'記載差の記録あり');
    }
    for(const [why,numbers] of alerts) flag(why===sameText||why===sameTrial?25:90,why+' ['+[...numbers].join(', ')+']');
    if(single) flag(20,'出典が1項目。別の独立資料を探す');
    if(limited) flag(22,'要旨・書誌の範囲。本文で確認する');
    if(!single&&beyond===1) flag(5,'要旨・書誌以外は1項目。別資料の本文を探す');
    if(c.history.length===0&&age>=days) flag(4,'再評価履歴なし');
    if(age>=days) flag(20,'最終確認から'+age+'日');
    if(age<0) flag(1,'基準日より後の確認日');
    if(pending) flag(7,'未決着。追試や再評価を探す');
    const keys=refs.flatMap(r=>[...new Set(r.urls.map(sourceKey).filter(Boolean))]);
    if(keys.length>new Set(keys).size) flag(15,'複数の出典番号で同じ識別子');
    if(refs.some(r=>r.scope==='書誌のみ')) flag(6,'書誌のみの出典あり');
    // Keep global monitoring totals intact. An explicit editorial selection also
    // includes fresh articles, with no additional weight for meeting the filter.
    if((type&&!c.comparison?.types.includes(type))||!X.matchesPath(c.evidence,path)||
      (withoutHistory&&c.history.length)||(differencesOnly&&!differences?.length)) continue;
    if(focused&&!reasons.length) flag(0,withoutHistory?'再評価履歴なし':'指定した条件に該当');
    if(reasons.length) queue.push({
      slug:c.slug,title:c.title,reviewed:c.meta['最終確認日'],priority,reasons,
      ...(focused?{types:c.comparison?.types??[],path:c.evidence?.path??null,focus:c.comparison?.focus??'',
        historyDates:new Set(c.history.map(h=>h.date)).size,latestHistory:c.history.at(-1)?.date??null,
        turn:c.evidence?.turn??null,assessment:c.evidence?.assessment??null}:{}),
      ...(differences?{differences}:{}),
      ...(differencesOnly?{sources:refs.filter(ref=>differences.some(d=>d.sources.includes(ref.number)))}:{})
    });
  }
  queue.sort((a,b)=>b.priority-a.priority||a.reviewed.localeCompare(b.reviewed)||a.slug.localeCompare(b.slug));
  return {asOf,days,...(differencesOnly?{filter:'differences'}:{}),...(focused?{selection:{type,path,withoutHistory}}:{}),
    counts:{confirmed:checked.length,candidates:candidates.length,
    differenceArticles,differenceRows,alertedDifferences,
    oneSource:one,abstractOrBibliographyOnly:onlyAbstract,singleAbstract:oneAbstract,
    oneBeyondAbstract,linkedPaperNotices:linkedPaperNotices.length,
    metadataConflicts:reports.reduce((n,r)=>n+(r.conflicts?.length??0),0),
    noticeChecks:noticeChecks.length,previousNotes:noticeChecks.filter(n=>n.previous).length,
    stale,withHistory:checked.filter(a=>a.history.length).length,flagged:queue.length},
    linkedPaperNotices,noticeChecks,
    subjects:counts(checked.flatMap(c=>classify(c.meta['分野']).subjects)),
    topics:counts(checked.map(c=>c.comparison?.topic).filter(Boolean)),
    types:counts(checked.flatMap(c=>c.comparison?.types??[])),
    scopes:counts(checked.flatMap(c=>c.references.map(r=>r.scope).filter(Boolean))),
    guidance:'priority は作業の順番の目安です。論文の質や主張の正否には換算できません。出典の独立性と通知の内容を原資料で確認してください。',
    queue:queue.slice(0,limit),candidates:candidates.map(c=>({slug:c.slug,title:c.title,reviewed:c.meta['最終確認日']}))};
}
