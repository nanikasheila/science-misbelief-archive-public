import {readInput} from './archive.mjs';
import {skies,ephemeris,skyFile,samples} from './horizons.mjs';
import tools from '../site/sky.js';

const captions={
  Mars:{
    title:'火星はどちらの図で逆行するか',
    lead:'地球から見た火星の位置が西向きに戻る間も、太陽を基準にした黄経は増えていきます。上下の図は同じ日付で、縦軸の目盛りは異なります。',
    plots:[['地球から見た黄経',80,160,'°'],['太陽を基準にした黄経',40,200,'°']],
    initial:'2025-01-16',
    jumps:[['2024-11-15','逆行前'],['2024-12-07','最初の折り返し'],['2025-01-16','逆行中'],['2025-02-24','次の折り返し'],['2025-04-01','逆行後']],
    caption:'地心の視黄経は2024年12月7日の126.17度から翌年2月24日の107.02度まで減少。日の境目で取った値なので、折り返しの正確な時刻は示していません。',
    method:'上段は地球の中心から見た視黄経（日付の黄道）、下段は火星から光が出た時の幾何学的な日心黄経（J2000基準）です。角度の原点と光行時間の扱いが違うので、二つの値の差を取らず、各系列の増減を比べます。逆行・順行は隣り合う日の地心視黄経から判定します。'
  },
  Moon:{
    title:'月はどのくらい大きく見えるか',
    lead:'満ち欠けを問わず、月の円盤全体の見かけの直径を比べます。大きさが倍になるとしたら、右の円ほどの開きが必要です。',
    plots:[['月の視直径',1700,2050,'″']],
    initial:'2024-03-10',
    jumps:[['2024-03-10','最も大きい日'],['2024-09-18','満月のころ'],['2024-10-03','最も小さい日']],
    caption:'3月10日の最大値は10月3日の最小値の約1.14倍。右端の円は最小値のちょうど2倍を描いた比較用の目安で、古い模型の値そのものではありません。',
    method:'角度の1度は3600秒角（″）です。視直径は月の赤道を両端まで見通したときの角度で、影も含みます。円は半径を視直径に比例させた模式図です。地心からの距離は天文単位に149,597,870.7を掛けてkmに換算しました。'
  },
  Saturn:{
    title:'環を真横から見る機会は何度あるか',
    lead:'地球から見た土星の円盤中心の緯度がゼロを通るたびに、見える側が北と南で入れ替わります。環を土星の赤道面に置いた模式図で、開き方を比べます。',
    plots:[['円盤中心の緯度',-2,10,'°']],
    initial:'1994-12-01',
    jumps:[['1994-12-01','北から'],['1995-05-22','1回目付近'],['1995-07-01','南から'],['1995-08-11','2回目付近'],['1996-02-12','3回目付近']],
    caption:'緯度の符号が変わるのは1995年5月22〜23日、8月10〜11日、1996年2月12〜13日の3回。真横に近づくと図上の環は1画素よりも細くなります。',
    method:'緯度 φ は土星の基準楕円体の表面に垂直な線と赤道面のなす角です。地球からの視線と赤道面の角度 B を tan B = (54364 / 60268)² × tan φ で求め、薄い円を投影した縦横比を |sin B| としました。北を上にして本体の幅を一定に保ち、太陽の向き、環の厚さ、拡がりの細部や明るさは省いています。'
  }
};
export function activeSkies(articles){
  return skies.filter(s=>articles.some(a=>a.slug===s.slug&&(a.status??a.meta?.検証状態)==='出典確認済み'));
}
export function skyData(root,articles) {
  const active=activeSkies(articles);
  const files=new Map(),panels=new Map();
  if(active.length) for(const f of ['sky.css','sky.js']) files.set(f,readInput(root,'site/'+f));
  for(const s of active) {
    const csv=readInput(root,'site/horizons/'+s.body.toLowerCase()+'.csv');
    const rows=samples(s,csv);
    const a=articles.find(a=>a.slug===s.slug);
    const ref=ephemeris(a);
    files.set(skyFile(s),csv);
    panels.set(s.slug,panel(s,rows,ref.source));
  }
  return {files,panels};
}
export function skyIndex(articles) {
  const active=activeSkies(articles);
  if(!active.length) return '';
  return `<h2 id="horizons">天体暦で確かめる</h2>
    <p>NASA・JPLのHorizonsから、地球の中心を観測地点とした毎日世界時0時の計算値を抜き出しました。各記事で日付を選び、見え方の変化をたどれます。CSVの先頭列は日付です。</p>
    <ul>${active.map(s=>`<li><a href="cases/${s.slug}.html#sky">${captions[s.body].title}</a>　<a href="${skyFile(s)}" download>${s.name}のCSV</a><br>${s.start} 〜 ${s.end} ／ ${{
      Mars:'地心視黄経、日心黄経（度）',
      Moon:'視直径（秒角）、距離（天文単位）、照明部分の面積率（％）',
      Saturn:'円盤中心の惑星面緯度（度）、赤道方向の視直径（秒角）'
    }[s.body]}</li>`).join('')}</ul>`;
}

function diagram(body,result) {
  if(body==='Moon') return `<div class="sky-discs" aria-hidden="true">
    ${[['期間の最小',20],['選択日',20*result.ratio],['最小の2倍',40]].map(([label,r],i)=>
      `<span><svg viewBox="0 0 96 88"><circle cx="48" cy="44" r="${r}" ${i===1?'class="sky-disc"':''}/></svg>${label}</span>`).join('')}</div>`;
  if(body!=='Saturn') return '';
  // Scale the projected ring in the vertical direction only. Signed scaling
  // puts the near half above the equator when viewed from the south.
  const band=`<g class="sky-ring" transform="scale(1 ${result.projection})">
    <path d="M-109 0 A109 109 0 0 0 109 0" stroke-width="14"/>
    <path d="M-84 0 A84 84 0 0 0 84 0" stroke-width="29"/></g>`;
  return `<svg class="sky-saturn" viewBox="-130 -52 260 104" aria-hidden="true">
    <g transform="scale(1 -1)">${band}</g>
    <ellipse rx="46" ry="${46*result.globe}" class="sky-globe"/>
    ${band}</svg>`;
}

function plot([title,low,high,unit],j,rows,i,result) {
  const y=v=>(high-v)/(high-low)*100;
  const x=k=>100*k/(rows.length-1);
  const points=rows.map((r,k)=>x(k).toFixed(3)+','+y(r[j]).toFixed(3)).join(' ');
  if(rows.some(r=>r[j]<low||r[j]>high)) throw Error('Horizons plot outside axis limits');
  const tick=v=>`<span style="top:${y(v)}%">${v}${unit}</span>`;
  const mid=low<0?0:(low+high)/2;
  return `<div class="sky-plot" data-low="${low}" data-high="${high}">
    <div class="sky-head"><span class="sky-label">${title}</span><strong>${result.values[j]}</strong></div>
    <div class="sky-graph" aria-hidden="true">
      <div class="sky-axis">${tick(high)}${tick(mid)}${tick(low)}</div>
      <div class="sky-line">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 ${y(mid)}H100" class="sky-rule"/>
          <polyline points="${points}"/>
        </svg>
        <span class="sky-point" style="left:${x(i)}%;top:${y(rows[i][j])}%"></span>
      </div>
    </div></div>`;
}
function panel(s,rows,ref) {
  const spec=captions[s.body],initial=spec.initial;
  const idx=d=>tools.index(s.start,rows.length,d);
  if([initial,...spec.jumps.map(([d])=>d)].some(d=>idx(d)<0)) throw Error(s.slug+' invalid preset');
  const i=idx(initial),result=tools.reading(s.body,rows,i);
  return `<section class="sky-panel" aria-labelledby="sky" data-body="${s.body}" data-start="${s.start}" data-samples="${JSON.stringify(rows)}">
    <h2 id="sky" tabindex="-1">天体暦で確かめる</h2>
    <h3>${spec.title}</h3><p>${spec.lead}</p>
    <div class="sky-card">
      <div class="sky-jumps" data-control hidden>${spec.jumps.map(([date,label])=>`<button type="button" data-jump="${date}">${label}</button>`).join('')}</div>
      <div class="sky-day"><time datetime="${initial}">${tools.label(initial)}</time><span>世界時 0時</span></div>
      ${diagram(s.body,result)}
      ${spec.plots.map((p,j)=>plot(p,j,rows,i,result)).join('')}
      <div class="sky-track">
        <input type="range" aria-label="日付を1日ずつ動かす" min="0" max="${rows.length-1}" step="1" value="${i}" data-control hidden>
        <div><span>${s.start.replaceAll('-','/')}</span><span>${s.end.replaceAll('-','/')}</span></div>
      </div>
      <div class="sky-calendar" data-control hidden>
        <button type="button" data-step="-1">前日</button>
        <input type="date" aria-label="日付を選ぶ（世界時）" value="${initial}" min="${s.start}" max="${s.end}">
        <button type="button" data-step="1">翌日</button>
      </div>
      <p class="sky-note">${result.note}</p>
      <div class="sr" role="status" aria-atomic="true"></div>
      <a class="sky-share" data-control hidden href="?date=${initial}#sky">この日のリンク</a>
    </div>
    <p>${spec.caption}</p>
    <details><summary>図の読み方と計算方法</summary><p>${spec.method}</p>
      <p>NASA・JPLの現代の天体暦による計算例です。過去の観測記録の復元はしていません。<a href="#source-${ref}">出典と取得条件 [${ref}]</a></p></details>
    <div class="sky-links"><a href="../${skyFile(s)}" download>${s.name}の計算値（CSV・${rows.length}日分）</a><a href="../data.html#horizons">他の天体と比べる →</a></div>
  </section>`;
}
