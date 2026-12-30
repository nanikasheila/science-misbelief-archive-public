'use strict';
// Shared by the static article and the browser. The only values inserted
// from the URL are choices matched against the fixed options below.
const leadPlot=(()=>{
  const stations=['ER-2','ER-3','ER-5','ER-6','ER-7','ER-8','ER-9','ER-10','ER-11','ER-12','ER-14'];
  const choices=(station,mode,depth)=>({
    station:stations.includes(station)?station:'ER-2',
    mode:['all','source'].includes(mode)?mode:'base',
    depth:depth==='200'?200:6000
  });
  function select(rows,{station,mode,depth}){
    const local=rows.filter(r=>r.station===station&&r.depth<=depth).sort((a,b)=>a.depth-b.depth);
    const visible=local.filter(r=>mode==='all'||(mode==='source'?r.flag===1:!r.reason));
    return {local,visible};
  }
  const num=n=>n.toLocaleString('ja-JP');
  const label=r=>r.value.toFixed(1);
  const status={quality:'公開元の品質判定3',station:'地点と日程が不一致',difference:'表1との濃度差'};
  function graph(rows,depth){
    // All stations use the same scales. No line is drawn across unsampled water.
    const x=v=>42+v*3.2,y=m=>36+(m/depth)*243;
    const ticks=depth===200?[0,50,100,150,200]:[0,1000,2000,3000,4000,5000,6000];
    const grid=ticks.map(m=>`<path d="M42 ${y(m)} H330"/><text x="34" y="${y(m)+4}" text-anchor="end">${num(m)}</text>`).join('')+
      [0,20,40,60,80].map(v=>`<path d="M${x(v)} 36 V279"/><text x="${x(v)}" y="26" text-anchor="middle">${v}</text>`).join('');
    const pairs=rows.map((r,i)=>{
      if(r.reason!=='difference') return '';
      const cy=y(r.depth);
      return `<g class="pb-pair" data-pair="${i}">
        <title>表1（${r.page}頁） ${r.amount} pmol/kg</title>
        <path d="M${x(r.value)} ${cy} H${x(+r.amount)}"/>
        <circle cx="${x(+r.amount)}" cy="${cy}" r="4.7"/></g>`;
    }).join('');
    const marks=rows.map((r,i)=>{
      const dot=r.reason?'<path d="M0 -5 l5 5 -5 5 -5 -5Z"/>':'<circle r="3.7"/>';
      return `<g transform="translate(${x(r.value)} ${y(r.depth)})" class="pb-dot${r.reason?' pb-check':''}" data-i="${i}">
        <title>${r.id}　${num(r.depth)} m　${label(r)} pmol/kg</title>${dot}</g>`;
    }).join('');
    return `<svg class="pb-plot" aria-hidden="true" viewBox="0 0 344 297">
      <rect x="42" y="36" width="288" height="243" fill="#e7f2f4"/>
      <g class="pb-scale">${grid}</g>${pairs}${marks}</svg>`;
  }
  function note(row){
    const list=[];
    if(row.reason) list.push(status[row.reason]);
    if(row.date==='reversed') list.push('日付が逆順');
    if(row.date==='off_schedule'&&row.reason!=='station') list.push('開始日を要確認');
    if(row.repeatedAt) list.push(row.repeatedAt+'行目と同一');
    return list.join('、');
  }
  function detail(r){
    const other=r.amount?`表1（${r.page}頁）は ${r.amount}。差は ${(r.gap/100).toFixed(2)}。`:'表1に同じ地点・深さの表示なし。';
    return `<div class="pb-read"><strong>${num(r.depth)} m</strong>で <strong>${label(r)}</strong> pmol/kg</div>
      <div>${r.id} ／ CSV ${r.index}行目 ／ 判定${r.flag}</div>
      <div>${other}</div>${note(r)?'<div class="pb-alert">'+note(r)+'</div>':''}`;
  }
  function list(rows) {
    return rows.map(r=>`<tr><th scope="row">${num(r.depth)}</th><td>${label(r)}</td>
      <td>${r.amount??'—'}</td><td>${r.id}（${r.index}）${note(r)?'<br><span class="pb-alert">'+note(r)+'</span>':''}</td></tr>`).join('');
  }
  function view(rows,state){
    const {local,visible}=select(rows,state);
    const hidden=local.length-visible.length;
    const summary=`${state.station}　${visible.length} / ${local.length} 試料を表示`;
    const context=hidden?'この範囲で保留の'+hidden+'試料を除外。':visible.some(r=>r.reason)?'要確認の値を含みます。':'この範囲は全点を表示。';
    return {visible,summary,context,graph:graph(visible,state.depth),list:list(visible)};
  }
  return {stations,choices,select,view,detail};
})();
if(typeof module!=='undefined') module.exports=leadPlot;

if(typeof document!=='undefined'){
  const panel=document.querySelector('[data-gi04]');
  if(panel){
    const $=selector=>panel.querySelector(selector);
    const rows=JSON.parse(panel.dataset.gi04);
    const site=$('#pb-station'),mode=$('#pb-mode'),depth=$('#pb-depth'),slider=$('#pb-sample');
    const initial=new URLSearchParams(location.search);
    const compare=$('#pb-compare');
    compare.checked=initial.get('table')!=='off';
    let data;
    function point(index){
      const r=data.visible[index];
      slider.value=index;
      slider.setAttribute('aria-valuetext',r.id+'、深さ'+r.depth+'メートル、鉛濃度'+r.value.toFixed(1)+'ピコモル毎キログラム');
      $('.pb-detail').innerHTML=leadPlot.detail(r);
      const hideTable=!compare.checked&&!$('.pb-option').hidden;
      $('.pb-link').href='?station='+site.value+'&filter='+mode.value+'&depth='+depth.value+(hideTable?'&table=off':'')+'&sample='+r.id+'#lead';
      $('.pb-picture').classList.toggle('pb-hide',hideTable);
      $('.pb-selected')?.classList.remove('pb-selected');
      const mark=$('[data-i="'+index+'"]');
      mark.classList.add('pb-selected');
      // Nearby depths can fall on the same pixel in the full-depth view.
      mark.parentNode.append(mark);
      $('.pb-active')?.classList.remove('pb-active');
      $('[data-pair="'+index+'"]')?.classList.add('pb-active');
    }
    function render(station,filter,limit){
      const option=leadPlot.choices(station,filter,limit);
      site.value=option.station;
      mode.value=option.mode;
      depth.value=String(option.depth);
      data=leadPlot.view(rows,option);
      $('.pb-summary').textContent=data.summary+'　'+data.context;
      $('.pb-picture').innerHTML=data.graph;
      $('.pb-option').hidden=!$('.pb-pair');
      $('tbody').innerHTML=data.list;
      $('caption').textContent=option.station+' の表示中の値';
      slider.max=data.visible.length-1;
      point(0);
    }
    for(const control of [site,mode,depth]) control.addEventListener('change',()=>render(site.value,mode.value,depth.value));
    for(const button of panel.querySelectorAll('[data-preset]')) button.addEventListener('click',()=>{
      compare.checked=true;
      render(button.value,button.dataset.preset,button.dataset.depth);
      const index=data.visible.findIndex(r=>r.reason);
      if(index>=0) point(index);
    });
    slider.addEventListener('input',()=>point(Number(slider.value)));
    compare.addEventListener('change',()=>point(Number(slider.value)));
    $('.pb-picture').addEventListener('click',event=>{
      const target=event.target.closest('[data-i],[data-pair]');
      if(target) point(Number(target.dataset.i??target.dataset.pair));
    });
    render(initial.get('station'),initial.get('filter'),initial.get('depth'));
    const selected=data.visible.findIndex(r=>r.id===initial.get('sample'));
    if(selected>=0) point(selected);
    for(const el of panel.querySelectorAll('[data-interactive]')) el.hidden=false;
  }
}
