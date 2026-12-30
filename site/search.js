'use strict';
(() => {
  const form = document.querySelector('#filters');
  const storageKey = 'archive:index';
  if (!form) {
    const toc = document.querySelector('.toc details');
    if (toc && matchMedia('(max-width: 800px)').matches) toc.open = false;
    const panel=document.querySelector('.matrix-panel');
    if(panel) {
      const choice=panel.querySelector('.matrix-choice');
      const select=choice.querySelector('select');
      const status=choice.querySelector('[role="status"]');
      const boxes=[...panel.querySelectorAll('details.matrix')];
      function expandTarget(){
        const target=boxes.find(el=>'#'+el.id===location.hash);
        if(target) target.open=true;
      }
      function showRate(announce){
        const current=select.selectedOptions[0];
        const top=current.dataset.top.split(' '),base=current.dataset.base.split(' ');
        for(const item of panel.querySelectorAll('[data-rate]')) item.hidden=item.dataset.rate!==select.value;
        for(const cell of panel.querySelectorAll('[data-cell]')) {
          const key=cell.dataset.cell;
          const role=top.includes(key)?'top':base.includes(key)?'base':'other';
          cell.dataset.part=role;
          cell.querySelector('small').textContent={top:'分子',base:'分母の残り',other:'対象外'}[role];
        }
        if(announce) {
          status.textContent=current.textContent+'。'+boxes.map(box=>box.querySelector('strong').textContent+
            ' '+box.querySelector('.ratio:not([hidden]) b').textContent).join('、');
          const url=new URL(location.href);
          url.searchParams.set('rate',select.value);
          url.hash='counts';
          try { history.replaceState(null,'',url); } catch { /* local file or sandbox */ }
        }
      }
      const initial=new URLSearchParams(location.search).get('rate');
      if([...select.options].some(opt=>opt.value===initial)) select.value=initial;
      showRate(false);
      expandTarget();
      window.addEventListener('hashchange',expandTarget);
      select.addEventListener('change',()=>showRate(true));
      panel.querySelectorAll('.matrix-static').forEach(list=>list.hidden=true);
      choice.hidden=false;
    }
    // All formulas and counts are in the HTML. Enhance them in place and
    // leave each table independently addressable when sharing the URL.
    for(const table of document.querySelectorAll('.selection')) {
      const steps=[...table.querySelectorAll('[data-step]')];
      const status=table.querySelector('.selection-live');
      const [top,bottom]=status.querySelectorAll('span');
      const buttons=[...table.querySelectorAll('.selection-stat')].map(item=>{
        const button=document.createElement('button');
        button.type='button';
        button.className=item.className;
        Object.assign(button.dataset,item.dataset);
        button.append(...item.childNodes);
        item.replaceWith(button);
        return button;
      });
      function show(index,updateURL) {
        const selected=buttons[index];
        const {base,outcome,excluded}=selected.dataset;
        buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===selected)));
        for(const step of steps) {
          const key=step.dataset.step;
          const part=key===base?'base':key===outcome?'outcome':'';
          step.dataset.part=part;
          step.querySelector('dd span').textContent=part==='base'?
            excluded==='0'?'分母':'分母の元':part?'分子':'';
        }
        top.textContent=selected.dataset.top;
        bottom.textContent=selected.dataset.bottom;
        if(updateURL) {
          const url=new URL(location.href);
          url.searchParams.set(table.id,String(index+1));
          url.hash=table.id;
          try { history.replaceState(null,'',url); } catch { /* Local copy. */ }
        }
      }
      buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i,true)));
      const value=new URLSearchParams(location.search).get(table.id);
      show(Math.max(0,buttons.findIndex((_,i)=>String(i+1)===value)),false);
      status.hidden=false;
      table.closest('.selection-panel').querySelector('p span').hidden=false;
    }
    const groupBoxes=[...document.querySelectorAll('details.groups')];
    if(groupBoxes.length) {
      const showGroup=(name,selectedBox)=>{
        for(const box of groupBoxes) {
          const picker=box.querySelector('select');
          const option=[...picker.options].find(o=>o.textContent===name);
          if(option) picker.value=option.value;
          for(const row of box.querySelectorAll('[data-group-row]'))
            row.classList.toggle('group-picked',row.dataset.groupRow===picker.value);
          for(const card of box.querySelectorAll('[data-group]'))
            card.hidden=card.dataset.group!==picker.value;
          box.querySelector('.group-select').hidden=false;
        }
        if(selectedBox) {
          const url=new URL(location.href);
          url.searchParams.set('group',name);
          url.hash=selectedBox.id;
          try { history.replaceState(null,'',url); } catch { /* local copy */ }
        }
      };
      const openTable=()=>{
        const box=groupBoxes.find(el=>'#'+el.id===location.hash);
        if(box) box.open=true;
      };
      for(const box of groupBoxes) {
        const picker=box.querySelector('select');
        picker.addEventListener('change',()=>showGroup(picker.selectedOptions[0].textContent,box));
      }
      showGroup(new URLSearchParams(location.search).get('group'));
      openTable();
      window.addEventListener('hashchange',openTable);
    }
    // Keep fragment links native. Direct visits and JavaScript-free readers
    // can still use the complete list of passages beside each reference.
    document.querySelector('article.prose')?.addEventListener('click',event=>{
      if(event.button||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey) return;
      const cite=event.target.closest('a.citation');
      const from=cite?.closest('[id][tabindex="-1"]');
      if(!from) return;
      const choices=document.getElementById(cite.hash.slice(1))?.querySelector('.source-uses');
      if(!choices||![...choices.querySelectorAll('a')].some(a=>a.hash==='#'+from.id)) return;
      document.querySelector('.source-return')?.remove();
      const back=document.createElement('a');
      back.className='source-return';
      back.href='#'+from.id;
      back.textContent='← 読んでいた箇所へ戻る';
      choices.before(back);
    });
    // Preserve the current filters only when this visit came from our own site.
    const index = new URL('../', location.href);
    if (document.referrer) {
      const from = new URL(document.referrer);
      if (from.origin===index.origin && from.pathname===index.pathname+'explore.html') {
        for (const a of document.querySelectorAll('a[href="../index.html#browse"]')) {
          a.href=from.pathname+from.search;
          a.textContent='← 比較画面へ戻る';
        }
      } else if (from.origin === index.origin && [index.pathname, index.pathname+'index.html'].includes(from.pathname)) {
        for (const a of document.querySelectorAll('a[href="../index.html#browse"]')) {
          a.search = from.search;
          try {
            const last = JSON.parse(sessionStorage.getItem(storageKey));
            if (last?.query === from.search && last.slug+'.html' === location.pathname.split('/').pop()) {
              a.hash = 'case-' + last.slug;
            }
          } catch { /* Storage may be disabled. */ }
        }
      }
    }
    return;
  }

  const data = window.archiveSearch;
  if (!data) return;
  const params = new URLSearchParams(location.search);
  if (params.has('category')) params.set('category',archiveFinder.currentCategory(params.get('category')));
  const fields = {q: form.querySelector('#search'), subject: form.querySelector('#subject'),
    category: form.querySelector('#category'), status: form.querySelector('#status'),
    type:form.querySelector('#type'),topic:form.querySelector('#topic'),place:form.querySelector('#place'),
    scope:form.querySelector('#scope')};
  const more=form.querySelector('#more-filters');
  const extra=[fields.type,fields.topic,fields.place,fields.scope];
  for (const [key, field] of Object.entries(fields)) {
    field.value = params.get(key) || '';
    if (!field.value) field.value = '';
  }
  if (extra.some(field=>field.value)) more.open=true;
  const find = archiveFinder.prepare(data);
  const container = document.querySelector('.cards');
  const cards = [...container.querySelectorAll('[data-slug]')];
  const shuffle = document.querySelector('#shuffle');
  const views = document.querySelector('.views');
  const buttons = views.querySelectorAll('button');
  let list = params.get('view') === 'list';
  let matches = [];
  const help = document.querySelector('#search-help');
  const hints = new Map(cards.map(card=>[card,card.querySelector('.hint')]));
  const labels = cards.map(card=>{
    const label=card.querySelector('.meta > :first-child');
    return {label,initial:label.textContent,item:data[card.dataset.slug]};
  });
  function renderHint(hint,hit) {
    hint.hidden=!hit?.hints.length&&!hit?.anchors?.length;
    hint.textContent=hit?.hints.length?'近い語で一致「'+hit.hints.join('」「')+'」':'';
    if(!hit?.anchors?.length) return;
    hint.append((hit.hints.length?' ・ ':'')+(hit.indirect?'書誌上の別番号から ':hit.urlMatch?'出典URLの一致 ':'識別子の一致 '));
    for(const anchor of hit.anchors) {
      const link=document.createElement('a');
      link.href='cases/'+hit.slug+'.html#'+anchor;
      link.textContent=anchor.replace('source-','出典 ').replace('paper-','論文 ');
      hint.append(link);
    }
  }
  let previousQuery = null;
  let previousSubject='';
  let ranking;
  function filter() {
    const {q,subject,category,status,type,topic,place,scope} = fields;
    const countExtra=extra.filter(field=>field.value).length;
    document.querySelector('#more-count').textContent=countExtra?'（指定 '+countExtra+'）':'';
    const query=q.value.trim();
    if(previousSubject!==subject.value) {
      for(const {label,initial,item} of labels) {
        const term=item.subjectTerms?.[item.subjects.indexOf(subject.value)]??initial;
        if(label.textContent!==term) label.textContent=term;
      }
      previousSubject=subject.value;
    }
    if (query!==previousQuery) {
      ranking=new Map(find(query).map((hit,index)=>[hit.slug,{...hit,index}]));
      // Moving focus from the input to a result also fires change.
      // Replacing links then would discard the pending focus or click.
      for(const card of cards) renderHint(hints.get(card),ranking.get(card.dataset.slug));
      previousQuery=query;
      const ordered=!query ? cards : cards.slice().sort((a,b)=>{
        const x=ranking.get(a.dataset.slug),y=ranking.get(b.dataset.slug);
        return (x?.index ?? cards.length)-(y?.index ?? cards.length);
      });
      if (ordered.some((card,i)=>container.children[i]!==card)) container.append(...ordered);
    }
    matches = cards.filter(card => {
      const item = data[card.dataset.slug];
      const hit = ranking.get(card.dataset.slug);
      card.hidden = !hit || (subject.value && !item.subjects.includes(subject.value)) ||
        (category.value && !item.tags.includes(category.value)) ||
        (status.value && item.status !== status.value) ||
        (type.value && !item.types.includes(type.value)) ||
        (topic.value && item.topic !== topic.value) ||
        (place.value && !item.places.includes(place.value)) ||
        (scope.value && !item.scopes.includes(scope.value));
      return !card.hidden;
    });
    help.hidden = !query && document.activeElement !== q;
    const count = matches.length;
    document.querySelector('#result-count').textContent =
      count === cards.length ? `全 ${count} 件` : `${count} 件 / 全 ${cards.length} 件`;
    document.querySelector('#empty').hidden = count !== 0;
    document.querySelector('#url-help').hidden = count!==0 || !/https?:\/\//i.test(query);
    shuffle.disabled = !count;
    container.classList.toggle('compact', list);
    for (const button of buttons) button.setAttribute('aria-pressed', (button.dataset.mode === 'list') === list);
    const next = new URLSearchParams();
    for (const [key, field] of Object.entries(fields)) {
      const value=key==='q'?find.shareable(query):field.value.trim();
      if (value) next.set(key,value);
    }
    if (list) next.set('view', 'list');
    const hash = location.hash.startsWith('#case-') && document.getElementById(location.hash.slice(1))?.hidden
      ? '#browse' : location.hash;
    const url = location.pathname + (next.size ? '?' + next : '') + hash;
    if (location.protocol !== 'file:' && url !== location.pathname + location.search + location.hash) {
      history.replaceState(null, '', url);
    }
  }

  function reset() {
    form.reset();
    filter();
    fields.q.focus();
  }
  form.addEventListener('submit', event => { event.preventDefault(); filter(); });
  fields.q.addEventListener('focus',()=>{ help.hidden=false; });
  form.addEventListener('input', filter);
  form.addEventListener('change', filter);
  form.querySelector('#clear-filters').addEventListener('click', reset);
  document.querySelector('#empty button').addEventListener('click', reset);
  for (const button of buttons) button.addEventListener('click', () => {
    list = button.dataset.mode === 'list';
    filter();
  });
  shuffle.addEventListener('click', () => {
    matches[Math.floor(Math.random()*matches.length)]?.querySelector('a').click();
  });
  container.addEventListener('click', event => {
    const card = event.target.closest('[data-slug]');
    if (card) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({query:location.search, slug:card.dataset.slug}));
      } catch { /* Navigation still works. */ }
    }
  });
  const back = document.querySelector('#to-search');
  const updateBackLink = () => { back.hidden = window.scrollY < 850; };
  window.addEventListener('scroll', updateBackLink, {passive:true});
  updateBackLink();
  form.hidden = views.hidden = shuffle.hidden = false;
  filter();
})();
