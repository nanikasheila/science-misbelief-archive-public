import {validDate} from './comparison.mjs';
import {classify} from './presentation.mjs';
import {sourceKey} from './identity.mjs';

function counts(list) {
  const values=new Map();
  for(const key of list) values.set(key,(values.get(key)??0)+1);
  return Object.fromEntries([...values].sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0],'ja')));
}
const dayMs=86400000;
const weak=new Set(['書誌のみ','要旨']);
const sameText='公開資料に変化（抽出テキストに差なし）';
const sameTrial='臨床試験の登録情報に変化（計画・結果・文書情報に差なし）';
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
export function reviewQueue(cases,{asOf=new Date().toISOString().slice(0,10),days=180,limit=25,reports=[]}={}) {
  if(!validDate(asOf)||!Number.isInteger(days)||days<1||!Number.isInteger(limit)||limit<1) {
    throw new Error('日付・日数・表示件数を確認してください');
  }
  const notifications=new Map();
  const addNote=(slug,why,number)=>{
    if(!notifications.has(slug)) notifications.set(slug,new Map());
    const notes=notifications.get(slug);
    if(!notes.has(why)) notes.set(why,new Set());
    notes.get(why).add(number);
  };
  for (const report of reports) {
    if(!report||(!Array.isArray(report.alerts)&&!Array.isArray(report.pages))) throw new Error('monitor のJSONが必要です');
    const note=(slug,why,number)=>addNote(slug,report.referenceKind==='paper'?'論文番号別の'+why:why,number);
    for (const row of report.alerts??[]) if (row.review) note(row.slug,'関連書誌の確認',row.number);
    for (const row of report.changes??[]) note(row.slug,'訂正・撤回などの通知に変化',row.number);
    for (const row of report.errors??[]) for (const work of report.matched??[]) {
      if(work.identifiers.some(id=>row.ids.includes(id))) {
        for(const r of work.references??[]) note(r.slug,'書誌の一部を取得できず',r.number);
      }
    }
    for (const row of report.versions??[]) for (const n of row.sources) note(row.slug,'同じ論文の別表記',n);
    for (const row of report.noMatch??[]) for (const r of row.references) note(r.slug,'書誌を照合できず',r.number);
    for (const row of report.pages??[]) if(row.changed||row.state!=='retrieved') {
      const why=pageReason(row);
      for (const r of row.references) note(r.slug,why,r.number);
    }
  }
  const checked=cases.filter(c=>c.meta['検証状態']==='出典確認済み');
  const candidates=cases.filter(c=>c.meta['検証状態']==='未検証候補');
  const queue=[];
  let one=0,onlyAbstract=0,oneAbstract=0,stale=0;
  for (const c of checked) {
    const refs=c.references;
    const age=Math.floor((Date.parse(asOf)-Date.parse(c.meta['最終確認日']))/dayMs);
    const limited=refs.every(r=>weak.has(r.scope));
    const single=refs.length===1;
    const pending=c.comparison?.types.includes('未決着');
    if(single) one++;
    if(limited) onlyAbstract++;
    if(single&&refs[0].scope==='要旨') oneAbstract++;
    if(age>=days) stale++;
    const reasons=[];
    let priority=0;
    function flag(points,label) { priority+=points; reasons.push(label); }
    const alerts=notifications.get(c.slug)??[];
    for(const [why,numbers] of alerts) flag(why===sameText||why===sameTrial?25:90,why+' ['+[...numbers].join(', ')+']');
    if(single) flag(20,'出典が1項目。別の独立資料を探す');
    if(limited) flag(22,'要旨・書誌の範囲。本文で確認する');
    if(c.history.length===0&&age>=days) flag(4,'再評価履歴なし');
    if(age>=days) flag(20,'最終確認から'+age+'日');
    if(age<0) flag(1,'基準日より後の確認日');
    if(pending) flag(7,'未決着。追試や再評価を探す');
    const keys=refs.flatMap(r=>[...new Set(r.urls.map(sourceKey).filter(Boolean))]);
    if(keys.length>new Set(keys).size) flag(15,'複数の出典番号で同じ識別子');
    if(refs.some(r=>r.scope==='書誌のみ')) flag(6,'書誌のみの出典あり');
    if(reasons.length) queue.push({slug:c.slug,title:c.title,reviewed:c.meta['最終確認日'],priority,reasons});
  }
  queue.sort((a,b)=>b.priority-a.priority||a.reviewed.localeCompare(b.reviewed)||a.slug.localeCompare(b.slug));
  return {asOf,days,counts:{confirmed:checked.length,candidates:candidates.length,
    oneSource:one,abstractOrBibliographyOnly:onlyAbstract,singleAbstract:oneAbstract,
    stale,withHistory:checked.filter(a=>a.history.length).length,flagged:queue.length},
    subjects:counts(checked.flatMap(c=>classify(c.meta['分野']).subjects)),
    topics:counts(checked.map(c=>c.comparison?.topic).filter(Boolean)),
    types:counts(checked.flatMap(c=>c.comparison?.types??[])),
    scopes:counts(checked.flatMap(c=>c.references.map(r=>r.scope).filter(Boolean))),
    guidance:'priority は作業の順番の目安です。論文の質や主張の正否には換算できません。出典の独立性と通知の内容を原資料で確認してください。',
    queue:queue.slice(0,limit),candidates:candidates.map(c=>({slug:c.slug,title:c.title,reviewed:c.meta['最終確認日']}))};
}
