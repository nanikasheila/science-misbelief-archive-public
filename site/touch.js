'use strict';
// Each row represents one block of ten trials, including repeat participants.
const touchPlot=(()=>{
  const phases={all:'両方',initial:'初回',followup:'2回目'};
  const scores=Array.from({length:11},(_,i)=>i);
  // Count matching sequences among the 2^10 equally likely outcomes, with
  // integer arithmetic. No independence between participants is assumed.
  const ways=[1];
  for(let i=1;i<=10;i++) ways.push(ways[i-1]*(11-i)/i);
  function measure(rows,phase,minimum){
    if(!Object.hasOwn(phases,phase)) phase='all';
    const limit=/^(?:10|[0-9])$/.test(String(minimum))?Number(minimum):8;
    const selected=phase==='all'?rows:rows.filter(r=>r.phase===phase);
    const counts=scores.map(n=>selected.filter(r=>r.correct===n).length);
    const matches=counts.slice(limit).reduce((a,b)=>a+b);
    const correct=selected.reduce((total,r)=>total+r.correct,0);
    const possible=ways.slice(limit).reduce((a,b)=>a+b);
    return {phase,limit,n:selected.length,correct,counts,matches,possible};
  }

  function result({phase,n,correct,limit,matches,possible}){
    const expected=(n*possible/1024).toFixed(2);
    return `<div class="touch-metrics">
      <div>${phases[phase]}の正答<b>${correct} / ${10*n} 回</b>正答率 ${(10*correct/n).toFixed(1)}%</div>
      <div>10回中${limit}回以上正答<b>${matches} / ${n} 行</b>公開表での数</div>
      <div>偶然だけなら<b>平均 ${expected} 行</b>同じ${n}行での期待値</div>
    </div>
    <p>毎回半々の確率で、前の結果にかかわらず当たると仮定します。10回分の正誤の並び1,024通りのうち、${limit}回以上当たるのは${possible.toLocaleString('ja-JP')}通り（${(100*possible/1024).toFixed(2)}%）です。</p>`;
  }
  function bars({limit,counts}){
    return counts.map((count,i)=>`<div class="touch-bin${i>=limit?' is-in':''}">
      <span>${count}</span><i style="height:${count*.74}rem"></i><b>${i}</b></div>`).join('');
  }
  const url=({phase,limit})=>`?phase=${phase}&minimum=${limit}#touch`;
  return {measure,result,bars,url,phases};
})();

if(typeof module!=='undefined') module.exports=touchPlot;
if(typeof document!=='undefined'){
  const panel=document.querySelector('[data-touch]');
  if(panel){
    const $=s=>panel.querySelector(s);
    const rows=JSON.parse(panel.dataset.touch);
    const phase=$('#touch-phase'),minimum=$('#touch-min');
    function display(state){
      phase.value=state.phase;
      minimum.value=String(state.limit);
      $('.touch-result').innerHTML=touchPlot.result(state);
      $('.touch-hist').innerHTML=touchPlot.bars(state);
      $('.touch-counts').textContent=state.counts.map((n,i)=>i+'回正答が'+n+'行').join('、');
      $('.touch-share').href=touchPlot.url(state);
      for(const table of panel.querySelectorAll('[data-round]')){
        table.hidden=state.phase!=='all'&&table.dataset.round!==state.phase;
        for(const tr of table.tBodies[0].rows){
          tr.classList.toggle('is-in',Number(tr.dataset.correct)>=state.limit);
        }
      }
    }
    const query=new URLSearchParams(location.search);
    display(touchPlot.measure(rows,query.get('phase'),query.get('minimum')));
    for(const el of [phase,minimum]) el.addEventListener('change',()=>{
      display(touchPlot.measure(rows,phase.value,minimum.value));
    });
    for(const el of panel.querySelectorAll('[data-interactive]')) el.hidden=false;
  }
}
