import {csvFiles} from './public-data.mjs';
import {plotIndex} from './article-plots.mjs';
import {scopes} from './comparison.mjs';
import {publicationOutcomes} from './publications.mjs';
import {fraction,rates} from './matrices.mjs';
import {shareText} from './selections.mjs';
import {stages,evidenceRelations,supportPaths,intentFindings,issueKinds,differenceKinds} from './evidence.mjs';

export const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const esc=escapeHTML;
export const yearText=y => (y<0?'紀元前':'')+Math.abs(y)+'年';
const cite=ids=>ids.map(i=>`<a class="citation" aria-label="出典 ${i}" href="#source-${i}">[${i}]</a>`).join('');
const facet=(key,value)=>'../index.html?'+new URLSearchParams({[key]:value})+'#browse';

export function publicationPanel({checked,sources,items}) {
  const groups=publicationOutcomes.map(outcome=>{
    const rows=items.filter(p=>p.outcome===outcome);
    if(!rows.length) return '';
    const label=outcome==='処理未確認'?'処理未確認の論文':outcome+'を確認した論文';
    const list=rows.map(p=>{
      const result=p.noticeUrl?'<a href="'+esc(p.noticeUrl)+'" rel="noreferrer" aria-label="'+
        p.number+'番の'+esc(p.evidence)+'">'+esc(p.evidence)+'</a>':'<strong>処理未確認</strong>';
      return '<li id="paper-'+p.number+'" value="'+p.number+'"><div><span>'+p.year+'年 · '+
        esc(p.journal)+'</span>'+result+'</div><a href="'+esc(p.url)+'" rel="noreferrer" lang="'+
        (/[ぁ-ヿ一-龯]/.test(p.title)?'ja':'en')+'">'+esc(p.title)+'</a></li>';
    }).join('');
    return '<details'+(rows.length<=6?' open':'')+'><summary>'+label+'<span>（'+rows.length+'編）</span></summary><ol>'+list+'</ol></details>';
  }).join('');
  return '<div class="papers"><p id="publication-basis" tabindex="-1">'+esc(checked)+' 確認 · 全'+items.length+'編。照合に使った出典'+cite(sources)+
    '。左の番号はこの記事の論文番号です。題名から掲載記録を、処理のリンクからその根拠を開けます。</p>'+
    (items.some(p=>p.outcome==='懸念表明')?
      '<p>懸念表明は、掲載誌が論文の内容に疑問があると読者に知らせるものです。その後の訂正や撤回は、別の通知が確認できた場合に記載します。</p>':'')+
    '<p>「書誌」は原報や通知の書誌情報、「告知」は掲載誌などの説明、「報告」は調査機関の記載を確認したものです。処理未確認の場合、撤回や訂正の有無は分かりません。</p>'+
    groups+'<a href="../data.html#publications">ほかの事例の論文別記録を見る</a></div>';
}

export function evidencePanel(c,pairs=[],peers=[]) {
  const e=c.evidence;
  if(!e) return '';
  const url=values=>'../explore.html?'+esc(new URLSearchParams({view:'evidence',...values}));
  const pair=pairs.find(p=>p.left===c.slug||p.right===c.slug);
  const guide=pair?'<div class="pair-guide"><span>'+esc(pair.question)+'？</span><a href="'+
    url({case:c.slug,pair:pair.left===c.slug?pair.right:pair.left})+'#ex-output">'+
    esc(pair.left===c.slug?pair.rightLabel:pair.leftLabel)+'と比べる →</a></div>':'';
  const other=peers.filter(p=>p.kind!=='guide');
  const shortcuts=other.length?'<details class="evidence-peers"'+(other.length===1&&!guide?' open':'')+'>'+
    '<summary>関連する事例と比べる <span>'+other.length+'件</span></summary>'+
    other.map(({a,kind,label,why})=>'<a class="evidence-peer '+kind+'" href="'+url({case:c.slug,pair:a.slug})+'#ex-output">'+
      '<span>'+esc(label)+'</span><strong>'+esc(a.title)+'</strong><small>'+esc(why)+'</small></a>').join('')+'</details>':'';
  const issue=e.issue?'<span class="evidence-issue" id="evidence-issue" tabindex="-1"><a href="'+url({issue:e.issue.kind,case:c.slug})+'#ex-output" title="'+
    esc(issueKinds[e.issue.kind])+'">争点　'+esc(e.issue.kind)+'</a>'+esc(e.issue.note)+cite(e.issue.sources)+'</span>':'';
  const steps=Object.entries(stages).map(([key,label])=>
    '<div id="evidence-'+key+'" tabindex="-1"><dt>'+label+'</dt><dd>'+esc(e[key].note)+cite(e[key].sources)+(key==='assessment'?issue:'')+'</dd></div>').join('');
  const findings=e.findings?'<h3>調査での故意の扱い</h3><dl class="evidence-notes evidence-findings">'+
    e.findings.map((r,i)=>'<div id="finding-'+(i+1)+'" tabindex="-1"><dt><a href="'+url({intent:r.intent})+'" title="'+esc(intentFindings[r.intent])+'">'+
      esc(r.intent)+'</a></dt><dd>'+esc(r.note)+cite(r.sources)+'</dd></div>').join('')+
    '</dl><h3>出典の照合</h3>':'';
  const checks=e.checks.map((row,i)=>'<div id="check-'+(i+1)+'" tabindex="-1"><dt><a href="'+url({relation:row.relation})+'" title="'+
    esc(evidenceRelations[row.relation])+'">'+esc(row.relation)+'</a></dt><dd>'+esc(row.note)+cite(row.sources)+'</dd></div>').join('');
  return '<section class="evidence-box" aria-labelledby="evidence"><div class="evidence-heading">'+
    '<h2 id="evidence">判断の変化</h2>'+(e.path?'<a href="'+url({path:e.path})+'" title="'+esc(supportPaths[e.path])+'">'+esc(e.path)+'</a>':'')+
    '</div><dl class="evidence-steps">'+steps+'</dl>'+findings+'<dl class="evidence-notes" aria-label="出典どうしの関係">'+checks+'</dl>'+
    guide+shortcuts+'<a href="'+url({case:c.slug})+'">別の記事と判断の根拠を比べる →</a></section>';
}

const num=n=>n.toLocaleString('ja-JP');
function ratioText(n,d) {
  if(n>0&&n/d<.0001) return '0.01%未満';
  if(n<d&&n/d>.9999) return '99.99%超';
  return (n/d).toLocaleString('ja-JP',{style:'percent',maximumFractionDigits:2});
}
const fractionText=({numerator:n,denominator:d})=>`<span>${num(n)} ÷ ${num(d)}</span> <b>${ratioText(n,d)}</b>`;
function differenceLink(kind){
  return 'explore.html?view=evidence&amp;difference='+encodeURIComponent(kind)+'#ex-output';
}

export function differencePanel(c) {
  const rows=c.evidence?.differences;
  if(!rows) return '';
  const part=(r,key,label)=>`<div id="${r.anchor}-${key}" tabindex="-1"><dt>${label}</dt>
    <dd>${esc(r[key].note)}${cite(r[key].sources)}</dd></div>`;
  return `<section class="source-differences" aria-labelledby="differences">
    <h2 id="differences">資料のどこが違うか</h2>
    ${rows.map(r=>`<div class="source-difference" id="${r.anchor}" tabindex="-1">
      <div class="difference-heading"><h3>${esc(r.title)}</h3>
        <a href="../${differenceLink(r.kind)}">${r.kind}の事例へ →</a></div>
      <dl>${part(r,'first','記載 1')}${part(r,'second','記載 2')}${part(r,'handling','記事での扱い')}</dl>
    </div>`).join('')}
    <a href="../data.html#differences">ほかの事例と照合結果のCSV</a>
  </section>`;
}

function matrixTable(row,index) {
  const entries=Object.entries(rates);
  const [yes,no]=row.predicted.map(esc),[match,other]=row.observed.map(esc);
  const question={
    ppv:`「${yes}」と判定した中で「${match}」だった割合`,
    sensitivity:`「${match}」の中で「${yes}」と判定した割合`,
    fpr:`「${other}」の中で「${yes}」と判定した割合`,
    fnr:`「${match}」の中で「${no}」と判定した割合`,
    accuracy:'全体のうち、判定と基準が一致した割合'
  };
  const cells=keys=>keys.map(key=>`<td data-cell="${key}"><span>${num(row[key])}</span><small></small></td>`).join('');
  const results=entries.map(([id,metric])=>`<span class="ratio" data-rate="${id}"${id==='ppv'?'':' hidden'}><span class="sr">${metric.label} </span>${fractionText(fraction(row,metric))}</span>`).join('');
  return `<details class="matrix" id="matrix-${index+1}" tabindex="-1"${index===0?' open':''}>
    <summary><strong>${esc(row.title)}</strong>${results}</summary>
    <div class="matrix-body">
      <div class="matrix-question">${entries.map(([id])=>`<span data-rate="${id}"${id==='ppv'?'':' hidden'}>${question[id]}</span>`).join('')}</div>
      <table>
        <caption>${esc(row.title)}　全${num(row.total)}${esc(row.unit)}</caption>
        <thead><tr><td><span>判定 ↓</span> <span>基準 →</span></td><th scope="col">${match}</th><th scope="col">${other}</th></tr></thead>
        <tbody><tr><th scope="row">${yes}</th>${cells(['tp','fp'])}</tr>
        <tr><th scope="row">${no}</th>${cells(['fn','tn'])}</tr></tbody>
      </table>
      <div class="matrix-note">${esc(row.note)}${cite(row.sources)}</div>
      <dl class="matrix-static">${entries.map(([,rate])=>`<div><dt>${rate.label}</dt><dd>${fractionText(fraction(row,rate))}</dd></div>`).join('')}</dl>
    </div>
  </details>`;
}

function displayP(p) {
  if(p===1) return '1';
  if(p>0.99995) return '&gt;0.9999';
  if(p<0.0001) return '&lt;0.0001';
  if(p<0.05&&p>=0.04995) return '&lt;0.05';
  return p.toFixed(4);
}

function groupsTable(r,index) {
  const id='groups-'+(index+1),tests=r.groups.length;
  const hits=r.groups.filter(g=>g.below05).length;
  const kept=r.groups.filter(g=>g.correctedBelow05).length;
  const row=(name,n,d)=>`<div><dt>${esc(name)}</dt><dd>${num(n)} / ${num(d)}${esc(r.unit)} <b>${ratioText(n,d)}</b>
    <meter aria-hidden="true" max="${d}" value="${n}"></meter></dd></div>`;
  return `<details class="groups" id="${id}" tabindex="-1"${index===0?' open':''}>
    <summary><strong>${esc(r.title)}</strong><span>${tests}通りで p &lt; 0.05　<b>補正前 ${hits}件 → 補正後 ${kept}件</b></span></summary>
    <div class="groups-body">
      <div class="group-select" hidden>
        <label>比べる群 <select>${r.groups.map((g,j)=>`<option value="${j+1}">${esc(g.name)}</option>`).join('')}</select></label>
        <div role="status" aria-atomic="true">${r.groups.map((g,j)=>{
          const size=g.first+g.second;
          return `<div data-group="${j+1}" hidden>
            <div class="group-caption">「${esc(r.outcomes[0])}」の割合</div>
            <dl>${row(g.name,g.first,size)}${row('残りの群の合計',r.first-g.first,r.total-size)}</dl>
            <div class="group-p">p値　${displayP(g.p)} <span>→ ${tests}通りで補正</span> ${displayP(g.bonferroni)}</div>
          </div>`;
        }).join('')}</div>
      </div>
      <table>
        <caption>全${num(r.total)}${esc(r.unit)}。各群を、それ以外の全体と比較</caption>
        <thead><tr><th scope="col">群</th>${r.outcomes.map(label=>`<th scope="col">${esc(label)}</th>`).join('')}
          <th scope="col">補正前<br>のp値</th><th scope="col">補正後<br>のp値</th></tr></thead>
        <tbody>${r.groups.map((g,j)=>`<tr data-group-row="${j+1}"><th scope="row">${esc(g.name)}</th>
          <td>${g.first}</td><td>${g.second}</td><td>${displayP(g.p)}</td><td>${displayP(g.bonferroni)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">合計</th><td>${r.first}</td><td>${r.second}</td><td colspan="2">${tests}通り</td></tr></tfoot>
      </table>
      <div class="groups-note">${esc(r.note)}${cite(r.sources)}</div>
    </div>
  </details>`;
}

export function groupPanel(c) {
  const list=c.evidence?.groupTables;
  if(!list) return '';
  return `<section class="group-panel" aria-labelledby="many-tests">
    <h2 id="many-tests">何通りも比べたら</h2>
    <p>比較する回数が多いほど、偶然でも差が目に留まる機会が増えます。ここでは原表の件数を使い、当サイトで各群と残りの群を比べ直しました。</p>
    ${list.map(groupsTable).join('')}
    <p class="groups-method">表ごとに、両側のフィッシャーの正確確率検定で得たp値を比較回数で補正しました。p値が小さくても、差の原因や実用上の大きさは分かりません。<a href="../data.html#group-tables">計算方法とCSVを見る →</a></p>
  </section>`;
}

export function matrixPanel(c) {
  const rows=c.evidence?.matrices;
  if(!rows) return '';
  const choices=Object.entries(rates).map(([id,r])=>`<option value="${id}" data-top="${r.numerator.join(' ')}" data-base="${r.denominator.join(' ')}">${r.label}</option>`).join('');
  return `<section class="matrix-panel" aria-labelledby="counts">
    <h2 id="counts">件数で確かめる</h2>
    <div class="matrix-choice" hidden><label>指標を選ぶ <select>${choices}</select></label>
      <span>分子の合計に「分母の残り」を足すと分母になります。</span>
      <span class="sr" role="status"></span>
    </div>
    ${rows.map(matrixTable).join('')}
    <a class="matrix-more" href="../data.html#matrices">指標の読み方とほかの事例を見る →</a>
  </section>`;
}

function selectionTable(r) {
  const rows=r.stages.map(({name,count,drop},i)=>`<div data-step="${i+1}">
    <dt><span>${i+1}</span>${esc(name)}</dt>
    <dd><b>${num(count)}${r.unit}</b>
      <meter aria-hidden="true" min="0" max="${r.stages[0].count}" value="${count}"></meter>
      <small>${drop===null?'起点':drop?'−'+num(drop):'変化なし'}</small>
      <span></span></dd>
  </div>`);
  const choices=r.shares.map(({name,base,outcome,excluded,numerator,denominator})=>{
    const before=num(r.stages[base-1].count);
    const formula=excluded?'('+before+' − '+num(excluded)+')':before;
    const top=num(numerator)+r.unit+'（'+r.stages[outcome-1].name+'）';
    const bottom=num(denominator)+r.unit+'（'+r.stages[base-1].name+
      (excluded?'、'+before+r.unit+'のうち'+num(excluded)+r.unit+'を除外':'')+'）';
    return `<div class="selection-stat" data-base="${base}" data-outcome="${outcome}" data-excluded="${excluded}"
      data-top="${esc(top)}" data-bottom="${esc(bottom)}">
      <span>${esc(name)}</span><b>${shareText({numerator,denominator})}</b>
      <small>${num(numerator)} ÷ ${formula}${excluded?'<span class="selection-expanded"> = '+num(numerator)+' ÷ '+num(denominator)+'</span>':''}</small>
    </div>`;
  });
  return `<div class="selection" id="${r.anchor}" tabindex="-1">
    <h3>${esc(r.title)}</h3>
    <div class="selection-options">${choices.join('')}</div>
    <div class="selection-live" role="status" aria-atomic="true" hidden>
      <div><b>分子</b><span></span></div>
      <div><b>分母</b><span></span></div>
    </div>
    <dl>${rows.join('')}</dl>
    <div class="selection-note">${esc(r.note)}${cite(r.sources)}</div>
  </div>`;
}
export function selectionPanel(c) {
  const list=c.evidence?.selections;
  if(!list) return '';
  return `<section class="selection-panel" aria-labelledby="selection">
    <h2 id="selection">どこまでを分母にするか</h2>
    <p>棒の長さは最初の集団を基準にしています。マイナスの数字は直前の段階から減った数です。<span hidden>割合を選ぶと、式に使う段階が分かります。</span></p>
    ${list.map(selectionTable).join('')}
    <a class="matrix-more" href="../data.html#selections">ほかの調査と計算用のCSVを見る →</a>
  </section>`;
}

export function comparisonPanel(c) {
  const d=c.comparison;
  if (!d) return '';
  const span=d.interval;
  const years=span ? `<p class="year-gap"><b>${esc(span.label)}</b>　${yearText(span.start)} → ${yearText(span.end)} <strong>${span.years===0?'同じ年':'年差 '+span.years+'年'}</strong>
      <small>選んだ二つの出来事の西暦を比較しています。信じられた期間や正確な経過時間は分かりません。</small></p>` : '';
  return `<section class="comparison" aria-labelledby="comparison"><h2 id="comparison">比較の視点</h2>
    <div class="compare-question"><span>${esc(d.topic)}</span><p>${esc(d.focus)}？</p></div>
    <div class="outcomes">類型 ${d.types.map(t=>`<a href="${facet('type',t)}">${esc(t)}</a>`).join('')}</div>
    ${d.events.length?`<ol class="chronology" aria-label="出典付き年表">${d.events.map((e,i)=>`<li id="event-${i+1}" tabindex="-1"${span && [span.from,span.to].includes(i+1)?' class="endpoint"':''}>
      <b>${e.year<0?`<span class="before-era">紀元前</span>${-e.year}年`:yearText(e.year)}</b><span>${esc(e.label)}${cite(e.sources)}</span></li>`).join('')}</ol>`:''}
    ${years}
    ${d.places.length?`<div class="origins">関連地域 ${d.places.map(p=>`<span id="place-${p.code}" tabindex="-1"><a href="${facet('place',p.code)}">${esc(p.name)}</a>${cite(p.sources)}</span>`).join(' ')}</div>`:''}
    <div class="compare-links"><a class="topic-link" href="${facet('topic',d.topic)}">「${esc(d.topic)}」を扱う事例を探す →</a>
    <a class="topic-link" href="../explore.html?view=network&amp;case=${esc(c.slug)}">関連図で比べる →</a></div>
  </section>`;
}
export function sourceHTML(text,inline) {
  const match=text.match(/^〔([^〕]+)〕/);
  if (!match) return inline(text);
  const type=match[1];
  const id=Object.keys(scopes).indexOf(type)+1;
  return `<a class="scope-label" href="../data.html#scope-${id}" title="${esc(scopes[type])}">${esc(type)}</a> ${inline(text.slice(match[0].length))}`;
}

export function sourceUses(number,passages=[]) {
  if(!passages.length) return '';
  const links=passages.map(({anchor,label,text})=>{
    const chars=Array.from(text.replace(/\[\d+(?::[^\]]+)?\]/g,'').trim());
    const excerpt=chars.slice(0,36).join('')+(chars.length>36?'…':'');
    return '<a href="#'+anchor+'"><b>'+esc(label)+'</b><span>'+esc(excerpt)+'</span></a>';
  });
  return '<details class="source-uses"><summary>出典 '+number+' の参照箇所 <span>'+links.length+'か所</span></summary>'+
    '<div>'+links.join('')+'</div></details>';
}
const dictionary=(id,definitions,counts,after=()=>'')=>`<dl class="glossary">${Object.entries(definitions).map(([name,desc],i)=>
  `<div id="${id}-${i+1}"><dt>${esc(name)}${counts?` <span>${counts(name).toLocaleString('ja-JP')}</span>`:''}</dt><dd>${esc(desc)}${after(name)}</dd></div>`).join('')}</dl>`;

function findingsIndex(items) {
  const records=items.filter(a=>a.evidence.findings);
  if(!records.length) return '';
  const link=entry=>'explore.html?view=evidence&amp;'+esc(new URLSearchParams(entry));
  return `<h3 id="findings">研究不正の認定と故意</h3>
    <p><a href="${link({type:'研究不正の認定'})}">研究不正の認定を扱う${records.length}件の記事</a>から、調査結果を行為や対象者ごとに分けて${records.flatMap(a=>a.evidence.findings).length}行に整理しました。下の数は該当する記事数です。行為や対象者によって判断が異なる場合、同じ記事が複数の区分に入ります。</p>
    <dl class="glossary">${Object.entries(intentFindings).map(([intent,desc])=>{
      const n=records.filter(a=>a.evidence.findings.some(r=>r.intent===intent)).length;
      const label=n?'<a href="'+link({intent})+'">'+esc(intent)+'</a>':esc(intent);
      return `<div><dt>${label} <span>${n}</span></dt><dd>${esc(desc)}</dd></div>`;
    }).join('')}</dl>
    <p><code>findings.csv</code> と JSON の <code>evidence.findings</code> には区分、対象と判断の説明、出典番号があります。<code>intent</code> と <code>note</code> を一緒に読んでください。</p>`;
}

function issuesIndex(items) {
  const cases=items.filter(a=>a.evidence.issue);
  if(!cases.length) return '';
  const link=q=>'explore.html?view=evidence&amp;'+esc(new URLSearchParams(q));
  return `<h3 id="issues">未決着の争点</h3>
    <p><a href="${link({type:'未決着'})}">未決着の事例</a>のうち、${cases.length}件で現在の評価と残る問いを分けました。下の区分は各記事で取り上げた主な問いです。一部に争点が残っていても、異なる説明の根拠が同じ強さとは限りません。</p>
    <dl class="glossary">${Object.entries(issueKinds).map(([issue,desc])=>{
      const n=cases.filter(a=>a.evidence.issue.kind===issue).length;
      const label=n?'<a href="'+link({issue})+'">'+esc(issue)+'</a>':esc(issue);
      return `<div><dt>${label} <span>${n}</span></dt><dd>${esc(desc)}</dd></div>`;
    }).join('')}</dl>
    <p><code>issues.csv</code> は現在の評価と争点にそれぞれの出典番号を添えています。JSONでは <code>evidence.assessment</code> と <code>evidence.issue</code> に対応します。</p>`;
}

function selectionIndex(articles) {
  const list=articles.filter(c=>c.evidence?.selections);
  if(!list.length) return '';
  return `<h2 id="selections">調査の分母をたどる</h2>
    <p>例えば、依頼を受けた人のうち面接を終えた人の割合と、対象条件を満たす人に絞った回答率とでは、分子も分母も変わります。各記事で計算式を選び、どの段階の件数を使ったかを比べられます。</p>
    <ul>${list.map(c=>`<li>${esc(c.title)}<br>${c.evidence.selections.map(r=>`<a href="${esc(c.url)}#${r.anchor}">${esc(r.title)}</a>`).join(' ／ ')}</li>`).join('')}</ul>
    <p><a href="data/selections.csv" download>各段階の件数</a>と<a href="data/shares.csv" download>割合の分子・分母</a>をCSVで取得できます。<code>slug</code> と <code>anchor</code> で対応付けます。JSONでは <code>evidence.selections</code> に両方を収録しています。</p>
    <p>最初の段階を1とします。<code>outcome</code> の件数が分子、<code>base</code> の件数から <code>excluded</code> を引いた値が分母です。<code>drop</code> は直前からの減少数で、すべてが脱落や拒否とは限りません。原著の定義や対象の選び方は、各表の注記と先頭の出典で確認してください。</p>`;
}

function groupIndex(articles) {
  const list=articles.filter(a=>a.evidence?.groupTables);
  if(!list.length) return '';
  return `<h2 id="group-tables">群ごとの件数で多重比較を試す</h2>
    <p>一つの群と残りの群を比べる操作を、全ての群について繰り返します。表ごとに試す回数が変わります。原著の結論とは区別した当サイトの試算です。</p>
    <ul>${list.map(a=>`<li><a href="${esc(a.url)}#many-tests">${esc(a.title)}</a>（${a.evidence.groupTables.length}表）</li>`).join('')}</ul>
    <p>各群と残りの群で割合が等しいと仮定して、人数の合計と各列の合計を固定します。観測した組み合わせと同じか、それより起こりにくい組み合わせの確率を合計したのが、両側のフィッシャーの正確確率検定のp値です。</p>
    <p>ボンフェローニ補正では各p値にその表の群数を掛け、1を上限とします。0.05を下回るかの判定には丸める前の値を使います。別の時点や調査項目を選ぶ機会までは補正していません。</p>
    <p><a href="data/groups.csv" download>群ごとの試算をCSVで取得</a>。JSONの <code>evidence.groupTables</code> と同じ原表の件数、補正前（p）と補正後（bonferroni）の値、出典番号を収録しました。最初の出典が原表です。</p>`;
}

function differenceIndex(articles) {
  const list=articles.filter(a=>a.evidence?.differences);
  const rows=list.flatMap(a=>a.evidence.differences.map(r=>({a,r})));
  if(!rows.length) return '';
  const blocks=Object.entries(differenceKinds).map(([kind,definition])=>{
    const items=rows.filter(x=>x.r.kind===kind);
    if(!items.length) return '';
    const n=new Set(items.map(x=>x.a.slug)).size;
    return `<div><dt><a href="${differenceLink(kind)}">${kind}（${n}記事）</a></dt>
      <dd>${definition}<ul>${items.map(({a,r})=>`<li><a href="${esc(a.url)}#${r.anchor}">${esc(r.title)}</a></li>`).join('')}</ul></dd></div>`;
  });
  return `<h2 id="differences">資料のどこが違うか</h2>
    <p>${list.length}記事で${rows.length}か所を確認しました。同じ論文の図と表や、原著とそれを引用した報告などを比べています。記載が異なるだけでは、どちらが正しいか、研究の結論が変わるかまでは分かりません。</p>
    <p><a href="${differenceLink('all')}">記事を並べて読む</a> ／ <a href="data/differences.csv" download>照合結果のCSV</a></p>
    <dl class="glossary">${blocks.join('')}</dl>
    <p>JSONの <code>evidence.differences</code> は二つの記載（first、second）と記事での扱い（handling）に、それぞれ出典番号を付けています。同じ出典の中を比べた場合は番号が重なります。CSVの <code>anchor</code> は記事内の照合箇所です。</p>`;
}

function matrixIndex(articles) {
  const list=articles.filter(a=>a.evidence?.matrices);
  if(!list.length) return '';
  return `<h2 id="matrices">判定の内訳と分母</h2>
    <p>同じ集計でも、何を分母にするかで答えが変わります。記事の「件数で確かめる」で指標を選ぶと、計算に使った部分が表の中で分かります。各表の行は機械などの判定、列は比較に使った記録です。記録が実態をどこまで捉えるかも記事ごとに確かめてください。</p>
    <ul>${list.map(a=>`<li><a href="${esc(a.url)}#counts">${esc(a.title)}</a>（${a.evidence.matrices.length}表）</li>`).join('')}</ul>
    <dl class="glossary">${Object.values(rates).map(r=>`<div><dt>${r.label}</dt><dd>${r.explain}</dd></div>`).join('')}</dl>
    <p><code>matrices.csv</code> と JSON の <code>evidence.matrices</code> に、二つの行と列の名前、四つの件数、総数、出典番号を収録しました。上の行から順に、左から右へ真陽性（tp）、偽陽性（fp）、偽陰性（fn）、真陰性（tn）です。各指標の分子・分母に足す欄は JSON の <code>definitions.rates</code> にあります。</p>`;
}

function evidenceIndex(articles) {
  const items=articles.filter(a=>a.evidence);
  if(!items.length) return '';
  const pairings=items.flatMap(a=>a.evidence.checks);
  return '<h2 id="evidence">判断の変化と出典の照合</h2>'+
    '<p>'+items.length+'件について、当初の見方、転機、現在の評価を出典に結び付けました。'+
    '「後に支持」には、異論が記録に残るものと、予測を後に検証できたものがあります。'+
    '<a href="explore.html?view=evidence">判断が変わった理由を比べる</a></p>'+
    dictionary('path',supportPaths,name=>items.filter(a=>a.evidence.path===name).length)+
    '<p>下の数字は記事内で照合した出典の組数です。独立性は記した論点に限ります。記載がなければ未整理です。</p>'+
    dictionary('relation',evidenceRelations,name=>pairings.filter(r=>r.relation===name).length)+
    '<p><code>evidence.csv</code> は「当初」「転機」「現在」と、2項目ずつ照合した根拠を1行ずつ収録します。'+
    '<code>path</code> は「後に支持」の経緯、<code>relation</code> は出典どうしの関係です。'+
    '<code>slug</code> と各出典番号で <code>sources.csv</code> と照合できます。</p>'+issuesIndex(items)+findingsIndex(items);
}

function publicationIndex(articles) {
  if(!articles.length) return '';
  const all=articles.flatMap(a=>a.publications.items);
  const kinds=publicationOutcomes.filter(k=>all.some(p=>p.outcome===k))
    .sort((a,b)=>Number(a==='処理未確認')-Number(b==='処理未確認'));
  const tally=kinds.map(k=>`<div><dt>${k}</dt><dd>${all.filter(p=>p.outcome===k).length}<span> 編</span></dd></div>`).join('');
  const list=articles.map(a=>{
    const {items}=a.publications;
    const counts=kinds.map(k=>{
      const n=items.filter(p=>p.outcome===k).length;
      return n?`<span>${k} ${n}編</span>`:'';
    }).join('');
    return `<li><a href="${esc(a.url)}#publications"><b>${esc(a.title)}</b><span>全${items.length}編</span></a>
      <div>${counts}</div></li>`;
  }).join('');
  return `<h2 id="publications">論文別の確認記録</h2>
  <p>複数の論文を調べた ${articles.length} 記事から、延べ ${all.length} 編の掲載記録と通知をたどれます。訂正後に撤回された論文は撤回に数えます。懸念表明は、掲載誌が読者に疑問点を知らせた段階です。</p>
  <dl class="paper-totals">${tally}</dl>
  <ul class="paper-index" role="list">${list}</ul>
  <p class="notes">処理未確認には、撤回の勧告があっても掲載誌の対応を確認できなかったものを含みます。調査対象を選んだ集計で、研究分野全体の撤回率は分かりません。<a href="https://github.com/nanikasheila/science-misbelief-archive-public/blob/main/docs/notice-review.md">調査の範囲と未確認の資料</a></p>`;
}

function pairExample(pair) {
  if(!pair) return '';
  const {left,right,leftLabel,rightLabel,question}=pair;
  const article=(slug,label)=>`<a href="cases/${slug}.html#evidence">${esc(label)}</a>`;
  return `<div class="pair-guide"><a href="explore.html?view=evidence&amp;case=${left}&amp;pair=${right}">${esc(question)}？ →</a>
    <span>${article(left,leftLabel)} と ${article(right,rightLabel)}</span></div>`;
}

export function dataPage(data) {
  const {counts,definitions,articles}=data;
  const confirmed=articles.filter(c=>c.comparison);
  const charts=plotIndex(confirmed);
  const differences=differenceIndex(confirmed);
  const refs=articles.flatMap(c=>c.references);
  const timed=confirmed.filter(c=>c.comparison.events.length);
  const spans=confirmed.filter(c=>c.comparison.interval);
  const located=confirmed.filter(c=>c.comparison.places.length);
  const histories=articles.flatMap(c=>c.history);
  const papers=confirmed.filter(a=>a.publications)
    .sort((a,b)=>b.publications.items.length-a.publications.items.length);
  return `<main id="main" class="wrap report-page">
  <div class="report-title"><p class="kicker">DATA &amp; METHODS</p><h1>公開データと読み方</h1>
  <p>出典確認済み ${counts.confirmed} 件と未検証候補 ${counts.candidates} 件を収録。確認状態は編集時に読めた資料を示します。未検証候補は歴史上の事実として引用しないでください。</p>
  <p><a href="coverage.html">収録状況を見る</a>　分野と年代、分類ごとの出典と再評価、追加した事例の比較</p></div>
  <div class="reading-layout"><article class="prose">
  <h2 id="download">データを取得する</h2>
  <p>共通の識別子は <code>slug</code> です。JSONには定義と記事ごとの比較情報、関連リンク、出典をまとめています。</p>
  <div class="downloads"><a download href="data/archive.json"><strong>全${counts.total}件をまとめて取得</strong><span>JSON ↓</span></a>
   <a download href="data/coverage.json">収録状況の集計<span>JSON ↓</span></a>
   ${Object.entries(csvFiles).map(([file,name])=>`<a download href="data/${file}">${name}<span>CSV ↓</span></a>`).join('')}</div>
   <details class="notes"><summary>データ形式・結合方法</summary>
   <p>記事のURLはサイトのトップを基準にした相対パスです。CSVはUTF-8（BOM付き）で、複数の値は <code> | </code> で区切ります。数式と誤認され得る文字列の先頭には安全のためアポストロフィを加えています。元の値はJSONで確認できます。</p>
   <p>年表の <code>event</code> と出典の <code>number</code> は記事ごとの番号です。<code>sourceNumbers</code> は対応する出典番号を空白で区切っています。手動リンクは矢印の方向に1行、自動推薦は双方向の1組を1行にしています。</p>
   <p><code>passages.csv</code> と JSON の <code>passages</code> では、本文の段落や箇条書き、年表の出来事などと出典番号を対応させています。記事のURLの末尾に <code>#</code> と <code>anchor</code> の値を付けると、その箇所を開けます。番号のない段落も含みます。番号があっても段落内すべての記述をその資料が裏付けるとは限りません。</p>
   <p><code>publications</code> は、複数の論文を調べた一部の事例に付けた確認記録です。<code>number</code> は記事内の論文番号、<code>outcome</code> は確認できた処理、<code>evidence</code> はその根拠の種類です。論文数を事例数には含めません。</p>
   <p>調査や授業で使う際は <code>status</code> が「出典確認済み」の行を選んでください。リンクは両端の記事の状態を確認してください。最終確認日の最新値は ${esc(data.latestReview)} です。</p></details>
  <h2 id="outcomes">評価がどう変わったか</h2>
  <p>類型は一つの記事に複数付くことがあります。数字は出典確認済みの事例数です。分類は誤認や検証の仕組みを示す別の項目です。</p>
  ${data.readingPairs?.length?'<p>問いを選ぶと2件の判断を並べられます。最初の記事がその類型の例です。2件目には異なる結論になった事例も含みます。</p>':''}
  ${dictionary('outcome',definitions.outcomes,name=>confirmed.filter(c=>c.comparison.types.includes(name)).length,
    name=>pairExample(data.readingPairs?.find(p=>p.type===name)))}
  ${evidenceIndex(confirmed)}
  ${differences}
  ${matrixIndex(confirmed)}
  ${groupIndex(confirmed)}
  ${selectionIndex(confirmed)}
  ${charts.map(row=>row.html).join('\n  ')}
  <h2 id="sources">出典の確認範囲</h2>
  <p>全記事の出典 ${refs.length.toLocaleString('ja-JP')} 項目を、読んだ資料と範囲で区別しています。同じ資料の再掲も数えています。資料の区分や数だけで結論の確かさや出典間の独立性は判断できません。<a href="explore.html?view=sources">確認範囲ごとに出典を読む</a></p>
  ${dictionary('scope',definitions.scopes,name=>refs.filter(r=>r.scope===name).length)}
  ${publicationIndex(papers)}
  <h2 id="comparison">年表・年差・地域</h2>
  <p>西暦を確認できた ${timed.length} 件に年表があり、${spans.length} 件では比較する二つの出来事を明示しています。例えば、提案が後に支持された年と、論文が撤回された年では意味が違います。年差は暦年の差で、同年は0、比較の根拠がない場合は空欄です。</p>
  <p>関連地域を確認できた ${located.length} 件について、資料が示す現象、調査、発表、規制などの主な場所を記録しています。現在の国や地域名を目安にしており、一件が複数地域に含まれます。地域の件数には資料の得やすさや選定の偏りが影響します。</p>
  <p><a href="explore.html?view=timeline">年表</a> ・ <a href="explore.html?view=intervals">年差</a> ・ <a href="explore.html?view=map">世界地図</a> で、該当する記事と根拠を確認できます。</p>
  <h2 id="reviews">再評価履歴</h2>
  <p>出典や内容を再確認し、根拠を明記した ${histories.length} 件の見直しを掲載しています。書式の変更は含みません。記録を始める前の改稿には履歴がない場合があります。<a href="explore.html?view=reviews">確認済み事例の再評価履歴を読む</a></p>
  <p><a href="https://github.com/nanikasheila/science-misbelief-archive-public/blob/main/docs/after-500.md">500件の次に何を集めるか</a>では、収録の偏りや既存の事例を見直した例を紹介します。<a href="https://github.com/nanikasheila/science-misbelief-archive-public/blob/main/docs/priority-review.md">優先候補20件の再調査</a>に、原資料で分かったことと残る疑問をまとめました。候補は記事数に含みません。</p>
  <h2 id="reuse">利用について</h2>
  <p>本文のライセンスは未決定です。公開データの提供による新たなライセンスの付与はありません。引用先の資料の権利は各提供元に従います。</p>
  </article><aside class="toc" aria-label="このページの目次"><details open><summary>このページの目次</summary>
    <a href="#download">ダウンロード</a><a href="#outcomes">類型の定義</a>${confirmed.some(a=>a.evidence)?'<a href="#evidence">判断の変化と照合</a>':''}
    ${differences?'<a href="#differences">資料の記載の違い</a>':''}
    ${confirmed.some(a=>a.evidence?.matrices)?'<a href="#matrices">判定の内訳と分母</a>':''}
    ${confirmed.some(a=>a.evidence?.groupTables)?'<a href="#group-tables">多重比較の試算</a>':''}
    ${confirmed.some(a=>a.evidence?.selections)?'<a href="#selections">調査の分母</a>':''}
    ${charts.map(row=>'<a href="#'+row.section+'">'+row.title+'</a>').join('\n    ')}
    ${confirmed.some(a=>a.evidence?.issue)?'<a href="#issues">未決着の争点</a>':''}${confirmed.some(a=>a.evidence?.findings)?'<a href="#findings">研究不正と故意</a>':''}<a href="#sources">出典の確認範囲</a>${papers.length?'<a href="#publications">論文別の確認記録</a>':''}<a href="#comparison">年表・年差・地域</a><a href="#reviews">再評価履歴</a><a href="#reuse">利用について</a>
  </details></aside></div></main>`;
}
