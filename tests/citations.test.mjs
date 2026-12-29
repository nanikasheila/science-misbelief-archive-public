import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {research} from '../scripts/research.mjs';
import {citations} from '../scripts/citations.mjs';
import {readJSON,citationRoot} from '../scripts/literature.mjs';

const repo=fileURLToPath(new URL('..',import.meta.url));
const doi='10.1126/science.1126021',seed='doi:'+doi;
const link=(n,ids,creation='2021-01-09')=>({cited:'omid:br/01 pmid:16690860 '+seed,
  citing:'omid:br/'+n+' '+ids,creation});
const book=(DOI,title)=>({DOI,title:[title],published:{'date-parts':[[2019]]}});
const batch=items=>({message:{items}});
const fail=async()=>{throw new Error('unexpected network');};
const stored=object=>Readable.from([JSON.stringify(object)]);

test('citations groups work identifiers and cross-checks article and paper numbers',async()=>{
  const papers={items:[{number:1,title:'sample',url:'https://doi.org/10.1100/b',evidence:'要旨'}]};
  const cases=[{slug:'existing',title:'既存事例',aliases:[],meta:{検証状態:'出典確認済み'},
    references:[{number:1,urls:['https://pubmed.ncbi.nlm.nih.gov/16690860/'],description:'original'},
      {number:2,urls:['https://doi.org/10.1100/a'],description:'follow up'}],publications:papers}];
  const calls=[];
  const output=await citations(cases,doi.toUpperCase(),{}, {request:async url=>{
    calls.push(url);
    if(calls.length===1) return [link(2,'doi:10.1100/A','2023'),link(2,'pmid:35 doi:10.1100/b','2023'),
      link(3,'doi:10.1100/d','2020-02'),link(4,'pmid:8 openalex:W2','')];
    return batch([book('10.1100/d','Same title'),book('10.1100/e','not requested'),
      book('10.1100/A','Same title'),book('10.1100/b','Other record')]);
  }});
  assert.equal(calls.length,2);
  assert.equal(calls[0],citationRoot+seed);
  assert.equal(new URL(calls[1]).searchParams.get('filter'),'doi:10.1100/a,doi:10.1100/b,doi:10.1100/d');
  assert.equal(output.counts.links,4);
  assert.equal(output.counts.works,3);
  assert.equal(output.counts.unknownYear,1);
  assert.equal(output.counts.withoutTitle,1);
  assert.deepEqual(output.origin.checkExisting[0].sources,[1]);
  const [a,b,c]=output.items;
  assert.deepEqual(a.checkExisting[0].sources,[2]);
  assert.deepEqual(a.checkExisting[0].papers,[1]);
  assert.equal(a.record.otherRecords[0].title,'Other record');
  assert.equal(a.record.year,2019);
  assert.equal(a.record.citationYear,2023);
  assert.deepEqual(b.similarItems,[1]);
  assert.equal(b.item,2);
  assert.ok(!JSON.stringify(output).includes('not requested'));
  assert.deepEqual(c.identifiers,['pmid:8']);
});

test('year filter and pagination never truncate baseline; recheck fetches only new DOIs',async()=>{
  const rows=[link(2,'doi:10.1100/a','2023-02'),link(3,'pmid:90','2022'),link(4,'pmid:7','')];
  const initial=await citations([],doi,{since:'2022',until:'2023',limit:1},{request:async url=>
    url.startsWith(citationRoot)?rows:batch([])});
  assert.equal(initial.nextOffset,1);
  assert.deepEqual(initial.index,['omid:br/2','omid:br/3','omid:br/4']);
  assert.equal(initial.counts.eligible,2);
  assert.equal(initial.counts.withoutTitle,1);
  const page=await citations([],doi,{since:'2022',limit:1,offset:1},{request:async u=>
    u.startsWith(citationRoot)?[...rows].reverse():fail()});
  assert.equal(page.nextOffset,null);
  assert.equal(page.items[0].record.work,'omid:br/3');
  const calls=[];
  const request=async url=>{
    calls.push(url);
    if(calls.length===1) return [...rows.slice(0,2),link(7,'doi:10.1111/new')];
    return batch([book('10.1111/new','Recent citation')]);
  };
  const after=await research(repo,'citations',['--baseline','--limit=2','--offset=0',doi],
    {stream:stored({...initial,urls:['https://bad.invalid/']}),request});
  assert.deepEqual(after.changes,{added:['omid:br/7'],notReturned:['omid:br/4']});
  assert.equal(after.counts.returned,1);
  assert.equal(new URL(calls[1]).searchParams.get('filter'),'doi:10.1111/new');
  const repeat=await citations([],doi,{baseline:true},{previous:after,request:async url=>
    url.startsWith(citationRoot)?[...rows.slice(0,2),link(7,'doi:10.1111/new')]:fail()});
  assert.deepEqual(repeat.items,[]);
  assert.deepEqual(repeat.errors,[]);
});

test('unavailable metadata, wrong direction and a valid empty result remain distinguishable',async()=>{
  const a=await citations([],doi,{}, {request:async url=>{
    if(url.startsWith(citationRoot))return [link(4,'pmid:18 doi:10.1234/x')];
    throw new Error('HTTP 503');
  }});
  assert.equal(a.items.length,1);
  assert.equal(a.errors[0].provider,'crossref');
  assert.deepEqual(a.items[0].identifiers,['doi:10.1234/x','pmid:18']);
  for(const data of [{},[{}],[{...link(4,'doi:10.1111/new'),cited:'doi:10.1000/other'}]]) {
    const b=await citations([],doi,{}, {request:async()=>data});
    assert.equal(b.errors[0].provider,'opencitations');
    assert.equal(b.index,null);
    await assert.rejects(citations([],doi,{baseline:true},{previous:b,request:fail}),/同じ起点/);
  }
  const empty=await citations([],'PMID:16690860',{}, {request:async url=>{
    assert.equal(url,citationRoot+'pmid:16690860');
    return [];
  }});
  assert.deepEqual(empty.index,[]);
  assert.deepEqual(empty.errors,[]);
});

test('restrict citation lookups and reject malformed input before making a request',async()=>{
  let sent=0;
  const opts={request:async()=>{sent++;return [];}};
  for(const raw of ['pmid:0','pmid:2?foo','https://other.invalid/','10.1111/x/../z','10.1111/a%2fb',
    '10.1111/a__2|doi:10.2222/y','10.1111/x,doi:10.2222/y','10.1111/a#b']) {
    await assert.rejects(citations([],raw,{},opts));
  }
  for(const options of [{limit:21},{offset:'-1'},{until:'22'},{since:'2020',until:'1999'}])
    await assert.rejects(citations([],doi,options,opts));
  await assert.rejects(citations([],doi,{baseline:true},{...opts,previous:{provider:'opencitations',seed:'pmid:8',index:[]}}));
  for(const suffix of ['doi:10.5555/x/../a','doi:10.5555/a?x=y','pmid:3#jump','doi:10.5555/a%3Fb'])
    await assert.rejects(readJSON(citationRoot+suffix,opts),/endpoint/);
  assert.equal(sent,0);
  const valid=await readJSON(citationRoot+seed,{request:async (url,opt)=>{
    assert.equal(url.href,citationRoot+seed);
    assert.equal(opt.redirect,'error');
    return Response.json([]);
  }});
  assert.deepEqual(valid,[]);
});
