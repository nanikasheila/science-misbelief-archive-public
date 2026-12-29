// A citation is a lead for reading, not a statement of agreement. The index
// supplies identifiers, never fetchable addresses. Only selected DOIs are
// looked up in Crossref. The saved index contains work numbers only.
import {matchCandidates,sourceKey,uniq} from './identity.mjs';
import {citationId,citationRoot,crossrefRecord,readJSON} from './literature.mjs';

const workId=s=>typeof s==='string'&&/^omid:br\/[0-9]{1,32}$/.test(s);
const parse=s=>typeof s==='string'?uniq(s.toLowerCase().split(/\s+/)).sort():[];
const web=id=>id.startsWith('doi:')?'https://doi.org/'+id.slice(4):'https://europepmc.org/article/MED/'+id.slice(5);
const sourceRecord=ids=>({provider:'opencitations',urls:ids.map(web)});
const guide='引用は賛同や追試の証明ではありません。原報、引用した論文、訂正や撤回の有無を個別に確認してください。';

function selection(raw,{since,until,limit=10,offset='0',baseline},previous) {
  const seed=/^pmid:/i.test(raw)?raw.toLowerCase():sourceKey(raw);
  if(!citationId(seed)) throw new Error('単一の DOI または pmid:番号 を指定してください');
  if(!Number.isInteger(limit)||limit<1||limit>20||!/^(?:0|[1-9]\d{0,5})$/.test(offset))
    throw new Error('取得件数は1〜20件、offsetは0〜999999です');
  if([since,until].some(y=>y!==undefined&&!/^[1-9]\d{3}$/.test(y))||Number(since)>Number(until))
    throw new Error('対象年を西暦4桁で古い順に指定してください');
  if(baseline&&(previous?.provider!=='opencitations'||previous.seed!==seed||
    !Array.isArray(previous.index)||!previous.index.every(workId)))
    throw new Error('同じ起点の citations の出力を指定してください');
  return {seed,since:since?Number(since):null,until:until?Number(until):null,
    offset:Number(offset),limit,prior:baseline?new Set(previous.index):null};
}

function citedWorks(rows,seed) {
  if(!Array.isArray(rows)) throw new Error('OpenCitations の応答形式を確認できません');
  const origins=new Set([seed]),works=new Map();
  for(const row of rows) {
    const target=parse(row?.cited);
    const citing=parse(row?.citing);
    const work=citing.filter(workId);
    if(!target.includes(seed)||work.length!==1)
      throw new Error('OpenCitations で引用の向きと起点を照合できません');
    for(const key of target.filter(citationId)) origins.add(key);
    const id=work[0];
    if(!works.has(id)) works.set(id,{work:id,identifiers:[],year:null});
    const w=works.get(id);
    w.identifiers=uniq([...w.identifiers,...citing.filter(citationId)]).sort();
    const year=String(row.creation??'').match(/^([1-9]\d{3})(?:-\d\d){0,2}$/)?.[1];
    if(year&&(!w.year||Number(year)<w.year)) w.year=Number(year);
  }
  const sorted=[...works.values()].sort((a,b)=>b.year-a.year||a.work.localeCompare(b.work));
  return {origins:[...origins].sort(),sorted};
}

async function details(page,request) {
  const dois=uniq(page.flatMap(w=>w.identifiers.filter(k=>k.startsWith('doi:')).map(k=>k.slice(4))));
  const found=new Map(),errors=[];
  // One bounded lookup. A repository and a publisher can both have DOIs.
  // Unavailable records remain in the result with their identifiers.
  if(dois.length) {
    const lookup=new Set();
    for(const doi of dois) {
      if(lookup.size>=30||[...lookup,doi].join('').length>2200) break;
      lookup.add(doi);
    }
    try {
      const params=new URLSearchParams({filter:[...lookup].map(s=>'doi:'+s).join(','),
        rows:String(lookup.size),select:'DOI,title,author,published,abstract,update-to,updated-by,relation'});
      const data=await request('https://api.crossref.org/works?'+params);
      if(!Array.isArray(data?.message?.items)) throw new Error('invalid Crossref response');
      for(const row of data.message.items) {
        const r=crossrefRecord(row);
        if(lookup.has(r.doi)&&r.title) found.set('doi:'+r.doi,r);
      }
    } catch(e) {errors.push({provider:'crossref',message:e.message});}
  }
  const records=page.map(w=>{
    const matches=w.identifiers.map(id=>found.get(id)).filter(Boolean);
    const primary=matches[0];
    return {...sourceRecord(w.identifiers),...primary,work:w.work,citationYear:w.year,
      otherRecords:matches.slice(1)};
  });
  return {records,errors};
}

export async function citations(cases,raw,options={}, {request=readJSON,previous,table}={}) {
  const {seed,since,until,limit,offset,prior}=selection(raw,options,previous);
  const result={provider:'opencitations',guidance:guide,seed,since,until,limit,offset};
  let rows,graph;
  try {
    rows=await request(citationRoot+seed);
    graph=citedWorks(rows,seed);
  } catch(e) {
    return {...result,index:null,items:[],errors:[{provider:'opencitations',message:e.message}]};
  }
  const {origins,sorted}=graph;
  const index=sorted.map(w=>w.work);
  const available=new Set(index);
  const changes=prior?{added:index.filter(id=>!prior.has(id)),
    notReturned:[...prior].filter(id=>!available.has(id))}:null;
  const eligible=sorted.filter(w=>!prior?.has(w.work)&&
    ((!since&&!until)||(w.year!==null&&(!since||w.year>=since)&&(!until||w.year<=until))));
  const page=eligible.slice(offset,offset+limit);
  const {records,errors}=await details(page,request);
  const [origin,...items]=matchCandidates(cases,[sourceRecord(origins),...records],table);
  // Keep collect's one-based numbering within the results, excluding the seed.
  for(const entry of items) {
    entry.item--;
    entry.similarItems=entry.similarItems.filter(n=>n>1).map(n=>n-1);
  }
  return {...result,origin,index,changes,
    counts:{links:rows.length,works:index.length,unknownYear:sorted.filter(w=>!w.year).length,
      eligible:eligible.length,returned:items.length,withoutTitle:records.filter(r=>!r.title).length},
    nextOffset:offset+items.length<eligible.length?offset+items.length:null,items,errors};
}
