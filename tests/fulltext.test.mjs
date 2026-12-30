import test from 'node:test';
import assert from 'node:assert/strict';
import {fulltext} from '../scripts/fulltext.mjs';
import {pmcLookup,readJSON} from '../scripts/literature.mjs';
import {parseTable,header} from '../scripts/identifier-table.mjs';
import {research} from '../scripts/research.mjs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const pm=id=>'https://europepmc.org/article/MED/'+id;
const ref=(number,scope='要旨',urls=[pm(number)])=>({number,scope,urls});
const article=(...references)=>({slug:'case-a',references});
const available=(id,other=id)=>({'requested-id':String(id),pmid:id,pmcid:'PMC'+other,
  versions:[{pmcid:'PMC'+other+'.1',current:true}]});
const absent=id=>({'requested-id':String(id),pmid:id,status:'error',errmsg:'Identifier not found in PMC'});
const future=(id,date)=>({...available(id),live:false,'release-date':date,
  versions:[{pmcid:'PMC'+id+'.1',current:false,live:false,'release-date':date}]});
const reply=records=>async()=>({status:'ok',records});
const table=parseTable(header+'\n1\t-\t10.1000/test\n');
const run=(records,previous)=>fulltext([article(...records.map(r=>ref(r.pmid)))],new Map(),{request:reply(records),previous});

test('fulltext groups abstract and bibliography references using local DOI aliases only',async()=>{
  const a=article(ref(1,'書誌のみ',['https://doi.org/10.1000/TEST']),ref(2),ref(3,'原著本文'),
    ref(4,'要旨',[pm(4),pm(5)]),ref(5,'要旨',['https://example.org/']));
  const b={slug:'case-b',references:[ref(3,'要旨',[pm(1)])]};
  const before=JSON.stringify([a,b]);
  const result=await fulltext([a,b],table,{request:async url=>{
    assert.equal(url,pmcLookup(['1','2']));
    return reply([absent(2),{...available(1,10),doi:'10.1000/Test'}])();
  }});
  assert.deepEqual(result.counts,{references:5,pmids:2,unmappedReferences:2,candidates:1,scheduled:0,notFound:1,check:0,failed:0});
  assert.equal(result.candidate[0].url,'https://pmc.ncbi.nlm.nih.gov/articles/PMC10/');
  assert.deepEqual(result.candidate[0].references.map(r=>r.number),[1,3]);
  assert.deepEqual(result.unmapped.map(r=>r.reason),['multiple-pmids','no-pmid']);
  assert.deepEqual(result.notFound,['2']);
  assert.equal(JSON.stringify([a,b]),before);
});
test('fulltext does not treat a release date or identifier alone as proof of access',async()=>{
  const first=await run([future(1,'2020-01-01'),future(2,'2028-02-29'),available(3),absent(4),available(5)]);
  assert.deepEqual(first.scheduled.map(r=>r.pmid),['1','2']);
  assert.ok(!first.scheduled.some(r=>r.url));
  const next=await run([available(1),future(2,'2028-03-01'),absent(3),available(4),available(5,6)],first);
  assert.deepEqual(next.candidate.map(r=>r.change),['scheduled-to-candidate','notFound-to-candidate']);
  assert.equal(next.scheduled[0].change,'changed');
  assert.deepEqual(next.check.map(r=>r.reason),['previously-linked','pmcid-changed']);
  assert.equal((await run([future(9,'2027-02-29')])).check.length,1);
  for(const previous of [{},null,{...first,errors:[{}]},{...first,notFound:['5']},{...first,candidate:[{pmid:'1',pmcid:'PMC1x'}]}])
    await assert.rejects(run([available(1)],previous),/fulltext/);
});
test('fulltext holds conflicting versions, shared PMCIDs and DOI mismatches for review',async()=>{
  const result=await run([available(2,4),available(3,4),{...available(5),live:false},
    {...available(6),versions:available(7).versions},{...available(8),versions:[]},
    {...available(9),versions:[...available(9).versions,{pmcid:'PMC9.2',current:true}]}]);
  assert.equal(result.counts.candidates,0);
  assert.equal(result.counts.check,5);
  assert.equal(result.counts.failed,1);
  assert.equal((await fulltext([article(ref(1))],table,{request:reply([{...available(1),doi:'10.1000/other'}])})).check[0].reason,'doi-mismatch');
  const mismatch=parseTable(header+'\n1\tPMC7\t10.1000/test\n');
  assert.equal((await fulltext([article(ref(1))],mismatch,{request:reply([available(1)])})).check[0].reason,'pmcid-mismatch');
});
test('fulltext reports missing and duplicate rows, bounds batches and stops on rate limits',async()=>{
  for(const responses of [[],[available(1),available(1)],[available(3)],[{...available(1),pmid:5}]]){
    const r=await fulltext([article(ref(1))],table,{request:reply(responses)});
    assert.equal(r.errors.length,1);
    assert.equal(r.counts.failed,1);
    assert.equal(r.notFound.length,0);
  }
  let calls=0;
  const a=article(...Array.from({length:170},(_,i)=>ref(i+1)));
  const r=await fulltext([a],table,{pause:async()=>{},request:async endpoint=>{
    calls++;
    const ids=new URL(endpoint).searchParams.get('ids').split(',');
    assert.equal(ids.length,80);
    if(calls===2) throw Object.assign(Error('retry later'),{status:429});
    return reply(ids.map(absent))();
  }});
  assert.equal(calls,2);
  assert.equal(r.counts.failed,90);
  assert.equal(r.notFound.length,80);
});
test('only literal batched PMID queries reach the ID converter, unknown slugs cause no request',async()=>{
  const offline={request:async()=>{throw Error('unexpected network call')}};
  const u=pmcLookup(['1','2']);
  for(const url of [u+'&format=xml',u+'#bad',u.replace('1,2','1%2C2'),pmcLookup(['PMC3','1']),
    pmcLookup(['-2']),pmcLookup(Array(81).fill('1')),pmcLookup(['2&next=https://example.org/'])])
    await assert.rejects(readJSON(url,offline),/endpoint/);
  assert.deepEqual(await readJSON(u,{request:async()=>Response.json({ok:true})}),{ok:true});
  await assert.rejects(research(root,'fulltext',['nonexistent--slug'],offline),/slug/);
  await assert.rejects(research(root,'fulltext',['--web'],offline),/オプション/);
});
