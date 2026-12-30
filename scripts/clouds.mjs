import {readInput} from './archive.mjs';
import calculator from '../site/clouds.js';

const slug='earthquake-clouds-japan';
const doi='10.5194/nhess-15-1061-2015';
const columns='type,start_utc,end_utc,magnitude,source_table,source_row,doi';
const file='data/clouds.csv';
export function cloudSeries(a) {
  if(a.slug!==slug||(a.status??a.meta?.検証状態)!=='出典確認済み') return;
  const source=a.references.find(r=>r.urls.includes('https://doi.org/'+doi)&&r.scope==='原著本文');
  if(!source) throw Error(slug+': missing cloud study citation');
  return {source:source.number,doi,file,columns:columns.split(','),clouds:23,quakes:14,
    startUTC:'2010-01-01T00:00:00Z',endUTCExclusive:'2014-01-01T00:00:00Z',license:'CC BY 3.0'};
}
export function parseClouds(csv) {
  const [header,...rows]=csv.trimEnd().split('\n');
  const clouds=[],quakes=[];
  if(header!==columns||rows.length!==37) throw Error('Unexpected cloud study header or number of rows');
  for(const [i,line] of rows.entries()){
    const [type,from,to,m,table,row,ref,...rest]=line.split(',');
    const time=Date.parse(from),stop=Date.parse(to);
    const invalid=()=>{throw Error('Invalid cloud study record '+(i+2))};
    const timestamp=(raw,n)=>Number.isFinite(n)&&n>=Date.UTC(2010,0)&&n<Date.UTC(2014,0)&&
      new Date(n).toISOString().replace('.000Z','Z')===raw;
    if(rest.length||ref!==doi||!timestamp(from,time)) invalid();
    if(i<23){
      if(table!=='1'||row!==String(i+1)||type!=='cloud'||m!==''||!timestamp(to,stop)||
        !from.endsWith(':00:00Z')||!to.endsWith(':00:00Z')||stop<=time||clouds.at(-1)?.to>=time) invalid();
      clouds.push({from:time,to:stop});
    }else{
      if(table!=='2'||row!==String(i-22)||type!=='quake'||to!==''||!/^(5\.\d|6\.0)$/.test(m)||
        quakes.at(-1)?.time>=time) invalid();
      quakes.push({time,mag:Number(m)});
    }
  }
  return {clouds,quakes};
}
export function cloudData(root,articles){
  const files=new Map(),panels=new Map();
  const a=articles.find(a=>a.slug===slug);
  const series=a&&cloudSeries(a);
  if(series){
    const csv=readInput(root,'site/clouds.csv');
    const data=parseClouds(csv);
    files.set(file,csv);
    for(const f of ['clouds.css','clouds.js']) files.set(f,readInput(root,'site/'+f));
    panels.set(slug,cloudPanel(series.source,data));
  }
  return {files,panels};
}
export function cloudIndex(articles) {
  if(!articles.some(a=>a.slug===slug&&a.cloudSeries)) return '';
  return `<h2 id="clouds">雲と地震の時刻</h2>
    <p><a href="cases/${slug}.html#windows">雲の後、何日までを数えるか</a> ／ <a href="${file}" download>観測時刻のCSV</a>（雲23期間、地震14件）</p>
    <p>イタリア周辺の2010〜2013年の記録です。雲の行には出現・消失の概時、地震の行には発生時刻と規模を収録しました。時刻は協定世界時（UTC）、表と行の番号は掲載順です。雲の秒・分のゼロは書式をそろえたものです。</p>
    <p>Thomas, Masci &amp; Love（2015）<a href="https://doi.org/${doi}">On a report that the 2012 M6.0 earthquake in Italy was predicted after seeing an unusual cloud formation</a>（<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>）の表1・2から抜粋し、日付と時刻を統一して結合しました。図と集計は本サイトで作成しました。</p>`;
}
function cloudPanel(ref,data) {
  const {summaryHTML,list,quakes}=calculator.view(data,30,5);
  return `<section class="cl-panel" data-clouds='${JSON.stringify(data)}'>
    <h2 id="windows" tabindex="-1">雲の後、何日までを数えるか</h2>
    <p>イタリア周辺で4年間に記録された雲と地震を、時刻だけで照らし合わせます。ある雲の後に地震があったとして、ほかの雲の後はどうでしょう。</p>
    <div class="cl-card">
      <div class="cl-controls" hidden>
        <div class="cl-options"><label for="cl-range">雲の出現から <b class="cl-day">30日間</b></label>
        <label>地震の規模 <select><option value="5.0">M5.0以上</option><option value="5.5">M5.5以上</option><option value="6.0">M6.0以上</option></select></label></div>
        <input id="cl-range" type="range" min="1" max="90" step="1" value="30">
        <div class="cl-quick">${[1,10,30,60,90].map(d=>`<button type="button" value="${d}">${d}日</button>`).join('')}</div>
      </div>
      <div class="cl-results">${summaryHTML}</div>
      <div class="sr cl-readout" role="status" aria-atomic="true"></div>
      <a class="cl-share" hidden href="?days=30&amp;mag=5.0#windows">この条件のリンク</a>
    </div>
    <p>日数を広げると、地震を含む機会も増えます。近い時刻の地震が集中し、複数の雲の後に同じ地震が入ることもあります。この重なりだけで、偶然を超えて予知できたかは分かりません。</p>
    <details><summary>雲の出現から見た内訳（UTC）</summary>
      <p>雲が現れた時刻と、その後の指定期間に起きた対象の地震を並べています。同じ地震が複数の行に現れます。</p>
      <ol class="cl-list">${list}</ol></details>
    <details><summary>地震から見た内訳（UTC）</summary>
      <p>前に雲がいくつあっても、同じ地震は一度だけ数えます。時刻は分までの表示です。</p>
      <ol class="cl-quakes">${quakes}</ol></details>
    <details><summary>資料の範囲と数え方</summary>
      <p>2010年1月1日から2013年12月31日まで。線状の雲は論文の図1で24枚、表1では出現から消失までが23期間です。5月5日と6日の2枚は同じ期間です。地震は表2の北緯35〜48度、東経6〜20度、M5以上の14件を使いました。</p>
      <p>1日は24時間。雲の出現時刻を過ぎてから指定日数がたつ瞬間までを数えます。帯は4年の範囲で切り、重なる時間は一度だけ加算。丸は発生時刻に沿って置き、近いものは縦にずらしました。観測を始める前の雲も終了後の地震も補っていません。</p>
      <p>予知の例とされた4月22日の画像を含む雲は、表1では4月21日20時に始まります。図の起点は予知の連絡日とは違います。期間と規模を選ぶ計算は、当時の予測の採点や研究者による統計検定ではありません。</p></details>
    <p class="cl-source">Thomas・Masci・Love（2015年）<a href="#source-${ref}">表1・2 [${ref}]</a> より作成（CC BY 3.0）<br><a href="../${file}" download>観測時刻のCSV</a>　<a href="../data.html#clouds">出典と利用条件</a></p>
  </section>`;
}
