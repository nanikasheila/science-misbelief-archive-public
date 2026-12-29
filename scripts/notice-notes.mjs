// Show what a previous editor checked without changing which alerts are open.
// Stored notes contain a digest of the bibliographic fields, not scraped text.
import {createHash} from 'node:crypto';
import {sourceKey} from './identity.mjs';
import {validDate} from './comparison.mjs';

const sorted=values=>[...new Set(values)].sort();
export const noteStates=['内容確認','旧版照合','書誌確認','参照相違','対象未特定'];

export function noteIndex(notes) {
  if(!Array.isArray(notes)) throw new Error('通知の点検記録には配列が必要です');
  const byKey=new Map();
  for(const item of notes) {
    if(!item||!validDate(item.checked)||!noteStates.includes(item.status)||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug??'')||!['source','paper'].includes(item.kind)||
      !Number.isSafeInteger(item.number)||item.number<1||
      !/^(?:pmid|pmcid|doi):\S+$/i.test(item.identifier??'')||
      !/^[\da-f]{64}$/.test(item.key??'')||byKey.has(item.key)||
      typeof item.finding!=='string'||!item.finding.trim()) {
      throw new Error('通知の点検記録の日付・対象・内容・重複を確認してください');
    }
    byKey.set(item.key,item);
  }
  return byKey;
}

export function checkNotice(article,row,kind,prior,asOf,complete) {
  const {slug,number}=row;
  const identifiers=Array.isArray(row.identifiers)?sorted(row.identifiers):[];
  const result={slug,kind,number,identifiers,key:null,previous:null};
  const paper=kind==='paper';
  const local=paper?article?.publications?.items.find(p=>p.number===number):
    article?.references.find(r=>r.number===number);
  if(!complete||!local||!Array.isArray(row.links)||!Array.isArray(row.types)) return result;
  const urls=paper?[local.url,local.noticeUrl].filter(Boolean):local.urls;
  if(!urls.some(url=>identifiers.includes(sourceKey(url)))) return result;
  // Different stages in a publication's history can refer to the same paper.
  // Compare the exact targets and direction, not just the DOI or PMID.
  const links=sorted(row.links.map(l=>JSON.stringify([
    l.type,l.relation,l.pmid??'',l.doi??'',l.reference??'',sorted(l.citedAs??[])
  ])));
  const fields=[slug,kind,number,paper?urls:sorted(urls),local.outcome,local.evidence,
    identifiers,sorted(row.types),links];
  result.key=createHash('sha256').update(JSON.stringify(fields)).digest('hex');
  const note=prior.get(result.key);
  if(note&&note.slug===slug&&note.kind===kind&&note.number===number&&
      identifiers.includes(note.identifier)&&note.checked<=asOf) {
    result.previous={checked:note.checked,status:note.status,finding:note.finding};
  }
  return result;
}
