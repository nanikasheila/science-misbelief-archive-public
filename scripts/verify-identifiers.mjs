// Cross-check bibliographic aliases from two complete monitor reports against
// PubMed. A shared DOI does not imply that two PubMed records are identical.
import {setTimeout as delay} from 'node:timers/promises';
import {header,tableRow,parseTable} from './identifier-table.mjs';
import {sourceIndex} from './identity.mjs';
import {publicationSources} from './publications.mjs';
import {pubmedSummary,readJSON} from './literature.mjs';

const sameSet=(a,b)=>a.size===b.size&&[...a].every(k=>b.has(k));
const refKey=ref=>ref.slug+'#'+ref.number;
function validate(cases,reports) {
  const expected=new Map([['source',sourceIndex(cases)]]);
  const papers=publicationSources(cases);
  if(papers.length) expected.set('paper',sourceIndex(papers));
  if(!Array.isArray(reports)||reports.length!==expected.size) throw new Error('出典と論文別の全件の照合結果を配列で指定してください');
  const works=new Map(),owners=new Map();
  for(const report of reports) {
    const kind=report?.referenceKind??'source',index=expected.get(kind);
    if(!index||!Array.isArray(report.matched)||report.errors?.length!==0||report.noMatch?.length!==0)
      throw new Error('未照合・通信エラーのない全件の monitor 結果が必要です');
    expected.delete(kind);
    const covered=new Set();
    for(const entry of report.matched) {
      if(!Array.isArray(entry?.identifiers)||!entry.identifiers.length||
        !entry.identifiers.every(k=>typeof k==='string'&&/^(pmid|pmcid|doi):/.test(k))||
        !Array.isArray(entry.references)||!entry.references.length) throw new Error('照合結果の形式が不正です');
      const ids=[...new Set(entry.identifiers)].sort();
      const refs=new Set();
      for(const id of ids) {
        for(const ref of index.get(id)??[]) {
          refs.add(refKey(ref));
          covered.add(id);
        }
      }
      if(!sameSet(refs,new Set(entry.references.map(refKey)))) throw new Error('現行の原稿と一致しない参照があります');
      const key=JSON.stringify(ids);
      works.set(key,ids);
      for(const id of ids) {
        if(!owners.has(id)) owners.set(id,new Set());
        owners.get(id).add(key);
      }
    }
    for(const id of index.keys()) if(/^(pmid|pmcid|doi):/.test(id)&&!covered.has(id))
      throw new Error('照合結果に現行の識別子がありません '+id);
  }
  return {works,owners};
}

function confirmed(record,pmid,ids) {
  if(record?.uid!==pmid||record.error||!Array.isArray(record.articleids)) return false;
  const keys=new Set();
  for(const {idtype,value} of record.articleids) {
    if(idtype==='pubmed') keys.add('pmid:'+value);
    if(idtype==='pmc') keys.add('pmcid:'+value);
    if(idtype==='doi') keys.add('doi:'+String(value).toLowerCase());
  }
  // Ignore extra fields, but never choose between multiple IDs of one type.
  return ids.every(k=>keys.has(k))&&new Set([...keys].map(k=>k.split(':')[0])).size===keys.size;
}

export async function verifyIdentifiers(cases,reports,current,{request=readJSON,pause=delay}={}) {
  const {works,owners}=validate(cases,reports);
  const deferred=[],ok=[],batches=[],errors=[];
  for(const ids of works.values()) {
    if(ids.length===1) continue;
    const row=tableRow(ids);
    if(!row||ids.some(k=>owners.get(k).size>1)) {
      deferred.push({ids,reason:'ambiguous-or-unsupported'});
      continue;
    }
    batches.push({ids,row,pmid:row.split('\t')[0]});
  }
  batches.sort((a,b)=>Number(a.pmid)-Number(b.pmid));
  for(let i=0;i<batches.length;i+=80) {
    if(i) await pause(400);
    const batch=batches.slice(i,i+80);
    const pmids=batch.map(r=>r.pmid);
    try {
      const {result}=await request(pubmedSummary+pmids.join(','));
      if(!Array.isArray(result?.uids)||!sameSet(new Set(pmids),new Set(result.uids)))
        throw new Error('PubMedの応答に過不足があります');
      for(const {pmid,ids,row} of batch) {
        if(!Array.isArray(result[pmid]?.articleids)||result[pmid]?.uid!==pmid||result[pmid].error)
          throw new Error('PubMedから書誌を取得できません '+pmid);
        if(confirmed(result[pmid],pmid,ids)) ok.push(row);
        else deferred.push({ids,reason:'not-confirmed-in-pubmed'});
      }
    } catch(e) {
      errors.push({pmids,message:String(e.message).slice(0,200)});
    }
  }
  const conflicts=reports.flatMap(r=>r.conflicts??[]);
  const report={counts:{proposed:ok.length,deferred:deferred.length,metadataConflicts:conflicts.length,
    requestErrors:errors.length},deferred,conflicts,errors};
  if(errors.length) return report;
  const tsv=[header,...ok].join('\n')+'\n';
  parseTable(tsv);
  const before=new Set([...new Set(current.values())].map(tableRow)),after=new Set(ok);
  return {...report,added:ok.filter(r=>!before.has(r)),removed:[...before].filter(r=>!after.has(r)),tsv};
}
