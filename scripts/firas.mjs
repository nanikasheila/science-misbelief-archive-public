import {createHash} from 'node:crypto';
import {readInput} from './archive.mjs';
import plot from '../site/firas.js';

const slug='cmb-sky-temperature';
const file='data/firas.csv';
export const sourceURL='https://lambda.gsfc.nasa.gov/data/cobe/firas/monopole_spec/firas_monopole_spec_v1.txt';
const explanation='https://lambda.gsfc.nasa.gov/product/cobe/firas_monopole_spect.html';
const paper='https://arxiv.org/pdf/astro-ph/9605054';
const sourceSHA256='df793c3dca09ebfa7dbc5aa0ec1951daa8884431bc30eff28a710d7516cf50fa';
const transcriptionSHA256='77cd82c3137a618751eca06e4930474ca1228d3d27452ad9b63485e8d985c8a7';
const columns=['wavenumber_cm_inv','intensity_MJy_sr','residual_kJy_sr','uncertainty_kJy_sr','galaxy_kJy_sr'];

export function firasSeries(article){
  if(article.slug!==slug||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const required=(url,scope)=>{
    const ref=article.references.find(r=>r.urls.includes(url)&&r.scope===scope);
    if(!ref) throw Error(slug+': missing FIRAS citation '+url);
    return ref.number;
  };
  return {file,columns,sourceURL,sourceSHA256,transcriptionSHA256,rows:43,temperatureK:2.725,
    source:required(sourceURL,'原資料'),description:required(explanation,'機関解説'),
    table:required(paper,'原著本文'),version:'v1 (2005-05)',originalTable:4,
    uncertainty:'1σ',reference:'intensity_MJy_sr − residual_kJy_sr / 1000'};
}

export function firasRecords(text){
  const csv=text.replaceAll('\r\n','\n');
  const [header,...lines]=csv.trimEnd().split('\n');
  if(header!==columns.join(',')||lines.length!==43) throw Error('Invalid FIRAS header or row count');
  let last=0;
  const rows=lines.map((line,i)=>{
    const m=/^(\d{1,2}\.\d{2}),(\d{1,3}\.\d{3}),(-?\d{1,3}),([1-9]\d{0,2}),(-?\d{1,3})$/.exec(line);
    if(!m) throw Error('Invalid FIRAS cell in row '+(i+1));
    const wave=Number(m[1]),intensity=Number(m[2].replace('.',''));
    const [residual,error,galaxy]=m.slice(3).map(Number);
    if(!(wave>last)||intensity<=0||intensity-residual<=0) throw Error('Invalid FIRAS order or intensity');
    last=wave;
    return {wave,intensity,residual,error,galaxy};
  });
  if(createHash('sha256').update(csv).digest('hex')!==transcriptionSHA256)
    throw Error('FIRAS data changed. Compare all five columns with NASA LAMBDA and the four shared columns with Table 4.');
  return {csv,rows};
}

function panel({source,description,table},rows){
  const initial=plot.select(rows);
  const body=rows.map((r,i)=>`<tr${i===initial.index?' class="fr-chosen"':''}>
    <th scope="row">${r.wave.toFixed(2)}</th><td>${plot.amount(r.intensity)}</td><td>${r.residual}</td>
    <td>${r.error}</td><td>${r.galaxy}</td></tr>`).join('');
  return `<section data-firas='${JSON.stringify(rows)}'>
    <h2 id="firas" tabindex="-1">黒体放射の曲線にどこまで合うか</h2>
    <p>衛星COBEが観測した背景放射の明るさを43点で比べます。横軸は波数で、1 cmにいくつ波が入るかを表します。右ほど波長が短く、周波数が高くなります。</p>
    <div class="fr-card">
      <div class="fr-shortcuts" data-interactive hidden>
        <button type="button" data-choose="peak">最も明るい点</button>
        <button type="button" data-choose="raw">差が最大の点</button>
        <button type="button" data-choose="sigma">差 ÷ 1σ が最大の点</button>
      </div>
      <div class="fr-controls" hidden data-interactive>
        <label>波数を選ぶ<input id="fr-wave" type="range" min="1" max="43" step="1" value="${initial.index+1}"></label>
        <label>下の図の縦軸<select id="fr-mode">
          <option value="sigma">差 ÷ 不確かさ（1σ）</option>
          <option value="raw">強度の差（kJy/sr）</option>
        </select></label>
      </div>
      <div class="fr-summary" aria-live="polite" aria-atomic="true">${plot.summary(initial)}</div>
      <div class="fr-top">${plot.chart(rows,initial,true)}</div>
      <div class="fr-bottom">${plot.chart(rows,initial,false)}</div>
      <div class="fr-links" hidden data-interactive>
        <button type="button" class="fr-reset">最初の表示に戻す</button>
        <a class="fr-share" href="?wave=5.45&amp;units=sigma#firas">この比較のリンク</a>
      </div>
      <p>差が最も大きいのは右端の21.33 cm⁻¹で、−432 ± 282 kJy/srです。不確かさで割ると11.80 cm⁻¹のほうが目立ちます（+58 ÷ 23 ≈ +2.52）。大小は符号を除いて比べています。</p>
      <p>1σは各点の不確かさの目安です。43点の中から目立つ点を選んでおり、点どうしの誤差にも相関があります。この値だけでは曲線全体が黒体から外れているかは判定できません。</p>
      <details>
        <summary>全43点の数値と単位を見る</summary>
        <p>強度のみ MJy/sr、ほかの明るさは kJy/sr です。1 MJy は1,000 kJy。銀河の列は銀河の極の方向のモデル値です。背景放射の公開強度から改めて引く必要はありません。</p>
        <div class="fr-scroll" tabindex="0" role="region" aria-label="43点のスペクトル">
          <table><caption>COBE / FIRAS　NASA LAMBDA 配布表 v1</caption>
            <thead><tr><th scope="col">波数<br>cm⁻¹</th><th scope="col">強度<br>MJy/sr</th>
              <th scope="col">差<br>kJy/sr</th><th scope="col">1σ<br>kJy/sr</th>
              <th scope="col">銀河<br>kJy/sr</th></tr></thead>
            <tbody>${body}</tbody></table>
        </div>
      </details>
      <div class="fr-links">
        <a href="#source-${source}">NASAの原表</a><a href="#source-${description}">校正の説明</a>
        <a href="#source-${table}">論文の表4</a><a href="../${file}" download>43点のCSV</a>
        <a href="../data.html#firas">データの読み方</a>
      </div>
    </div>
  </section>`;
}

export function firasData(root,articles){
  const files=new Map(),panels=new Map();
  const article=articles.find(a=>a.slug===slug);
  const info=article&&firasSeries(article);
  if(info){
    const {csv,rows}=firasRecords(readInput(root,'site/firas.csv'));
    files.set(file,csv);
    for(const asset of ['firas.css','firas.js']) files.set(asset,readInput(root,'site/'+asset));
    panels.set(slug,panel(info,rows));
  }
  return {files,panels};
}

export function firasIndex(articles){
  if(!articles.find(a=>a.slug===slug)?.firasSeries) return '';
  return `<h2 id="firas">宇宙マイクロ波背景放射のスペクトル</h2>
    <p><a href="cases/${slug}.html#firas">黒体との差を比べる図</a>に使った
    <a href="${file}" download>43点のCSV</a>です。NASA LAMBDAの配布表 v1 の5列を順に収録しました。
    波数は cm⁻¹、強度は MJy/sr、残差・不確かさ・銀河のモデルは kJy/sr です。波数に29.9792458を掛けると周波数（GHz）に換算できます。</p>
    <p>強度は、更新された校正での2.725 Kの黒体の明るさに1996年の論文表4の残差を足した値です。
    図の線は <code>intensity_MJy_sr − residual_kJy_sr / 1000</code>、下の図の標準化したずれは
    <code>residual_kJy_sr / uncertainty_kJy_sr</code> です。元の温度の独立した推定や、点どうしの誤差の相関を無視した検定には使えません。</p>
    <p><a href="${sourceURL}">NASAの配布表</a>と<a href="${explanation}">校正について</a>。JSONの <code>firasSeries</code> に各出典の番号、ファイルの照合用ハッシュ、単位を含む列名を記録しています。</p>`;
}
