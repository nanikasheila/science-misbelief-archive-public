// Larry Sarner's 2007 initial and follow-up records. The two counts in
// this source disagree, so check the cells, margins and surrounding text separately.
import {createHash} from 'node:crypto';
import {readInput} from './archive.mjs';
import plot from '../site/touch.js';

const slug='therapeutic-touch';
const file='data/touch.csv';
const sourceURL='https://quackwatch.org/related/ttdata/';
const transcriptionSHA256='9d5081a1d7d8a3e48c1af5f42a081b5385b67e5c330a04eacadbec4a72aced9a';
const trials=Array.from({length:10},(_,i)=>i+1);
const columns=['phase','label',...trials.map(n=>'trial_'+n),'correct'];
const margins=[
  {phase:'initial',rows:15,correct:70,totals:[7,9,6,3,7,7,6,7,9,9]},
  {phase:'followup',rows:13,correct:53,totals:[6,8,4,3,8,6,3,5,5,5]}
];

export function touchSeries(article){
  if(article.slug!==slug||(article.status??article.meta?.検証状態)!=='出典確認済み') return;
  const ref=article.references.find(r=>r.scope==='原資料'&&r.urls.includes(sourceURL));
  if(!ref) throw Error(slug+': missing trial sheet citation');
  return {file,columns,source:ref.number,sourceURL,transcriptionSHA256,rows:28,trialsPerRow:10,
    participants:21,margins,tableCorrect:123,narrativeCorrect:122};
}

export function touchRecords(text){
  const normalized=text.replaceAll('\r\n','\n');
  const [head,...lines]=normalized.trimEnd().split('\n');
  if(head!==columns.join(',')||lines.length!==28) throw Error('Invalid trial sheet header or row count');
  const rows=lines.map(line=>{
    const [phase,label,...values]=line.split(',');
    const sum=values.pop();
    if(!/^[A-Za-z][A-Za-z0-9 .]{0,19}$/.test(label)||values.length!==10||values.some(v=>v!=='0'&&v!=='1')||
        sum!==String(values.filter(v=>v==='1').length)) throw Error('Invalid trial or row total');
    return {phase,label,marks:values.map(Number),correct:Number(sum)};
  });
  for(const {phase,totals,rows:n,correct} of margins){
    const parts=rows.filter(r=>r.phase===phase);
    if(parts.length!==n||new Set(parts.map(r=>r.label)).size!==n||
       parts.reduce((sum,r)=>sum+r.correct,0)!==correct||
       totals.some((total,i)=>parts.reduce((sum,r)=>sum+r.marks[i],0)!==total))
      throw Error('Trial column totals do not match '+phase);
  }
  // A swap of two rows can leave every total intact.
  if(createHash('sha256').update(normalized).digest('hex')!==transcriptionSHA256)
    throw Error('Recheck the original trial sheet before updating the transcription hash');
  return {rows,csv:normalized.replaceAll('\n','\r\n')};
}

function table(rows,{phase,totals,correct},limit){
  const block=rows.filter(r=>r.phase===phase);
  return `<table class="touch-grid" data-round="${phase}">
    <caption>${plot.phases[phase]}　${block.length*10}回中 ${correct}回正答</caption>
    <thead><tr><th scope="col">行</th>${trials.map(i=>`<th scope="col">${i}</th>`).join('')}<th scope="col">計</th></tr></thead>
    <tbody>${block.map(({label,marks,correct:n},i)=>`<tr data-correct="${n}"${n>=limit?' class="is-in"':''}>
      <th scope="row">${i+1}<span class="touch-label"> ${label}</span></th>
      ${marks.map(v=>v?'<td class="touch-ok">C</td>':'<td>–</td>').join('')}<td>${n}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">計</th>${totals.map(v=>`<td>${v}</td>`).join('')}<td>${correct}</td></tr></tfoot>
  </table>`;
}

function panel(series,rows){
  const state=plot.measure(rows);
  // Keep all labels and source data in static markup. The interactive view
  // needs only the test and the number of correct responses for each row.
  const scores=rows.map(({phase,correct})=>({phase,correct}));
  const options=Object.entries(plot.phases).map(([k,v])=>`<option value="${k}">${v}</option>`);
  return `<section class="touch-study" data-touch='${JSON.stringify(scores)}'>
    <h2 id="touch" tabindex="-1">10回中8回当たったら、珍しい？</h2>
    <p>どちらの手の上に人の手があるかを、見ずに答えた実験です。10回分の答えを1行にまとめると、8回当たった行が一つあります。偶然でも、これほど当たることはあるでしょうか。</p>
    <div class="touch-card">
      <div class="touch-picks" hidden data-interactive>
        <label>試験<select id="touch-phase">${options.join('')}</select></label>
        <label>数える行<select id="touch-min">${Array.from({length:11},(_,i)=>`<option value="${i}"${i===state.limit?' selected':''}>${i}回以上正答</option>`).join('')}</select></label>
      </div>
      <div class="touch-result" aria-live="polite" aria-atomic="true">${plot.result(state)}</div>
      <figure class="touch-chart">
        <figcaption>正答数ごとの行数<span>下線は条件を満たす範囲</span></figcaption>
        <div class="touch-hist" aria-hidden="true">${plot.bars(state)}</div>
        <div class="touch-counts">${state.counts.map((n,i)=>i+'回正答が'+n+'行').join('、')}</div>
        <div aria-hidden="true">1行で正答した回数</div>
      </figure>
      <p>参加したのは21人です。うち7人は20回ずつ答えたので、表は延べ28行です。試験ごとに人数が違い、同じ人も含みます。偶然の場合の平均は比較の目安で、個人に能力がある確率を示しません。</p>
      <details class="touch-details">
        <summary>正答表を行と列で検算する</summary>
        <p>横に読むと1行10回分、縦に読むと何回目に当たったかが分かります。原表の正答は「C」、空欄は「–」で示します。右端は行ごと、最下段は列ごとの正答数です。</p>
        ${margins.map(group=>table(rows,group,state.limit)).join('')}
        <p>原表を両方合わせると70＋53＝123回で、論文要旨と一致します。表の上の説明文には122回とあります。<a href="#difference-correct">記載の違いを確認する</a></p>
      </details>
      <div class="touch-links">
        <a hidden data-interactive class="touch-share" href="${plot.url(state).replaceAll('&','&amp;')}">この条件のリンク</a>
        <a href="#source-${series.source}">公開表の出典</a>
        <a href="../${file}" download>全280回のCSV</a>
        <a href="../data.html#touch">計算方法</a>
      </div>
    </div>
  </section>`;
}

export function touchData(root,articles){
  const files=new Map(),panels=new Map();
  const article=articles.find(a=>a.slug===slug);
  const series=article&&touchSeries(article);
  if(series){
    const {csv,rows}=touchRecords(readInput(root,'site/touch.csv'));
    files.set(file,csv);
    for(const name of ['touch.css','touch.js']) files.set(name,readInput(root,'site/'+name));
    panels.set(slug,panel(series,rows));
  }
  return {files,panels};
}

export function touchIndex(articles){
  if(!articles.find(a=>a.slug===slug)?.touchSeries) return '';
  return `<h2 id="touch">見えない手の位置を当てた回数</h2>
    <p><a href="cases/${slug}.html#touch">正答数と偶然の頻度を比べる</a> ／ <a href="${file}" download>正誤のCSV</a>（28行） ／ <a href="${sourceURL}">共著者の公開表</a></p>
    <p><code>phase</code> は初回（initial）と2回目（followup）、<code>label</code> は原表の行名です。<code>trial_1</code> から <code>trial_10</code> まで、正答のCを1、空欄を0としています。<code>correct</code> はその合計です。試行ごとの手の左右は分かりません。参加者の経験年数は転記していません。</p>
    <p>正答する確率が毎回独立に2分の1なら、10回中ちょうど8回当たる並び方は45通り、9回は10通り、10回は1通り。8回以上なら合計56通りです。28行で該当する行数の期待値は 28 × 56 ÷ 1,024 ≈ 1.53 行。試験ごとに1行10回として数え、別の行が別人かどうかは仮定しません。条件をいくつも試して選んだ結果は、事前に決めた基準での検定とは区別してください。</p>`;
}
