import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {loadArchive,readInput} from './archive.mjs';
import {scopes,topics} from './comparison.mjs';
import {subjectNames} from './presentation.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const text=s=>typeof s==='string'&&s.trim()===s&&s.length&&!/[\r\n<>\[\]`]/.test(s);
function sourceLink(url,scope,i) {
  const link=new URL(url);
  if(!Object.hasOwn(scopes,scope)||link.protocol!=='https:'||link.username||link.password||/[\s<>\\]/.test(url)) {
    throw new Error('調査先と確認範囲を見直してください '+url);
  }
  return '['+(i+1)+' '+scope+'・'+link.hostname.replace(/^www\./,'')+']('+url.replaceAll('(','%28').replaceAll(')','%29')+')';
}
export function pilotMarkdown({cases,categories},records) {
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
  const lines=['# 500件到達後の追加調査','',
    '2026年12月29日　[調査の評価と収集方針](after-500.md) ・ [機械可読データ](collection-pilot.json) ・ [出典の確認範囲](comparison.md)','',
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

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const records=JSON.parse(readInput(root,'docs/collection-pilot.json'));
  process.stdout.write(pilotMarkdown(loadArchive(root),records));
}
