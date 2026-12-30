import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/archive.mjs';
import {identifierLinks,searchIdentifiers,searchData} from '../scripts/discovery.mjs';
import {matchCandidates} from '../scripts/identity.mjs';
import {header,parseTable,readTable} from '../scripts/identifier-table.mjs';
import {verifyIdentifiers} from '../scripts/verify-identifiers.mjs';
import {readJSON,pubmedSummary} from '../scripts/literature.mjs';
import finder from '../site/finder.js';
import X from '../site/compare.js';

test('identifier search accepts citation and resolver forms, retaining DOI punctuation',()=>{
  const cases=[
    ['doi:10.1000/j.7-1','DOI: 10.1000/J.7-1','https://dx.doi.org/10.1000/J.7-1?x=123',
      'https://api.crossref.org/works/10.1000/J.7-1','doi.org/10.1000/J.7-1'],
    ['doi:10.1002/1521-3951(200108)226:2<257::aid-pssb257>3.0.co;2-c',
      'https://doi.org/10.1002/1521-3951(200108)226:2%3C257::AID-PSSB257%3E3.0.CO;2-C'],
    ['doi:10.1038/423688a','https://www.nature.com/articles/423688a.pdf','https://www.nature.com/articles/423688a'],
    ['doi:10.1038/ncomms2783','https://www.nature.com/articles/ncomms2783','https://www.nature.com/articles/ncomms2783.pdf'],
    ['doi:10.1038/hdy.1955.36','https://www.nature.com/articles/hdy195536','https://www.nature.com/articles/hdy195536.pdf'],
    ['doi:10.1057/s41599-026-09364-5','https://www.nature.com/articles/s41599-026-09364-5.pdf',
      'https://www.nature.com/articles/s41599-026-09364-5','https://doi.org/10.1057/s41599-026-09364-5'],
    ['doi:10.1371/journal.pone.0201424','https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0201424'],
    ['pmid:123456','ＰＭＩＤ： １２３４５６','https://pubmed.ncbi.nlm.nih.gov/123456/#ref',
      'https://europepmc.org/article/MED/123456','https://www.ncbi.nlm.nih.gov/pubmed/123456'],
    ['pmcid:pmc654321','PMCID: PMC654321','PMC654321','https://pmc.ncbi.nlm.nih.gov/articles/PMC654321/',
      'PMCID: PMC654321.1','PMC654321.12','https://pmc.ncbi.nlm.nih.gov/articles/PMC654321.2/',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC654321.1/pdf/a.pdf',
      'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC654321','https://europepmc.org/article/PMC/PMC654321',
      'https://europepmc.org/articles/PMC654321?pdf=render','https://pmc.ncbi.nlm.nih.gov/articles/PMC654321/pdf/a.pdf'],
    ['arxiv:2210.12345','arXiv:2210.12345v2','https://arxiv.org/pdf/2210.12345v2.pdf'],
    ['arxiv:hep-ex/9807003','arXiv:hep-ex/9807003v1','https://arxiv.org/abs/hep-ex/9807003/'],
    ['nct00000526','NCT00000526','https://clinicaltrials.gov/study/NCT00000526?rank=1']
  ];
  for(const [id,...forms] of cases) for(const form of [id,...forms]) assert.equal(finder.identifier(form),id,form);
  for(const raw of ['1984','https://doi.org@fake.invalid/10.1000/A','https://example.org/?pmid=123456',
    'https://doi.org/pmid:123456','https://pubmed.ncbi.nlm.nih.gov/123/foo','10.1234/abc%zz',
    'https://doi.org/10.1234/%20','PMID:0','PMC0','PMC653.0','PMC653.02','PMC653.1.2','PMC653.foo',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC654321.1/extra','https://pmc.ncbi.nlm.nih.gov/articles/PMC654321.0/',
    'NCT0000052','https://europepmc.org/articles/PMC654321/bin/figure.jpg',
    'https://www.nature.com/articles/423688a.pdf/other','https://www.nature.com:1234/articles/423688a',
    'https://journals.plos.org/plosone/article?id=10.1371/a&id=10.1371/b']) assert.equal(finder.identifier(raw),'',raw);
});

test('report URLs keep case and meaningful parameters, and never become arbitrary share links',()=>{
  const report='https://example.org/A.pdf?part=1&y=2019';
  const paper='https://europepmc.org/articles/PMC654321?pdf=render';
  const item={title:'衛星',aliases:[],text:'調査',meta:'宇宙',
    ...searchIdentifiers({references:[{number:1,urls:[report,report+'#a'],description:'Agency'},
      {number:2,urls:[paper],description:'Journal'}]})};
  const find=finder.prepare({a:item});
  const copied='https://example.org/A.pdf?y=2019&utm_source=test&part=1#page=4';
  assert.equal(find.shareable(copied),report);
  assert.equal(find.shareable(paper+' 宇宙'),'pmcid:pmc654321 宇宙');
  assert.deepEqual(find(copied+' 宇宙')[0].anchors,['source-1']);
  assert.equal(find(copied)[0].urlMatch,true);
  assert.deepEqual(find(copied+' '+paper)[0].anchors,['source-1','source-2']);
  for(const q of [report.replace('A','a'),report.replace('part=1','part=2'),report+'&secret=data',
    report.replace('example','user@example'),report.replace('example','unknown'),paper+' https://unknown.org/']) {
    assert.deepEqual(find(q),[],q);
    assert.equal(find.shareable(q),'',q);
  }
});

test('pasting any cited source, publication or notice URL finds its local anchor and the same results when shared',()=>{
  const root=fileURLToPath(new URL('..',import.meta.url));
  const {cases}=loadArchive(root);
  const data=searchData(cases,readTable(root));
  const find=finder.prepare(data);
  for(const c of cases) {
    function verify(link,target) {
      const matches=find(link);
      assert.ok(matches.find(r=>r.slug===c.slug)?.anchors.includes(target),c.slug+' '+target+' '+link);
      const query=find.shareable(link);
      assert.ok(query,link);
      if(query!==link) assert.deepEqual(find(query),matches,link);
    }
    for(const r of c.references) for(const link of r.urls) verify(link,'source-'+r.number);
    for(const p of c.publications?.items??[]) {
      verify(p.url,'paper-'+p.number);
      if(p.noticeUrl) verify(p.noticeUrl,'paper-'+p.number);
    }
  }
});

test('trial numbers and WHO registry links locate the same citations without fuzzy number matching',()=>{
  const irct='IRCT20251007067537N1',isrctn='ISRCTN10480033';
  const root='https://trialsearch.who.int/Trial2.aspx?TrialID=';
  const identifiers=identifierLinks({references:[
    {number:1,description:'IRCT 20251007067537N1',urls:['https://en.irct.ir/trial/86685']},
    {number:2,description:'記録',urls:[root+irct]},
    {number:3,description:isrctn,urls:[root+isrctn]},
    {number:4,description:'KCT0003002',urls:[]}
  ]});
  const find=finder.prepare({example:{title:'試験',text:irct,aliases:[],meta:'',identifiers}});
  for(const query of [irct.toLowerCase(),root+irct,irct,'IRCT： 20251007067537N1'])
    assert.deepEqual(find(query)[0]?.anchors,['source-1','source-2'],query);
  for(const query of [isrctn,root+isrctn,'https://www.isrctn.com/'+isrctn,'ISRCTN 10480033'])
    assert.deepEqual(find(query)[0]?.anchors,['source-3'],query);
  for(const query of ['KCT：0003002',root+'KCT0003002','KCT 0003002'])
    assert.deepEqual(find(query)[0]?.anchors,['source-4'],query);
  for(const query of [irct+'0',irct.slice(0,-2),'KCT00030020',root+irct+'&TrialID='+isrctn,root.replace('int','int.example')+irct])
    assert.deepEqual(find(query),[],query);
});

test('one notice can target a source and multiple papers, without counting the same source twice',()=>{
  const noticeUrl='https://doi.org/10.1234/r-1';
  const identifiers=identifierLinks({
    references:[{number:1,description:'（PMID: 123456）doi:10.1234/r-1. ',
      urls:['https://pubmed.ncbi.nlm.nih.gov/123456/',noticeUrl]},
      {number:2,description:'試験 NCT00000526、arXiv:2210.12345v2',urls:[]}],
    publications:{items:[{number:1,url:'https://doi.org/10.1234/original',noticeUrl},
      {number:2,url:'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC654321/',noticeUrl}]}
  });
  const all=['source-1','paper-1','paper-2'];
  assert.deepEqual(identifiers,{'pmid:123456':['source-1'],'doi:10.1234/r-1':all,
    'arxiv:2210.12345':['source-2'],nct00000526:['source-2'],'doi:10.1234/original':['paper-1'],
    'pmcid:pmc654321':['paper-2']});
  assert.deepEqual(identifierLinks({references:[{number:7,urls:[],
    description:'（10.1000/test(123)）. 〈10.1002/1521-3951(200108)226:2<257::AID-PSSB257>3.0.CO;2-C〉'}]}),
    {'doi:10.1000/test(123)':['source-7'],'doi:10.1002/1521-3951(200108)226:2<257::aid-pssb257>3.0.co;2-c':['source-7']});
  const item={title:'サリドマイド',aliases:[],meta:'薬害 1984',text:'10.1234/r-1 PMID:123456',identifiers};
  const find=finder.prepare({example:item});
  for(const query of ['DOI: 10.1234/R-1','10.1234/r-1 PMID 123456',noticeUrl+' 薬害','10.1234/r-1 10.1234/r-1'])
    assert.deepEqual(find(query)[0]?.anchors,all,query);
  assert.deepEqual(find('10.1234/r-1 サリドマイト')[0].hints,['サリドマイド']);
  for(const query of ['2210.12345v1','arXiv 2210.12345','NCT00000526'])
    assert.deepEqual(find(query)[0]?.anchors,['source-2']);
  assert.deepEqual(find('123456')[0]?.anchors,['source-1']);
  assert.equal(find('1984')[0]?.slug,'example');
  for(const query of ['10.1234/r1','10.1234/r','PMID:12345','pmid:123-456','10.1234/r-1 惑星','PMC123456'])
    assert.deepEqual(find(query),[],query);
  const compact=X.searchIndex([{slug:'example',...item,focus:'薬害',identifiers:Object.keys(identifiers)}]);
  assert.equal(finder.prepare(compact)('10.1234/r-1 薬害')[0].slug,'example');
});

test('every indexed identifier round-trips through search including identifiers shared by cases',()=>{
  const root=fileURLToPath(new URL('..',import.meta.url));
  const data=searchData(loadArchive(root).cases,readTable(root));
  const find=finder.prepare(data),expected=new Map();
  for(const [slug,{identifiers}] of Object.entries(data)) {
    for(const [id,anchors] of Object.entries(identifiers)) {
      if(!expected.has(id)) expected.set(id,[]);
      expected.get(id).push({slug,anchors});
    }
  }
  for(const [id,targets] of expected) {
    assert.equal(finder.identifier(id),id);
    assert.deepEqual(find(id).map(({slug,anchors})=>({slug,anchors})),targets,id);
  }
});

const tableText=header+'\n123456\tPMC98765\t10.1234/test-1\n123457\t-\t10.1234//paper\n';
const article={slug:'alpha',title:'テスト用文献',aliases:[],meta:{検証状態:'出典確認済み'},
  references:[{number:1,description:'Original',urls:['https://pubmed.ncbi.nlm.nih.gov/123456/']}],
  publications:{items:[{title:'Something else',number:2,url:'https://doi.org/10.1234//paper'}]}};
test('the public alias table is restricted to distinct IDs, never URLs or free text',()=>{
  const table=parseTable(tableText);
  assert.equal(table.size,5);
  assert.deepEqual(table.get('pmid:123456'),['pmid:123456','pmcid:PMC98765','doi:10.1234/test-1']);
  assert.equal(table.has('doi:10.1234/paper'),false);
  for(const row of ['123458\t-\t-', '123458\tPMC12345\t10.2000/../file','0\tPMC123\t-',
    '123457\tPMC12345\t-', '123459\tPMC98765\t-', '123459\t-\t10.1234/test-1',
    '123459\t-\t10.1000/x<script>', '123459\t-\thttps://doi.org/10.1000/x','123459\tPMC789\t-\textra'])
    assert.throws(()=>parseTable(tableText+row+'\n'),/対応表/);
});

test('only URL-backed aliases enter the index and duplicate checks retain source and paper numbers',()=>{
  const table=parseTable(tableText);
  const via=new Set();
  const ids=identifierLinks(article,table,via);
  assert.deepEqual(ids['doi:10.1234/test-1'],['source-1']);
  assert.deepEqual(ids['pmid:123457'],['paper-2']);
  const find=finder.prepare({test:{title:'Title',aliases:[],meta:'',text:'',identifiers:ids,indirect:[...via]}});
  assert.equal(find('PMID:123457')[0]?.indirect,true);
  assert.equal(find('10.1234//paper')[0]?.indirect,undefined);
  const mention={references:[{number:9,description:'PMID:123456',urls:[]}]};
  assert.deepEqual(identifierLinks(mention,table),{'pmid:123456':['source-9']});
  const hits=matchCandidates([article],[{doi:'10.1234/test-1'},{pmcid:'PMC98765'},{pmid:'123457'}],table);
  assert.deepEqual(hits[0].checkExisting[0].sources,[1]);
  assert.deepEqual(hits[1].similarItems,[1]);
  assert.deepEqual(hits[2].checkExisting[0].papers,[2]);
  assert.deepEqual(hits[0].identifiers,['doi:10.1234/test-1']);
  assert.deepEqual(matchCandidates([article],[{pmid:'123457'}])[0].checkExisting,[]);
});

const report=(ids,number=1)=>({errors:[],noMatch:[],...(number===2?{referenceKind:'paper'}:{}),
  matched:[{identifiers:ids,references:[{slug:'alpha',number}]}]});
const reports=[report(['pmid:123456','pmcid:PMC98765','doi:10.1234/test-1']),
  report(['pmid:123457','doi:10.1234//paper'],2)];
const fixture=async url=>{
  assert.ok(url.startsWith(pubmedSummary));
  const uids=url.slice(pubmedSummary.length).split(',');
  const result={uids};
  for(const uid of uids) result[uid]={uid,articleids:[{idtype:'pubmed',value:uid},
    {idtype:'pmc',value:'PMC98765'},{idtype:'doi',value:uid==='123456'?'10.1234/Test-1':'10.1234//paper'}]};
  return {result};
};

test('update proposals require complete current reports and agreement in PubMed',async()=>{
  const run=(input,request=fixture)=>verifyIdentifiers([article],input,parseTable(tableText),{request});
  const ok=await run(reports);
  assert.equal(ok.tsv,tableText);
  assert.deepEqual(ok.removed,[]);
  assert.deepEqual(ok.added,[]);
  const multiple=await run([reports[0],report(['pmid:1','pmid:123457','doi:10.1234//paper'],2)]);
  assert.equal(multiple.deferred[0].reason,'ambiguous-or-unsupported');
  assert.equal(multiple.removed.length,1);
  const conflict=await run([reports[0],report(['pmid:123456','doi:10.1234//paper'],2)]);
  assert.equal(conflict.deferred.length,2);
  const missing=await run(reports,async url=>{
    const data=await fixture(url);
    data.result['123456'].articleids.pop();
    return data;
  });
  assert.equal(missing.deferred[0].reason,'not-confirmed-in-pubmed');
  const partial=await run(reports,async()=>({result:{uids:[]}}));
  assert.equal(partial.counts.requestErrors,1);
  assert.equal(partial.tsv,undefined);
  await assert.rejects(run([reports[0]]),/全件/);
  await assert.rejects(run([{...reports[0],errors:[{}]},reports[1]]),/通信エラー/);
  await assert.rejects(run([report(['pmid:999999']),reports[1]]),/参照/);
  await assert.rejects(run([{...reports[0],matched:[]},reports[1]]),/現行/);
});

test('PubMed summary requests are restricted to bounded numeric ID lists',async()=>{
  const request=async()=>new Response('{"ok":true}');
  assert.deepEqual(await readJSON(pubmedSummary+'123,456',{request}),{ok:true});
  for(const ids of ['123&other=1','001','12#34','10.1000/x','abc','1,'.repeat(80)+'1'])
    await assert.rejects(readJSON(pubmedSummary+ids,{request}),/endpoint/);
});
