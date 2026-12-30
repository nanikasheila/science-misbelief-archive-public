import {explorerData,explorerScript,explorerPage,exploreShortcuts} from './explore.mjs';
import explorer from '../site/compare.js';
import {plain, graph, searchData} from './discovery.mjs';
import {readTable} from './identifier-table.mjs';
import {cloudData} from './clouds.mjs';
import {leadData} from './lead.mjs';
import {skyData} from './sky-panel.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {escapeHTML as esc,comparisonPanel,sourceHTML,sourceUses,dataPage,publicationPanel,evidencePanel,differencePanel,matrixPanel,groupPanel} from './annotations.mjs';
import {blocks,articleLayout,bySource,titleLabel,sourceTitle} from './passages.mjs';
import {evidenceTitle,checkEvidenceLinks} from './evidence.mjs';
import {readingPairs} from './reading-pairs.mjs';
import {sourceKey} from './identity.mjs';
import {publicationTitle} from './publications.mjs';
import {publicRecords,exportData} from './public-data.mjs';
import {maturity} from './maturity.mjs';
import {maturityPage} from './maturity-page.mjs';
import {outcomes,scopes,topics,historyTitle} from './comparison.mjs';
import {icon, classify} from './presentation.mjs';
import {markdownLink, readBytes, loadArchive, readInput, catalogMarkdown, nonPublic} from './archive.mjs';

const root = path.resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)));
const out = path.join(root, '_site');
const archive = loadArchive(root);
const sky=skyData(root,archive.cases);
const clouds=cloudData(root,archive.cases);
const lead=leadData(root,archive.cases);
const table = readTable(root);
const pairs = readingPairs(archive.cases);
checkEvidenceLinks(archive.cases,table,sourceKey);
const allowed = new Set(archive.cases.map(c=>c.slug));
const read = f => readInput(root, f);
function href(raw) {
  if (/^https?:\/\//.test(raw)) return esc(raw);
  const m = raw.match(/^([a-z0-9-]+)\.md$/);
  if (m && allowed.has(m[1])) return m[1]+'.html';
  throw new Error('Non-public link in article: '+raw);
}
const inlineFormatting = /\*\*([^*]+)\*\*|`([^`]+)`|\[(\d+)(?::([^\]\n]+))?\]/;
const pattern = new RegExp(markdownLink.source + '|' + inlineFormatting.source, 'g');
function inline(text) {
  let result = '', end = 0;
  for (const m of text.matchAll(pattern)) {
    result += esc(text.slice(end, m.index));
    if (m[1]) result += `<a href="${href(m[2])}"${/^https?:/.test(m[2]) ? ' rel="noreferrer"' : ''}>${esc(m[1])}</a>`;
    else if (m[3]) result += `<strong>${inline(m[3])}</strong>`;
    else if (m[4]) result += `<code>${esc(m[4])}</code>`;
    else {
      const label=m[5]+(m[6] ? ': '+esc(m[6].trim()) : '');
      result += `<a class="citation" href="#source-${m[5]}" aria-label="出典 ${label}">[${label}]</a>`;
    }
    end = m.index + m[0].length;
  }
  return result + esc(text.slice(end));
}
function render(markdown,record=null) {
  const {rows,passages}=record?articleLayout(record):{rows:blocks(markdown),passages:[]};
  const uses=bySource(passages);
  const toc = []; let sourceSection = false, papers = false, evidence = false;
  const target=item=>item.anchor?' id="'+item.anchor+'" tabindex="-1"':'';
  const html = rows.map(({type,title,items}) => {
    if (type==='heading') {
      evidence = title===evidenceTitle;
      if(evidence) return '';
      papers = title===publicationTitle;
      const id = papers ? 'publications' : title===historyTitle ? 'review-history' : 'section-'+(toc.length+1);
      sourceSection = title === sourceTitle;
      const label = titleLabel(title);
      toc.push({id,label});
      if(papers) return '<h2 id="publications">'+esc(label)+'</h2>'+publicationPanel(record.publications);
      return `<h2 id="${id}">${esc(label)}</h2>`;
    }
    if (papers||evidence) return '';
    if(type==='ul'||type==='ol') return '<'+type+'>'+items.map(item=>{
      const {text,number}=item;
      if(sourceSection&&number)
        return `<li id="source-${number}" tabindex="-1" value="${number}">${sourceHTML(text,inline)}${sourceUses(+number,uses.get(+number))}</li>`;
      return '<li'+target(item)+(number?' value="'+number+'"':'')+'>'+inline(text)+'</li>';
    }).join('')+'</'+type+'>';
    const p='<p'+target(items[0])+'>'+inline(items[0].text)+'</p>';
    return type==='blockquote'?'<blockquote>'+p+'</blockquote>':p;
  }).join('\n');
  if (record?.comparison) {
    // Keep every existing numbered section anchor intact.
    const second=toc[1];
    const marker='<h2 id="'+second.id+'">';
    toc.splice(1,0,{id:'comparison',label:'比較の視点'});
    const cloudsPanel=clouds.panels.get(record.slug);
    if(cloudsPanel) toc.splice(1,0,{id:'windows',label:'雲と地震の時刻'});
    const leadPanel=lead.panels.get(record.slug);
    if(leadPanel) toc.splice(1,0,{id:'lead',label:'深さと鉛濃度'});
    const skyPanel=sky.panels.get(record.slug);
    if(skyPanel) toc.splice(1,0,{id:'sky',label:'天体暦で確かめる'});
    if(record.evidence?.groupTables) toc.splice(1,0,{id:'many-tests',label:'何通りも比べたら'});
    if(record.evidence?.matrices) toc.splice(1,0,{id:'counts',label:'件数で確かめる'});
    if(record.evidence?.differences) toc.splice(1,0,{id:'differences',label:'資料の記載の違い'});
    if(record.evidence) toc.splice(1,0,{id:'evidence',label:'判断の変化'});
    return {html:html.replace(marker,()=>evidencePanel(record,pairs,peers.get(record.slug))+differencePanel(record)+matrixPanel(record)+groupPanel(record)+(skyPanel??'')+(cloudsPanel??'')+(leadPanel??'')+comparisonPanel(record)+marker),toc};
  }
  return {html,toc};
}
const cases = archive.cases.map(c => ({...c,...classify(c.meta['分野']),summary:plain(c.sections['概要（Overview）']).replace(/\[\d+(?::[^\]]+)?\]/g,'')}));
const title = '科学的誤認アーカイブ';
const network=graph(cases);
const records=publicRecords(archive,network);
const judgments=explorerData(records).articles.filter(a=>a.evidence);
const peers=new Map(judgments.map(a=>[a.slug,explorer.evidencePeers(judgments,a,pairs)]));
for (const c of cases) Object.assign(c,render(c.body,c));
function page(name,content,prefix='',scripts='',extras='') {
  const home = name === '事例を探す';
  return `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="科学的誤認・疑似科学・境界領域と、危険認識や安全対策の問題を出典からたどる日本語の資料集。">
<title>${esc(name)} | ${title}</title><link rel="stylesheet" href="${prefix}style.css">${name==='事例を比べる'?'<link rel="stylesheet" href="explore.css">':name==='収録状況'?'<link rel="stylesheet" href="coverage.css">':''}${extras}</head>
<body><a class="skip" href="#main">本文へ移動</a>
<header class="masthead"><div class="wrap">
  <a class="brand" href="${prefix}index.html">${icon('logo')}${title}</a>
  <nav aria-label="メイン">
    <a href="${home?'#browse':prefix+'index.html#browse'}"${home?' aria-current="page"':''}>事例一覧</a>
    <a href="${prefix}explore.html"${name==='事例を比べる'?' aria-current="page"':''}>比べる</a>
    <a href="${prefix}data.html"${name==='公開データ'?' aria-current="page"':name==='収録状況'?' aria-current="location"':''}>データ</a>
    <a href="${prefix}about.html"${name==='この資料集について'?' aria-current="page"':''}><span>この資料集について</span><span class="short">概要</span></a>
    ${home?`<button id="shuffle" aria-label="ランダムに読む" title="表示中の事例からランダムに読む" hidden>${icon('shuffle')}<span>ランダムに読む</span></button>`:''}
  </nav>
</div></header>
${content}
<footer class="site-footer"><div class="wrap"><strong>${title}</strong><a href="${prefix}about.html">読み方と利用について</a><a href="${prefix}data.html">公開データと出典の読み方</a>
<p>本文のライセンスは未決定です。</p></div></footer>${scripts}</body></html>\n`;
}
function badge(c) {
  const candidate = c.meta['検証状態']==='未検証候補';
  return `<span class="badge${candidate?' candidate':''}">${icon(candidate?'alert':'check')}${esc(c.meta['検証状態'])}</span>`;
}
const facetLink=(key,value)=>`<a class="tag" href="../index.html?${key}=${encodeURIComponent(value)}#browse">${esc(value)}<span class="sr">の事例を探す</span>${icon('arrow')}</a>`;
const tags = c => '<div class="tags">'+c.tags.map(t=>facetLink('category',t)).join('')+'</div>';
const allTags = [...new Set(cases.flatMap(c=>c.tags))].sort((a,b)=>a.localeCompare(b,'ja'));
const subjects = [...new Set(cases.flatMap(c=>c.subjects))].sort((a,b)=>a.localeCompare(b,'ja'));
// A varied starting selection. The complete collection remains discoverable from Markdown.
const intro = ['mars-canals','phrenology','tacoma-narrows-1940','semmelweis-handwashing',
  'aloha-243-1988','phlogiston','cast-arrhythmia','bicep2-dust','ginkgo-dementia',
  'stap-cells','ariane-501-1996','london-great-smog-1952'];
const rank = c => intro.includes(c.slug) ? intro.indexOf(c.slug) : intro.length;
const cards = [...cases].sort((a,b)=>rank(a)-rank(b)).map(c=>`
<article class="card" id="case-${c.slug}" data-slug="${c.slug}" data-subject="${esc(c.subject)}">
  <div aria-hidden="true" class="plate ${c.plate}"></div>
  <div class="copy">
    <div class="meta"><span>${esc(c.meta['分野'].split('、')[0])}</span>${badge(c)}</div>
    <h3><a href="cases/${c.slug}.html">${esc(c.title)}</a></h3>
    <small class="hint" hidden></small>
    <div class="era">${esc(c.meta['年代'])}</div>
    <p>${esc(c.summary)}</p>
    <div class="card-foot"><span class="tag">${esc(c.meta['事例区分']?.split('（')[0] || c.tags[0])}</span>${icon('arrow')}</div>
  </div>
</article>`).join('\n');
function select(id,label,values) {
  return `<label><span class="sr">${label}</span><select id="${id}"><option value="">すべての${label}</option>${values.map(t=>`<option>${esc(t)}</option>`).join('')}</select>${icon('down')}</label>`;
}
const index = page('事例を探す',`
<main id="main" class="wrap">
<section class="hero">
  <div><p class="eyebrow">Science Misbelief Archive</p>
    <h1>なぜ信じられ、<br>どう確かめられたのか。</h1>
    <p>科学史に残る誤認や学説の変化、科学・技術事故を、<br>当時の主張と検証の記録からたどる資料集です。</p>
    <div class="totals"><b>出典確認済み ${records.counts.confirmed}件</b><span>未検証候補 ${records.counts.candidates}件</span><a href="coverage.html">収録状況</a></div>
    ${exploreShortcuts(records)}
  </div>
  <img src="observatory.webp" width="1450" height="630" alt="" fetchpriority="high">
</section>
<a id="to-search" href="#browse" aria-label="絞り込みに戻る" title="絞り込みに戻る" hidden>${icon('arrow')}</a>
<div id="browse" tabindex="-1">
<form id="filters" role="search" hidden>
  <label class="query">${icon('search')}<span class="sr">キーワード検索（空白区切りですべての語を含む記事を検索）</span>
    <input aria-describedby="search-help" id="search" type="search" placeholder="題名・本文・別名・出典URL・DOI" autocomplete="off"></label>
  ${select('subject','分野',subjects)}
  ${select('category','分類',allTags)}
  ${select('status','確認状態',['出典確認済み','未検証候補'])}
  <button type="button" id="clear-filters" title="検索条件をリセット">${icon('reset')}リセット</button>
  <details id="more-filters"><summary>類型・比較軸・地域・出典で絞り込む <span id="more-count"></span></summary>
  <div>
    ${select('type','類型',Object.keys(outcomes).filter(t=>cases.some(c=>c.comparison?.types.includes(t))))}
    ${select('topic','比較軸',topics.filter(t=>cases.some(c=>c.comparison?.topic===t)))}
    <label><span class="sr">関連地域</span><select id="place"><option value="">すべての関連地域</option>${[...records.definitions.regions].sort((a,b)=>a.name.localeCompare(b.name,'ja')).map(r=>`<option value="${r.code}">${esc(r.name)}</option>`).join('')}</select>${icon('down')}</label>
    ${select('scope','確認範囲',Object.keys(scopes).filter(t=>cases.some(c=>c.references.some(r=>r.scope===t))))}
  </div>
  <p>類型・比較軸・地域は確認済みの記事が対象です。<a href="data.html#outcomes">類型・確認範囲の意味</a></p>
  </details>
  <div id="search-help" hidden>空白で複数の語を検索。別名や読み、近い語にも対応します。出典URL、論文の番号（DOI・PMID・PMC・arXiv）、試験登録番号（NCT・ISRCTN・IRCT・KCT）からも探せます。</div>
</form>
<noscript>全件を表示しています。記事と出典はそのまま読めます。</noscript>
<section aria-labelledby="list-title">
  <div class="results-head"><h2 id="list-title">${icon('book')}事例一覧</h2>
    <span id="result-count" role="status" aria-live="polite">全 ${cases.length} 件</span>
    <div class="views" role="group" aria-label="表示形式" hidden>
      <button data-mode="grid" aria-label="カード表示" title="カード表示" aria-pressed="true">${icon('grid')}</button>
      <button data-mode="list" aria-label="リスト表示" title="リスト表示" aria-pressed="false">${icon('list')}</button>
    </div>
  </div>
  <div id="empty" hidden><p>条件に合う事例がありません。キーワードを減らすか、条件を変えてください。</p>
    <p id="url-help" hidden>同じ資料に別のURLがある場合は、論文番号や題名の一部でもお試しください。</p>
    <button type="button">すべての事例を表示</button></div>
  <div class="cards">${cards}</div>
</section>
</div></main>`,'','<script src="finder.js" defer></script><script src="search-data.js" defer></script><script src="search.js" defer></script>');
const outputs = new Map([['index.html',index],['catalog.md',catalogMarkdown(archive)],['style.css',read('site/style.css')],['finder.js',read('site/finder.js')],['search.js',read('site/search.js')],['.nojekyll','']]);
for(const file of ['observatory.webp','plates.webp']) outputs.set(file,readBytes(root,'site/'+file));
outputs.set('data.html',page('公開データ',dataPage(records),'','<script src="search.js" defer></script>'));
const report=maturity(archive);
outputs.set('coverage.html',page('収録状況',maturityPage(report,records)));
outputs.set('coverage.css',read('site/coverage.css'));
outputs.set('data/coverage.json',JSON.stringify(report,null,2)+'\n');
outputs.set('explore.html',page('事例を比べる',explorerPage(records),'',
  ['finder.js','compare.js','explore-data.js','explore.js'].map(file=>`<script src="${file}" defer></script>`).join('')));
outputs.set('explore-data.js',explorerScript(records,table));
for (const name of ['compare.js','explore.js','explore.css','land.svg']) outputs.set(name,read('site/'+name));
for (const [name,content] of exportData(records)) outputs.set(name,content);
for (const [name,content] of clouds.files) outputs.set(name,content);
for (const [name,content] of lead.files) outputs.set(name,content);
for (const [name,content] of sky.files) outputs.set(name,content);
function connections(c) {
  const {outgoing,incoming,suggestions}=network.get(c.slug);
  const backlinks=incoming.filter(slug=>!outgoing.includes(slug));
  function section(id,title,description,items) {
    if (!items.length) return '';
    c.toc.push({id,label:title});
    return `<section class="related-suggestions"><h2 id="${id}">${title}</h2>
      <p>${description}</p><ul>${items.map(({slug,reasons})=>{
        const other=network.get(slug).article;
        return `<li><a href="${slug}.html">${esc(other.title)}</a> ${badge(other)}
          ${reasons?`<small>${esc(other.subject)} ｜ ${esc(reasons.join(' ・ '))}</small>${other.comparison?`<span>${esc(other.comparison.focus)}？</span>`:''}`:''}</li>`;
      }).join('')}</ul></section>`;
  }
  return section('cited-by','この記事を参照している事例','上で紹介した事例を除き、この記事へのリンクがある原稿を表示しています。',backlinks.map(slug=>({slug})))+
    section('suggestions','共通点から読む','共通点から自動で選びました。比較軸が共通する別分野の事例を優先しています。原因や結論が同じとは限りません。',suggestions);
}
for(const c of cases) {
  const extras=[['sky',sky],['clouds',clouds],['lead',lead]].filter(([,data])=>data.panels.has(c.slug))
    .map(([name])=>'<link rel="stylesheet" href="../'+name+'.css"><script src="../'+name+'.js" defer></script>').join('');
  c.html+=connections(c);
  c.html+=`<div class="subject-links"><strong>同じ分野の事例</strong><div class="tags">${c.subjects.map(s=>facetLink('subject',s)).join('')}</div></div>`;
  const toc='<aside class="toc" aria-label="記事の目次"><details open><summary>この記事の目次</summary>'+c.toc.map(h=>`<a href="#${h.id}">${esc(h.label)}</a>`).join('')+'</details></aside>';
  outputs.set('cases/'+c.slug+'.html',page(c.title,`<main id="main" class="wrap"><header class="article-header"><div class="breadcrumb"><a href="../index.html#browse">← 事例一覧へ戻る</a></div>${badge(c)}<span class="kind">${esc(c.meta['事例区分']??'主張と検証の記録')}</span><h1>${esc(c.title)}</h1><div class="article-meta"><span>${esc(c.meta['年代'])}</span><span>${esc(c.meta['分野'])}</span><span>最終確認 ${esc(c.meta['最終確認日'])}</span></div>${tags(c)}</header><div class="reading-layout"><article class="prose">${c.html}<p class="back"><a href="../index.html#browse">← 事例一覧へ戻る</a></p></article>${toc}</div></main>`,'../','<script src="../search.js" defer></script>',extras));
}
const about=read('site/about.md');
outputs.set('about.html',page('この資料集について',`<main id="main" class="wrap"><article class="about prose"><h1>この資料集について</h1>${render(about.replace(/^# .+\n/,'')).html}</article></main>`));
const data=searchData(cases,table);
outputs.set('search-data.js','window.archiveSearch = '+JSON.stringify(data).replaceAll('<','\\u003c')+';\n');
// Only this fixed output map is publishable. Never copy the repository recursively.
for(const [file,text] of outputs) {
  if (typeof text === "string" && nonPublic.test(text)) throw new Error('Non-public content in output: '+file);
}
if(path.resolve(out)!==path.resolve(root,'_site')||!out.startsWith(root+path.sep)||fs.existsSync(out)&&fs.lstatSync(out).isSymbolicLink()) throw new Error('Unsafe output path');
fs.rmSync(out,{recursive:true,force:true});
for(const [file,text] of outputs){const target=path.join(out,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,text);}
console.log(`Built ${cases.length} public articles; ${outputs.size} allowlisted output files. Internal documents excluded.`);
