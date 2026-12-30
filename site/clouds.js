// One observation per row in Thomas, Masci & Love (2015), Tables 1 and 2.
// Both the static page and the adjustable calculator use this implementation.
'use strict';
const cloudCalculator=(()=>{
  const day=86400000, start=Date.UTC(2010,0), end=Date.UTC(2014,0);
  const percent=(n,d)=>(100*n/d).toFixed(1)+'%';
  const date=t=>new Date(t).toISOString().slice(0,16).replace('T',' ');
  function choices(days,mag){
    return {days:/^(?:[1-9]|[1-8]\d|90)$/.test(days)?Number(days):30,
      mag:['5.0','5.5','6.0'].includes(mag)?Number(mag):5};
  }
  function count({clouds,quakes},days,mag) {
    const selected=quakes.filter(q=>q.mag>=mag);
    const covered=new Set(), spans=[];
    const rows=clouds.map(({from,to})=>{
      const stop=from+days*day;
      const hits=selected.filter(q=>q.time>from&&q.time<=stop);
      for(const q of hits) covered.add(q.time);
      const last=spans.at(-1);
      if(last&&last[1]>=from) last[1]=Math.min(end,Math.max(last[1],stop));
      else spans.push([from,Math.min(end,stop)]);
      return {from,to,hits,truncated:stop>=end};
    });
    const duration=spans.reduce((n,[a,b])=>n+b-a,0);
    return {rows,selected,covered,spans,duration,
      complete:rows.filter(r=>!r.truncated).length,
      positive:rows.filter(r=>r.hits.length&&!r.truncated).length,
      clipped:rows.filter(r=>r.truncated&&r.hits.length).length};
  }
  function plot({spans,selected,covered,rows}) {
    return [2010,2011,2012,2013].map(year=>{
      const lo=Date.UTC(year,0),hi=Date.UTC(year+1,0);
      const within=x=>x>=lo&&x<hi;
      const x=t=>100*(Math.min(hi,Math.max(lo,t))-lo)/(hi-lo);
      const marks=spans.filter(([a,b])=>b>lo&&a<hi).map(([a,b])=>
        `<i class="cl-band" style="left:${x(a)}%;width:${x(b)-x(a)}%"></i>`).join('');
      const ticks=[0,3,6,9].map(m=>`<i class="cl-tick" style="left:${x(Date.UTC(year,m))}%"></i>`).join('');
      const starts=rows.filter(r=>within(r.from)).map(r=>`<i class="cl-stem" style="left:${x(r.from)}%"></i>`).join('');
      const stack=[];
      const dots=selected.filter(q=>within(q.time)).map(q=>{
        const pos=x(q.time);
        // Offset nearby circles vertically, keeping their horizontal position.
        let lane=0;
        while(stack[lane]!=null&&pos-stack[lane]<5) lane++;
        stack[lane]=pos;
        return `<i class="cl-quake${covered.has(q.time)?' cl-in':''}" style="left:${pos}%;bottom:${5+lane*10}px"></i>`;
      }).join('');
      return `<div class="cl-year"><span>${year}</span><div>${marks}${ticks}${starts}${dots}</div></div>`;
    }).join('');
  }
  function view(data,days,mag){
    const stats=count(data,days,mag);
    const {positive,complete,clipped,rows,selected,covered,duration}=stats;
    const total=selected.length;
    const summary=`出現から${days}日以内に入る地震は、M${mag.toFixed(1)}以上の${total}件中${covered.size}件。4年間のうち、これらの期間を合わせた長さは${percent(duration,end-start)}です。`;
    const note=rows.length===complete?'全期間を最後まで観察できました。':
      `ほかに、観測終了まで${days}日足らずの期間が${rows.length-complete}件あります。${clipped?'この中で地震が記録されたのは'+clipped+'件です。':'この中で地震の記録はありません。'}`;
    const summaryHTML=`<p class="cl-summary">${summary}</p>
      <div aria-hidden="true"><div class="cl-scale"><span>1月</span><span>4月</span><span>7月</span><span>10月</span></div>${plot(stats)}
      <div class="cl-key"><span>┃ 雲の出現</span><span>▰ ${days}日以内</span><span>● 期間内の地震</span><span>○ 期間外の地震</span></div></div>
      <p>雲の側から数えると、${days}日間を追えた${complete}期間のうち${positive}期間で地震があり、残りの${complete-positive}期間では地震がありませんでした。${note}</p>`;
    const list=rows.map(({from,hits,truncated})=>
      `<li><time>${date(from)}</time><span>${hits.map(q=>date(q.time)+' M'+q.mag.toFixed(1)).join('<br>')||(truncated?'記録なし':'なし')}${truncated?'<small>観測終了で打ち切り</small>':''}</span></li>`).join('');
    const quakes=selected.map(({time,mag})=>`<li><time>${date(time)}</time><span>M${mag.toFixed(1)}　${covered.has(time)?'期間内':'期間外'}</span></li>`).join('');
    return {summary,summaryHTML,list,quakes};
  }
  return {choices,count,view};
})();
if(typeof module!=='undefined') module.exports=cloudCalculator;
if(typeof document!=='undefined'){
  const panel=document.querySelector('[data-clouds]');
  if(panel){
    const $=s=>panel.querySelector(s);
    const data=JSON.parse(panel.dataset.clouds);
    const range=$('[type=range]'), select=$('select');
    const link=$('.cl-share');
    const params=new URLSearchParams(location.search);
    const initial=cloudCalculator.choices(params.get('days'),params.get('mag'));
    range.value=String(initial.days);
    select.value=initial.mag.toFixed(1);
    function update(){
      const {days,mag}=cloudCalculator.choices(range.value,select.value);
      const result=cloudCalculator.view(data,days,mag);
      $('.cl-day').textContent=days+'日間';
      range.setAttribute('aria-valuetext',days+'日間');
      $('.cl-results').innerHTML=result.summaryHTML;
      $('.cl-readout').textContent=result.summary;
      $('.cl-list').innerHTML=result.list;
      $('.cl-quakes').innerHTML=result.quakes;
      link.href='?days='+days+'&mag='+mag.toFixed(1)+'#windows';
      for(const button of panel.querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.value===range.value));
    }
    range.addEventListener('input',update);
    select.addEventListener('change',update);
    for(const button of panel.querySelectorAll('button')) button.addEventListener('click',()=>{range.value=button.value;update()});
    update();
    $('.cl-controls').hidden=link.hidden=false;
  }
}
