import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/archive.mjs';
import {identifierLinks,searchData} from '../scripts/discovery.mjs';
import finder from '../site/finder.js';
import X from '../site/compare.js';

test('identifier search accepts citation and resolver forms, retaining DOI punctuation',()=>{
  const cases=[
    ['doi:10.1000/j.7-1','DOI: 10.1000/J.7-1','https://dx.doi.org/10.1000/J.7-1?x=123',
      'https://api.crossref.org/works/10.1000/J.7-1','doi.org/10.1000/J.7-1'],
    ['doi:10.1002/1521-3951(200108)226:2<257::aid-pssb257>3.0.co;2-c',
      'https://doi.org/10.1002/1521-3951(200108)226:2%3C257::AID-PSSB257%3E3.0.CO;2-C'],
    ['pmid:123456','ＰＭＩＤ： １２３４５６','https://pubmed.ncbi.nlm.nih.gov/123456/#ref',
      'https://europepmc.org/article/MED/123456','https://www.ncbi.nlm.nih.gov/pubmed/123456'],
    ['pmcid:pmc654321','PMCID: PMC654321','PMC654321','https://pmc.ncbi.nlm.nih.gov/articles/PMC654321/',
      'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC654321','https://europepmc.org/article/PMC/PMC654321'],
    ['arxiv:2210.12345','arXiv:2210.12345v2','https://arxiv.org/pdf/2210.12345v2.pdf'],
    ['arxiv:hep-ex/9807003','arXiv:hep-ex/9807003v1','https://arxiv.org/abs/hep-ex/9807003/'],
    ['nct00000526','NCT00000526','https://clinicaltrials.gov/study/NCT00000526?rank=1']
  ];
  for(const [id,...forms] of cases) for(const form of [id,...forms]) assert.equal(finder.identifier(form),id,form);
  for(const raw of ['1984','https://doi.org@fake.invalid/10.1000/A','https://example.org/?pmid=123456',
    'https://doi.org/pmid:123456','https://pubmed.ncbi.nlm.nih.gov/123/foo','10.1234/abc%zz',
    'https://doi.org/10.1234/%20','PMID:0','PMC0','NCT0000052']) assert.equal(finder.identifier(raw),'',raw);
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
  const data=searchData(loadArchive(fileURLToPath(new URL('..',import.meta.url))).cases);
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
