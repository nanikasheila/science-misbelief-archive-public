import {createHash} from 'node:crypto';
import {readInput} from './archive.mjs';
import plot from '../site/mercury.js';

const slug='lake-658-mercury';
const file='data/mercury.csv';
const sourceURL='https://static-content.springer.com/esm/art%3A10.1038%2Fs41586-021-04222-7/MediaObjects/41586_2021_4222_MOESM4_ESM.xlsx';
const workbookSHA256='0393d7051734df1ee72df20eab78e7e3f74174fe7ba36388f0ad33f350e3d0f6';
const transcriptionSHA256='6ab5bc921a058e9e915fc45c950a0dddece4aacb19bf70e46d8e00fd8a6df867';
const columns=['species','year','ambient_ng_g','lake_spike_ng_g','sum_ng_g'];
const codes={perch:'YP 1+',pike:'NP [standardized]',whitefish:'LW [standardized]'};

export function mercurySeries(article){
  if(article.slug!==slug||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const ref=article.references.find(r=>r.scope==='原著本文'&&r.urls.includes(sourceURL));
  if(!ref) throw Error(slug+': missing Figure 2 workbook citation');
  return {file,columns,source:ref.number,sourceURL,workbookSHA256,transcriptionSHA256,
    worksheet:'Figure 2a,b,c',cells:'A2:E46',codes,unit:'ng/g wet weight',
    start:2001,lastAddition:2007,end:2015,rows:45,missing:[{species:'perch',year:2009}],
    reportedZeros:[{species:'pike',year:2001},{species:'whitefish',year:2001}]};
}

export function mercuryRecords(text){
  const csv=text.replaceAll('\r\n','\n');
  const [header,...lines]=csv.trimEnd().split('\n');
  if(header!==columns.join(',')||lines.length!==45) throw Error('Invalid mercury header or row count');
  const rows=lines.map((line,i)=>{
    const [fish,y,...parts]=line.split(','),year=plot.years[i%15];
    if(fish!==Object.keys(codes)[Math.floor(i/15)]||y!==String(year)||parts.length!==3)
      throw Error('Invalid mercury row order');
    if(fish==='perch'&&year===2009){
      if(parts.some(v=>v!=='')) throw Error('Missing perch year must stay blank');
      return {fish,year,ambient:null,spike:null,sum:null};
    }
    if(parts.some(v=>!/^(?:0|[1-9]\d{0,2})\.\d{4}$/.test(v))) throw Error('Invalid mercury concentration');
    const [a,s,total]=parts.map(v=>Number(v.replace('.','')));
    if(a+s!==total||!a||(s===0)!==(year===2001&&fish!=='perch')) throw Error('Mercury sum or zero mismatch');
    return {fish,year,ambient:a/10000,spike:s/10000,sum:total/10000};
  });
  if(createHash('sha256').update(csv).digest('hex')!==transcriptionSHA256)
    throw Error('Mercury transcription changed; check against Source Data Fig. 2 before publishing');
  return {csv,rows};
}

function table(rows,fish){
  const cell=n=>n===null?'欠測':n.toFixed(2);
  return `<table data-fish="${fish}">
    <caption>${plot.species[fish]}（ng/g）</caption>
    <thead><tr><th scope="col">年</th><th scope="col">添加分</th><th scope="col">背景分</th><th scope="col">合計</th></tr></thead>
    <tbody>${rows.filter(r=>r.fish===fish).map(r=>`<tr data-year="${r.year}"><th scope="row">${r.year}</th>
      <td>${cell(r.spike)}</td><td>${cell(r.ambient)}</td><td>${cell(r.sum)}</td></tr>`).join('')}</tbody>
  </table>`;
}

function panel({source},rows){
  const state=plot.compare(rows);
  const fish=Object.entries(plot.species).map(([id,label])=>`<option value="${id}">${label}</option>`).join('');
  const years=selected=>plot.years.map(y=>`<option value="${y}"${y===selected?' selected':''}>${y}年</option>`).join('');
  return `<section data-mercury='${JSON.stringify(rows)}'>
    <h2 id="mercury" tabindex="-1">水銀が76%減ったのは、どの部分？</h2>
    <p>湖面に加えた水銀は、同位体の違いで追跡できます。2007年で添加をやめた後、その分と、ほかの由来の水銀を含む合計がどう変わったかを比べます。</p>
    <div class="hg-card">
      <div class="hg-controls" hidden data-interactive>
        <label>魚種<select id="hg-fish">${fish}</select></label>
        <label>基準年<select id="hg-start">${years(state.from)}</select></label>
        <label>比較年<select id="hg-end">${years(state.to)}</select></label>
      </div>
      <div class="hg-result" aria-live="polite" aria-atomic="true">${plot.metrics(state)}</div>
      <figure class="hg-figure">
        <figcaption>筋肉中の水銀濃度（ng/g）<span class="hg-key"><span>湖面への添加分</span><span>背景分</span></span></figcaption>
        <div class="hg-plot" aria-hidden="true">${plot.chart(state)}</div>
        <p>棒全体が合計です。下線は比較する2年、×は欠測です。魚種によって縦軸の目盛りが変わります。</p>
      </figure>
      <div class="hg-actions" hidden data-interactive>
        <button type="button" id="hg-default">2007年と2015年に戻す</button>
        <a class="hg-share" href="${plot.url(state).replaceAll('&','&amp;')}">この比較のリンク</a>
      </div>
      <details>
        <summary>15年分の数値を表で読む</summary>
        <p>原表の桁数で変化率を求め、表示だけを丸めています。2001年の大型魚の添加分は原表どおり0としています。検出限界があり、完全に存在しなかったという意味ではありません。</p>
        ${Object.keys(plot.species).map(k=>table(rows,k)).join('')}
      </details>
      <p>カワカマスとレイクホワイトフィッシュは体長をそろえた推定値、イエローパーチは平均値です。各年の魚の集団を比べています。同じ魚の体内に残った量の変化は、論文の図3を参照してください。</p>
      <div class="hg-links"><a href="#source-${source}">原著と図2の出典</a>
        <a href="../${file}" download>3魚種のCSV</a><a href="../data.html#mercury">数値の読み方</a></div>
    </div>
  </section>`;
}

export function mercuryData(root,articles){
  const files=new Map(),panels=new Map();
  const article=articles.find(a=>a.slug===slug);
  const series=article&&mercurySeries(article);
  if(series){
    const {csv,rows}=mercuryRecords(readInput(root,'site/mercury.csv'));
    files.set(file,csv);
    for(const name of ['mercury.css','mercury.js']) files.set(name,readInput(root,'site/'+name));
    panels.set(slug,panel(series,rows));
  }
  return {files,panels};
}

export function mercuryIndex(articles){
  if(!articles.find(a=>a.slug===slug)?.mercurySeries) return '';
  return `<h2 id="mercury">カナダの湖番号658で魚に残った水銀</h2>
    <p><a href="cases/${slug}.html#mercury">魚種と年を選んで比べる</a> ／ <a href="${file}" download>濃度のCSV</a>（45行） ／ <a href="${sourceURL}">原表（XLSX）</a></p>
    <p>Blanchfield ほか（<a href="https://doi.org/10.1038/s41586-021-04222-7">Nature, 2022</a>）の図2用データの「Figure 2a,b,c」シート、A2〜E46を使用。<code>perch</code> は1歳以上のイエローパーチ、<code>pike</code> はカワカマス、<code>whitefish</code> はレイクホワイトフィッシュ。後の2種は体長補正済みで、<a href="cases/${slug}.html#difference-length">補正の説明に差</a>があります。</p>
    <p>魚の筋肉で総水銀を測り、メチル水銀の指標としています。単位は湿重量あたりの ng/g。<code>ambient_ng_g</code> は背景分、<code>lake_spike_ng_g</code> は湖面に加えた分、<code>sum_ng_g</code> は両者の合計。背景分には人の活動に由来するものも含まれ得ます。</p>
    <p>変化率は（比較年の値 − 基準年の値）÷ 基準年の値 × 100。2009年のイエローパーチは空欄を保ち、2001年の大型魚の添加分は原表の0を残しました。欠測を含む比較や分母が0の比較の変化率は算出しません。</p>`;
}
