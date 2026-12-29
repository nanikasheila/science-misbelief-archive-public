import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import {loadArchive,readInput} from './archive.mjs';
import {scopes,topics} from './comparison.mjs';
import {subjectNames} from './presentation.mjs';
import {coverage} from './coverage.mjs';
import {readBeyondAbstract} from './review.mjs';
import {readTable} from './identifier-table.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const text=s=>typeof s==='string'&&s.trim()===s&&s.length&&!/[\r\n<>\[\]|`]/.test(s);
const decisions=['執筆に進める','追加確認','既存記事で扱う'];
function sourceLink(url,scope,i) {
  const link=new URL(url);
  if(typeof url!=='string'||!Object.hasOwn(scopes,scope)||link.protocol!=='https:'||link.username||link.password||/[\s<>\\]/.test(url)) {
    throw new Error('調査先と確認範囲を見直してください '+url);
  }
  return '['+(i+1)+' '+scope+'・'+link.hostname.replace(/^www\./,'')+']('+url.replaceAll('(','%28').replaceAll(')','%29')+')';
}
function indexPilot({cases,categories},records) {
  const checked=new Map(cases.filter(c=>c.meta['検証状態']==='出典確認済み').map(c=>[c.slug,c.title]));
  const category=new Map(categories.map(c=>[c.number,c.name]));
  const ids=new Set(),groups=new Map();
  const ranks=[];
  for(const r of records) {
    if(!/^[A-Z][0-9]{2}$/.test(r.id)||ids.has(r.id)||![r.group,r.title,r.note].every(text)||
      !Array.isArray(r.aliases)||!r.aliases.length||!r.aliases.every(text)||
      !subjectNames.includes(r.subject)||!topics.includes(r.topic)||!checked.has(r.closest)||
      !['新規候補','既存記事の補強','保留'].includes(r.decision)||
      ('investigatedCategory'in r&&!category.has(r.investigatedCategory))||
      !Array.isArray(r.urls)||!r.urls.length||new Set(r.urls).size!==r.urls.length||
      !Array.isArray(r.scopes)||r.urls.length!==r.scopes.length) throw new Error('調査記録の項目を確認してください '+r.id);
    r.urls.forEach((url,i)=>sourceLink(url,r.scopes[i],i));
    ids.add(r.id);
    if('rank'in r||'next'in r) {
      if(r.decision!=='新規候補'||!Number.isInteger(r.rank)||!text(r.next)) throw new Error('次の調査内容を確認してください '+r.id);
      ranks.push(r);
    }
    if(!groups.has(r.group)) groups.set(r.group,[]);
    groups.get(r.group).push(r);
  }
  ranks.sort((a,b)=>a.rank-b.rank);
  if(ranks.some((r,i)=>r.rank!==i+1)) throw new Error('調査順は1からの連番で指定してください');
  const published=new Map();
  for(const c of cases) {
    const id=c.intake?.candidate;
    if(!id) continue;
    if(!ids.has(id)||published.has(id)||!checked.has(c.slug)) throw new Error('追加収録の候補IDを確認してください '+id);
    published.set(id,c);
  }
  return {checked,category,ranks,groups,published};
}

const articleLink=c=>'['+c.title+'](../cases/'+c.slug+'.md)';
export function pilotMarkdown(archive,records) {
  const {checked,category,ranks,groups,published}=indexPilot(archive,records);
  const lines=['# 500件到達後の追加調査','',
    '2026年12月29日　[調査の評価と収集方針](after-500.md) ・ [優先候補の再調査結果](priority-review.md) ・ [機械可読データ](collection-pilot.json) ・ [出典の確認範囲](comparison.md)','',
    '調査時点の記録。題名は調べる問いで、分野と比較軸は仮置き。分類番号は調べる出発点を示す。新規候補も記事にする前に[採用基準](../CONTRIBUTING.md)に沿って原報と再検証を照合する。資料の件数には同じ研究の別版や紹介も含む。','',
    '初回の判定はそのまま残す。後に独立した記事として収録した'+published.size+'件には掲載先を付けた。現在の調査状況は `node scripts/pilot.mjs --queue` で取得できる。','',
    '## 初回調査で優先した'+ranks.length+'件','',
    '| 順 | 調査対象 | 次に確かめること |','| ---: | --- | --- |',
    ...ranks.map(r=>'| '+r.rank+' | ['+r.id+'　'+r.title+'](#'+r.id.toLowerCase()+') | '+r.next+' |'),''];
  for(const [group,rows] of groups) {
    lines.push('## '+group+'（'+rows.length+'件）','');
    for(const r of rows) {
      const extra=r.investigatedCategory?'　分類'+r.investigatedCategory+' '+category.get(r.investigatedCategory):'';
      const links=r.urls.map((url,i)=>sourceLink(url,r.scopes[i],i));
      const current=published.get(r.id);
      lines.push('### '+r.id,'','**'+r.title+'**　'+r.decision+'　'+r.subject+' × '+r.topic+extra,'',r.note,'',
        ...(current?['- 収録先　'+articleLink(current)]:[]),
        '- '+(r.decision==='既存記事の補強'?'反映先':'比較先')+'　['+checked.get(r.closest)+'](../cases/'+r.closest+'.md)',
        '- '+links.join(' ・ '),'');
    }
  }
  return lines.join('\n');
}

// Keep the initial decisions intact. Source numbers refer to the first list followed by the additions.
export function priorityReview(archive,records,reviews) {
  const {ranks,published}=indexPilot(archive,records);
  if(!Array.isArray(reviews)||reviews.length!==ranks.length) throw new Error('優先候補の件数を確認してください');
  const byId=new Map(reviews.map(r=>[r.id,r]));
  const rows=ranks.map(r=>{
    const v=byId.get(r.id);
    if(!v||!decisions.includes(v.decision)||!text(v.boundary)||!Array.isArray(v.additional)||
      !v.additional.every(a=>text(a.title))||!Array.isArray(v.findings)||!v.findings.length)
      throw new Error('再調査の判定・留保・資料を確認してください '+r.id);
    if(!Array.isArray(v.initialUrls)||v.initialUrls.length!==r.urls.length||v.initialUrls.some((u,i)=>u!==r.urls[i]))
      throw new Error('初回調査の出典番号とURLが変わっています '+r.id);
    const urls=r.urls.concat(v.additional.map(a=>a.url));
    const scopes=r.scopes.concat(v.additional.map(a=>a.scope));
    const links=urls.map((url,i)=>sourceLink(url,scopes[i],i));
    if(new Set(urls).size!==urls.length) throw new Error('再調査の出典が重複しています '+r.id);
    const cited=new Set();
    for(const {finding,references} of v.findings) {
      if(!text(finding)||!Array.isArray(references)||!references.length||new Set(references).size!==references.length||
        references.some(n=>!Number.isInteger(n)||n<1||n>links.length))
        throw new Error('再調査で確認した内容と出典番号を確認してください '+r.id);
      references.forEach(n=>cited.add(n));
    }
    if(v.additional.some((_,i)=>!cited.has(r.urls.length+i+1))) throw new Error('追加資料が未引用です '+r.id);
    return {r,v,urls,scopes,links};
  });
  // Follow the actual article by candidate ID. The pilot's original bibliography
  // and decision remain a dated record and don't count towards today's coverage.
  const items=ranks.filter(r=>published.has(r.id)).map(({id})=>{
    const c=published.get(id);
    const relations=[...new Set((c.evidence?.checks??[]).map(check=>check.relation))];
    return {id,slug:c.slug,references:c.references.length,beyondAbstract:readBeyondAbstract(c.references),relations};
  });
  const priority={total:ranks.length,published:items.length,
    multipleBeyondAbstract:items.filter(r=>r.beyondAbstract>=2).length,
    withEvidence:items.filter(r=>r.relations.length).length,
    withIndependentObservation:items.filter(r=>r.relations.includes('独立した観測')).length,items};
  const count=decision=>rows.filter(({v})=>v.decision===decision).length;
  const total=rows.reduce((n,{v})=>n+v.additional.length,0);
  const lines=['# 優先候補'+rows.length+'件の再調査','',
    '2026年12月29日　[収集方針と結論](after-500.md) ・ [初回調査](collection-pilot.md) ・ [再調査データ](priority-review.json) ・ [出典の確認範囲](comparison.md)','',
    '**収録済み　'+priority.published+' / '+priority.total+'件**。'+(items.length?'[現在の出典と照合状況](#収録後の照合)は、記事の更新に合わせて再集計します。':''),'',
    '再調査時点の判定は'+decisions.map(d=>d+' '+count(d)+'件').join('、')+'。追加で参照した資料は延べ'+total+'件。同じ研究の別版も含む。','',
    '「執筆に進める」は根拠を示せる問いとその限界を特定できた候補。「追加確認」は結論を左右する資料や対象の特定が残る候補。判定は[記事の採用](../CONTRIBUTING.md)に先立つ調査時点のもの。掲載先のある記事だけを確認済みの件数に含める。','',
    '| 順 | 調べた問い | 分野と比較軸 | 再調査時の判定 | 収録先 |','| ---: | --- | --- | --- | --- |',
    ...rows.map(({r,v})=>'| '+r.rank+' | ['+r.id+'　'+r.title+'](#'+r.id.toLowerCase()+') | '+r.subject+' × '+r.topic+' | '+v.decision+' | '+
      (published.has(r.id)?articleLink(published.get(r.id)):'未収録')+' |'),''];
  if(items.length) lines.push('## 収録後の照合','',
    '収録した'+priority.published+'件のうち、要旨・書誌より先を2資料以上で確認したのは'+priority.multipleBeyondAbstract+'件。出典同士の関係を記録したのは'+priority.withEvidence+'件、そのうち少なくとも一つの論点を独立した観測で確認したのは'+priority.withIndependentObservation+'件。','',
    '同じ研究の別の版も出典の項目には含まれる。独立性は記事全体でなく、比較した論点に限る。候補番号のリンクで照合内容を確認できる。','',
    '| 候補 | 要旨・書誌より先を確認した出典 / 全出典 | 照合した関係 |','| --- | ---: | --- |',
    ...items.map(({id,slug,beyondAbstract,references,relations})=>'| ['+id+'](https://nanikasheila.github.io/science-misbelief-archive-public/cases/'+slug+'.html'+
      (relations.length?'#evidence':'')+') | '+beyondAbstract+' / '+references+' | '+(relations.join('、')||'照合の記録なし')+' |'),'');
  for(const {r,v,links} of rows) {
    lines.push('## '+r.id,'','**'+r.title+'**　'+v.decision,'',
      '[初回調査](collection-pilot.md#'+r.id.toLowerCase()+')での確認事項　'+r.next,'',
      ...v.findings.map(f=>'- '+f.finding+' '+f.references.map(n=>'〔'+n+'〕').join('')),'',
      '**判断の範囲**　'+v.boundary,'',
      '**初回の資料**　'+links.slice(0,r.urls.length).join(' ・ '),'');
    if(v.additional.length) lines.push(...v.additional.map(({title},i)=>'- '+links[r.urls.length+i]+'　'+title),'');
  }
  const reviewed=rows.filter(({v})=>v.decision==='執筆に進める').map(({r,v,urls,scopes})=>
    ({...r,urls,scopes,findings:v.findings,boundary:v.boundary}));
  const ready=reviewed.filter(r=>!published.has(r.id));
  return {markdown:lines.join('\n'),ready,reviewed,priority};
}

// A shell redirect truncates a tracked report before the input is validated.
// Render both first, stage changes beside the originals, and only then rename.
export function writePilotReports(directory,archive,records,reviews) {
  const reports=[
    ['collection-pilot.md',pilotMarkdown(archive,records)],
    ['priority-review.md',priorityReview(archive,records,reviews).markdown]
  ];
  const docs=path.join(directory,'docs');
  if(!fs.lstatSync(docs).isDirectory()) throw new Error('docs は通常のディレクトリを指定してください');
  const pending=[];
  for(const [name,body] of reports) {
    const target=path.join(docs,name);
    const info=fs.lstatSync(target,{throwIfNoEntry:false});
    if(info&&!info.isFile()) throw new Error('調査記録の出力先が通常のファイルではありません '+name);
    if(info&&readInput(directory,'docs/'+name)===body) continue;
    pending.push({name,target,body,info});
  }
  if(!pending.length) return [];
  const folder=fs.mkdtempSync(path.join(docs,'.pilot-'));
  const replaced=[];
  let restoreFailed=false;
  try {
    for(const item of pending) {
      item.temp=path.join(folder,item.name);
      fs.writeFileSync(item.temp,item.body,{flag:'wx',mode:item.info?.mode??0o644});
      if(item.info) fs.copyFileSync(item.target,item.temp+'.previous');
    }
    for(const item of pending) {
      fs.renameSync(item.temp,item.target);
      replaced.push(item);
    }
  } catch(error) {
    try {
      for(const item of replaced.reverse()) {
        if(item.info) fs.renameSync(item.temp+'.previous',item.target);
        else fs.unlinkSync(item.target);
      }
    } catch(restoreError) {
      restoreFailed=true;
      throw new AggregateError([error,restoreError],'調査記録の復元に失敗しました。退避先 '+folder);
    }
    throw error;
  } finally {
    if(!restoreFailed) fs.rmSync(folder,{recursive:true,force:true});
  }
  return pending.map(item=>'docs/'+item.name);
}

// Historical findings and the current queue serve different purposes. A
// confirmed link is explicit even when the title or the main source changed.
export function pilotQueue(archive,records,reviews,table) {
  const {published,category}=indexPilot(archive,records);
  const {ready,priority}=priorityReview(archive,records,reviews);
  const pending=new Map(ready.map(r=>[r.id,r]));
  const review=new Map(reviews.map(r=>[r.id,r]));
  const unresolved=records.filter(r=>!published.has(r.id)&&r.decision!=='既存記事の補強').map(r=>{
    const extra=review.get(r.id)?.additional??[];
    return {...r,urls:[...r.urls,...extra.map(a=>a.url)]};
  });
  const {items,coveredPairs}=coverage(archive.cases,unresolved,table);
  const counts=new Map([...category].map(([n,name])=>[n,archive.cases.filter(c=>c.comparison&&c.tags.includes(name)).length]));
  const stages={ready:[],unreviewed:[],needsEvidence:[],held:[],published:[],revised:[]};
  for(const r of records) {
    const current=published.get(r.id);
    if(current) stages.published.push({id:r.id,slug:current.slug,wave:current.intake.wave});
    else if(r.decision==='既存記事の補強') stages.revised.push({id:r.id,slug:r.closest});
  }
  for(const item of items) {
    const r=unresolved[item.item-1],v=review.get(r.id);
    const stage=pending.has(r.id)?'ready':v?'needsEvidence':r.decision==='保留'?'held':'unreviewed';
    const summary={id:r.id,title:r.title,subject:r.subject,topic:r.topic,pairCount:item.current.length,
      ...(r.investigatedCategory?{category:category.get(r.investigatedCategory),categoryCount:counts.get(r.investigatedCategory)}:{}),
      checkExisting:item.checkExisting.map(hit=>hit.slug),...(v?{boundary:v.boundary}:{})};
    stages[stage].push(summary);
  }
  stages.unreviewed.sort((a,b)=>Number(!!a.pairCount)-Number(!!b.pairCount)||
    Number(b.id.startsWith('R'))-Number(a.id.startsWith('R'))||
    (a.categoryCount??Infinity)-(b.categoryCount??Infinity)||a.pairCount-b.pairCount||a.id.localeCompare(b.id,'en'));
  return {total:records.length,coveredPairs,counts:Object.fromEntries(Object.entries(stages).map(([k,v])=>[k,v.length])),
    order:'未再調査は未収録の分野と比較軸、科学史の再評価、調査の起点とした分類の少なさ、組み合わせの少なさの順。採否は資料を読んで判断します。',
    ...stages,priority};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  const [flag]=args;
  if(args.length>1||(flag&&!['--review','--ready','--reviewed','--queue','--write'].includes(flag)&&!/^--id=[A-Z]\d{2}$/.test(flag)))
    throw new Error('pilot.mjs [--review|--ready|--reviewed|--queue|--id=R01|--write]');
  const archive=loadArchive(root);
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  if(!args.length) process.stdout.write(pilotMarkdown(archive,records));
  else {
    const reviews=JSON.parse(readInput(root,'docs/priority-review.json'));
    const json=value=>process.stdout.write(JSON.stringify(value,null,2)+'\n');
    if(flag==='--write') json({updated:writePilotReports(root,archive,records,reviews)});
    else if(flag==='--queue') json(pilotQueue(archive,records,reviews,readTable(root)));
    else if(flag.startsWith('--id=')) {
      const id=flag.slice(5),record=records.find(r=>r.id===id);
      if(!record) throw new Error('該当する候補がありません '+id);
      const review=reviews.find(r=>r.id===id);
      const article=archive.cases.find(c=>c.intake?.candidate===id);
      const urls=[...record.urls,...(review?.additional??[]).map(a=>a.url)];
      const match=coverage(archive.cases,[{...record,urls}],readTable(root)).items[0];
      json({record,review:review??null,article:article?.slug??(record.decision==='既存記事の補強'?record.closest:null),match});
    } else {
      const result=priorityReview(archive,records,reviews);
      if(flag==='--review') process.stdout.write(result.markdown);
      else json(flag==='--ready'?result.ready:result.reviewed);
    }
  }
}
