import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {retractions} from '../scripts/retractions.mjs';
import {research} from '../scripts/research.mjs';

const header='\uFEFFRecord ID,Title,OriginalPaperDOI,OriginalPaperPubMedID,RetractionDOI,RetractionPubMedID,RetractionDate,OriginalPaperDate,RetractionNature,';
const sample='1,"Title, ""a""\r\npart two",10.1234/AB,0,https://doi.org/10.1234/r,0,8/6/2024 0:00,12/25/2022 0:00,Retraction,';
const csv=(...rows)=>Readable.from([header,...rows].join('\r\n'));
const doi=id=>'https://doi.org/10.1234/'+id;
const source=(number,url)=>({number,urls:[url]});
const paper=(number,id)=>({number,url:doi(id),noticeUrl:doi('r'),outcome:'撤回'});
const article={slug:'a',references:[source(1,doi('ab')),source(2,doi('r'))]};
const alias=(id,number=1)=>({matched:[{identifiers:[id,'doi:10.1234/ab'],references:[{slug:'a',number}]}]});

test('local CSV handles the export header, escaped quotes, CRLF, embedded newlines and chunk boundaries',async()=>{
  const data=Buffer.from(header+'\r\n'+sample.replace('Title','表題'));
  const input=Readable.from([...data].map(byte=>Buffer.from([byte])));
  const result=await retractions([article],input);
  assert.equal(result.matches[0].title,'表題, "a"\npart two');
  assert.equal(result.matches[0].noticeDate,'2024-08-06');
  assert.equal(result.matches[0].publicationDate,'2022-12-25');
  assert.equal(result.counts.review,0);
});

test('check originals and notices in the same article, not across unrelated articles',async()=>{
  const cases=[{slug:'a',references:[article.references[0]]},{slug:'b',references:[article.references[1]]}];
  const {counts,matches}=await retractions(cases,csv(sample,sample.replace(/^1/,'2').replace('10.1234/AB','unavailable')));
  assert.equal(counts.matched,2);
  assert.equal(counts.checks,3);
  assert.equal(counts.review,3);
  assert.deepEqual(matches[0].checks.map(x=>[x.slug,x.targets.length,x.notices.length]),[['a',1,0],['b',0,1]]);
  assert.deepEqual(matches[1].original,[]);
});

test('shared notices are checked once per original and only the same paper number can establish a pair',async()=>{
  const a={...article,publications:{items:[paper(1,'ab'),paper(2,'cd'),{number:3,url:'https://example.org/'}]}};
  const second=sample.replace(/^1/,'2').replace('10.1234/AB','10.1234/cd');
  const result=await retractions([a],csv(sample,second));
  assert.equal(result.counts.review,0);
  assert.equal(result.counts.papers,3);
  assert.equal(result.counts.matchedPapers,2);
  assert.equal(result.counts.withoutIdentifier,1);
  assert.equal(result.unmatchedPapers[0].number,3);
  a.publications.items[0].noticeUrl=doi('x');
  const changed=await retractions([a],csv(sample,second));
  assert.equal(changed.counts.review,1);
  assert.match(changed.matches[0].checks[0].reasons.join(),/論文1/);
});

test('monitor aliases must still match a URL in that article, namespace and source number',async()=>{
  const a={slug:'a',references:[source(1,'https://pmc.ncbi.nlm.nih.gov/articles/PMC4/')],
    publications:{items:[paper(1,'unrelated')]}};
  const saved=alias('pmcid:PMC4');
  for(const report of [alias('pmid:4'),alias('pmcid:PMC4',2),{...saved,referenceKind:'paper'}]) {
    const wrong=await retractions([a],csv(sample),[report]);
    assert.equal(wrong.counts.staleReferences,1);
    assert.equal(wrong.counts.matchedPapers,0);
    assert.deepEqual(wrong.matches[0].checks[0].targets,[]);
  }
  const good=await retractions([a],csv(sample),[saved]);
  assert.deepEqual(good.matches[0].checks[0].targets,[{kind:'source',number:1}]);
  assert.equal(good.counts.staleReferences,0);
  await assert.rejects(retractions([a],csv(sample),[{pages:[]}]),/monitor/);
});

test('same DOI, unusual dates, reinstatements and different notice types stay open for review',async()=>{
  const rows=[sample.replace('1234/r','1234/ab'),sample.replace('8/6/2024','12/25/2022'),
    sample.replace('8/6/2024','2/30/2024'),sample.replace('Retraction','Reinstatement'),
    sample.replace('Retraction','Correction')].map((s,i)=>s.replace(/^1/,String(i+2)));
  const a={...article,publications:{items:[paper(1,'ab')]}};
  const result=await retractions([a],csv(sample,...rows));
  assert.equal(result.counts.review,5);
  assert.equal(result.counts.matchedPapers,1);
  assert.equal(result.matches.at(-1).id,'1');
  assert.equal(result.matches.find(r=>r.id==='4').noticeDate,null);
  assert.equal(a.publications.items[0].outcome,'撤回');
});

test('fail closed on truncated CSV, duplicate record IDs, invalid headings and ambiguous quotes',async()=>{
  for(const input of [csv(sample,sample),csv('1,"incomplete'),csv(sample.slice(0,-1)),csv(sample.replace('",10','"x,10')),
    csv(),Readable.from(['<html>blocked</html>']),Readable.from([header+'Title'])]) {
    await assert.rejects(retractions([],input),/CSV/);
  }
});

test('retractions CLI uses a local file and optional monitor JSON without network access',async t=>{
  const root=fileURLToPath(new URL('..',import.meta.url));
  const dir=mkdtempSync(join(tmpdir(),'archive-rw-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'retraction_watch.csv');
  writeFileSync(path,header+'\n'+sample.replace('10.1234/AB','10.5360/membrane.35.160'));
  const result=await research(root,'retractions',[path,'--stdin'],{
    stream:Readable.from(['[{"matched":[]}]']),request:()=>assert.fail('network')});
  assert.equal(result.counts.matched,1);
  assert.equal(result.matches[0].checks[0].slug,'aist-scale-bars');
  await assert.rejects(research(root,'retractions',[]),/CSV/);
  await assert.rejects(research(root,'retractions',[dir]),/CSV/);
});
