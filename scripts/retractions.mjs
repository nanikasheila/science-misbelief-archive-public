// Compare a local Crossref / Retraction Watch export to the current archive.
// Never infer a paper's status from a missing (or matching) database row.
import {createInterface} from 'node:readline';
import {cleanDoi,sourceKey} from './identity.mjs';
import {validDate} from './comparison.mjs';

const required=['Record ID','Title','RetractionNature','OriginalPaperDate','RetractionDate',
  'OriginalPaperDOI','OriginalPaperPubMedID','RetractionDOI','RetractionPubMedID'];
const nature=new Map([['Retraction','撤回'],['Correction','訂正'],['Expression of concern','懸念表明']]);

// The export contains quoted commas, doubled quotes, line breaks and a
// trailing unnamed column. Retain only one record at a time.
async function* records(input) {
  let row=[],field='',quoted=false,afterQuote=false,length=0,header;
  const lines=createInterface({input,crlfDelay:Infinity});
  for await (let line of lines) {
    if(!header) line=line.replace(/^\uFEFF/,'');
    if(!quoted&&!line) continue;
    length+=line.length+1;
    if(length>1024*1024) throw new Error('CSVの1レコードが長すぎます');
    for(let i=0;i<line.length;i++) {
      const c=line[i];
      if(quoted) {
        if(c!=='"') field+=c;
        else if(line[i+1]==='"') {field+='"';i++;}
        else {quoted=false;afterQuote=true;}
      } else if(c===',') {
        row.push(field);field='';afterQuote=false;
      } else if(afterQuote||c==='"'&&field) throw new Error('CSVの引用符を確認してください');
      else if(c==='"') quoted=true;
      else field+=c;
    }
    if(quoted) {field+='\n';continue;}
    row.push(field);
    if(!header) {
      if(!required.every(name=>row.includes(name)&&row.indexOf(name)===row.lastIndexOf(name)))
        throw new Error('Retraction WatchのCSV見出しを確認してください');
      header=row;
    } else {
      if(row.length!==header.length) throw new Error('CSVの列数が見出しと一致しません');
      yield Object.fromEntries(required.map(name=>[name,row[header.indexOf(name)].trim()]));
    }
    row=[];field='';afterQuote=false;length=0;
  }
  if(quoted||!header) throw new Error('CSVが空か途中で終わっています');
}

const bibliographic=id=>typeof id==='string'&&(/^(?:pmid:[1-9]\d{0,9}|pmcid:PMC[1-9]\d{0,9})$/.test(id)||
  id.startsWith('doi:')&&Boolean(cleanDoi(id.slice(4))));
function csvDate(raw) {
  const parts=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: \d{1,2}:\d{2}(?::\d{2})?)?$/);
  if(!parts) return null;
  const iso=[parts[3],parts[1].padStart(2,'0'),parts[2].padStart(2,'0')].join('-');
  return validDate(iso)?iso:null;
}
function keys(row,prefix) {
  const doi=cleanDoi(row[prefix+'DOI']);
  const pmid='pmid:'+row[prefix+'PubMedID'];
  return [doi?'doi:'+doi:'',pmid].filter(bibliographic);
}

// An alias is usable only at the exact local source or paper that still
// contains one of the identifiers returned by monitor. Keep both roles of
// every paper separate, including notices shared by several papers.
function indexSources(cases,reports) {
  const index=new Map(),locations=new Map();
  const address=r=>[r.slug,r.kind,r.number].join(':');
  function register(id,ref) {
    if(!index.has(id)) index.set(id,new Set());
    index.get(id).add(ref);
  }
  function add(ref,urls) {
    const ids=urls.filter(Boolean).map(sourceKey).filter(bibliographic);
    const key=address(ref);
    if(!locations.has(key)) locations.set(key,[]);
    locations.get(key).push({ref,ids});
    for(const id of ids) register(id,ref);
  }
  for(const {slug,references,publications} of cases) {
    for(const {number,urls} of references) add({slug,kind:'source',number},urls);
    for(const {number,url,noticeUrl,outcome} of publications?.items??[]) {
      add({slug,kind:'paper',number,role:'original',outcome},[url]);
      if(noticeUrl) add({slug,kind:'paper',number,role:'notice',outcome},[noticeUrl]);
    }
  }
  let stale=0;
  for(const report of reports) {
    if(!Array.isArray(report?.matched)||![undefined,'paper'].includes(report.referenceKind))
      throw new Error('monitor または monitor --papers のJSONが必要です');
    const kind=report.referenceKind??'source';
    for(const entry of report.matched) {
      const {references,identifiers:ids}=entry??{};
      if(!Array.isArray(references)||!Array.isArray(ids)||!ids.length||!ids.every(bibliographic))
        throw new Error('monitorの照合済み識別子を確認してください');
      for(const r of references) {
        if(typeof r?.slug!=='string'||!Number.isSafeInteger(r.number)) throw new Error('monitorの参照元が不正です');
        const here=locations.get(address({...r,kind}))??[];
        const valid=here.filter(item=>item.ids.some(id=>ids.includes(id)));
        if(!valid.length) stale++;
        for(const {ref} of valid) for(const id of ids) register(id,ref);
      }
    }
  }
  const papers=new Map();
  for(const [key,items] of locations) {
    const paper=items.find(it=>it.ref.role==='original');
    if(paper) papers.set(key,{...paper.ref,identifiable:paper.ids.some(id=>!id.startsWith('pmcid:'))});
  }
  for(const [id,refs] of index) {
    if(id.startsWith('pmcid:')) continue;
    for(const r of refs) if(r.role==='original') papers.get(address(r)).identifiable=true;
  }
  return {index,stale,papers};
}

export async function retractions(cases,input,reports=[]) {
  const {index,stale,papers}=indexSources(cases,reports);
  const lookup=ids=>[...new Set(ids.flatMap(id=>[...(index.get(id)??[])]))];
  const matches=[],seen=new Set();
  const counts={records:0,matched:0,articles:0,checks:0,review:0,staleReferences:stale,papers:papers.size};
  const articles=new Set();
  for await(const row of records(input)) {
    counts.records++;
    const id=row['Record ID'],type=row.RetractionNature;
    if(!/^[1-9]\d*$/.test(id)||seen.has(id)||!type) throw new Error('CSVのRecord IDの欠落・重複、通知種別を確認してください');
    seen.add(id);
    const original=keys(row,'OriginalPaper'),notice=keys(row,'Retraction');
    const before=lookup(original),after=lookup(notice);
    const slugs=new Set([...before,...after].map(r=>r.slug));
    if(!slugs.size) continue;
    const publicationDate=csvDate(row.OriginalPaperDate),noticeDate=csvDate(row.RetractionDate);
    const checks=[];
    for(const slug of slugs) {
      articles.add(slug);
      const local=list=>list.filter(r=>r.slug===slug).map(({slug,...rest})=>rest);
      const targets=local(before),notices=local(after),reasons=[];
      if(!targets.length) reasons.push('原報の識別子を記事内で照合できない');
      if(!notices.length) reasons.push('通知の識別子を記事内で照合できない');
      if(!nature.has(type)) reasons.push('復活・その他の通知');
      if(original.some(key=>notice.includes(key))) reasons.push('原報と通知に共通の識別子');
      if(!publicationDate||!noticeDate) reasons.push('日付の欠落・形式を確認');
      else if(noticeDate<=publicationDate) reasons.push('通知日が原報の日付と同日かそれ以前');
      for(const r of targets.filter(r=>r.role==='original')) {
        papers.delete([slug,'paper',r.number].join(':'));
        if(!notices.some(n=>n.role==='notice'&&n.number===r.number))
          reasons.push('論文'+r.number+'の通知欄と未照合');
        else if(r.outcome!==nature.get(type)) reasons.push('論文'+r.number+'の記録と通知種別が異なる');
      }
      // A notice can address multiple works. Do not assume it covers all
      // papers that share it or that earlier notices have been superseded.
      if(notices.some(n=>n.role==='notice')&&!targets.some(r=>r.role==='original'))
        reasons.push('通知の対象と論文一覧の対応を確認');
      const review=Boolean(reasons.length);
      counts.checks++;
      if(review) counts.review++;
      checks.push({slug,targets,notices,review,reasons});
    }
    matches.push({id,type,publicationDate,noticeDate,title:row.Title,original,notice,checks});
  }
  if(!counts.records) throw new Error('CSVにレコードがありません');
  counts.matched=matches.length;
  counts.articles=articles.size;
  counts.matchedPapers=counts.papers-papers.size;
  const unmatchedPapers=[...papers.values()];
  counts.withoutIdentifier=unmatchedPapers.filter(p=>!p.identifiable).length;
  matches.sort((a,b)=>Number(b.checks.some(c=>c.review))-Number(a.checks.some(c=>c.review)));
  return {counts,matches,unmatchedPapers,guidance:'識別子の一致を示します。通知の時期、対象、編集部の判断を原文で確認してください。未照合の論文にも通知がある可能性があります。'};
}
