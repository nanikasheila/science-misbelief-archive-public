// GI04 source release 1 and a separate check against Lee et al. Table 1.
// These are two records of the same cruise. A depth label is not a sample id.
import {createHash} from 'node:crypto';
import {readInput} from './archive.mjs';
import plot from '../site/lead.js';

const slug='ocean-lead-depth', file='data/lead.csv';
const doi='10.26008/1912/bco-dmo.831202.1', tableDoi='10.1016/j.gca.2015.08.013';
const report='https://datadocs.bco-dmo.org/docs/302/geotraces/KH-09-5/data_docs/hakuhomaru_kh-09-5.pdf';
const csv='https://datadocs.bco-dmo.org/dataset/831202/file/YVVZwrVhg5QMzw/Pb.csv';
const columns='source_line,station,sample_id,depth_m,pb_pmol_kg,pb_flag,start_utc,end_utc,date_note,repeat_of_line,table1_pdf_page,table1_pb_pmol_kg,absolute_gap_pmol_kg,review_reason,default_visible';
const hashes={
  'Pb.csv':'951c97ce3cf9a0a1ac04fba69c4893860deaf358cf65c10dd9eb086213990d83',
  'overlap.csv':'173fd7b9b8a0f73ce1605d01dd5eaad2b7b6eb8eb59c5a0851082df7cd1f6e97'
};

export function leadSeries(article){
  if(article.slug!==slug||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const find=(scope,...urls)=>{
    const ref=article.references.find(r=>r.scope===scope&&urls.every(u=>r.urls.includes(u)));
    if(!ref) throw Error(slug+': missing GI04 citation '+urls[0]);
    return ref.number;
  };
  return {file,columns:columns.split(','),doi,tableDoi,source:find('原資料',csv,'https://doi.org/'+doi),
    table:find('原著本文','https://doi.org/'+tableDoi),report:find('原資料',report),
    version:1,sourceURL:csv,sourceLicense:'CC BY 4.0',sourceSHA256:hashes['Pb.csv'],
    stations:11,rows:186,samples:185,qualityOne:182,defaultVisible:175,overlap:29,gapsAbove005:6};
}

// Only parse the pinned, unquoted numeric datasets. Re-review the two files
// and the inclusion rules before accepting an update from the repository.
export function leadRecords(raw,overlap){
  function read(name,text){
    if(createHash('sha256').update(text).digest('hex')!==hashes[name]) throw Error('Review changed GI04 input '+name);
    return text.trimEnd().split('\n').slice(1);
  }
  const pairs=new Map();
  for(const line of read('overlap.csv',overlap)){
    const [station,depth,page,amount]=line.split(',');
    pairs.set(station+'/'+depth,{page:Number(page),amount});
  }
  const seen=new Map(),rows=[];
  const lines=[columns];
  for(const [i,line] of read('Pb.csv',raw).entries()){
    const fields=line.split(',');
    const [station,,,,,start,,,end]=fields;
    const [id,depth,value,,flag]=fields.slice(14,19);
    const index=i+2, repeat=seen.get(line);
    const pair=pairs.get(station+'/'+depth);
    // Compare in hundredths so that e.g. 29.35 vs 29.4 is exactly at the boundary.
    const gap=pair?Math.abs(Number(pair.amount.replace('.',''))-Number(value.replace('.',''))*10):null;
    const date=start>end?'reversed':(station==='ER-7'||id==='ER1072')?'off_schedule':'';
    const reason=flag==='3'?'quality':id==='ER1072'?'station':gap>5?'difference':'';
    const item={station,id,depth:+depth,value:+value,flag:+flag,index,date,reason};
    if(pair) Object.assign(item,pair,{gap});
    if(repeat) repeat.repeatedAt=index;
    else {
      seen.set(line,item);
      rows.push(item);
    }
    lines.push([index,station,id,depth,value,flag,start,end,date,repeat?.index,pair?.page,pair?.amount,
      gap===null?'':(gap/100).toFixed(2),reason,repeat||reason?0:1].join(','));
  }
  if(rows.filter(r=>r.amount).length!==pairs.size) throw Error('Unmatched GI04 depth labels');
  return {rows,csv:lines.join('\n')+'\n'};
}

export function leadData(root,articles){
  const files=new Map(),panels=new Map();
  const article=articles.find(c=>c.slug===slug);
  const series=article&&leadSeries(article);
  if(series){
    const records=leadRecords(readInput(root,'site/gi04/Pb.csv'),readInput(root,'site/gi04/overlap.csv'));
    files.set(file,records.csv);
    for(const name of ['lead.css','lead.js']) files.set(name,readInput(root,'site/'+name));
    panels.set(slug,leadPanel(series,records.rows));
  }
  return {files,panels};
}

const credit=`E. A. Boyle、BCO-DMOの<a href="https://doi.org/${doi}">GI04データ第1版</a>（<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>）から、溶存鉛の濃度と採水記録を抜粋しました。表の照合、除外と図は当サイトによるものです。`;

function leadPanel(series,rows) {
  const result=plot.view(rows,plot.choices());
  return `<section class="pb-study" data-gi04='${JSON.stringify(rows)}'>
    <h2 id="lead" tabindex="-1">海が深くなると鉛は減るか</h2>
    <p>白鳳丸が2009年にインド洋などで採取した海水です。右に行くほど鉛の濃度が高く、下に行くほど深いところで採った試料です。</p>
    <div class="pb-card">
      <div hidden data-interactive>
        <div class="pb-presets">
          <button type="button" value="ER-2" data-preset="base" data-depth="6000">地点2の全水深</button>
          <button type="button" value="ER-8" data-preset="source" data-depth="200">地点8の食い違い</button>
          <button type="button" value="ER-14" data-preset="all" data-depth="6000">地点14の突出した値</button>
        </div>
        <div class="pb-pick">
          <label>観測点<select id="pb-station">${plot.stations.map(id=>'<option>'+id+'</option>').join('')}</select></label>
          <label>深さ<select id="pb-depth"><option value="6000">全水深</option><option value="200">上部200 m</option></select></label>
          <label>表示対象<select id="pb-mode"><option value="base">保留分を除く</option><option value="source">公開元の判定1</option><option value="all">すべて</option></select></label>
        </div>
      </div>
      <div class="pb-summary" role="status" aria-atomic="true">${result.summary}　${result.context}</div>
      <div class="pb-grid">
        <div><div class="pb-axis"><span>深さ（m）↓</span><span>鉛（pmol/kg）→</span></div>
        <div class="pb-picture">${result.graph}</div></div>
        <div class="pb-info">
          <div class="pb-key"><span>● CSV</span> <span class="pb-alert">◆ 要確認</span> <span class="pb-now">選択中</span></div>
          <label hidden class="pb-option"><input type="checkbox" id="pb-compare" checked> ○ 表1の値を重ねる<span>差が 0.05 pmol/kg を超える組だけ</span></label>
          <label hidden data-interactive>浅い順に試料を選ぶ
            <input type="range" id="pb-sample" min="0" max="${result.visible.length-1}" step="1" value="0">
          </label>
          <div class="pb-detail" role="status" aria-atomic="true">${plot.detail(result.visible[0])}</div>
          <a class="pb-link" hidden data-interactive href="#lead">選んだ試料へのリンク</a>
        </div>
      </div>
      <details><summary>表示中の試料と論文表を見比べる</summary>
        <p>深さはCSVのメートル表記、濃度は pmol/kg。表1の「—」は地点と深さの表示が一致する行がない場合です。試料番号の後の括弧は元のCSVの行番号です。</p>
        <table><caption>ER-2 の表示中の値</caption>
          <thead><tr><th scope="col">深さ</th><th scope="col">CSV</th><th scope="col">表1</th><th scope="col">試料（行）</th></tr></thead>
          <tbody>${result.list}</tbody>
        </table>
      </details>
    </div>
    <p>原データ186行のうち、ER1648の同じ記録は1回だけ数えました。185試料の中で、公開元が鉛濃度を「おそらく誤り」（判定3）としたのは3試料です。残る182試料は判定1です。<a href="#source-${series.source}">公開データ</a></p>
    <p>初期表示はさらに7試料を保留します。6試料は<a href="#source-${series.table}">著者稿の表1</a>との濃度差が 0.05 pmol/kg を超え、1試料は<a href="#source-${series.report}">航海報告</a>と観測日・地点が合いません。保留は誤りの認定ではありません。図の破線は地点と深さ欄の数字が一致する組を結びます。同じ数字でも同じ試料とは限りません。</p>
    <p class="pb-source"><a href="../data.html#gi04">照合の方法と全地点のCSV</a>　E. A. Boyle、BCO-DMOの<a href="#source-${series.source}">GI04データ第1版</a>（CC BY 4.0）から抜粋し、当サイトで照合・作図しました。</p>
  </section>`;
}

export function leadIndex(articles){
  const series=articles.find(a=>a.slug===slug)?.leadSeries;
  if(!series) return '';
  return `<h2 id="gi04">白鳳丸が測った海水中の鉛</h2>
    <p><a href="cases/${slug}.html#lead">深さと濃度を比べる</a> ／ <a href="${file}" download>照合結果のCSV</a>（11地点、186行） ／ <a href="${csv}">元のPb.csv</a></p>
    <p>${credit} <code>source_line</code> は見出しを1行目とした行番号です。<code>repeat_of_line</code> は全列が同じ行の初出です。判定は濃度列に付いたものを使い、同位体比の判定は使いません。</p>
    <p><a href="https://doi.org/${tableDoi}">Lee ほか（2015年）</a>の<a href="cases/${slug}.html#source-${series.table}">著者稿</a>の表1で地点と深さ欄の数字が共通する29組に、PDFの頁と鉛濃度、差の絶対値を付けました。空欄は照合対象外です。数値の単位は濃度が pmol/kg、元のCSVの深さが m です。</p>
    <p><code>review_reason</code> は公開元が判定3とした3試料（quality）、表1との差が0.05 pmol/kgを超えた6試料（difference）、観測日と地点の対応を保留した1試料（station）です。これらと重複1行を除く175行が <code>default_visible=1</code> です。</p>
    <p>0.05 はCSVの表示刻み 0.1 の半分で、表示の丸めだけで説明できそうな組を分ける目安です。測定誤差や統計的な有意差の基準には使えません。地点と深さ欄の数字だけでは試料の同一性も確定できません。</p>
    <p>日時は元のUTC表記を残しました。<code>date_note</code> は終了が開始より早い場合に reversed、ほかに地点7の開始日とER1072の日程の疑問に off_schedule と記しました。日時の補正や再割り当てはしていません。</p>`;
}
