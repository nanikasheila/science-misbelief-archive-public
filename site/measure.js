'use strict';
// Measurements are the decimal strings printed in the source. A dash in
// Markdown becomes null, and neither a zero nor a null can be a divisor.
const measurePlot=(()=>{
  function format(value,notation){
    if(value===null) return notation??'値なし';
    return value.replace(/^\d+/,whole=>BigInt(whole).toLocaleString('ja-JP'));
  }
  function asInteger(value){
    const [whole,part='']=value.split('.');
    return BigInt(whole+part.padEnd(9,'0'));
  }
  function ratio(value,base){
    if(value===null||base===null||!Number(base)) return '—';
    const [n,d]=[value,base].map(asInteger);
    if(n===0n) return '0倍';
    if(n===d) return '1倍';
    const rounded=(n*200n+d)/(2n*d);
    if(rounded===0n) return '0.01倍未満';
    if(rounded===100n) return n>d?'1倍超':'1倍未満';
    return (rounded/100n).toLocaleString('ja-JP')+'.'+String(rounded%100n).padStart(2,'0')+'倍';
  }
  function compare(table,query){
    const {columns,benchmark,rows}=table;
    const match=/^([1-9]|1[0-2])\.(0|[1-9]\d?)(-local)?$/.exec(query);
    let col=0,ref=benchmark?0:1,local=false;
    if(match&&+match[1]<=columns.length&&+match[2]<=rows.length&&(benchmark||+match[2]!==0)){
      col=+match[1]-1;
      ref=+match[2];
      local=!!match[3]&&columns.length>1;
    }
    const name=ref?rows[ref-1].name:benchmark.name;
    const base=ref?rows[ref-1].values[col]:benchmark.value;
    const notation=ref?rows[ref-1].notation?.[col]:null;
    const issue=table.rangeIssues?.[col];
    const warning=issue?'原表で'+issue+'ため、数値のみを示します。':
      notation?'基準が「'+notation+'」で数値がないため、倍率を計算できません。':
      base===null?'比較する値の記載がないため、倍率を計算できません。':
      Number(base)===0?'0では割れないため、倍率を計算できません。':'';
    const peak=rows.flatMap(row=>row.values.filter((_,j)=>
      (!local||col===j)&&!table.rangeIssues?.[j])).reduce((m,v)=>
      v!==null&&asInteger(v)>asInteger(m)?v:m,benchmark?.value??'0');
    const max=Number(peak);
    const marker=warning?null:Number(base)/max*100+'%';
    const hasBar=!issue&&rows.some(r=>r.values[col]!==null);
    const scale=hasBar?(local?'選んだ対象に目盛りを合わせています。':'棒の目盛りは表内で共通です。')+
      (max?'左端は0、右端は'+format(peak)+' '+table.unit+'。':'数値はすべて0です。'):'';
    return {col,ref,name,base,label:format(base,notation),warning,max,peak,marker,local,scale,
      query:(col+1)+'.'+ref+(local?'-local':''),
      bars:rows.map(r=>{
        const value=r.values[col];
        return {value,label:format(value,r.notation?.[col]),ratio:issue?'—':ratio(value,base),
          hide:!!issue||value===null,width:max&&!issue?Number(value)/max*100:0};
      })};
  }
  return {compare,ratio,format};
})();

if(typeof module!=='undefined') module.exports=measurePlot;
if(typeof document!=='undefined'){
  const params=new URLSearchParams(location.search);
  for(const el of document.querySelectorAll('[data-measure]')){
    const $=sel=>el.querySelector(sel);
    const target=$('.ms-column'),reference=$('.ms-base'),local=$('.ms-local');
    const table=JSON.parse(el.dataset.measure);
    const bars=[...el.querySelectorAll('.ms-line')];
    const update=query=>{
      const result=measurePlot.compare(table,query);
      if(target) target.value=String(result.col+1);
      reference.value=String(result.ref);
      if(local) local.checked=result.local;
      $('.ms-legend').textContent=result.scale;
      $('.ms-heading').textContent=table.columns[result.col]+'（'+table.unit+'）';
      $('.ms-reference').textContent=result.name+'　'+result.label;
      $('.ms-warning').textContent=result.warning;
      $('.ms-bars').style.setProperty('--ms-at',result.marker??'');
      $('.ms-bars').classList.toggle('ms-marked',!!result.marker);
      $('.ms-key').hidden=!result.marker;
      for(const [i,bar] of bars.entries()){
        const {hide,label,width,ratio}=result.bars[i];
        bar.querySelector('.ms-value').textContent=label;
        bar.querySelector('.ms-ratio').textContent=ratio;
        bar.querySelector('.ms-track').hidden=hide;
        bar.querySelector('.ms-track span').style.width=width+'%';
        bar.classList.toggle('ms-selected',i===result.ref-1);
      }
      $('.ms-share').setAttribute('href','?'+el.id+'='+result.query+'#'+el.id);
    };
    update(params.get(el.id));
    for(const control of [target,reference,local]) control?.addEventListener('change',()=>
      update((target?.value??'1')+'.'+reference.value+(local?.checked?'-local':'')));
    $('.ms-reset').addEventListener('click',()=>update());
    for(const control of el.querySelectorAll('[data-interactive]')) control.hidden=false;
  }
}
