'use strict';
// Source Data Fig. 2a,b,c. Yearly concentrations, not paired measurements
// from the same fish or body burdens. A blank cell is never a zero.
const mercuryPlot=(()=>{
  const species={
    pike:'カワカマス',whitefish:'レイクホワイトフィッシュ',perch:'イエローパーチ（1歳以上）'
  };
  const years=Array.from({length:15},(_,i)=>2001+i);
  const year=s=>years.find(y=>String(y)===String(s));
  function compare(rows,fish,start,end){
    if(!Object.hasOwn(species,fish)) fish='pike';
    let from=year(start),to=year(end);
    if(!from||!to||from>=to){from=2007;to=2015;}
    const data=rows.filter(r=>r.fish===fish);
    const first=data.find(r=>r.year===from),last=data.find(r=>r.year===to);
    // Preserve the actual annual values; round only the displayed strings.
    const change=key=>first[key]===null||last[key]===null||first[key]===0?null:
      (last[key]-first[key])/first[key]*100;
    return {fish,from,to,data,first,last,spike:change('spike'),sum:change('sum')};
  }
  const value=n=>n===null?'欠測':n.toFixed(1);
  const signed=n=>n<0?'−'+Math.abs(n).toFixed(1):n>0?'＋'+n.toFixed(1):'0.0';
  function metrics({fish,first,last,spike,sum}){
    const missing=first.sum===null||last.sum===null;
    const cell=(label,key,change)=>`<div class="hg-${key}"><span>${label}</span>
      <strong>${change===null?(missing?'欠測あり':'算出せず'):signed(change)+'%'}</strong>
      <span>${value(first[key])} → ${value(last[key])}</span></div>`;
    let note='';
    if(missing) note='2009年のイエローパーチは値がなく、この組み合わせの変化率は出せません。';
    else if(first.spike===0) note='2001年の添加分は原表で0です。検出限界があるため、添加分の変化率は計算しません。';
    else if(Math.sign(sum)!==Math.sign(spike)) note='湖面への添加分と合計では、増減の向きが違います。';
    return `<div class="hg-range">${species[fish]} <span>${first.year}年 → ${last.year}年</span></div>
      <div class="hg-metrics">${cell('湖面への添加分','spike',spike)}${cell('背景を含む合計','sum',sum)}</div>
      <div class="hg-note">濃度は湿重量1 gあたりのナノグラム（ng/g）</div>${note?`<p>${note}</p>`:''}`;
  }
  function chart({from,to,data}){
    const max=Math.ceil(Math.max(...data.map(r=>r.sum??0))/100)*100;
    const ticks=[0,.5,1].map(n=>`<span class="hg-grid" style="bottom:${n*100}%"><b>${n*max}</b></span>`);
    const bars=data.map(({year,ambient,spike,sum})=>{
      const selected=year===from||year===to;
      const amounts=sum===null?'欠測':`添加分 ${value(spike)}、背景分 ${value(ambient)}、合計 ${value(sum)} ng/g`;
      const segment=(k,v)=>`<i class="hg-${k}-bar" style="height:${100*v/max}%"></i>`;
      return `<div class="hg-column${selected?' hg-chosen':''}" title="${year}年　${amounts}">
        ${sum===null?'<b>×</b>':segment('ambient',ambient)+segment('spike',spike)}
        <span>${String(year).slice(-2)}</span></div>`;
    });
    return `<div class="hg-bars">${ticks.join('')}${bars.join('')}</div>
      <div class="hg-period"><span>2001〜07年 <br>添加中</span><span>2008〜15年 <br>添加終了後</span></div>`;
  }
  const url=({fish,from,to})=>`?fish=${fish}&start=${from}&end=${to}#mercury`;
  return {species,years,compare,metrics,chart,url};
})();

if(typeof module!=='undefined') module.exports=mercuryPlot;
if(typeof document!=='undefined'){
  const panel=document.querySelector('[data-mercury]');
  if(panel){
    const rows=JSON.parse(panel.dataset.mercury),$=s=>panel.querySelector(s);
    const fish=$('#hg-fish'),start=$('#hg-start'),end=$('#hg-end');
    function render(state){
      fish.value=state.fish;
      start.value=String(state.from);
      end.value=String(state.to);
      for(const el of start.options) el.disabled=+el.value>=state.to;
      for(const el of end.options) el.disabled=+el.value<=state.from;
      $('.hg-result').innerHTML=mercuryPlot.metrics(state);
      $('.hg-plot').innerHTML=mercuryPlot.chart(state);
      $('.hg-share').href=mercuryPlot.url(state);
      for(const table of panel.querySelectorAll('table[data-fish]')){
        table.hidden=table.dataset.fish!==state.fish;
        for(const tr of table.tBodies[0].rows)
          tr.classList.toggle('hg-active',[state.from,state.to].includes(+tr.dataset.year));
      }
    }
    const params=new URLSearchParams(location.search);
    render(mercuryPlot.compare(rows,params.get('fish'),params.get('start'),params.get('end')));
    for(const el of [fish,start,end])
      el.addEventListener('change',()=>render(mercuryPlot.compare(rows,fish.value,start.value,end.value)));
    $('#hg-default').addEventListener('click',()=>render(mercuryPlot.compare(rows,fish.value)));
    for(const el of panel.querySelectorAll('[data-interactive]')) el.hidden=false;
  }
}
