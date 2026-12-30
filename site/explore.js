'use strict';
(() => {
  const data=window.archiveCompare;
  if (!data||typeof archiveExplorer==='undefined'||typeof archiveFinder==='undefined') return;
  const X=archiveExplorer;
  const $=selector=>document.querySelector(selector);
  const panel=$('#compare'),form=$('#compare-filter'),output=$('#ex-output');
  const tabs=Array.from(panel.querySelectorAll('[data-view]'));
  const fields=['q','subject','category','type','topic','place','period'];
  const options={timeline:['band','epoch','year','newest'],map:[],network:['case','pair','kind','cross'],
    intervals:['span','length','asc'],evidence:['path','intent','issue','relation','difference','case','pair','stage'],sources:['scope'],reviews:['path','history']};
  const {articles,definitions,readingPairs=[]}=data;
  const find=archiveFinder.prepare(X.searchIndex(articles));
  let state,view,mapObserver;
  const count=n=>n.toLocaleString('ja-JP');
  const make=(tag,cls,...children)=>{
    const el=document.createElement(tag);
    if (cls) el.className=cls;
    el.append(...children.filter(v=>v!==null&&v!==undefined&&v!==false));
    return el;
  };
  const div=(cls,...children)=>make('div',cls,...children);
  const span=(cls,...children)=>make('span',cls,...children);
  const text=(...children)=>make('p','',...children);
  const small=(...children)=>make('p','ex-note',...children);
  const b=label=>make('strong','',label);
  function link(href,label,cls='') {
    const a=make('a',cls,label);
    a.href=href;
    return a;
  }
  function action(label,handler,cls='') {
    const button=make('button',cls,label);
    button.type='button';
    button.addEventListener('click',handler);
    return button;
  }
  const article=(a,hash='',label=a.title)=>link('cases/'+a.slug+'.html'+hash,label,'ex-article');
  const citations=(a,numbers)=>span('ex-cites',...numbers.map(n=>{
    const ref=link('cases/'+a.slug+'.html#source-'+n,'['+n+']');
    ref.setAttribute('aria-label',a.title+' 出典 '+n);
    return ref;
  }));
  const tag=(label,cls='')=>span('ex-tag '+cls,label);
  const sub=a=>span('ex-subject',a.subjects[0]);
  const typeTags=a=>span('ex-tags',...a.types.map(t=>tag(t)));
  const titleRow=a=>div('ex-item-title',sub(a),article(a));
  const clear=()=>link('?view='+view,'条件をすべて解除','ex-clean');
  function url(params,local=false) {
    const query=new URLSearchParams({view:params.view});
    for(const key of [...fields,...options[params.view],'p']) {
      const value=key==='q'&&!local?find.shareable(params[key]??''):params[key];
      if(value) query.set(key,value);
    }
    return '?'+query;
  }
  function currentFields() {
    return Object.fromEntries(fields.map(key=>[key,form.elements.namedItem(key).value.trim()]));
  }
  function change(next,{replace=false,focus='',scroll=false}={}) {
    const query=url(next);
    if (location.protocol!=='file:' && query!==location.search) {
      history[replace?'replaceState':'pushState'](null,'',query);
    }
    render(url(next,true));
    if (focus) {
      const el=$(focus);
      if (el) {
        el.focus({preventScroll:true});
        if(scroll || el.getBoundingClientRect().top<0 || el.getBoundingClientRect().bottom>innerHeight) {
          el.scrollIntoView({block:scroll?'start':'nearest'});
        }
      }
    }
  }
  function update(patch,focus='#ex-heading',scroll=false) {
    change({...state,p:'',...patch},{focus,scroll});
  }
  function choice(name,label,entries,selected,handler) {
    const sel=make('select');
    sel.id='choice-'+name;
    for(const [v,desc] of entries) sel.add(new Option(desc,v));
    sel.value=selected||'';
    if (sel.selectedIndex<0) sel.selectedIndex=0;
    sel.addEventListener('change',()=>handler(sel.value,'#'+sel.id));
    return make('label','ex-choice',span('sr',label),sel);
  }
  function heading(label,number,body) {
    const h=make('h2','',label);
    h.id='ex-heading';h.tabIndex=-1;
    output.append(div('ex-section-title',h,span('ex-total',number)),body);
    $('#compare-status').textContent=label+'。'+number;
  }
  function empty(message='条件に合う事例がありません。') {
    output.append(div('ex-empty',text(message),clear()));
    $('#compare-status').textContent=message;
  }
  function pages(records,description,build,size=16) {
    if (!records.length) return empty('この条件で表示できる記録はありません。');
    const max=Math.ceil(records.length/size);
    const page=Math.min(max,Math.max(1,Math.floor(Number(state.p)||1)));
    const first=(page-1)*size;
    const h=make('h3','ex-list-title',description,span('',(first+1)+'〜'+Math.min(first+size,records.length)+' / '+count(records.length)+'件'));
    h.id='ex-results';h.tabIndex=-1;
    output.append(h);
    $('#compare-status').textContent+='。'+h.textContent;
    const list=make('ol','ex-rows');
    list.start=first+1;
    for (const row of records.slice(first,first+size)) list.append(make('li','',build(row)));
    output.append(list);
    if (max===1) return;
    const pager=div('ex-pager');
    const jump=n=>update({p:n===1?'':n},'#ex-results',true);
    const prev=action('← 前へ',()=>jump(page-1)), next=action('次へ →',()=>jump(page+1));
    prev.disabled=page===1;next.disabled=page===max;
    pager.append(prev,choice('page','ページを選択',Array.from({length:max},(_,i)=>[String(i+1),(i+1)+' / '+max+' ページ']),String(page),n=>jump(+n)),next);
    output.append(pager);
  }
  function metric(label,total,active,handler,ratio,cls='') {
    const el=action(span('ex-stat-body',span('ex-stat-label',label),b(count(total))),handler,'ex-stat '+cls);
    el.style.setProperty('--amount',ratio+'%');
    el.disabled=!total;
    el.setAttribute('aria-pressed',String(active));
    return el;
  }
  function omissions(rows,label) {
    if (!rows.length) return;
    const toggle=make('details','ex-omitted',make('summary','',label+'（'+rows.length+'件）'));
    // Make a long list only when the reader requests it.
    toggle.addEventListener('toggle',()=>{
      if (toggle.open) toggle.append(make('ul','',...rows.map(a=>make('li','',article(a)))));
    },{once:true});
    output.append(toggle);
  }

  function timeLink(a,n,year) {
    const el=article(a,'#event-'+n,X.year(year));
    if(year<0) el.replaceChildren(span('ex-era','紀元前'),span('',Math.abs(year)+'年'));
    return el;
  }
  function eventSequence(a,n) {
    if(a.events.length<2) return;
    const summary=make('summary','', '全'+a.events.length+'項目の経過',span('sr','　'+a.title));
    const detail=make('details','ex-sequence',summary);
    detail.addEventListener('toggle',()=>{
      if(!detail.open||detail.querySelector('ol')) return;
      const steps=make('ol','');
      for(const [i,e] of a.events.entries()) {
        const step=make('li','',timeLink(a,i+1,e.year),span('',e.label,citations(a,e.sources)));
        if(i+1===n) step.setAttribute('aria-current','step');
        steps.append(step);
      }
      detail.append(steps);
      if(a.interval) {
        const {label,start,end,years}=a.interval;
        detail.append(small(label+'　'+X.year(start)+' → '+X.year(end)+'（'+(years?'年差 '+count(years)+'年':'同年')+'）'));
      }
    });
    return detail;
  }
  function timeline(rows) {
    const events=X.timeline(rows);
    const timed=rows.filter(a=>a.events.length);
    heading('出来事を年表でたどる',count(events.length)+'項目 ・ '+timed.length+' / '+rows.length+'事例',
      small('棒の高さは出来事の数です。「〜1899」を選ぶと、紀元前や各年代に絞れます。年を選んだ後も、各事例の経過を開いて前後の出来事を確認できます。'));
    if (events.length) {
      const {groups,band,periods,period,years,year,result}=X.timelineSelection(events,state);
      const ceiling=Math.max(...groups.map(g=>g.count));
      const chart=div('ex-decades');
      chart.setAttribute('role','group');chart.setAttribute('aria-label','年代別の出来事の数');
      for(const group of groups) {
        const active=group.key===band?.key;
        const bar=metric(group.short,group.count,active,()=>update({band:active?'':group.key,epoch:'',year:''},'#decade-'+group.key),
          group.count/ceiling*100);
        bar.id='decade-'+group.key;
        bar.title=group.label+' '+group.count+'項目';
        bar.append(span('sr','項目、'+group.label));
        chart.append(bar);
      }
      output.append(chart);
      if(periods.length) {
        const detail=div('ex-early');
        detail.setAttribute('role','group');
        detail.setAttribute('aria-label','1900年より前の出来事を絞り込む');
        for(const {key,label,entries} of periods) {
          const active=key===period?.key;
          const button=action(span('',label,b(count(entries.length)),span('sr','項目')),
            ()=>update({epoch:active?'':key,year:''},'#epoch-'+key));
          button.id='epoch-'+key;
          button.disabled=!entries.length;
          button.setAttribute('aria-pressed',String(active));
          detail.append(button);
        }
        output.append(detail);
      }
      const selectors=div('ex-tools',
        choice('year','出来事の年',[['','すべての年'],...years.map(y=>[String(y),X.year(y)])],String(year??''),
          (value,f)=>update({year:value},f)),
        choice('newest','年表の順序',[['','古い順'],['yes','新しい順']],state.newest,(v,f)=>update({newest:v},f)));
      if (band||year) selectors.append(action('年代を解除',()=>update({band:'',epoch:'',year:''}),'ex-inline'));
      output.append(selectors);
      pages(result,year?X.year(year):period?.label||band?.label||'全期間',({a,year,label,sources,n})=>
        div('ex-time',timeLink(a,n,year),
          div('ex-time-row',div('ex-what',label,citations(a,sources)),titleRow(a),
            div('ex-time-meta',typeTags(a),eventSequence(a,n)))));
    } else empty('年を確認できる出来事がありません。');
    omissions(rows.filter(a=>!a.events.length),'年を特定できない事例');
  }
  function intervals(rows) {
    const items=rows.filter(a=>a.interval);
    heading('二つの出来事の年差',items.length+' / '+rows.length+'事例',
      small('起点と終点の西暦の差を示します。同年は0年です。信じられた期間や実際の経過時間は推定できません。起点と終点の種類をそろえて比較できます。'));
    if (items.length) {
      const conditions=definitions.intervals.filter(k=>items.some(a=>a.interval.label===k));
      const selected=conditions.includes(state.span)?state.span:'';
      const subset=items.filter(a=>!selected||a.interval.label===selected);
      const ceiling=Math.max(1,...subset.map(a=>a.interval.years));
      const controls=div('ex-tools ex-interval-menu',choice('span','起点と終点の種類',
        [['','すべての起点・終点'],...conditions.map(t=>[t,t+'（'+items.filter(a=>a.interval.label===t).length+'）'])],
        selected,(v,f)=>update({span:v,length:''},f)),
        choice('asc','年差の順序',[['','長い順'],['yes','短い順']],state.asc,(v,f)=>update({asc:v},f)));
      output.append(controls);
      const ranges=div('ex-ranges');
      const group=X.lengths.find(([key])=>key===state.length);
      for (const [key,label] of X.lengths) {
        const n=subset.filter(a=>X.duration(a.interval.years)===key).length;
        const active=group?.[0]===key;
        const button=metric(label,n,active,()=>update({length:active?'':key},'#gap-'+key),n/subset.length*100);
        button.id='gap-'+key;
        ranges.append(button);
      }
      output.append(ranges);
      const result=subset.filter(a=>!group||X.duration(a.interval.years)===group[0])
        .sort((a,b)=>(state.asc==='yes'?1:-1)*(a.interval.years-b.interval.years));
      pages(result,group?.[1]??'すべての年差',a=>{
        const p=a.interval;
        const stripe=span('ex-gap-meter');
        stripe.style.setProperty('--width',(100*p.years/ceiling)+'%');
        const endpoint=n=>{
          const e=a.events[n-1];
          return div('ex-endpoint',article(a,'#event-'+n,X.year(e.year)),span('',e.label,citations(a,e.sources)));
        };
        return div('ex-gap',div('ex-amount',b(p.years?count(p.years)+'年':'同年'),stripe),
          div('',titleRow(a),span('ex-span-label',p.label),endpoint(p.from),endpoint(p.to)));
      });
    } else empty('起点と終点を組にして記録した事例がありません。');
    omissions(rows.filter(a=>!a.interval),'年差を設定していない事例');
  }

  function sources(rows) {
    const refs=rows.flatMap(a=>a.refs.map(r=>({...r,a})));
    const scoped=Object.keys(definitions.scopes);
    const scope=scoped.includes(state.scope)?state.scope:'';
    heading('出典をどこまで読めたか',count(refs.length)+'項目 ・ '+rows.length+'事例',
      small('資料の種類と確認範囲で絞り込めます。同じ資料の再掲を含みます。論文の質や結論の確かさは、確認範囲や件数だけでは判断できません。'));
    const chart=div('ex-scopes');
    for (const [i,label] of scoped.entries()) {
      const n=refs.filter(r=>r.scope===label).length;
      const key='scope-'+i;
      const item=metric(label,n,label===scope,()=>update({scope:scope===label?'':label},'#'+key),100*n/(refs.length||1));
      item.id=key;
      item.title=definitions.scopes[label];
      chart.append(item);
    }
    output.append(chart);
    if (scope) output.append(div('ex-definition',b(scope),span('',definitions.scopes[scope]),
      action('指定を解除',()=>update({scope:''}),'ex-inline')));
    const result=scope?refs.filter(r=>r.scope===scope):refs;
    pages(result,(scope||'すべての出典')+' ・ '+new Set(result.map(r=>r.a.slug)).size+'事例',
      ({a,number,scope,description})=>div('ex-source',div('',tag(scope),article(a,'#source-'+number,'出典 ['+number+'] を開く')),
        div('',titleRow(a),text(description))));
  }

  function pathChoice(path) {
    return choice('path','後に支持された経緯',[['','支持の経緯で絞る'],['objections','異論の記録あり'],
      ...Object.keys(definitions.supportPaths).map(k=>[k,k])],path,(path,id)=>update({path},id));
  }
  function reviews(rows) {
    const {path,history,group,missing,repeated,records}=X.reviewList(rows,state,definitions);
    const absent=history==='missing';
    const n=absent?missing.length:history==='repeated'?repeated.length:group.length-missing.length;
    heading(absent?'再評価履歴のない記事':'再調査で何が変わったか',
      (absent?'':records.length+'記録 ・ ')+n+' / '+group.length+'事例',
      absent?small('出典確認済みで、再評価の記録がまだない記事です。日付は最終確認日です。記録開始前の改稿は含みません。'):
      small('編集時に資料を読み直した日と、見直した点を示します。書式変更や記録開始前の改稿は含みません。',
        data.counts.candidates?link('index.html?status=未検証候補#browse','未検証候補の調査状況は別に掲載しています。'):null));
    const tools=div('ex-tools',choice('history','再評価履歴の有無と日数',[
      ['','履歴あり（'+(group.length-missing.length)+'件）'],['repeated','複数の日に再評価（'+repeated.length+'件）'],
      ['missing','履歴なし（'+missing.length+'件）']],history,(history,id)=>update({history},id)));
    if(path||rows.some(a=>a.evidence?.path)) tools.append(pathChoice(path));
    output.append(tools);
    if(path) output.append(small(path==='objections'?'「本人の転換」と「異論の後に支持」の両方を表示します。':definitions.supportPaths[path],
      link('coverage.html#reversals','経緯ごとの集計を見る')));
    if(absent) return pages(missing,'最終確認日が古い順',a=>{
      const when=make('time','',a.reviewed);
      when.dateTime=a.reviewed;
      return div('ex-time ex-review',when,div('ex-time-row',titleRow(a),text(a.focus),
        a.evidence?article(a,'#evidence','判断の変化と出典を読む →'):null));
    });
    pages(records,'新しい確認日から',({a,date,note,sources})=>{
      const when=make('time','',date);
      when.dateTime=date;
      return div('ex-time ex-review',when,div('ex-time-row',titleRow(a),
        text(note.replace(/\[\d+(?::[^\]]+)?\]/g,''),citations(a,sources)),article(a,'#review-history','記事の再評価履歴へ →')));
    });
  }

  function evidenceNotes(a,difference,compact=false) {
    const list=make('dl','evidence-notes',...a.evidence.checks.map(r=>div('',
      make('dt','',r.relation),make('dd','',r.note,citations(a,r.sources)))));
    list.setAttribute('aria-label','出典どうしの関係');
    if(a.evidence.differences) {
      const cards=a.evidence.differences.map(r=>{
        const part=(key,label)=>div('',make('dt','',label),make('dd','',r[key].note,citations(a,r[key].sources)));
        const card=make('details','ex-difference',make('summary','',tag(r.kind),r.title),
          make('dl','evidence-notes',part('first','記載 1'),part('second','記載 2'),part('handling','記事での扱い')),
          article(a,'#'+r.anchor,'記事の照合箇所へ →'));
        card.open=difference==='all'||r.kind===difference;
        return card;
      });
      const more=compact?make('details','ex-context',make('summary','','判断の変化と出典の関係を読む'),
        evidenceSteps(a),sourceRelations(a,list)):sourceRelations(a,list);
      return div('ex-difference-list',b('資料のどこが違うか'),...cards,more);
    }
    return sourceRelations(a,list);
  }
  function sourceRelations(a,list) {
    if(!a.evidence.findings) return list;
    const findings=make('dl','evidence-notes evidence-findings',...a.evidence.findings.map(r=>div('',
      make('dt','',r.intent),make('dd','',r.note,citations(a,r.sources)))));
    findings.setAttribute('aria-label','調査での故意の扱い');
    return div('ex-findings',b('調査での故意の扱い'),findings,b('出典の照合'),list);
  }
  function evidenceSteps(a,stage='') {
    return make('dl','evidence-steps',...Object.entries(definitions.stages).map(([key,label])=>{
      if(stage&&key!==stage) return null;
      const part=a.evidence[key];
      const issue=key==='assessment'&&a.evidence.issue;
      const question=issue&&span('evidence-issue',link(url({view:'evidence',issue:issue.kind,
        case:state.case||a.slug,pair:state.pair,stage:state.stage})+'#ex-output','争点　'+issue.kind),
        issue.note,citations(a,issue.sources));
      return div('step-'+key,make('dt','',label),make('dd','',part.note,citations(a,part.sources),question));
    }));
  }
  function evidenceTitle(a) {
    return div('ex-item-title',sub(a),a.evidence.path?tag(a.evidence.path):typeTags(a),article(a,'#evidence'));
  }
  function evidence(rows) {
    const {path,intent,issue,issueOptions,relation,difference,differenceOptions,filtered,left,right,stage}=X.evidenceList(rows,articles,state,definitions);
    const paths=definitions.supportPaths,kinds=definitions.evidenceRelations;
    heading('何を根拠に判断が変わったか',filtered.length+' / '+rows.length+'事例',
      small('出典を照合した事例を掲載。番号から各記事の資料へ移れます。',
        link('data.html#evidence','経緯と出典の読み方')));
    const tools=div('ex-tools ex-evidence-tools');
    if(path||(!intent&&!issue&&rows.some(a=>a.evidence?.path))) tools.append(pathChoice(path));
    if(intent||(!path&&!issue&&rows.some(a=>a.evidence?.findings))) tools.append(
      choice('intent','調査での故意の扱い',[['','故意の扱いで絞る'],...Object.keys(definitions.intentFindings).map(k=>[k,k])],
        intent,(intent,id)=>update({intent},id)));
    if(issueOptions.length) tools.append(
      choice('issue','未決着の争点',[['','未決着の争点で絞る'],...issueOptions.map(([k,n])=>[k,k+'（'+n+'）'])],
        issue,(issue,id)=>update({issue},id)));
    tools.append(choice('relation','出典どうしの関係',[['','出典の関係すべて'],...Object.keys(kinds).map(k=>[k,k])],
        relation,(relation,id)=>update({relation},id)));
    if(differenceOptions.length) tools.append(choice('difference','資料の記載の違い',
      [['','記載の違いで絞る'],...differenceOptions.map(([k,n])=>[k,(k==='all'?'違いを記録した記事':k)+'（'+n+'）'])],
      difference,(difference,id)=>update({difference},id)));
    output.append(tools);
    if(difference) output.append(small(definitions.differenceKinds[difference]||'出典の中や資料間で記載が異なる箇所を表示します。',
      ' どちらが正しいかを判断できない場合もあります。',link('data.html#differences','対象と照合結果のCSV')));
    if(path) output.append(small(path==='objections'?'「本人の転換」と「異論の後に支持」の両方を表示します。':paths[path]));
    if(intent||state.type==='研究不正の認定') output.append(small(
      intent?definitions.intentFindings[intent]:'一つの調査でも、行為や関係者によって故意の判断が異なることがあります。',
      ' ',link('data.html#findings','区分の定義と件数')));
    if(issue||state.type==='未決着') output.append(small(
      issue?definitions.issueKinds[issue]:'「現在」の欄にある争点から、同じ種類の問いを比べられます。',' ',link('data.html#issues','争点の区分と件数')));
    if(relation) output.append(small(kinds[relation]));
    const jump=(p,label,cls)=>{
      const example={...state,case:p.left,pair:p.right,stage:'',p:''};
      const shortcut=link(url(example)+'#ex-output',label,cls);
      shortcut.addEventListener('click',event=>{
        if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
        event.preventDefault();
        change(example,{focus:'#selected-evidence',scroll:true});
      });
      return shortcut;
    };
    if(!left) {
      const available=new Set(filtered.map(a=>a.slug));
      const pairs=readingPairs.filter(p=>available.has(p.left)&&available.has(p.right));
      const first=pairs.find(p=>p.type==='後に支持')??pairs[0];
      if(first) tools.append(jump(first,first.leftLabel+'と'+first.rightLabel+'を比べる →','ex-example'));
      if(pairs.length>1) {
        const cards=div('ex-pair-links',...pairs.map(p=>jump(p,
          div('',tag(p.type),b(p.question+'？'),span('',p.leftLabel+' と '+p.rightLabel+' →')),'ex-pair-link')));
        output.append(make('details','ex-pairs',
          make('summary','','問いから選ぶ',span('',pairs.length+'組')),
          small('各組の最初の事例は、表示した類型の例です。比較先には異なる結論になったものも含みます。'),cards));
      }
    } else {
      const pair=right&&readingPairs.find(p=>
        (p.left===left.slug&&p.right===right.slug)||(p.left===right.slug&&p.right===left.slug));
      const chosen=[left,right].filter(Boolean);
      const box=make('section','ex-chosen'),h=make('h3','',pair?pair.question+'？':right?'選んだ2件を比べる':'比較する事例');
      h.id='selected-evidence';h.tabIndex=-1;
      box.append(div('ex-pinned',h,action('選択を解除',()=>update({case:'',pair:'',stage:''}),'ex-inline')));
      const peers=X.evidencePeers(articles,left,readingPairs);
      if(right) {
        const match=peers.find(p=>p.a===right);
        if(match&&!pair) box.append(small(tag(match.label,match.kind),' ',match.why));
        const switches=div('ex-stages');
        switches.setAttribute('role','group');
        switches.setAttribute('aria-label','2件を見比べる箇所');
        for(const [key,label] of Object.entries({'':'すべて',...definitions.stages,checks:'照合'})) {
          const id='stage-'+(key||'all');
          const button=action(label,()=>change({...state,stage:key},{focus:'#'+id}));
          button.id=id;
          button.setAttribute('aria-pressed',String(key===stage));
          switches.append(button);
        }
        box.append(div('ex-stage-bar',switches,action('1件目を残して比較先を選び直す',
          ()=>update({pair:'',stage:''},'#selected-evidence',true),'ex-inline')));
      } else {
        box.append(small('1件目を固定しました。比較先は下の一覧からも選べます。'));
        if(peers.length) {
          const shortcuts=make('details','evidence-peers',make('summary','','関連する事例と比べる ',span('',peers.length+'件')));
          shortcuts.open=peers.length<=2;
          for(const {a,kind,label,why} of peers) {
            const pick=jump({left:left.slug,right:a.slug},span('',label),'evidence-peer '+kind);
            pick.append(b(a.title),make('small','',why));
            shortcuts.append(pick);
          }
          box.append(shortcuts);
        }
      }
      if(chosen.some(a=>!filtered.includes(a))) box.append(small('選択中の事例に、現在の一覧の条件に合わないものがあります。'));
      box.append(div('ex-evidence-pair'+(right?' comparing':'')+(stage?' one-stage':''),...chosen.map(a=>
        div('ex-evidence-card',evidenceTitle(a),stage!=='checks'&&evidenceSteps(a,stage),
          (!stage||stage==='checks')&&evidenceNotes(a,difference),
          !stage&&div('ex-tools',article(a,'#comparison','年表を見る'),link(url({view:'network',case:a.slug}),'関連図で読む'))))));
      output.append(box);
    }
    pages(filtered,left?'比較先を選ぶ':difference?'資料の記載を比べる':'判断の記録を読む',a=>{
      const pinned=left===a||right===a;
      const button=pinned?link('#selected-evidence','選択中 ↑'):action(left?'この事例と比べる':'比較に選ぶ',
        ()=>change({...state,case:left?.slug??a.slug,pair:left?a.slug:'',stage},{focus:'#selected-evidence',scroll:true}),'ex-pick');
      return div('ex-evidence-row',div('ex-pinned',evidenceTitle(a),button),
        pinned||difference?null:evidenceSteps(a),pinned?null:evidenceNotes(a,difference,Boolean(difference)));
    },8);
  }
  const edgeLabel={out:'記事内の関連',in:'この記事を参照',auto:'自動推薦'};
  function pairDetail(center,edge) {
    const right=edge.a;
    const why=div('ex-why',tag(edgeLabel[edge.kind],edge.kind));
    if (edge.out) why.append(text(edge.out));
    if (edge.back) why.append(text('参照元の記述　',edge.back));
    if (edge.kind==='auto') why.append(text(edge.reasons.join(' ・ '),' が共通します。'));
    const recenter=action('この事例を起点にする →',()=>{
      const inResult=X.select([right],currentFields(),find).length;
      const next={view,case:right.slug,pair:center.slug,...(inResult?currentFields():{})};
      if (!inResult) {
        for (const key of fields) form.elements.namedItem(key).value='';
      }
      change(next,{focus:'#ex-heading',scroll:true});
    },'ex-primary');
    const section=make('section','ex-pair');
    const title=make('h3','ex-list-title','選んだ2件を比較する');
    title.id='ex-results';title.tabIndex=-1;
    const column=(a,label)=>{
      const base=div('ex-comparison-case',span('ex-pair-label',label+' ・ '+a.subjects.join('、')),
        article(a),typeTags(a),small(a.topic),text(a.focus+'？'));
      if (a.interval) {
        const p=a.interval;
        base.append(div('ex-pair-interval',b(p.label),'　'+(p.years?p.years+'年差':'同年'),
          div('',article(a,'#event-'+p.from,X.year(p.start)),' → ',article(a,'#event-'+p.to,X.year(p.end)))));
      }
      base.append(article(a,'#comparison','この記事の記録を見る →'));
      return base;
    };
    const actions=div('ex-pair-actions',recenter,small('比較先が絞り込み条件の外にあるときは、条件を解除して移動します。'));
    if(center.evidence&&right.evidence) actions.append(
      link(url({view:'evidence',case:center.slug,pair:right.slug}),'2件の判断の変化を比べる →'));
    section.append(title,div('ex-matched',why,div('ex-col-pair',column(center,'起点'),column(right,'比較先')),actions));
    return section;
  }
  function network(rows) {
    const center=rows.find(a=>a.slug===state.case)??(state.q?null:rows.find(a=>a.slug==='mars-canals'))??rows[0];
    if (!center) return empty('起点にできる事例がありません。');
    const all=X.neighbors(articles,center);
    const kind=['editorial','auto'].includes(state.kind)?state.kind:'';
    const cross=state.cross==='yes';
    const edges=all.filter(e=>(!cross||e.cross)&&(!kind||(kind==='auto')===(e.kind==='auto')));
    const chosen=edges.find(e=>e.a.slug===state.pair)??edges[0];
    const offset=Math.max(0,Math.floor(edges.indexOf(chosen)/6)*6);
    const visible=edges.slice(offset,offset+6);
    heading('関連事例をたどる',edges.length+'件のつながり',
      small('上の条件で起点を絞れます。つながる事例を選ぶと、下で2件を比較できます。自動推薦は共通する分類や問いに基づきます。'));
    const menu=div('ex-tools ex-network-menu',
      choice('case','起点の事例（'+rows.length+'件）',rows.map(a=>[a.slug,a.title]),center.slug,
        (v,f)=>update({case:v,pair:''},f)),
      choice('kind','つながりの種類',[['','すべてのつながり'],['editorial','手動リンク・参照元'],['auto','自動推薦']],kind,(v,f)=>update({kind:v,pair:''},f)),
      choice('cross','分野の比較',[['','同じ分野を含む'],['yes','別の主分野のみ']],cross?'yes':'',(v,f)=>update({cross:v,pair:''},f)));
    output.append(menu);
    if (!edges.length) {
      output.append(div('ex-empty',text('この起点と条件に合うつながりがありません。'),
        kind||cross?action('この事例のすべてのつながりを見る',()=>update({kind:'',cross:'',pair:''})):clear()));
      return;
    }
    const plot=div('ex-network');
    const root=div('ex-hub',span('','起点 ・ '+center.subjects[0]),article(center),span('ex-root-question',center.focus+'？'));
    const branch=(entries,side)=>{
      const area=div('ex-branch ex-'+side);
      for (const item of entries) {
        const a=item.a;
        const element=span('ex-node-label',tag(edgeLabel[item.kind],item.kind),sub(a));
        const button=action(span('',element,span('ex-node-name',a.title)),
          ()=>update({case:center.slug,pair:a.slug},'#ex-results',true),'ex-node');
        button.title=a.title+'と比較する';
        button.setAttribute('aria-pressed',String(chosen===item));
        area.append(button);
      }
      return area;
    };
    const cut=Math.ceil(visible.length/2);
    // The hub always precedes the neighboring buttons in keyboard/reading order.
    plot.append(root,branch(visible.slice(0,cut),'left'),branch(visible.slice(cut),'right'));
    output.append(plot);
    if (edges.length>6) {
      const move=idx=>update({case:center.slug,pair:edges[idx].a.slug},'#ex-heading',true);
      const prev=action('← 前へ',()=>move(offset-6)), next=action('次へ →',()=>move(offset+6));
      prev.disabled=!offset;next.disabled=offset+6>=edges.length;
      output.append(div('ex-pager',prev,span('',(offset+1)+'〜'+(offset+visible.length)+' / '+edges.length+'件'),next));
    }
    const comparison=pairDetail(center,chosen);
    comparison.append(link('#ex-heading','↑ 関連図に戻る','ex-inline'));
    output.append(comparison);
  }

  // Native scroll works with touch, keyboard and trackpads at every zoom.
  let camera={scale:1,x:.5,y:.5};
  function worldMap(rows,context) {
    const places=X.regions(context,definitions);
    const selected=definitions.regions.find(r=>r.code===state.place);
    const mapped=rows.filter(a=>a.places.length);
    const located=context.filter(a=>a.places.length).length;
    heading('関連する地域から探す',places.length+'地域 ・ '+located+' / '+context.length+'事例',
      small('数字はその地域に関わる事例数です。複数地域を扱う事例も含みます。観測・発表・被害などに関わる地域の代表点を示し、実際の発生地点や発生率は示していません。'));
    if (!places.length) {
      empty('この条件では、位置を示せる事例がありません。');
      omissions(context,'地域を特定していない事例');
      return;
    }
    const area=div('ex-map-view'), canvas=div('ex-land');
    area.tabIndex=0;
    area.setAttribute('role','region');
    area.setAttribute('aria-label','世界地図。拡大後はスクロールできます。地域は一覧からも選べます。');
    area.append(canvas);
    const legend=div('ex-map-legend',span('',span('ex-dot','8'),'事例数'),span('',span('ex-cluster-symbol','3地域'),'選んで拡大'));
    const meter=span('ex-scale');
    meter.setAttribute('aria-live','polite');
    const maxZoom=32;
    const zoomOut=action('−',()=>zoom(camera.scale/2));
    zoomOut.setAttribute('aria-label','地図を縮小');
    const zoomIn=action('＋',()=>zoom(camera.scale*2));
    zoomIn.setAttribute('aria-label','地図を拡大');
    const reset=action('全体',()=>zoom(1,.5,.5));
    const controls=div('ex-zoom',zoomOut,meter,zoomIn,reset);
    const tools=div('ex-map-tools',legend,controls);
    const box=div('ex-map-box',tools,area,div('ex-credit',
      span('','陸地の概形　',link('https://www.naturalearthdata.com/','Natural Earth 1:110m')),
      span('','正距円筒図法')));
    const list=div('ex-region-list');
    const listTitle=make('h3','','地域を選ぶ',span('',places.length+'地域'));
    const scroll=div('ex-region-scroll');
    const pick=code=>{
      const next=code===state.place?'':code;
      update({place:next},'#ex-region-status');
    };
    for(const place of places) {
      const btn=action(span('',place.name,span('ex-region-n',place.count+'件')),()=>pick(place.code),'ex-region');
      btn.id='region-'+place.code;
      btn.setAttribute('aria-pressed',String(selected?.code===place.code));
      scroll.append(btn);
    }
    list.append(listTitle,scroll);
    output.append(div('ex-map',box,list));
    const status=div('ex-region-status',b(selected?.name??'すべての関連地域'),span('',mapped.length+'事例'),
      selected?action('地域を解除',()=>pick(''),'ex-inline'):null);
    status.id='ex-region-status';
    status.tabIndex=-1;
    output.append(status);
    const remember=()=>{
      camera.x=(area.scrollLeft+area.clientWidth/2)/Math.max(1,canvas.clientWidth);
      camera.y=(area.scrollTop+area.clientHeight/2)/Math.max(1,canvas.clientHeight);
    };
    area.addEventListener('scroll',remember,{passive:true});
    let prevWidth=0;
    function draw() {
      if (!area.clientWidth) return;
      prevWidth=area.clientWidth;
      const width=prevWidth*camera.scale;
      canvas.style.width=width+'px';
      canvas.replaceChildren();
      for (const group of X.markers(places,width)) {
        const {items,x,y,px,py,w,h}=group;
        const place=items[0],cluster=items.length>1;
        const active=items.some(r=>r.code===selected?.code);
        const names=items.map(r=>r.name+' '+r.count+'件').join('、');
        const marker=action(cluster?items.length+'地域':String(place.count),()=>{
          if (!cluster) return pick(place.code);
          if (camera.scale>=maxZoom) {
            const target=$('#region-'+place.code);
            target?.focus();
          } else zoom(camera.scale*2,x,y,true);
        },'ex-point'+(cluster?' ex-cluster':'')+(active?' ex-chosen':''));
        marker.title=names;
        marker.setAttribute('aria-label',cluster?items.length+'地域を拡大　'+names:names);
        if(!cluster) marker.setAttribute('aria-pressed',String(active));
        Object.assign(marker.style,{left:px+'px',top:py+'px',width:w+'px',height:h+'px'});
        canvas.append(marker);
      }
      area.scrollLeft=width*camera.x-area.clientWidth/2;
      area.scrollTop=width/2*camera.y-area.clientHeight/2;
      zoomOut.disabled=camera.scale===1;
      zoomIn.disabled=camera.scale===maxZoom;
      meter.textContent=camera.scale+'倍';
    }
    function zoom(scale,x=camera.x,y=camera.y,focus=false) {
      camera={scale:Math.min(maxZoom,Math.max(1,scale)),x,y};
      draw();
      if (focus) area.focus({preventScroll:true});
    }
    if (selected) {
      const place=places.find(r=>r.code===selected.code);
      if (place) {
        const x=(place.lon+180)/360,y=(90-place.lat)/180;
        let scale=camera.scale;
        while (scale<maxZoom && X.markers(places,scale*area.clientWidth)
          .some(group=>group.items.includes(place)&&group.items.length>1)) scale*=2;
        camera={scale,x,y};
        const button=$('#region-'+place.code);
        const box=scroll.getBoundingClientRect(), item=button.getBoundingClientRect();
        scroll.scrollTop+=item.top-box.top+(item.height-scroll.clientHeight)/2;
      }
    }
    draw();
    if (window.ResizeObserver) {
      mapObserver=new ResizeObserver(()=>{ if (area.clientWidth!==prevWidth) draw(); });
      mapObserver.observe(area);
    }
    if(mapped.length) pages(mapped,selected?selected.name+'に関連する事例':'地図の事例',a=>
      div('ex-location',div('ex-geotags',...a.places.map(p=>span(p.code===state.place?'active':'',
        action(p.name,()=>pick(p.code),'ex-inline'),citations(a,p.sources)))),
      div('',titleRow(a),text(a.focus+'？'),typeTags(a))));
    else empty('選択した地域に一致する事例がありません。');
    omissions(context.filter(a=>!a.places.length),'地域を特定していない事例');
  }

  function render(query) {
    mapObserver?.disconnect();
    state=Object.fromEntries(new URLSearchParams(query));
    if (state.category) state.category=archiveFinder.currentCategory(state.category);
    view=Object.hasOwn(options,state.view)?state.view:'timeline';
    state.view=view;
    for (const key of fields) {
      const el=form.elements.namedItem(key);
      const value=state[key]??'';
      if (el.value.trim()!==value) el.value=value;
      if (el.tagName==='SELECT'&&el.selectedIndex<0) el.selectedIndex=0;
    }
    const filters=currentFields();
    Object.assign(state,filters);
    const active=Object.values({...filters,q:''}).filter(Boolean).length;
    $('#ex-more summary span').textContent=active?'（指定 '+active+'）':'';
    if (active) $('#ex-more').open=true;
    for(const a of tabs) {
      if (a.dataset.view===view) {
        a.setAttribute('aria-current','page');
        document.title=a.textContent+'で比べる | 科学的誤認アーカイブ';
      } else a.removeAttribute('aria-current');
      a.href=url({view:a.dataset.view,...filters});
    }
    const rows=X.select(articles,filters,find);
    output.replaceChildren();
    $('#compare-status').textContent='';
    if(active) {
      const chosen=div('ex-applied');
      for(const key of fields.slice(1)) {
        if(!filters[key]) continue;
        const el=form.elements.namedItem(key);
        const label=el.selectedOptions[0].textContent;
        const remove=action(label+' ×',()=>{
          el.value='';
          const keep=view==='evidence'||view==='reviews'?{...state,p:''}:{};
          change({...keep,view,...currentFields()},{focus:'#compare-filter [name="'+key+'"]'});
        });
        remove.setAttribute('aria-label',label+' の絞り込みを解除');
        chosen.append(remove);
      }
      output.append(chosen);
    }
    if(filters.period) output.append(small('記事の年表で最初に記録した年に基づく絞り込みです。後の出来事も含めて表示します。 ',
      link('coverage.html#periods','分野と年代の一覧')));
    if (view==='map') {
      const context=filters.place?X.select(articles,{...filters,place:''},find):rows;
      worldMap(rows,context);
    } else if (view==='evidence') evidence(rows);
    else if (!rows.length) empty();
    else ({timeline,network,intervals,sources,reviews})[view](rows);
  }
  function filter() {
    const keep=view==='evidence'||view==='reviews'?{...state,p:''}:{};
    const fields=currentFields();
    if(fields.type!==state.type&&fields.type) {
      if(fields.type==='研究不正の認定') { delete keep.path; delete keep.issue; }
      if(fields.type==='未決着') delete keep.intent;
      if(fields.type==='後に支持') delete keep.intent;
    }
    change({...keep,view,...fields},{replace:true});
  }
  for (const tab of tabs) tab.addEventListener('click',event=>{
    if (event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
    change({view:tab.dataset.view,...currentFields()});
  });
  form.addEventListener('input',e=>{
    if (e.target.name==='q'&&!e.isComposing) filter();
  });
  form.addEventListener('change',e=>{if (e.target.tagName==='SELECT') filter();});
  form.addEventListener('submit',e=>{e.preventDefault();filter();});
  form.addEventListener('reset',e=>{
    e.preventDefault();
    camera={scale:1,x:.5,y:.5};
    for (const key of fields) form.elements.namedItem(key).value='';
    change({view},{focus:'#compare-filter input'});
    if (matchMedia('(max-width: 740px)').matches) $('#ex-more').open=false;
  });
  addEventListener('popstate',()=>render(location.search));
  matchMedia('(max-width: 740px)').addEventListener('change',event=>{
    $('#ex-more').open=!event.matches||fields.slice(1).some(key=>state[key]);
  });
  panel.hidden=false;
  if (matchMedia('(max-width: 740px)').matches) $('#ex-more').open=false;
  render(location.search);
  $('#ex-fallback').hidden=true;
})();
