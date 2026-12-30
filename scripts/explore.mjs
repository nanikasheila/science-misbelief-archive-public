import {escapeHTML as esc} from './annotations.mjs';
import {icon} from './presentation.mjs';
import {searchIdentifiers,plain} from './discovery.mjs';
import {periods,firstPeriod} from './maturity.mjs';

// This script works from a downloaded site as well as from a Pages subdirectory.
// Keep the full research record in archive.json, not in the interaction layer.
export function explorerData(records,table) {
  const {articles,definitions,counts}=records;
  const included=new Set(articles.filter(a=>a.status==='出典確認済み'&&a.comparison).map(a=>a.slug));
  return {counts,definitions,readingPairs:records.readingPairs,articles:articles.filter(a=>included.has(a.slug)).map(a=>({
    slug:a.slug,title:a.title,subjects:a.subjects,tags:a.categories,aliases:a.aliases,reviewed:a.reviewed,
    ...a.comparison,period:firstPeriod(a.comparison.events),history:a.history,...searchIdentifiers(a,table,true),
    ...(a.evidence?{evidence:a.evidence}:{}),
    refs:a.references.map(r=>({number:r.number,scope:r.scope,description:plain(r.description)})),
    editorial:a.links.editorial.filter(r=>included.has(r.slug)),
    automatic:a.links.automatic.filter(r=>included.has(r.slug))
  }))};
}
export function explorerScript(records,table) {
  return 'window.archiveCompare = '+JSON.stringify(explorerData(records,table)).replaceAll('<','\\u003c')+';\n';
}
export const exploreViews = [
  ['timeline','年表'],['map','世界地図'],['network','関連図'],
  ['intervals','年差'],['evidence','判断の変化'],['sources','出典'],['reviews','再評価']
];

export function exploreShortcuts(records) {
  const hasSupport=records.articles.some(a=>a.evidence?.path);
  return `<div class="explore-links">${exploreViews.slice(0,3).map(([key,title])=>
    `<a href="explore.html?view=${key}">${icon(key)}${title}</a>`).join('')}${hasSupport?`<a href="explore.html?view=evidence&amp;type=後に支持">${icon('evidence')}後に支持された説</a>`:''}</div>`;
}
export function explorerPage(records) {
  const {articles,definitions}=explorerData(records);
  const filters={
    subject:['分野',[...new Set(articles.flatMap(c=>c.subjects))].sort((a,b)=>a.localeCompare(b,'ja'))],
    category:['分類',definitions.categories.map(c=>c.name)],
    type:['類型',Object.keys(definitions.outcomes)],
    topic:['比較軸',definitions.topics],
    place:['関連地域',[...definitions.regions].sort((a,b)=>a.name.localeCompare(b.name,'ja'))],
    period:['年表の最初の記録年',periods.filter(p=>articles.some(a=>a.period===p.code))],
  };
  const select=([key,[label,values]])=>`<label><span class="sr">${label}</span>
    <select name="${key}"><option value="">${key==='period'?'全年代':key==='place'?'全地域':'全'+label}</option>${values.map(v=>
    `<option value="${esc(v.code??v)}">${esc(v.name??v)}</option>`).join('')}</select>${icon('down')}</label>`;
  return `<main id="main" class="wrap explorer">
   <header class="ex-heading">
     <div><p class="kicker">COMPARE CASES</p><h1>事例を比べる</h1></div>
     <p>出典確認済み <b>${articles.length.toLocaleString('ja-JP')}件</b> が対象です。<a href="data.html">用語とデータ</a></p>
   </header>
   <section id="compare" hidden>
    <div class="ex-tabs" role="navigation" aria-label="比較方法">${exploreViews.map(([key,label])=>
      `<a href="?view=${key}" data-view="${key}">${icon(key)}${label}</a>`).join('')}</div>
    <form id="compare-filter" aria-label="比較する事例の絞り込み">
      <label class="ex-query">${icon('search')}<span class="sr">題名・別名・年・問い・判断の記録・出典URL・DOIなどで検索</span><input type="search" name="q" placeholder="題名・別名・年・URL・DOI" autocomplete="off"></label>
      <button type="reset" id="ex-reset">${icon('reset')}リセット</button>
      <details id="ex-more" open><summary>比較する事例を絞る <span></span></summary>
        <div>${Object.entries(filters).map(select).join('')}</div>
      </details>
    </form>
    <div id="compare-status" class="sr" role="status" aria-live="polite"></div>
    <div id="ex-output"></div>
    <a class="ex-top" href="#compare">↑ 比較方法・条件に戻る</a>
   </section>
   <section id="ex-fallback"><h2>記事ごとの記録と集計</h2>
     <p>比較図の操作にはJavaScriptが必要です。<a href="data.html#outcomes">類型ごとの比較例</a>で、二つの記事を選んで読めます。<a href="index.html#browse">事例一覧</a>から各記事の年表、比較の問い、関連事例、出典をたどれます。<a href="data.html#download">JSON・CSVと集計</a>も利用できます。</p>
     ${articles.some(a=>a.evidence)?`<h2>判断の変化を読む</h2><ul>${articles.filter(a=>a.evidence).map(a=>`<li><a href="cases/${a.slug}.html#evidence">${esc(a.title)}</a></li>`).join('')}</ul>`:''}
   </section>
  </main>`;
}
