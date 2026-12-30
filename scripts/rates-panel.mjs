import {escapeHTML as esc,cite} from './html.mjs';
import {readInput} from './archive.mjs';
import plot from '../site/rates.js';

function panel(t){
  const {groups,rows,unit}=t;
  const view=plot.compare(t);
  const records=view.rows.map(({name,values,flip,comparison})=>`
    <div class="rt-row">
      <h4>${esc(name)}</h4>
      <dl>${values.map((v,j)=>`
        <div class="rt-pair">
          <dt>${esc(groups[j])}</dt>
          <dd><span class="rt-track" aria-hidden="true"><span style="width:${v.width}%"></span></span>
            <span class="rt-fraction">${v.fraction}</span><strong>${esc(v.label)}</strong></dd>
        </div>`).join('')}
      </dl>
      <p><span class="rt-difference">${esc(comparison)}</span>${flip?'<span class="rt-flip">実数と割合で逆転</span>':''}</p>
    </div>`).join('');
  return `<section class="rt-card" id="${t.anchor}" tabindex="-1" data-rates="${esc(JSON.stringify({groups,rows,unit}))}">
    <h3>${esc(t.title)}</h3>
    <p class="rt-key">${esc(t.outcome)} / 対象の総数（${esc(unit)}）</p>
    <div class="rt-controls" hidden>
      <div role="group" aria-label="${esc(t.title)}の表示">
        <button type="button" data-mode="share" aria-pressed="true">割合で比べる</button>
        <button type="button" data-mode="count" aria-pressed="false">実数で比べる</button>
      </div>
      <a class="rt-share" href="?${t.anchor}=share#${t.anchor}">この比較のリンク</a>
    </div>
    <p class="rt-scale" aria-live="polite">${esc(view.scale)}</p>
    ${records}
    <p class="rt-note">${esc(t.note)}${cite(t.sources)}</p>
  </section>`;
}

export function ratesData(root,articles){
  const files=new Map(),panels=new Map();
  for(const c of articles){
    if(!c.evidence?.rateTables) continue;
    panels.set(c.slug,`<section aria-labelledby="rates">
      <h2 id="rates">実数と割合</h2>
      <p>何件あったかと、全体のうちどれだけを占めたかを比べます。割合と差は、出典の分子と分母から当サイトで計算しました。</p>
      ${c.evidence.rateTables.map(panel).join('')}
      <a class="matrix-more" href="../data.html#rates">計算方法と分子・分母のCSVを見る →</a>
    </section>`);
  }
  if(panels.size) for(const name of ['rates.css','rates.js']) files.set(name,readInput(root,'site/'+name));
  return {files,panels};
}

export function ratesIndex(articles){
  const entries=articles.filter(c=>c.evidence?.rateTables);
  if(!entries.length) return '';
  return `<h2 id="rates">実数と割合</h2>
    <p>年や条件ごとに、2群の実数と割合を切り替えて比べます。「実数と割合で逆転」は、実数の多い方が分母で割ると小さくなる行です。割合の差は両群の百分率を引いた値で、差の統計的な確かさや原因を示すものではありません。</p>
    <ul>${entries.map(c=>`<li>${esc(c.title)}<br>${c.evidence.rateTables.map(t=>
      `<a href="${esc(c.url)}#${t.anchor}">${esc(t.title)}</a>`).join(' ／ ')}</li>`).join('')}</ul>
    <p><a href="data/rates.csv" download>分子と分母のCSV</a>には1行につき1群を収録。全行が重複せず原資料で総数を確認できたときだけ、その値を <code>total</code> に収録し、分母の合計と照合しています。表によって同じ調査が複数の行に含まれるため、行どうしの足し合わせには注意してください。</p>`;
}
