'use strict';
const firas=(()=>{
  // The distributed intensities are based on a recalibration. Recover
  // their reference curve at the published precision from the residual
  // column, without fitting a temperature or recomputing that residual.
  const sign=(n,digits=0)=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(digits);
  const amount=n=>(n/1000).toFixed(3); // kJy/sr -> MJy/sr
  const ghz=wave=>wave*29.9792458;
  const x=(rows,r)=>(r.wave-rows[0].wave)/(rows.at(-1).wave-rows[0].wave);
  const argmax=(rows,score)=>rows.reduce((best,r,i)=>score(r)>score(rows[best])?i:best,0);
  const nearest=(rows,point)=>argmax(rows,r=>-Math.abs(x(rows,r)-point));
  function highlights(rows){
    return {peak:argmax(rows,r=>r.intensity),raw:argmax(rows,r=>Math.abs(r.residual)),
      sigma:argmax(rows,r=>Math.abs(r.residual)/r.error)};
  }
  function select(rows,wave,mode){
    const i=rows.findIndex(r=>r.wave.toFixed(2)===wave);
    const index=i===-1?highlights(rows).peak:i;
    const r=rows[index];
    const normalized=mode!=='raw';
    const label=r.wave.toFixed(2)+' cm⁻¹';
    const frequency=ghz(r.wave).toFixed(1)+' GHz';
    const z=r.residual/r.error;
    const query='wave='+r.wave.toFixed(2)+'&units='+(normalized?'sigma':'raw');
    return {index,r,z,label,frequency,query,normalized,position:100*x(rows,r)+'%'};
  }
  function summary({r,z,label,frequency}){
    return `<div class="fr-values">
      <p><span>波数</span><b>${label}</b><small>${frequency}</small></p>
      <p><span>公開強度</span><b>${amount(r.intensity)}</b><small>MJy/sr</small></p>
      <p><span>黒体との差</span><b>${sign(r.residual)} ± ${r.error}</b><small>kJy/sr（±1σ）</small></p>
      <p><span>差 ÷ 1σ</span><b>${sign(z,2)}</b><small>単位なし</small></p>
    </div>
    <p class="fr-calc"><span>公開強度 ${amount(r.intensity)}</span>
      <span>＝ 黒体 ${amount(r.intensity-r.residual)}</span>
      <span>${r.residual<0?'−':'＋'} ${amount(Math.abs(r.residual))} MJy/sr</span></p>`;
  }
  function chart(rows,state,top){
    const sigma=state.normalized;
    const ticks=top?[400,300,200,100,0]:sigma?[4,2,1,0,-1,-2,-4]:[400,200,0,-200,-400,-600,-800];
    const y=n=>(ticks[0]-n)/(ticks[0]-ticks.at(-1));
    const px=r=>640*x(rows,r);
    const py=n=>200*y(n);
    const level=r=>top?r.intensity/1000:sigma?r.residual/r.error:r.residual;
    const unit=top?'MJy/sr':sigma?'σ':'kJy/sr';
    const title=top?'周波数ごとの明るさ':sigma?'測定の不確かさを1としたずれ':'黒体からのずれ';
    const grid=ticks.map(n=>`<span class="fr-grid${n===0?' fr-zero':''}" style="top:${y(n)*100}%"><i>${n<0?'−'+(-n):n}</i></span>`).join('');
    const line=rows.map(r=>px(r)+','+py((r.intensity-r.residual)/1000)).join(' ');
    const series=rows.map((r,i)=>{
      const cx=px(r),cy=py(level(r));
      const size=sigma?1:r.error;
      const error=top?'':`<path class="fr-interval" d="M${cx} ${py(level(r)-size)}V${py(level(r)+size)}"/>`;
      return error+`<path class="fr-dot${i===state.index?' fr-picked':''}" d="M${cx} ${cy}h.01"/>`;
    }).join('');
    const axis=[0,10,21,32,42].map(i=>`<span style="left:${100*x(rows,rows[i])}%">${rows[i].wave.toFixed(2)}</span>`).join('');
    return `<div class="fr-chart">
      <div class="fr-title">${title} <span>${unit}</span></div>
      <div class="fr-plot" data-plot>
        ${grid}<span class="fr-cross" style="left:${state.position}"></span>
        <svg viewBox="0 0 640 200" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          ${top?`<polygon class="fr-fill" points="0,200 ${line} 640,200"/><polyline class="fr-line" points="${line}"/>`:''}
          ${series}
        </svg>
      </div>
      <div class="fr-axis">${axis}</div><div class="fr-unit">波数（cm⁻¹）</div>
      <p class="fr-caption">${top?'線は公開表から復元した2.725 Kの黒体、点は公開強度です。この縮尺ではほぼ重なります。':
        '点は差、縦棒は±1σです。'+(sigma?'各点をその点の1σで割ったので、棒の長さは同じです。':'右端では差も不確かさも大きくなります。')}</p>
    </div>`;
  }
  return {select,highlights,nearest,chart,summary,ghz,amount,sign};
})();

if(typeof module!=='undefined') module.exports=firas;
if(typeof document!=='undefined'){
  const section=document.querySelector('[data-firas]');
  if(section){
    const rows=JSON.parse(section.dataset.firas);
    const $=s=>section.querySelector(s);
    const options=new URLSearchParams(location.search);
    const range=$('#fr-wave'),unit=$('#fr-mode');
    const featured=firas.highlights(rows);
    function update(wave,mode){
      const current=firas.select(rows,wave,mode);
      range.value=String(current.index+1);
      range.setAttribute('aria-valuetext',current.label+'、'+current.frequency);
      unit.value=current.normalized?'sigma':'raw';
      $('.fr-summary').innerHTML=firas.summary(current);
      $('.fr-top').innerHTML=firas.chart(rows,current,true);
      $('.fr-bottom').innerHTML=firas.chart(rows,current,false);
      $('.fr-share').setAttribute('href','?'+current.query+'#firas');
      for(const [i,tr] of section.querySelectorAll('tbody tr').entries())
        tr.classList.toggle('fr-chosen',i===current.index);
    }
    const pick=i=>update(rows[i].wave.toFixed(2),unit.value);
    range.addEventListener('input',()=>pick(+range.value-1));
    unit.addEventListener('change',()=>pick(+range.value-1));
    for(const b of section.querySelectorAll('[data-choose]'))
      b.addEventListener('click',()=>pick(featured[b.dataset.choose]));
    section.addEventListener('click',e=>{
      const area=e.target.closest('[data-plot]');
      if(area){
        const {left,width}=area.getBoundingClientRect();
        if(width>0) pick(firas.nearest(rows,(e.clientX-left)/width));
      }
    });
    $('.fr-reset').addEventListener('click',()=>update());
    update(options.get('wave'),options.get('units'));
    for(const control of section.querySelectorAll('[data-interactive]')) control.hidden=false;
  }
}
