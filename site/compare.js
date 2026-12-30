// Pure comparison functions used by the static page and the offline tests.
'use strict';
const archiveExplorer = (() => {
  const bySlug=(a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:0;
  const year=y=>(y<0?'紀元前':'')+Math.abs(y)+'年';
  const searchIndex=articles=>Object.fromEntries(articles.map(a=>{
    const e=a.evidence,events=a.events??[];
    const notes=e?[e.path,e.before.note,e.turn.note,e.assessment.note,e.issue?.kind,e.issue?.note,
      ...(e.differences?.flatMap(r=>['記載の違い',r.kind,r.title,r.first.note,r.second.note,r.handling.note])??[]),
      ...(e.findings?.flatMap(r=>[r.intent,r.note])??[]),...e.checks.flatMap(c=>[c.relation,c.note])]:[];
    return [a.slug,{title:a.title,aliases:a.aliases,meta:[a.focus,...(a.tags??[]),...(a.types??[])].join(' '),
      years:[...new Set(events.map(item=>item.year))],
      text:[a.focus,...notes,...events.map(item=>item.label),...(a.history??[]).map(h=>h.note)].join('\n'),identifiers:a.identifiers,sourceURLs:a.sourceURLs}];
  }));
  const supportPath=(path,paths)=>path==='objections'||Object.hasOwn(paths,path)?path:'';
  const matchesPath=(e,path)=>path==='objections'?['本人の転換','異論の後に支持'].includes(e?.path):!path||path===e?.path;
  function reviewList(rows,state,definitions) {
    const path=supportPath(state.path,definitions.supportPaths);
    const history=['missing','repeated'].includes(state.history)?state.history:'';
    const group=rows.filter(a=>matchesPath(a.evidence,path));
    const missing=group.filter(a=>!a.history.length)
      .sort((a,b)=>(a.reviewed??'').localeCompare(b.reviewed??'')||bySlug(a,b));
    // Two changes on one date do not constitute a second day of review.
    const repeated=group.filter(a=>new Set(a.history.map(h=>h.date)).size>=2);
    const selected=history==='repeated'?repeated:history==='missing'?[]:group;
    const records=selected.flatMap(a=>a.history.map(h=>({...h,a}))).sort((x,y)=>y.date.localeCompare(x.date));
    return {path,history,group,missing,repeated,records};
  }
  // A pinned pair can cross disciplines. Filters change the list used to
  // pick the next case, never the evidence displayed for either pinned case.
  function evidenceList(rows,articles,state,definitions) {
    const index=new Map(articles.filter(a=>a.evidence).map(a=>[a.slug,a]));
    const path=supportPath(state.path,definitions.supportPaths);
    const relation=Object.hasOwn(definitions.evidenceRelations,state.relation)?state.relation:'';
    const intent=Object.hasOwn(definitions.intentFindings??{},state.intent)?state.intent:'';
    const issue=Object.hasOwn(definitions.issueKinds??{},state.issue)?state.issue:'';
    const choices=rows.filter(({evidence:e})=>e&&
      matchesPath(e,path)&&
      (!intent||e.findings?.some(r=>r.intent===intent))&&
      (!relation||e.checks.some(c=>c.relation===relation)));
    const issueOptions=Object.keys(definitions.issueKinds??{}).map(k=>
      [k,choices.filter(a=>a.evidence.issue?.kind===k).length]).filter(([k,n])=>n||k===issue);
    const set=issue?choices.filter(a=>a.evidence.issue?.kind===issue):choices;
    const kinds=definitions.differenceKinds??{};
    const difference=state.difference==='all'||Object.hasOwn(kinds,state.difference)?state.difference:'';
    const has=(a,k)=>a.evidence.differences?.some(r=>k==='all'||r.kind===k);
    const differenceOptions=['all',...Object.keys(kinds)].map(k=>
      [k,set.filter(a=>has(a,k)).length]).filter(([k,n])=>n||k===difference);
    const filtered=difference?set.filter(a=>has(a,difference)):set;
    const left=index.get(state.case);
    const right=left&&state.case!==state.pair?index.get(state.pair):undefined;
    const stage=right&&(state.stage==='checks'||Object.hasOwn(definitions.stages,state.stage))?state.stage:'';
    return {path,relation,intent,issue,issueOptions,difference,differenceOptions,filtered,left,right,stage};
  }
  function select(articles,filters,find) {
    const {subject,category,type,topic,place,period,q}=filters;
    const ranking=q?new Map(find(q).map(({slug},i)=>[slug,i])):null;
    const matched=articles.filter(a=>(!ranking||ranking.has(a.slug)) &&
      (!subject||a.subjects.includes(subject)) && (!category||a.tags.includes(category)) &&
      (!type||a.types.includes(type)) && (!topic||a.topic===topic) &&
      (!period||a.period===period)&&(!place||a.places.some(r=>r.code===place)));
    return ranking?matched.sort((a,b)=>ranking.get(a.slug)-ranking.get(b.slug)):matched;
  }

  const timeline=articles=>articles.flatMap(a=>a.events.map((e,i)=>({...e,n:i+1,a})))
    .sort((x,y)=>x.year-y.year || bySlug(x.a,y.a) || x.n-y.n);
  // The first bucket pools earlier centuries. Emphasize it as a separate group.
  // Keep empty decades between 1900 and the latest event visible.
  function bands(events) {
    const groups=new Map([['early',{key:'early',label:'1900年より前',short:'〜1899',count:0}]]);
    const last=events.reduce((max,e)=>Math.max(max,e.year),1900);
    for (let d=1900;d<=last;d+=10) {
      groups.set(String(d),{key:String(d),label:d+'年代',short:String(d),count:0});
    }
    for (const e of events) groups.get(decade(e.year)).count++;
    return [...groups.values()];
  }
  const decade=y=>y<1900?'early':String(Math.floor(y/10)*10);
  // Keep the main chart and old links to the whole pre-1900 group intact.
  // These ranges are based on the event, not the article's earliest year.
  const earlyPeriods=[
    ['bce','紀元前',-1],['first','1〜999年',999],['middle','1000〜1499年',1499],
    ['1500','1500年代',1599],['1600','1600年代',1699],['1700','1700年代',1799],['1800','1800年代',1899]
  ];
  function timelineSelection(events,state) {
    const groups=bands(events);
    const band=groups.find(g=>g.key===state.band&&g.count);
    const within=band?events.filter(e=>decade(e.year)===band.key):events;
    const periods=band?.key==='early'?earlyPeriods.map(([key,label,end],i)=>{
      const start=earlyPeriods[i-1]?.[2]??-Infinity;
      return {key,label,entries:within.filter(e=>start<e.year&&e.year<=end)};
    }):[];
    const period=periods.find(g=>g.key===state.epoch&&g.entries.length);
    const scope=period?.entries??within;
    const years=[...new Set(scope.map(e=>e.year))];
    const year=years.includes(+state.year)?+state.year:null;
    const result=scope.filter(e=>year===null||e.year===year);
    if(state.newest==='yes') result.sort((a,b)=>b.year-a.year);
    return {groups,band,periods,period,years,year,result};
  }
  const lengths=[
    ['zero','同年',0,0],['short','1〜4年',1,4],['medium','5〜9年',5,9],
    ['long','10〜19年',10,19],['longer','20〜49年',20,49],['extended','50年以上',50,Infinity]
  ];
  const duration=n=>lengths.find(([,label,lo,hi])=>n>=lo && n<=hi)?.[0];

  function neighbors(articles,center) {
    const all=[];
    for (const a of articles) {
      if (a.slug===center.slug) continue;
      const out=center.editorial.find(x=>x.slug===a.slug);
      const back=a.editorial.find(x=>x.slug===center.slug);
      const auto=center.automatic.find(x=>x.slug===a.slug);
      if (!out&&!back&&!auto) continue;
      const cross=center.subjects[0]!==a.subjects[0];
      const kind=out?'out':back?'in':'auto';
      all.push({a,kind,cross,out:out?.note,back:back?.note,reasons:auto?.reasons});
    }
    const order={out:0,auto:1,in:2};
    return all.sort((a,b)=>order[a.kind]-order[b.kind] || Number(b.cross)-Number(a.cross) || bySlug(a.a,b.a));
  }
  // Both the article and the comparison view start with the same confirmed
  // cases. Filters only change the list below a pinned comparison.
  function evidencePeers(articles,center,pairs=[]) {
    if (!center?.evidence) return [];
    const available=articles.filter(a=>a.evidence);
    const guide=pairs.find(p=>p.left===center.slug||p.right===center.slug);
    const peer=guide&&available.find(a=>a.slug===(guide.left===center.slug?guide.right:guide.left));
    const edges=neighbors(available,center);
    const manual=edges.filter(e=>e.kind!=='auto');
    const choices=manual.length||peer?manual:edges;
    const result=peer?[{a:peer,kind:'guide',label:'比較の問い',why:guide.question+'？'}]:[];
    for (const {a,kind,out,back,reasons} of choices) {
      if (a===peer) continue;
      if (kind==='auto') {
        result.push({a,kind,label:'自動推薦',why:reasons.join(' ・ ')});
        continue;
      }
      // The note may use a short link label before the comparison reason.
      const note=out||back||'';
      const why=note.includes(' — ')?note.slice(note.indexOf(' — ')+3):note;
      result.push({a,kind,label:kind==='out'?'記事内の関連':'参照元',why:why||a.focus+'？'});
    }
    return result;
  }
  function regions(articles,definitions) {
    const freq=new Map();
    for (const a of articles) for (const p of a.places) freq.set(p.code,(freq.get(p.code)??0)+1);
    return definitions.regions.map(r=>({...r,count:freq.get(r.code)??0}))
      .filter(r=>r.count).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'));
  }

  // The land asset spans 360° by 180° in an equirectangular projection.
  // Recompute groups in CSS pixels at each zoom level. Overlapping points
  // become a region selector, never a sum of the underlying article counts.
  function markers(places,width) {
    const make=items=>{
      const many=items.length>1;
      const w=many?53:items[0].count>=100?40:items[0].count>=10?32:26;
      const h=many?30:w;
      const x=items.reduce((v,p)=>v+(p.lon+180)/360,0)/items.length;
      const y=items.reduce((v,p)=>v+(90-p.lat)/180,0)/items.length;
      const px=Math.min(width-w/2-1,Math.max(w/2+1,width*x));
      const py=Math.min(width/2-h/2-1,Math.max(h/2+1,width/2*y));
      return {items,x,y,px,py,w,h};
    };
    const groups=[];
    for (const p of places) {
      let group=make([p]);
      for (;;) {
        const i=groups.findIndex(g=>Math.abs(g.px-group.px)<(g.w+group.w)/2+3 &&
          Math.abs(g.py-group.py)<(g.h+group.h)/2+3);
        if (i<0) break;
        group=make([...groups.splice(i,1)[0].items,...group.items]);
      }
      groups.push(group);
    }
    return groups;
  }
  return {year,searchIndex,select,evidenceList,evidencePeers,supportPath,matchesPath,reviewList,timeline,timelineSelection,bands,decade,lengths,duration,neighbors,regions,markers};
})();
if (typeof module!=='undefined') module.exports=archiveExplorer;
