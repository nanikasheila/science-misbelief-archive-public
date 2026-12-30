import {escapeHTML as esc,cite} from './html.mjs';
import {readInput} from './archive.mjs';
import plot from '../site/measure.js';

function panel(t){
  const view=plot.compare(t);
  const names=t.rows.map(r=>r.name);
  const option=(n,label,selected)=>`<option value="${n}"${n===selected?' selected':''}>${esc(label)}</option>`;
  // Prefer fewer columns on the printed and script-free table. Preserve the
  // source order in the controls, CSV and untransposed data object.
  const flip=t.columns.length>t.rows.length;
  const head=(flip?names:t.columns).map(c=>`<th scope="col">${esc(c)}</th>`).join('');
  const cell=(i,j)=>`<td>${plot.format(t.rows[i].values[j],t.rows[i].notation?.[j])}</td>`;
  const body=(flip?t.columns:names).map((name,i)=>`<tr><th scope="row">${esc(name)}</th>${
    (flip?names:t.columns).map((_,j)=>flip?cell(j,i):cell(i,j)).join('')}</tr>`).join('');
  const chart=view.bars.map(({hide,label,width,ratio},i)=>`
      <div class="ms-line${i===view.ref-1?' ms-selected':''}">
        <dt>${esc(names[i])}</dt>
        <dd><span class="ms-track"${hide?' hidden':''} aria-hidden="true"><span style="width:${width}%"></span></span>
          <span class="ms-value">${label}</span><span class="ms-ratio">${ratio}</span></dd>
      </div>`).join('');
  const {columns,unit,rows,benchmark,rangeIssues}=t;
  return `<section class="ms-card" id="${t.anchor}" tabindex="-1" data-measure="${esc(JSON.stringify({columns,unit,rows,benchmark,rangeIssues}))}">
    <h3>${esc(t.title)}</h3>
    <div class="ms-controls" hidden data-interactive>
      ${columns.length>1?`<label>比べる対象<select class="ms-column">${columns.map((s,i)=>option(i+1,s+(rangeIssues?.[i]?'（原表に矛盾）':''),1)).join('')}</select></label>`:''}
      <label>倍率の基準<select class="ms-base">${benchmark?option(0,benchmark.name,view.ref):''}${names.map((s,i)=>option(i+1,s,view.ref)).join('')}</select></label>
    </div>
    ${columns.length>1?'<label class="ms-size" hidden data-interactive><input type="checkbox" class="ms-local"> 選んだ対象に目盛りを合わせる</label>':''}
    <div aria-live="polite">
      <div class="ms-head">
        <div><span>測定値</span><strong class="ms-heading">${esc(columns[0])}（${esc(unit)}）</strong></div>
        <div><span>倍率の基準</span><strong class="ms-reference">${esc(view.name)}　${view.label}</strong></div>
      </div>
      <p class="ms-warning">${view.warning}</p>
      <dl class="ms-bars${view.marker?' ms-marked':''}"${view.marker?` style="--ms-at:${view.marker}"`:''}>${chart}</dl>
    </div>
    <p class="ms-scale"><span class="ms-key"${view.marker?'':' hidden'}>縦線が倍率の基準です。</span><span class="ms-legend" aria-live="polite">${esc(view.scale)}</span>倍率は当サイトの計算です。</p>
    <div hidden class="ms-actions" data-interactive><button type="button" class="ms-reset">最初の比較に戻す</button>
      <a class="ms-share" href="?${t.anchor}=${view.query}#${t.anchor}">この比較のリンク</a></div>
    <details>
      <summary>すべての数値を見る</summary>
      <div class="ms-raw" tabindex="0" role="region" aria-label="${esc(t.title)}の数値表">
        <table><caption>${esc(t.title)}（${esc(unit)}）</caption>
          <thead><tr><th scope="col">${flip?'対象':'条件'}</th>${head}</tr></thead><tbody>${body}</tbody>
        </table>
      </div>
      ${benchmark?`<p>${esc(benchmark.name)}　${plot.format(benchmark.value)} ${esc(unit)}</p>`:''}
    </details>
    ${rangeIssues?`<p class="ms-caution">原表に矛盾があります。${rangeIssues.map((msg,j)=>msg?esc(columns[j])+'は'+msg+'ため、棒と倍率を省きます。':'').join('')}</p>`:''}
    <p class="ms-note">${esc(t.note)}${cite(t.sources)}</p>
  </section>`;
}

export function measureData(root,articles){
  const files=new Map(),panels=new Map();
  for(const c of articles){
    if(!c.evidence?.measurements) continue;
    panels.set(c.slug,`<section aria-labelledby="measurements">
      <h2 id="measurements">条件別の測定値</h2>
      ${c.evidence.measurements.map(panel).join('')}
      <a class="matrix-more" href="../data.html#measurements">集計方法と測定値のCSVを見る →</a>
    </section>`);
  }
  if(panels.size) for(const asset of ['measure.js','measure.css']) files.set(asset,readInput(root,'site/'+asset));
  return {files,panels};
}

export function measureIndex(articles){
  const entries=articles.filter(c=>c.evidence?.measurements);
  if(!entries.length) return '';
  return `<h2 id="measurements">条件別の測定値</h2>
    <p>記事で対象と基準を選ぶと、各条件での測定値が基準の何倍かを比べられます。値がない場合や基準が0の場合、倍率は「—」で示します。表示した倍率は資料の数値から求めた参考値です。</p>
    <ul>${entries.map(c=>`<li>${esc(c.title)}<br>${c.evidence.measurements.map(t=>
      `<a href="${esc(c.url)}#${t.anchor}">${esc(t.title)}（${esc(t.unit)}）</a>`).join(' ／ ')}</li>`).join('')}</ul>
    <p><a href="data/measurements.csv" download>測定表のCSV</a>では1行が数値表の1マスです。<code>value</code> は資料の小数桁を残した値で、数値がない箇所は空欄、<code>reported</code> は false。資料が n.d. と記した場合は <code>notation</code> に残し、0とも空欄とも区別します。共通の比較値がある表では <code>benchmark</code> と <code>benchmarkValue</code> に名前と値を記録しています。平均と範囲が矛盾する列には <code>rangeIssue</code> に理由を記録します。原表の数値は残し、棒や倍率の計算から外します。引用元と測定条件は各表の注記を参照してください。</p>`;
}
