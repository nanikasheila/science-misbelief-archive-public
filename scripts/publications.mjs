// A paper and its notice belong to one row. A row is not an archive case or
// an additional numbered citation. Only a human editor records an outcome.
import {validDate,citations} from './comparison.mjs';

export const publicationTitle='論文別の確認記録（Publication Checks）';
const labels=new Map([
  ['撤回の書誌','撤回'],['撤回の告知','撤回'],['撤回の報告','撤回'],
  ['訂正の書誌','訂正'],['訂正の告知','訂正'],['訂正の報告','訂正']
]);
const pending='処理未確認';
function entryLink(text) {
  const m=text?.match(/^\[([^\[\]<>\n]+)\]\((https:\/\/[^\s<>"]+)\)$/);
  if(!m||!m[1].trim()) return null;
  try {
    const u=new URL(m[2]);
    if(u.username||u.password||u.protocol!=='https:') return null;
    return {text:m[1],url:m[2]};
  } catch {return null;}
}

export function parsePublications(meta,section,fail) {
  if(section===undefined) return null;
  const [line,blank,...rows]=section.split('\n');
  const head=line.match(/^(\d{4}-\d{2}-\d{2}) 全([1-9]\d*)編((?:\[[1-9]\d*\])+)$/);
  if(!head||!validDate(head[1])||head[1]>meta['最終確認日']||blank!==''||
      meta['検証状態']!=='出典確認済み'||Number(head[2])!==rows.length) {
    fail('論文別の確認記録の日付・出典・総数と空行を確認してください');
    return null;
  }
  const sources=citations(head[3]);
  if(new Set(sources).size!==sources.length) fail('論文別の確認記録の出典番号が重複しています');
  const seen=new Set();
  const items=[];
  rows.forEach((row,i)=>{
    const fields=row.split('｜');
    const [index,year,journal,work,result]=fields;
    const original=entryLink(work);
    const notice=entryLink(result);
    const number=i+1;
    if(index!=='- '+number||fields.length!==5||!original||!journal.trim()||
      /[\[\]<>]/.test(journal)||!/^[1-9]\d{3}$/.test(year)||year>head[1].slice(0,4)||
      (result!==pending&&!labels.has(notice?.text))) {
      fail('論文別の確認記録 '+number+' 番の年、誌名、リンク、処理の区分を確認してください');
      return;
    }
    const url=new URL(original.url);
    url.hash='';
    const key=/^(?:dx\.)?doi\.org$/i.test(url.hostname)?url.pathname.toLowerCase():url.href;
    if(seen.has(key)) fail('論文別の確認記録に原報の重複があります '+number);
    seen.add(key);
    items.push({number,year:Number(year),journal:journal.trim(),title:original.text,url:original.url,
      outcome:notice?labels.get(notice.text):pending,evidence:notice?.text??null,noticeUrl:notice?.url??null});
  });
  return {checked:head[1],sources,items};
}

// A separate identifier namespace keeps per-paper checks out of source counts.
export function publicationSources(cases) {
  return cases.filter(c=>c.publications).map(c=>({slug:c.slug,
    references:c.publications.items.map(p=>({number:p.number,scope:p.evidence,
      urls:[...new Set([p.url,p.noticeUrl].filter(Boolean))]}))}));
}
