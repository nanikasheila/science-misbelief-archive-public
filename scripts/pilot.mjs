import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {loadArchive,readInput} from './archive.mjs';
import {scopes,topics} from './comparison.mjs';
import {subjectNames} from './presentation.mjs';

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
  return {checked,category,ranks,groups};
}

export function pilotMarkdown(archive,records) {
  const {checked,category,ranks,groups}=indexPilot(archive,records);
  const lines=['# 500件到達後の追加調査','',
    '2026年12月29日　[調査の評価と収集方針](after-500.md) ・ [優先候補の再調査結果](priority-review.md) ・ [機械可読データ](collection-pilot.json) ・ [出典の確認範囲](comparison.md)','',
    '調査時点の記録。題名は調べる問いで、分野と比較軸は仮置き。分類番号は調べる出発点を示す。新規候補も記事にする前に[採用基準](../CONTRIBUTING.md)に沿って原報と再検証を照合する。資料の件数には同じ研究の別版や紹介も含む。','',
    '## 次に調べる'+ranks.length+'件','',
    '| 順 | 調査対象 | 次に確かめること |','| ---: | --- | --- |',
    ...ranks.map(r=>'| '+r.rank+' | ['+r.id+'　'+r.title+'](#'+r.id.toLowerCase()+') | '+r.next+' |'),''];
  for(const [group,rows] of groups) {
    lines.push('## '+group+'（'+rows.length+'件）','');
    for(const r of rows) {
      const extra=r.investigatedCategory?'　分類'+r.investigatedCategory+' '+category.get(r.investigatedCategory):'';
      const links=r.urls.map((url,i)=>sourceLink(url,r.scopes[i],i));
      lines.push('### '+r.id,'','**'+r.title+'**　'+r.decision+'　'+r.subject+' × '+r.topic+extra,'',r.note,'',
        '- '+(r.decision==='既存記事の補強'?'反映先':'比較先')+'　['+checked.get(r.closest)+'](../cases/'+r.closest+'.md)',
        '- '+links.join(' ・ '),'');
    }
  }
  return lines.join('\n');
}

// Keep the initial decisions intact. Source numbers refer to the first list followed by the additions.
export function priorityReview(archive,records,reviews) {
  const {ranks}=indexPilot(archive,records);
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
  const count=decision=>rows.filter(({v})=>v.decision===decision).length;
  const total=rows.reduce((n,{v})=>n+v.additional.length,0);
  const lines=['# 優先候補'+rows.length+'件の再調査','',
    '2026年12月29日　[収集方針と結論](after-500.md) ・ [初回調査](collection-pilot.md) ・ [再調査データ](priority-review.json) ・ [出典の確認範囲](comparison.md)','',
    decisions.map(d=>d+' '+count(d)+'件').join('、')+'。追加で参照した資料は延べ'+total+'件。同じ研究の別版も含む。','',
    '「執筆に進める」は根拠を示せる問いとその限界を特定できた候補。「追加確認」は結論を左右する資料や対象の特定が残る候補。ここでの判定は[記事の採用](../CONTRIBUTING.md)に先立つもので、確認済み記事の件数には含めない。','',
    '| 順 | 調べた問い | 分野と比較軸 | 判定 |','| ---: | --- | --- | --- |',
    ...rows.map(({r,v})=>'| '+r.rank+' | ['+r.id+'　'+r.title+'](#'+r.id.toLowerCase()+') | '+r.subject+' × '+r.topic+' | '+v.decision+' |'),''];
  for(const {r,v,links} of rows) {
    lines.push('## '+r.id,'','**'+r.title+'**　'+v.decision,'',
      '[初回調査](collection-pilot.md#'+r.id.toLowerCase()+')での確認事項　'+r.next,'',
      ...v.findings.map(f=>'- '+f.finding+' '+f.references.map(n=>'〔'+n+'〕').join('')),'',
      '**判断の範囲**　'+v.boundary,'',
      '**初回の資料**　'+links.slice(0,r.urls.length).join(' ・ '),'');
    if(v.additional.length) lines.push(...v.additional.map(({title},i)=>'- '+links[r.urls.length+i]+'　'+title),'');
  }
  const ready=rows.filter(({v})=>v.decision==='執筆に進める').map(({r,v,urls,scopes})=>
    ({...r,urls,scopes,findings:v.findings,boundary:v.boundary}));
  return {markdown:lines.join('\n'),ready};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  if(args.length>1||(args.length&&!['--review','--ready'].includes(args[0]))) throw new Error('pilot.mjs [--review|--ready]');
  const archive=loadArchive(root);
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  if(!args.length) process.stdout.write(pilotMarkdown(archive,records));
  else {
    const result=priorityReview(archive,records,JSON.parse(readInput(root,'docs/priority-review.json')));
    process.stdout.write(args[0]==='--review'?result.markdown:JSON.stringify(result.ready,null,2)+'\n');
  }
}
