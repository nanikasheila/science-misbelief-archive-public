// FOC Instrument Handbook, version 5.0, printed page 48, Table 8.
import {createHash} from 'node:crypto';
import {readInput} from './archive.mjs';
import plot from '../site/foc.js';

const slug='hubble-mirror-tests',file='data/foc.csv';
const sourceURL='https://ntrs.nasa.gov/api/citations/19940032288/downloads/19940032288.pdf';
const sourceSHA256='2150011b80f4742d0a306a0707b32b7b1f6cd51eff1d62e36e03ab0e5971650e';
const transcriptionSHA256='6b6024519f8b8d3e46d0a73ccdf264c6893d80a02ef8e26e8bfbb9ba3f485b41';
const filters=plot.filters;
const header=['pixels','radius_arcsec',...filters];
const columns=[...header,'area_radius_arcsec','radius_differs'];
const scale=0.01435;

export function focSeries(article){
  if(article.slug!==slug||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const ref=article.references.find(r=>r.scope==='原資料'&&r.urls.includes(sourceURL));
  if(!ref) throw Error(slug+': missing FOC handbook citation');
  return {file,columns,source:ref.number,sourceURL,sourceSHA256,version:'5.0',table:8,page:48,
    pdfPage:60,rows:24,filters,normalizationArcsec:1,arcsecPerPixel:scale,scaleUncertainty:0.0002,
    radiusDifferences:[1,1085]};
}

export function focRecords(source){
  const text=source.replaceAll('\r\n','\n');
  if(createHash('sha256').update(text).digest('hex')!==transcriptionSHA256)
    throw Error('Recheck FOC Table 8 against the scan before updating the transcription hash');
  const [names,...lines]=text.trimEnd().split('\n');
  if(names!==header.join(',')||lines.length!==24) throw Error('Invalid FOC header or row count');
  const csv=[columns.join(',')];
  const rows=[];
  for(const line of lines){
    const [count,radius,...values]=line.split(',');
    if(values.length!==filters.length||!/^[1-9]\d*$/.test(count)||
       ![radius,...values].every(x=>/^0\.\d{3}$/.test(x))) throw Error('Invalid FOC value');
    const r={n:Number(count),radius:Number(radius.slice(2))};
    r.computed=(Math.sqrt(r.n/Math.PI)*scale).toFixed(3);
    r.differs=r.computed!==radius;
    filters.forEach((f,i)=>{r[f]=Number(values[i].slice(2));});
    const prior=rows.at(-1);
    if(prior&&(r.n<=prior.n||r.radius<=prior.radius||filters.some(f=>r[f]<prior[f])))
      throw Error('Check FOC ordering or energy fractions');
    rows.push(r);
    csv.push([line,r.computed,Number(r.differs)].join(','));
  }
  return {rows,csv:csv.join('\r\n')+'\r\n'};
}
export function focData(root,articles){
  const files=new Map(),panels=new Map();
  const article=articles.find(c=>c.slug===slug);
  const series=article&&focSeries(article);
  if(series){
    const data=focRecords(readInput(root,'site/foc/table8.csv'));
    files.set(file,data.csv);
    for(const name of ['foc.css','foc.js']) files.set(name,readInput(root,'site/'+name));
    panels.set(slug,panel(series,data.rows));
  }
  return {files,panels};
}

function panel(series,rows){
  const initial=plot.settings(rows);
  const options=selected=>filters.map(f=>`<option${f===selected?' selected':''}>${f}</option>`).join('');
  const point=rows.indexOf(initial.selected);
  return `<section class="foc-study" data-foc='${JSON.stringify(rows)}'>
    <h2 id="foc" tabindex="-1">星の光は、どれだけ中心に集まったか</h2>
    <p>1993年に光学系を補正した後の微光天体カメラ（FOC）の記録です。星像の中心に円を描き、円の中に入る光の割合を調べます。フィルターごとに半径1秒角までの光を100％としています。</p>
    <div class="foc-card">
      <div class="foc-pick" hidden data-interactive>
        <label>● フィルター1<select id="foc-a">${options(initial.left)}</select></label>
        <label>□ フィルター2<select id="foc-b">${options(initial.right)}</select></label>
      </div>
      <div class="foc-result" aria-live="polite" aria-atomic="true">${plot.summary(initial)}</div>
      <div class="foc-caption">円の中に入る光の割合</div>
      <div class="foc-axes" aria-hidden="true">
        <div class="foc-y"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
        <svg class="foc-points" width="100%" height="100%" focusable="false">${plot.graph(rows,initial)}</svg>
        <div class="foc-x"><span>0</span><span>0.1</span><span>0.2</span><span>0.3</span></div>
      </div>
      <div class="foc-unit">原表の半径（秒角）</div>
      <div hidden data-interactive>
        <label for="foc-range">測る範囲を選ぶ</label>
        <div class="foc-control">
          <button type="button" id="foc-less" aria-label="一つ小さい範囲へ">−</button>
          <input type="range" min="0" max="${rows.length-1}" value="${point}" id="foc-range">
          <button type="button" id="foc-more" aria-label="一つ大きい範囲へ">＋</button>
        </div>
        <div class="foc-jumps">
          <button type="button" data-pixels="1">中心の1画素</button>
          <button type="button" data-pixels="137">0.095秒角</button>
          <button type="button" data-pixels="1085">1,085画素</button>
          <button type="button" data-pixels="1741">最も広い範囲</button>
        </div>
      </div>
      <p class="foc-guide">${plot.guide(rows,initial)}</p>
      <p>点は表8にある24通りの測定範囲です。間の値は推定していません。分母がフィルターごとに違うので、この図で比べられるのは光の集まり方です。星の明るさの比は求められません。</p>
      <details class="foc-details">
        <summary>選んだ2種類の数値表と半径の検算</summary>
        <p class="foc-check">${plot.check(initial.selected)}</p>
        <p>＊の行は手引きにある式と画素の尺度から求めた値が原表と異なります。図の横軸は原表の値です。中心の1画素だけの行は0秒角と表記されています。</p>
        <table class="foc-table">${plot.table(rows,initial)}</table>
      </details>
      <div class="foc-links">
        <a class="foc-share" hidden data-interactive href="${plot.url(initial).replaceAll('&','&amp;')}">この条件のリンク</a>
        <a href="#source-${series.source}">出典 ${series.source} の表8</a>
        <a href="../${file}" download>9種類のCSV</a>
        <a href="../data.html#foc">計算方法</a>
      </div>
    </div>
  </section>`;
}
export function focIndex(articles){
  const series=articles.find(a=>a.slug===slug)?.focSeries;
  if(!series) return '';
  return `<h2 id="foc">ハッブルの星像と光の割合</h2>
    <p><a href="cases/${slug}.html#foc">フィルターを比べる</a> ／ <a href="${file}" download>9種類のCSV</a>（24行） ／ <a href="${sourceURL}#page=60">1994年の手引き、表8</a></p>
    <p>微光天体カメラの補正後の光学系（F/96）で、画素数 <code>pixels</code> と原表の半径 <code>radius_arcsec</code>（秒角）、9種類のフィルターごとの光の割合を転記しました。各列で半径1秒角までの光を1としています。範囲の外にも光があり、特に紫外線では無視できないことがあります（第6.3節）。</p>
    <p><code>area_radius_arcsec</code> は、画素数を円周率で割った値の平方根に、1画素当たり0.01435秒角を掛けて小数第3位に丸めた値です。表の下の式と第6.12節の尺度（±0.0002秒角）の中心値を使いました。原表と異なる2行は <code>radius_differs</code> を1、その他は0としました。誤植や測定の有意差を示す判定ではありません。</p>`;
}
