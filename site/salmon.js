'use strict';
const salmonPlot=(()=>{
  const lakes={Michigan:'ミシガン湖',Huron:'ヒューロン湖',Superior:'スペリオル湖'};
  const species={
    'Brook trout':'カワマス','Mottled sculpin':'カジカの仲間（Mottled sculpin）',
    'Blacknose dace':'Blacknose dace','Brown trout':'ブラウントラウト',
    'Rainbow trout':'ニジマス','Creek chub':'Creek chub','White sucker':'White sucker',
    'Sunfish':'Sunfish','Notropis spp.':'Notropis spp.'
  };
  const compounds=['PCB','DDE','PBDE'];
  const edges=[1,5,10,50,100,500,Infinity];
  const bins=['1未満','1〜5','5〜10','10〜50','50〜100','100〜500','500以上'];
  // Every measured composite counts once. Work in hundredths of µg/kg.
  function summarize(values){
    const sorted=values.slice().sort((a,b)=>a-b);
    const n=values.length,mid=Math.floor(n/2);
    const counts=bins.map(()=>0);
    for(const v of values) counts[edges.findIndex(e=>v<e*100)]++;
    const total=values.reduce((a,b)=>a+b,0);
    return {n,counts,mean:n?total/(n*100):null,
      median:n?(sorted[mid]+sorted[Math.floor((n-1)/2)])/200:null};
  }
  function compare(rows,options={}){
    const {area,species:fish,compound,include}=options;
    const place=Object.hasOwn(lakes,area)||rows.some(r=>r.stream===area)?area:'all';
    const kind=Object.hasOwn(species,fish)?fish:'all';
    const chemical=compounds.includes(compound)?compound:compounds[0];
    const matches=rows.filter(r=>(place==='all'||r.lake===place||r.stream===place)&&
      (kind==='all'||r.fish===kind));
    const optional=matches.some(r=>r.excluded);
    const restored=optional&&include==='1';
    const selected=matches.filter(r=>restored||!r.excluded);
    const group=key=>summarize(selected.filter(r=>r.run===key).map(r=>r.amount[compounds.indexOf(chemical)]));
    return {place,kind,chemical,optional,restored,selected,yes:group('Yes'),no:group('No')};
  }
  const fmt=n=>n===null?'—':n.toLocaleString('ja-JP',{minimumFractionDigits:1,maximumFractionDigits:2});
  function metrics({place,kind,chemical,yes,no,optional,restored}){
    const card=(label,key,g)=>`<div class="sl-${key}"><span>遡上${label}</span>
      <strong>${fmt(g.mean)}</strong><span>中央値 ${fmt(g.median)}</span>
      <span>${g.n?g.n+'試料':'試料なし'}</span></div>`;
    const note=!yes.n&&!no.n?'この組み合わせの試料はありません。地域か魚種を変えてください。':
      !yes.n||!no.n?'一方の試料がないため、遡上の有無では比べられません。':
      Math.min(yes.n,no.n)===1?'片方の値は1試料だけです。':'';
    return `<div class="sl-title">${lakes[place]??(place==='all'?'全流域':place)} ／
      ${species[kind]??'全魚種'} ／ ${chemical}の平均（µg/kg）</div>
      <div class="sl-stat">${card('あり','yes',yes)}${card('なし','no',no)}</div>
      ${optional?'<p class="sl-hint">'+(restored?'著者が外れ値とした1試料を加えた再計算です。':'著者が外れ値とした1試料を除いています。')+'</p>':''}
      ${note?'<p class="sl-warn">'+note+'</p>':''}`;
  }
  function chart({yes,no,chemical}){
    if(!yes.n&&!no.n) return '';
    function bar({n,counts},i){
      if(!n) return '—';
      return `<span>${counts[i]}</span><i aria-hidden="true"><b style="width:${100*counts[i]/n}%"></b></i>`;
    }
    return `<table class="sl-plot">
      <caption>${chemical}の濃度帯別に数えた試料数</caption>
      <thead><tr><th scope="col">遡上あり</th><th scope="col">µg/kg</th><th scope="col">遡上なし</th></tr></thead>
      <tbody>${bins.map((bin,i)=>`<tr><td><div>${bar(yes,i)}</div></td><th scope="row">${bin}</th>
        <td><div>${bar(no,i)}</div></td></tr>`).join('')}</tbody>
    </table><p>棒の長さは各列の試料に占める割合です。「1〜5」は1以上5未満。どの濃度帯でも上限の値は次の行で数えます。</p>`;
  }
  function url({place,kind,chemical,restored}){
    const params=new URLSearchParams({area:place,species:kind,compound:chemical});
    if(restored) params.set('include','1');
    return '?'+params+'#salmon';
  }
  return {lakes,species,compounds,compare,metrics,chart,url};
})();

if(typeof module!=='undefined') module.exports=salmonPlot;
if(typeof document!=='undefined'){
  const panel=document.querySelector('[data-salmon]');
  if(panel){
    const $=s=>panel.querySelector(s);
    const rows=JSON.parse(panel.dataset.salmon);
    const controls=[$('#sl-area'),$('#sl-species'),$('#sl-compound'),$('#sl-include')];
    const [area,species,compound,include]=controls;
    const samples=[...panel.querySelectorAll('.sl-samples tbody tr')];
    const cells=[...panel.querySelectorAll('.sl-samples [data-chemical]')];
    function render(opts){
      const s=salmonPlot.compare(rows,opts);
      area.value=s.place;
      species.value=s.kind;
      compound.value=s.chemical;
      include.disabled=!s.optional;
      include.checked=s.restored;
      $('.sl-result').innerHTML=salmonPlot.metrics(s);
      $('.sl-bins').innerHTML=salmonPlot.chart(s);
      $('.sl-share').setAttribute('href',salmonPlot.url(s));
      const selected=new Set(s.selected);
      for(const [i,tr] of samples.entries()) tr.hidden=!selected.has(rows[i]);
      for(const el of cells) el.hidden=el.dataset.chemical!==s.chemical;
      $('.sl-samples').hidden=s.selected.length===0;
      $('.sl-samples summary').textContent='集計した'+s.selected.length+'試料の値を見る';
    }
    render(Object.fromEntries(new URLSearchParams(location.search)));
    for(const input of controls) input.addEventListener('change',()=>render({
      area:area.value,species:species.value,compound:compound.value,include:include.checked?'1':'0'
    }));
    $('#sl-reset').addEventListener('click',()=>render());
    for(const el of panel.querySelectorAll('[data-interactive]')) el.hidden=false;
  }
}
