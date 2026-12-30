import {escapeHTML as esc} from './annotations.mjs';
import {patternKinds} from './intake.mjs';
import X from '../site/compare.js';

const fmt=n=>n.toLocaleString('ja-JP');
const explore=(params,text,title='',hash='')=>'<a href="explore.html?'+
  esc(new URLSearchParams({view:'timeline',...params}))+hash+'"'+(title?' aria-label="'+esc(title)+'"':'')+'>'+esc(text)+'</a>';
const tone=n=>n===0?0:n<5?1:n<10?2:n<25?3:4;
const sorted=rows=>[...rows].sort((a,b)=>a.articles-b.articles);
const head=names=>'<thead><tr>'+names.map(s=>'<th scope="col">'+s+'</th>').join('')+'</tr></thead>';
function fewest(values) {
  const low=Math.min(...values.map(r=>r.articles));
  const names=values.filter(r=>r.articles===low).map(r=>'「'+esc(r.name)+'」');
  return names.length?names.join('、')+'の'+(names.length>1?'各':'')+low+'件':'';
}

function matrix({periods,subjects}) {
  const visible=periods.map((p,index)=>({...p,index})).filter(p=>p.code!=='undated'||p.articles);
  const cell=(p,r)=>{
    const n=r?r.periods[p.index]:p.articles;
    const params=r?{subject:r.name,period:p.code}:{period:p.code};
    return '<td class="tone-'+tone(n)+'">'+(n?explore(params,n,(r?.name??'全分野')+'、'+p.name+'、'+n+'件'):0)+'</td>';
  };
  const label=p=>({'early':'〜1499','2000':'2000〜','undated':'年の<br>記録なし'})[p.code]??
    p.name.replace('〜','<br>〜').replace('年','');
  return `<table class="period-grid${visible.length>5?' period-grid-wide':''}">
    <caption class="sr">年表の最初の記録で分けた分野別の事例数</caption>
    ${head(['分野／年',...visible.map(label)])}
    <tbody>${sorted(subjects).map(r=>'<tr><th scope="row">'+(r.articles?explore({subject:r.name},r.name):esc(r.name))+
      '</th>'+visible.map(p=>cell(p,r)).join('')+'</tr>').join('')}</tbody>
    <tfoot><tr><th scope="row">全分野</th>${visible.map(p=>cell(p)).join('')}</tr></tfoot>
  </table>`;
}

function distribution(rows,filter,label) {
  return `<table class="dist"><caption class="sr">${label}ごとの事例と資料の確認状況</caption>
  ${head([label,'収録','複数<br>資料','出典<br>照合','別の<br>観測','再評価<br>履歴'])}
  <tbody>${sorted(rows).map(r=>{
    const figures=[r.articles,r.multipleBeyondAbstract,r.withEvidence,r.withIndependentObservation,r.withHistory];
    return '<tr><th scope="row">'+(r.articles?explore({[filter]:r.name},r.name):esc(r.name))+'</th>'+
      figures.map((n,i)=>'<td>'+(!n?'0':i===2?explore({view:'evidence',[filter]:r.name},n,r.name+'の出典照合 '+n+'件'):
        i===3?explore({view:'evidence',relation:'独立した観測',[filter]:r.name},n,r.name+'の独立した観測 '+n+'件'):
        i===4?explore({view:'reviews',[filter]:r.name},n,r.name+'の再評価履歴がある記事 '+n+'件'):n)+'</td>').join('')+'</tr>';
  }).join('')}</tbody></table>`;
}

function support(rows) {
  const total=rows.reduce((sum,r)=>sum+r.articles,0);
  if(!total) return '';
  const objections=rows.filter(r=>X.matchesPath({path:r.name},'objections')).reduce((sum,r)=>sum+r.articles,0);
  const cell=(n,params,label)=>'<td>'+(n?explore(params,n,label+' '+n+'件','#ex-output'):'0')+'</td>';
  const row=({name:path,articles,withIndependentObservation,withHistory,multipleHistoryDates})=>{
    const evidence={view:'evidence',path},reviews={view:'reviews',path};
    return '<tr><th scope="row">'+(articles?explore(evidence,path,'','#ex-output'):esc(path))+'</th>'+
      cell(articles,evidence,path+'の事例')+
      cell(withIndependentObservation,{...evidence,relation:'独立した観測'},path+'の独立した観測')+
      cell(withHistory,reviews,path+'の再評価履歴がある記事')+
      cell(multipleHistoryDates,{...reviews,history:'repeated'},path+'の複数の日に再評価した記事')+
      cell(articles-withHistory,{...reviews,history:'missing'},path+'の再評価履歴がない記事')+'</tr>';
  };
  return `<section id="reversals"><h2>何が判断を変えたか</h2>
    <p>「後に支持」のうち経緯を記録した${total}件を、当時の異論と後の証拠に注目して分けました。具体的な異論を確かめたのは${objections?explore({view:'evidence',path:'objections'},objections+'件','','#ex-output'):'0件'}です。これには疑った本人が見方を変えた事例も含みます。予測が当たっただけでは、当初反対されていたかどうかは分かりません。</p>
    <table class="dist"><caption class="sr">支持に至る経緯別の記事数と再評価の状況</caption>
    ${head(['支持の経緯','収録','別の<br>観測','履歴<br>あり','うち<br>複数日','履歴<br>なし'])}
    <tbody>${rows.map(row).join('')}</tbody></table>
    <p>数字から該当記事を読めます。「別の観測」は少なくとも一つの論点に独立した観測がある記事です。「複数日」は再評価の記録が異なる日付で残る記事を数えています。<a href="data.html#evidence">経緯の分け方を読む</a></p>
    </section>`;
}

function trend(collection) {
  const {groupSize,groups,assessed,byKind,unassessed}=collection;
  function bar(r) {
    if(!r.assessed) return '—';
    let x=0;
    const rects=patternKinds.map((kind,i)=>{
      const width=r.byKind[kind];
      const rect=`<rect class="kind-${i}" x="${x}" width="${width}" height="1"/>`;
      x+=width;
      return rect;
    });
    return `<svg aria-hidden="true" viewBox="0 0 ${r.assessed} 1" preserveAspectRatio="none">${rects.join('')}</svg>`;
  }
  const label=waves=>waves.length===1?waves[0]:waves[0]+'〜'+waves.at(-1);
  const row=(r,name)=>`<tr><th scope="row">${name}</th><td>${bar(r)}</td>
    <td>${r.assessed}</td>${patternKinds.map(k=>'<td>'+r.byKind[k]+'</td>').join('')}
    ${unassessed?'<td>'+r.unassessed+'</td>':''}</tr>`;
  const labelFor={'新しい仕組み':'新規','既出の仕組み':'既出','対照・検証':'対照・<wbr>検証'};
  const legend=patternKinds.map((k,i)=>`<th scope="col"><i class="kind-${i}"></i>${labelFor[k]}</th>`);
  const summary=unassessed?'追加した'+collection.articles+'件のうち、'+assessed+'件を比較':'追加した'+assessed+'件を比較';
  return `<figure class="trend">
    <figcaption>${summary}。<strong>新しい仕組みは${byKind['新しい仕組み']}件</strong></figcaption>
    <table aria-label="収録順にまとめた判定の内訳（件）">
      <thead><tr><th scope="col">収録回</th><th scope="col">割合</th><th scope="col">比較数</th>
        ${legend.join('')}${unassessed?'<th scope="col">未判定</th>':''}</tr></thead>
      <tbody>${groups.map(r=>row(r,label(r.waves))).join('')}</tbody>
      <tfoot>${row(collection,'合計')}</tfoot>
    </table>
    <p>収録順に${groupSize}回ずつまとめ、各組で比較した件数を100%として内訳を示しました。テーマや収録数は回ごとに異なり、新しい仕組みが見つからない回が続いても、探し尽くしたとはいえません。</p>
  </figure>`;
}

function changes(waves,collection,lookup) {
  const [base,...batches]=waves;
  if(!batches.length) return '<p>収録回を記録した事例はまだありません。</p>';
  const article=slug=>'<a href="cases/'+esc(slug)+'.html">'+esc(lookup.get(slug).title)+'</a>';
  const prefix='2件の判断を比べる';
  function pair(slug,prior) {
    const a=lookup.get(slug),b=lookup.get(prior);
    if(!a.evidence||!b.evidence) return '';
    return '<div class="pair-link">'+explore({view:'evidence',case:slug,pair:prior},prefix,
      prefix+'　'+a.title+' と '+b.title,'#ex-output')+'</div>';
  }
  const notes=({slug,pattern},featured=false)=>'<li><div>'+
    (featured?'':'<b>'+esc(pattern?.kind??'未判定')+'</b>')+article(slug)+'</div>'+
    (pattern?'<p>'+esc(pattern.note)+'</p><p>比較先　'+article(pattern.prior)+'</p>'+pair(slug,pattern.prior):'')+'</li>';
  const discoveries=batches.flatMap(r=>r.comparisons.filter(c=>c.pattern?.kind==='新しい仕組み'));
  const pairs=(items,a,b)=>items.length?'<ul class="growth-pairs">'+items.map(({pair:[x,y],articles})=>
    '<li>'+explore({[a]:x,[b]:y},x+' × '+y)+'　'+articles.map(article).join('、')+'</li>').join('')+'</ul>':'<p>この回の追加はありません。</p>';
  return `<p>収録回の記録を始める前の${base.articles}件を基準に、追加した事例と以前の記事を比べます。「新しい仕組み」は、以前の記事では説明しにくかった誤認の過程を、編集時に比較先と理由を付けて記録したものです。「対照・検証」には、疑われた説の一部を支持した例などを含みます。</p>
  ${trend(collection)}
  ${discoveries.length?`<h3 id="discoveries">新しい仕組みと判定した事例</h3>
  <ol class="growth-notes featured">${discoveries.map(c=>notes(c,true)).join('')}</ol>`:''}
  <details><summary>各回の判定を表で見る <span>全${batches.length}回</span></summary>
  <table class="waves"><caption class="sr">各回の収録数と編集時の判定。下の記録で比較先を確認できます</caption>
    ${head(['収録回','収録','新しい<br>仕組み','既出の<br>仕組み','対照・<br>検証','未判定'])}
    <tbody>${batches.map(r=>`<tr><th scope="row"><a href="#wave-${r.wave}">第${r.wave}回</a></th>
      <td>${r.articles}</td><td>${r.byKind['新しい仕組み']}</td><td>${r.byKind['既出の仕組み']}</td>
      <td>${r.byKind['対照・検証']}</td><td>${r.articles-r.assessed}</td></tr>`).join('')}</tbody>
  </table></details>
  <h3>各回の比較理由と初めて扱った組み合わせ</h3>
  <p>分野と比較軸の組は${base.subjectTopicCount}通りから${waves.at(-1).subjectTopicCount}通りに、分類と類型の組は${base.categoryTypeCount}通りから${waves.at(-1).categoryTypeCount}通りになりました。いまの分類で収録順に数え直した値です。同じ仕組みでも、別の分野で初めて扱えば組み合わせは増えます。</p>
  ${batches.map(r=>`<details>
    <summary>第${r.wave}回　${r.articles}件の比較先と理由 <span>${r.date}</span></summary>
    <ol class="growth-notes" id="wave-${r.wave}">${r.comparisons.map(c=>notes(c)).join('')}</ol>
    <h4>新しい分野と比較軸の組　${r.newSubjectTopics.length}通り</h4>
    ${pairs(r.newSubjectTopics,'subject','topic')}
    <h4>新しい分類と類型の組　${r.newCategoryTypes.length}通り</h4>
    ${pairs(r.newCategoryTypes,'category','type')}
  </details>`).join('')}`;
}

export function maturityPage(report,records) {
  const {totals:t,categories,types,topics,subjects,waves,asOf,days}=report;
  const lookup=new Map(records.articles.filter(a=>a.status==='出典確認済み').map(a=>[a.slug,a]));
  const stat=(label,n,suffix)=>'<div><dt>'+label+'</dt><dd>'+fmt(n)+'<span>'+suffix+'</span></dd></div>';
  const metric=(n,explain)=>'<div><dt>'+explain+'</dt><dd>'+fmt(n)+'<span>件</span></dd></div>';
  const low=fewest(categories),few=fewest(subjects);
  const reversals=support(report.supportPaths);
  return `<main id="main" class="wrap coverage">
    <header>
      <div><p class="kicker">ARCHIVE COVERAGE</p><h1>収録の広がりと課題</h1></div>
      <div><a href="data.html">データの読み方</a>　<a download href="data/coverage.json">集計を取得 <b>JSON ↓</b></a></div>
    </header>
    <p>${asOf?'確認済み記事の最終確認日のうち、最新の '+esc(asOf)+' を基準に集計しました。':''}未検証候補${t.candidates}件は除いています。</p>
    <dl class="reach">
      ${stat('出典確認済み',t.articles,'件')}
      ${stat('収録のある分類',categories.filter(c=>c.articles).length,' / '+categories.length+'分類')}
      ${stat('関連する国・地域',t.regions,t.placed+'件に記載')}
      ${stat('再評価履歴がある記事',t.withHistory,'件')}
    </dl>
    <div class="jump"><a href="#periods">分野と年代</a><a href="#depth">出典と再評価</a>${reversals?'<a href="#reversals">支持の経緯</a>':''}<a href="#classes">分類の内訳</a><a href="#growth">収録ごとの違い</a></div>
    <section id="periods"><h2>分野と年代の分布</h2>
    <p>記事の年表で最初に記録した年で分けています。数字を選ぶと該当する事例の年表が開きます。複数の分野に属する記事も、最下段では一度だけ数えます。</p>
    <div class="scale" aria-label="色が濃いほど収録数が多い">${['0','1〜4','5〜9','10〜24','25件以上'].map((s,i)=>'<span class="tone-'+i+'">'+s+'</span>').join('')}</div>
    ${matrix(report)}
    <p>${t.events}項目の出来事を記録し、${explore({view:'intervals'},t.intervals+'件で年差')}を示しています。空白の多い分野・年代には、資料の残り方や収集の偏りも影響します。誤認の発生頻度は分かりません。</p>
    </section>
    <section id="depth"><h2>出典をどこまで確かめたか</h2>
    <p>${fmt(t.references)}項目の出典のうち、要旨や書誌より先の記述を読んだものは${fmt(t.beyondAbstract)}項目です。原著の本文、調査報告、機関解説、二次資料などが含まれます。<a href="data.html#sources">確認範囲の区別</a></p>
    <dl class="measures">${metric(t.multipleSources,'出典が2項目以上')}
      ${metric(t.multipleBeyondAbstract,'要旨・書誌より先を2項目以上で確認')}
      ${metric(t.withEvidence,explore({view:'evidence'},'出典どうしの関係を照合'))}
      ${metric(t.withIndependentObservation,explore({view:'evidence',relation:'独立した観測'},'同じ論点を別の観測でも確認'))}</dl>
    <p>要旨・書誌より先を読めた資料が1項目の記事は${t.oneBeyondAbstract}件、0項目は${t.noneBeyondAbstract}件です。複数の出典が同じ研究に基づくこともあります。${t.checks?'出典を'+fmt(t.checks)+'組照合し、<a href="data.html#evidence">異なる研究者が別のデータで確かめた論点</a>がある記事だけを「別の観測」に数えました。':''}未整理の記事には判断を付けていません。</p>
    <h3>過去の記事の再確認</h3>
    <p>${explore({view:'reviews'},'再評価履歴')}は延べ${t.histories}件です。複数の日に履歴がある記事は${t.multipleHistoryDates}件です。基準日を含む直近${days}日間に履歴がある記事は${t.withRecentHistory}件、最終確認日から${days}日以上経った記事は${t.stale}件です。初回確認だけの記事もあるため、確認日の新しさだけでは再検証の頻度を判断できません。</p>
    </section>
    ${reversals}
    <section id="classes"><h2>分類ごとに見た資料の厚み</h2>
    <p>${low&&few&&t.articles?'最も少ない分類は'+low+'、分野は'+few+'です。':''}件数の少ない順に並べました。複数の分類や分野を持つ記事はそれぞれで数えています。</p>
    <p>「複数資料」は要旨・書誌より先まで2項目以上読めた記事、「出典照合」は資料同士の関係を記した記事、「別の観測」は独立した観測を確認した記事の数です。</p>
    ${distribution(categories,'category','分類')}
    ${[['分野','subject',subjects],['類型','type',types],['比較軸','topic',topics]].map(([name,key,rows])=>'<details><summary>'+name+'別の内訳</summary>'+distribution(rows,key,name)+'</details>').join('')}
    </section>
    <section id="growth"><h2>事例を加えると何が分かるか</h2>${changes(waves,report.collection,lookup)}</section>
    <p class="end"><a href="index.html#browse">事例一覧へ</a>　<a href="data.html#download">事例ごとのデータを取得する</a></p>
  </main>`;
}
