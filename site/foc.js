'use strict';
// Table 8 of the FOC handbook. Use integers for all tabulated thousandths.
// Values between the rows are deliberately left undefined.
const focPlot=(()=>{
  const filters=['F120M','F140M','F170M','F210M','F278M','F346M','F410M','F486N','F550M'];
  const pct=x=>(x/10).toFixed(1)+'%';
  const radius=row=>(row.radius/1000).toFixed(3);
  function settings(rows,a,b,n){
    const left=filters.includes(a)?a:'F550M';
    const right=filters.includes(b)&&b!==left?b:left==='F120M'?'F550M':'F120M';
    const selected=rows.find(r=>String(r.n)===String(n))??rows.find(r=>r.n===137);
    return {left,right,selected};
  }
  function threshold(rows,filter,minimum=800){
    return rows.find(row=>row[filter]>=minimum);
  }
  function nearest(rows,fraction){
    const target=Math.min(1,Math.max(0,fraction))*350;
    return rows.reduce((a,r)=>Math.abs(r.radius-target)<Math.abs(a.radius-target)?r:a);
  }
  // Use the radius printed in the table on the x-axis. A zero label denotes
  // the core pixel and not an aperture of zero area.
  function graph(rows,{left,right,selected}){
    const x=r=>(r.radius/3.5).toFixed(4)+'%';
    const y=(r,f)=>((1000-r[f])/10)+'%';
    const points=rows.map(r=>`<circle cx="${x(r)}" cy="${y(r,left)}" r="3.4"/>`).join('');
    const boxes=rows.map(r=>`<rect x="${x(r)}" y="${y(r,right)}" width="6" height="6" transform="translate(-3 -3)"/>`).join('');
    return `<line x1="${x(selected)}" x2="${x(selected)}" y1="0" y2="100%" stroke="#3e5360" stroke-dasharray="4 4"/>
      <g fill="#006960">${points}</g><g fill="none" stroke="#98411b" stroke-width="1.8">${boxes}</g>
      <circle cx="${x(selected)}" cy="${y(selected,left)}" r="7.5" stroke="#006960" stroke-width="2" fill="none"/>
      <rect x="${x(selected)}" y="${y(selected,right)}" width="22" height="22" transform="translate(-11 -11)" fill="none" stroke="#98411b" stroke-width="2"/>`;
  }
  function summary({left,right,selected:r}){
    return `<div><strong>${radius(r)} 秒角</strong>　${r.n.toLocaleString('en-US')} 画素</div>
      <div class="foc-readings"><span>● ${left} <b>${pct(r[left])}</b></span><span>□ ${right} <b>${pct(r[right])}</b></span></div>
      <div>差は ${(Math.abs(r[left]-r[right])/10).toFixed(1)} ポイント</div>`;
  }
  function check(row){
    const note=row.n===1?'中心の1画素を含む行です。表の半径は0でも、光の割合は0ではありません。':
      row.n===1085?'原表と再計算に差があります。図は表の半径を使います。':'原表と小数第3位まで一致します。';
    return `表では ${radius(row)} 秒角、面積から換算すると ${row.computed} 秒角。${note}`;
  }
  function guide(rows,{left,right}){
    const answer=f=>{
      const row=threshold(rows,f);
      return `<b>${f}</b> は ${radius(row)} 秒角（${pct(row[f])}）`;
    };
    return `表の中で初めて80％以上になるのは、${answer(left)}、${answer(right)}です。`;
  }
  function table(rows,{left,right,selected}){
    return `<caption>補正後の星像の半径と光の割合</caption>
      <thead><tr><th scope="col">画素数</th><th scope="col">秒角</th><th scope="col">${left}</th><th scope="col">${right}</th></tr></thead>
      <tbody>${rows.map(r=>`<tr${r===selected?' aria-current="true"':''}><th scope="row">${r.n}</th><td>${radius(r)}${r.differs?'＊':''}</td><td>${pct(r[left])}</td><td>${pct(r[right])}</td></tr>`).join('')}</tbody>`;
  }
  function url({left,right,selected}){
    return `?first=${left}&second=${right}&pixels=${selected.n}#foc`;
  }
  return {filters,settings,radius,threshold,nearest,graph,summary,check,guide,table,url};
})();

if(typeof module!=='undefined') module.exports=focPlot;
if(typeof document!=='undefined'){
  const panel=document.querySelector('[data-foc]');
  if(panel){
    const $=s=>panel.querySelector(s);
    const rows=JSON.parse(panel.dataset.foc);
    const a=$('#foc-a'),b=$('#foc-b'),range=$('#foc-range'),graph=$('.foc-points');
    const prev=$('#foc-less'),next=$('#foc-more');
    let state;
    function show(left,right,n){
      const old=state;
      state=focPlot.settings(rows,left,right,n);
      const {selected}=state;
      a.value=state.left;
      b.value=state.right;
      const i=rows.indexOf(selected);
      range.value=i;
      range.setAttribute('aria-valuetext',focPlot.radius(selected)+'秒角、'+selected.n+'画素');
      prev.disabled=i===0;
      next.disabled=i===rows.length-1;
      graph.innerHTML=focPlot.graph(rows,state);
      $('.foc-result').innerHTML=focPlot.summary(state);
      $('.foc-check').textContent=focPlot.check(selected);
      $('.foc-share').href=focPlot.url(state);
      if(!old||old.left!==state.left||old.right!==state.right){
        $('.foc-guide').innerHTML=focPlot.guide(rows,state);
        $('.foc-table').innerHTML=focPlot.table(rows,state);
      }else if(old.selected!==selected){
        $('.foc-table tbody [aria-current]').removeAttribute('aria-current');
        $('.foc-table tbody').rows[i].setAttribute('aria-current','true');
      }
    }
    function move(i){ show(a.value,b.value,rows[Math.max(0,Math.min(i,rows.length-1))].n); }
    a.addEventListener('change',()=>show(a.value,a.value===b.value?state.left:b.value,state.selected.n));
    b.addEventListener('change',()=>show(a.value===b.value?state.right:a.value,b.value,state.selected.n));
    range.addEventListener('input',()=>move(Number(range.value)));
    prev.addEventListener('click',()=>move(Number(range.value)-1));
    next.addEventListener('click',()=>move(Number(range.value)+1));
    graph.addEventListener('click',e=>{
      const box=graph.getBoundingClientRect();
      if(box.width) show(a.value,b.value,focPlot.nearest(rows,(e.clientX-box.left)/box.width).n);
    });
    for(const button of panel.querySelectorAll('[data-pixels]')){
      button.addEventListener('click',()=>show(a.value,b.value,button.dataset.pixels));
    }
    const query=new URLSearchParams(location.search);
    show(query.get('first'),query.get('second'),query.get('pixels'));
    for(const el of panel.querySelectorAll('[data-interactive]')) el.hidden=false;
  }
}
