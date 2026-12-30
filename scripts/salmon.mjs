import {createHash} from 'node:crypto';
import {readInput} from './archive.mjs';
import plot from '../site/salmon.js';

const slug='salmon-upstream-pcbs';
const file='data/salmon.csv';
const sourceURL='https://ndownloader.figshare.com/files/4141645';
const pdfSHA256='8e8050bcd186435379510a766adb6c10cbd70ace3cc36ea91609961d3740dc8e';
const transcriptionSHA256='b97b060cce6f89d1eb6bfc65dfe357ea0b12ade3a715d7ed8e4011b7a0e3c55c';
const columns='page,row,basin,stream,salmon,resident,date,fish_n,excluded,pcb_ug_kg,dde_ug_kg,pbde_ug_kg'.split(',');

export function salmonSeries(article){
  if(article.slug!==slug||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const ref=article.references.find(r=>r.scope==='原資料'&&r.urls.includes(sourceURL));
  if(!ref) throw Error(slug+': missing Table S4 citation');
  return {file,columns,source:ref.number,sourceURL,pdfSHA256,transcriptionSHA256,
    table:'S4',unit:'µg/kg wet weight',rowUnit:'resident fish sample (single or composite)',
    sourceRows:245,omittedSalmonAndEggs:98,rows:147,excluded:[{page:9,row:37}],
    missingFishN:[{page:10,row:20},{page:10,row:23}],included:{Yes:84,No:62}};
}

export function salmonRecords(text){
  const csv=text.replaceAll('\r\n','\n');
  const [header,...lines]=csv.trimEnd().split('\n');
  if(header!==columns.join(',')||lines.length!==147) throw Error('Invalid salmon header or row count');
  const keys=new Set();
  const rows=lines.map(line=>{
    const [p,r,lake,stream,run,fish,date,n,skip,...values]=line.split(',');
    const key=p+'-'+r;
    if(keys.has(key)||!Object.hasOwn(plot.lakes,lake)||!Object.hasOwn(plot.species,fish)||
      !/^[A-Za-z. ]+$/.test(stream)||!['Yes','No'].includes(run)||!/^20(?:0[789]|10)-\d\d-\d\d$/.test(date))
      throw Error('Invalid salmon sample '+key);
    keys.add(key);
    if(skip!==(key==='9-37'?'1':'0')) throw Error('Invalid outlier designation '+key);
    if(['10-20','10-23'].includes(key)?n!=='':!/^[1-9]\d*$/.test(n)) throw Error('Invalid composite size '+key);
    if(values.length!==3||values.some(v=>!/^\d+(?:\.\d{1,2})?$/.test(v))) throw Error('Invalid concentration '+key);
    return {lake,stream,run,fish,key,date,n,excluded:skip==='1',values,
      amount:values.map(v=>Math.round(Number(v)*100))};
  });
  if(createHash('sha256').update(csv).digest('hex')!==transcriptionSHA256)
    throw Error('Salmon transcription changed; compare with Table S4 before publishing');
  return {csv,rows};
}

function samples(rows){
  const headings=plot.compounds.map(c=>`<th scope="col" data-chemical="${c}">${c}</th>`).join('');
  return `<table>
    <caption>採取した川と魚、遡上の有無、濃度（µg/kg）</caption>
    <thead><tr><th scope="col">試料</th><th scope="col">遡上</th>${headings}</tr></thead>
    <tbody>${rows.map(({key,stream,fish,run,date,n,excluded,values})=>`<tr>
      <th scope="row">${stream} ／ ${fish}<small>${date}　${n?n+'匹':'匹数不明'}　S${key}${excluded?'（外れ値）':''}</small></th>
      <td>${run==='Yes'?'あり':'なし'}</td>
      ${values.map((v,i)=>`<td data-chemical="${plot.compounds[i]}">${v}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

function panel({source},rows){
  const state=plot.compare(rows);
  const options=choices=>Object.entries(choices).map(([v,k])=>`<option value="${v}">${k}</option>`).join('');
  const streams=Object.entries(plot.lakes).map(([key,label])=>{
    const names=new Set(rows.filter(r=>r.lake===key).map(r=>r.stream));
    return `<optgroup label="${label}に注ぐ川">${[...names].sort().map(s=>`<option>${s}</option>`).join('')}</optgroup>`;
  }).join('');
  const data=rows.map(({lake,stream,run,fish,excluded,amount})=>({lake,stream,run,fish,excluded,amount}));
  return `<section data-salmon='${JSON.stringify(data)}'>
    <h2 id="salmon" tabindex="-1">サケが来る川では、どの魚も高い？</h2>
    <p>サケの遡上がある区間と、ない区間を比べます。サケ自身や卵を除き、川にすむ魚を調べた試料を一つずつ数えました。複数の魚を混ぜた試料も1点です。</p>
    <div class="sl-card">
      <div hidden data-interactive>
        <div class="sl-controls">
          <label>流域・川<select id="sl-area"><option value="all">全流域</option>${options(plot.lakes)}${streams}</select></label>
          <label>魚種<select id="sl-species"><option value="all">全魚種</option>${options(plot.species)}</select></label>
          <label>物質<select id="sl-compound">${plot.compounds.map(s=>`<option>${s}</option>`).join('')}</select></label>
        </div>
        <label class="sl-toggle"><input type="checkbox" id="sl-include">ルート川の外れ値を戻す</label>
      </div>
      <div class="sl-result" aria-live="polite" aria-atomic="true">${plot.metrics(state)}</div>
      <div class="sl-bins">${plot.chart(state)}</div>
      <div class="sl-actions" hidden data-interactive><button id="sl-reset" type="button">最初の条件に戻す</button>
        <a class="sl-share" href="${plot.url(state).replaceAll('&','&amp;')}">この比較のリンク</a></div>
      <details class="sl-samples">
        <summary>外れ値を含む全147試料を見る</summary>
        <p>S9-37は補足表S4のページ番号S9、上から37番目の試料を指します。物質の濃度は魚の湿重量あたりです。</p>
        ${samples(rows)}
      </details>
      <p>初期表示は著者の除外注記に従い、ルート川の1試料（PCB 2,290 µg/kg）を除いています。この試料を加えた場合や、条件で絞った結果は当サイトの試算です。</p>
      <p>同じ川や同じ日に採れた魚も含まれます。試料の数は独立した調査の回数を示しません。地点と採取年には<a href="#difference-peterson">原表の間で違い</a>があります。</p>
      <div class="sl-links"><a href="#source-${source}">補足表の出典</a> <a href="../${file}" download>147試料のCSV</a> <a href="../data.html#salmon">集計方法</a></div>
    </div>
  </section>`;
}

export function salmonData(root,articles){
  const files=new Map(),panels=new Map();
  const article=articles.find(a=>a.slug===slug);
  const series=article&&salmonSeries(article);
  if(series){
    const {csv,rows}=salmonRecords(readInput(root,'site/salmon.csv'));
    files.set(file,csv);
    for(const name of ['salmon.css','salmon.js']) files.set(name,readInput(root,'site/'+name));
    panels.set(slug,panel(series,rows));
  }
  return {files,panels};
}

export function salmonIndex(articles){
  if(!articles.find(a=>a.slug===slug)?.salmonSeries) return '';
  return `<h2 id="salmon">サケの遡上と川の魚に残った汚染物質</h2>
    <p><a href="cases/${slug}.html#salmon">川・魚種・物質別に比べる</a> ／ <a href="${file}" download>試料のCSV</a>（147行） ／ <a href="${sourceURL}">原表（PDF）</a></p>
    <p>Janetski ほか（<a href="https://doi.org/10.1021/es301864k">Environmental Science &amp; Technology, 2012</a>）の補足表S4の245行から、サケと卵の98行を除きました。<code>page</code> は誌面のS7〜S12、<code>row</code> は各ページのデータの行番号で、サケや卵も含めて1から数えます。</p>
    <p><code>basin</code> は流入先の湖、<code>stream</code> は川、<code>salmon</code> は遡上の有無、<code>resident</code> は川にすむ魚の種類、<code>date</code> は採取日。<code>fish_n</code> は各試料に含まれる魚の匹数です。ボイン川の2行は原表で不明のため空欄です。<a href="cases/${slug}.html#difference-peterson">地点一覧との食い違い</a>は表S4のまま残しています。</p>
    <p>最後の3列はPCB、DDTの分解産物DDE、難燃剤のPBDEの濃度（湿重量あたりµg/kg）。<code>excluded</code> が1の試料を除き、1試料を1点として算術平均と中央値を計算。匹数による重み付けはしていません。遡上あり84点、なし62点の平均を小数第1位に丸めると、3物質とも論文要旨と一致します。</p>`;
}
