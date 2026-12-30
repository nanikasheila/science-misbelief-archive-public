// Date arithmetic is always in UT. The stored series use one row per day.
'use strict';
const archiveSky=(()=>{
  const day=86400000;
  const iso=(start,i)=>new Date(Date.parse(start)+i*day).toISOString().slice(0,10);
  const label=date=>date.slice(0,4)+'年'+Number(date.slice(5,7))+'月'+Number(date.slice(8))+'日';
  function index(start,size,date) {
    if(!/^\d{4}-\d\d-\d\d$/.test(date)) return -1;
    const i=(Date.parse(date)-Date.parse(start))/day;
    return Number.isInteger(i)&&i>=0&&i<size&&iso(start,i)===date?i:-1;
  }
  // Values for the default static view and the client-side date selection
  // are computed by the same functions, without a request to an external API.
  function reading(body,rows,i) {
    const [a,b,c]=rows[i];
    if(body==='Mars'){
      const before=i>0?Math.sign(a-rows[i-1][0]):0;
      const after=i+1<rows.length?Math.sign(rows[i+1][0]-a):0;
      const direction=before&&after&&before!==after?'折り返し付近':
        (before||after)<0?'逆行中':'順行中';
      return {values:[a.toFixed(2)+'°',b.toFixed(2)+'°'],
        note:'地球からは'+direction+'。太陽を基準にした黄経は増えています。'};
    }
    if(body==='Moon'){
      const min=Math.min(...rows.map(r=>r[0]));
      const ratio=a/min;
      const distance=Math.round(b*149597870.7).toLocaleString('ja-JP');
      return {values:[a.toFixed(1)+' 秒角'],ratio,
        note:'期間内の最小の'+ratio.toFixed(3)+'倍。距離は約'+distance+' km、光って見える面積は円盤の'+c.toFixed(2)+'％です。'};
    }
    // Geodetic latitude measures the surface normal. For a spheroid the
    // planetocentric latitude B satisfies tan(B) = (polar/equatorial)^2 tan(phi).
    const rad=Math.PI/180,flattening=54364/60268;
    const elevation=Math.atan(flattening**2*Math.tan(a*rad));
    const projection=Math.sin(elevation);
    const side=a>0?'北側':a<0?'南側':'真横';
    return {values:[a.toFixed(5)+'°'],projection,
      globe:Math.hypot(flattening*Math.cos(elevation),projection),
      note:'赤道面の'+side+'から見た配置。環を薄い円とすると、見かけの縦幅は横幅の約'+(100*Math.abs(projection)).toFixed(4)+'％です。'};
  }
  return {iso,index,label,reading};
})();
if(typeof module!=='undefined') module.exports=archiveSky;
else {
  const panel=document.querySelector('.sky-panel');
  if(panel){
    const {iso,index,label,reading}=archiveSky;
    const get=sel=>panel.querySelector(sel);
    const range=get('[type=range]'),calendar=get('[type=date]');
    const prev=get('[data-step="-1"]'),next=get('[data-step="1"]');
    const {body,start}=panel.dataset;
    const rows=JSON.parse(panel.dataset.samples);
    const plots=[...panel.querySelectorAll('.sky-plot')];
    const jumps=[...panel.querySelectorAll('[data-jump]')];
    const last=rows.length-1;
    let current=Number(range.value);
    function update(i,share=false){
      if(!Number.isInteger(i)||i<0||i>last) return;
      current=i;
      const date=iso(start,i),dayLabel=label(date),result=reading(body,rows,i);
      calendar.value=date;
      range.value=i;
      range.setAttribute('aria-valuetext',dayLabel);
      prev.disabled=i===0;
      next.disabled=i===last;
      for(const button of jumps) button.setAttribute('aria-pressed',String(date===button.dataset.jump));
      get('time').dateTime=date;
      get('time').textContent=dayLabel;
      get('.sky-note').textContent=result.note;
      const description=[dayLabel];
      plots.forEach((plot,j)=>{
        const value=result.values[j],{low,high}=plot.dataset;
        plot.querySelector('strong').textContent=value;
        const marker=plot.querySelector('.sky-point');
        marker.style.left=(100*i/last)+'%';
        marker.style.top=(100*(high-rows[i][j])/(high-low))+'%';
        description.push(plot.querySelector('.sky-label').textContent+value);
      });
      if(body==='Moon') get('.sky-disc').setAttribute('r',20*result.ratio);
      if(body==='Saturn'){
        for(const ring of panel.querySelectorAll('.sky-ring')) ring.setAttribute('transform','scale(1 '+result.projection+')');
        get('.sky-globe').setAttribute('ry',46*result.globe);
      }
      get('[role=status]').textContent=description.join('、')+'。'+result.note;
      const url=new URL(location.href);
      url.searchParams.set('date',date);
      url.hash='sky';
      get('.sky-share').href=url.href;
      if(share&&location.protocol!=='file:'){
        try {history.replaceState(history.state,'',url);} catch { /* copied file or sandbox */ }
      }
    }
    function restore(){
      const i=index(start,rows.length,new URL(location.href).searchParams.get('date'));
      update(i<0?Number(range.defaultValue):i);
    }
    range.addEventListener('input',()=>update(Number(range.value)));
    range.addEventListener('change',()=>update(Number(range.value),true));
    calendar.addEventListener('change',()=>{
      const i=index(start,rows.length,calendar.value);
      if(i>=0) update(i,true);
    });
    calendar.addEventListener('blur',()=>{calendar.value=iso(start,current);});
    prev.addEventListener('click',()=>update(current-1,true));
    next.addEventListener('click',()=>update(current+1,true));
    for(const b of jumps) b.addEventListener('click',()=>update(index(start,rows.length,b.dataset.jump),true));
    for(const plot of plots) plot.querySelector('.sky-line').addEventListener('click',e=>{
      const rect=e.currentTarget.getBoundingClientRect();
      update(Math.round((e.clientX-rect.left)/rect.width*last),true);
    });
    window.addEventListener('popstate',restore);
    restore();
    for(const el of panel.querySelectorAll('[data-control]')) el.hidden=false;
  }
}
