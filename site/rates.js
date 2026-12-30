'use strict';
// Both modes use exactly the same rows. Compare before rounding: e.g.
// 1/3 and 3333/10000 would otherwise look alike to one decimal place.
const ratePlot=(()=>{
  const integer=x=>x.toLocaleString('ja-JP');
  const sign=x=>x>0?1:x<0?-1:0;
  function points(n,d,unit){
    const value=(n*20000n+d)/(2n*d);
    if(value===0n&&n!==0n) return '0.01'+unit+'未満';
    if(value===10000n&&n!==d) return '99.99'+unit+'超';
    return (Number(value)/100).toString()+unit;
  }
  const percent=({numerator:n,denominator:d})=>points(BigInt(n),BigInt(d),'%');
  function compare(t,query){
    const counts=query==='count',mode=counts?'count':'share';
    const maximum=counts?Math.max(...t.rows.flatMap(row=>row.cells.map(c=>c.numerator))):100;
    const rows=t.rows.map(({name,cells})=>{
      const [a,b]=cells;
      const difference=BigInt(a.numerator)*BigInt(b.denominator)-BigInt(b.numerator)*BigInt(a.denominator);
      const delta=a.numerator-b.numerator;
      const direction=counts?sign(delta):sign(difference);
      const flip=sign(delta)*sign(difference)===-1;
      const amount=counts?integer(Math.abs(delta))+t.unit:
        points(difference<0n?-difference:difference,BigInt(a.denominator)*BigInt(b.denominator),'ポイント');
      const comparison=direction===0?(counts?'同数':'同じ割合'):
        t.groups[direction>0?0:1]+'が'+amount+(counts?'多い':'高い');
      return {name,flip,comparison,values:cells.map(c=>{
        const count=integer(c.numerator)+t.unit,part=percent(c);
        const width=counts?(maximum?100*c.numerator/maximum:0):100*c.numerator/c.denominator;
        return {width,label:counts?count:part,fraction:integer(c.numerator)+' / '+integer(c.denominator)};
      })};
    });
    const scale=counts?(maximum?'棒の右端はこの表で最も多い'+integer(maximum)+t.unit+'です。':'すべて0'+t.unit+'です。'):
      '棒の右端は100%です。差は丸める前の割合から求めています。';
    return {mode,rows,scale};
  }
  return {compare,percent};
})();
if(typeof module!=='undefined') module.exports=ratePlot;
if(typeof document!=='undefined'){
  const params=new URLSearchParams(location.search);
  for(const card of document.querySelectorAll('[data-rates]')){
    const data=JSON.parse(card.dataset.rates);
    const rows=card.querySelectorAll('.rt-row');
    const buttons=card.querySelectorAll('[data-mode]');
    function update(query){
      const view=ratePlot.compare(data,query);
      for(const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.mode===view.mode));
      for(const [i,row] of rows.entries()){
        const {values,comparison}=view.rows[i];
        for(const [j,pair] of row.querySelectorAll('.rt-pair').entries()){
          pair.querySelector('strong').textContent=values[j].label;
          pair.querySelector('.rt-track span').style.width=values[j].width+'%';
        }
        row.querySelector('.rt-difference').textContent=comparison;
      }
      card.querySelector('.rt-scale').textContent=view.scale;
      card.querySelector('.rt-share').setAttribute('href','?'+card.id+'='+view.mode+'#'+card.id);
    }
    update(params.get(card.id));
    for(const button of buttons) button.addEventListener('click',()=>update(button.dataset.mode));
    card.querySelector('.rt-controls').hidden=false;
  }
}
