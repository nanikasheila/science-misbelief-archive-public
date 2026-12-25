import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {cleanDoi,sourceKey,recordKeys,matchCandidates} from '../scripts/identity.mjs';
import {readJSON,collectOnline,monitor,crossrefRecord,europeRecord} from '../scripts/literature.mjs';
import {monitorReports,reportURL} from '../scripts/check-reports.mjs';
import {reviewQueue} from '../scripts/review.mjs';
import {research} from '../scripts/research.mjs';
const repo=fileURLToPath(new URL('..',import.meta.url));

function article(slug,urls,status='出典確認済み') {
  return {slug,title:'試験用資料'+slug,aliases:['共通の別名'],comparison:{topic:'分析の選択',types:['未決着']},
    meta:{検証状態:status,最終確認日:'2026-02-01',分野:'心理学'},history:[],
    references:urls.map((u,i)=>({number:i+1,scope:'要旨',urls:[u],description:'Sample publication on interactions'}))};
}
const med=n=>'https://europepmc.org/article/MED/'+n;
const pmc=n=>'https://pmc.ncbi.nlm.nih.gov/articles/PMC'+n+'/';
const agency='https://www.mext.go.jp/a_menu/jinzai/fusei/example.html';
const doi='10.12345/test(1)';
const echo=async()=>{};
const offline={request:async()=>{throw new Error('no network in tests');},pause:echo};
const stdin=value=>({...offline,stream:Readable.from([JSON.stringify(value)])});

test('equivalent citation identifiers are grouped across recognized landing pages',()=>{
  assert.equal(sourceKey(med(42)),sourceKey('https://pubmed.ncbi.nlm.nih.gov/42/?utm_medium=test'));
  assert.equal(sourceKey(pmc(23)),sourceKey('https://www.ncbi.nlm.nih.gov/pmc/articles/PMC23/#sec2'));
  assert.equal(sourceKey('https://arxiv.org/abs/2303.00001v4'),sourceKey('https://arxiv.org/pdf/2303.00001.pdf'));
  assert.equal(sourceKey('https://arxiv.org/html/hep-ex/9902002v1'),'arxiv:hep-ex/9902002');
  assert.equal(cleanDoi('DOI:10.12345/Test(1)'),doi);
  assert.equal(sourceKey('https://doi.org/10.12345%2FTEST(1)#key'),'doi:'+doi);
  assert.equal(sourceKey('https://example.org/x?z=1&a=2#item'),sourceKey('https://example.org/x?a=2&z=1&utm_campaign=info'));
  assert.notEqual(sourceKey('https://example.org/?p=1'),sourceKey('https://example.org/?p=2'));
  assert.equal(sourceKey('file:///tmp/result'),'');
  assert.equal(sourceKey('https://name:pass@example.org/'),'');
  assert.deepEqual(recordKeys({doi,pmid:42,pmcid:'pmc23',url:med(42)}),['pmid:42','pmcid:PMC23','doi:'+doi]);
});
test('duplicate leads and topical suggestions stay distinct and preserve every input item',()=>{
  const first=article('alpha',[med(11)]), other=article('beta',[med(22)]);
  const results=matchCandidates([first,other],[
    {title:first.title,pmid:'11',topic:'分析の選択'},
    {url:'https://pubmed.ncbi.nlm.nih.gov/11/'},
    {title:'Sample publication on interactions'},
    {title:'試験用資料alhpa'}
  ]);
  assert.equal(results.length,4);
  assert.deepEqual(results[0].checkExisting[0].sources,[1]);
  assert.equal(results[0].compareWith[0].slug,'beta');
  assert.deepEqual(results[1].similarItems,[1]);
  assert.equal(results[2].checkExisting.length,2);
  assert.equal(first.references.length,1);
});
test('collection reports partial API errors without losing healthy results',async()=>{
  const result=await collectOnline('ice & light',['europepmc','crossref'],3,async raw=>{
    const u=new URL(raw);
    if(u.hostname==='www.ebi.ac.uk') {
      assert.equal(u.searchParams.get('query'),'SRC:MED AND (ice & light)');
      return {resultList:{result:[{pmid:'42',title:'Ice <i>and</i> light',source:'MED',doi}]}};
    }
    assert.equal(u.hostname,'api.crossref.org');
    assert.equal(u.searchParams.get('rows'),'3');
    throw new Error('HTTP 503');
  });
  assert.equal(result.records.length,1);
  assert.equal(result.records[0].title,'Ice and light');
  assert.equal(result.errors[0].provider,'crossref');
  await assert.rejects(collectOnline('bad\nquery',['crossref'],1,offline.request));
  for (const url of ['https://example.org/','https://www.ebi.ac.uk/private','https://api.crossref.org/elsewhere']) {
    await assert.rejects(readJSON(url),/endpoint/);
  }
});
test('linked notices are distinguished from the publication being corrected or retracted',()=>{
  const row=europeRecord({pmid:'44',pubTypeList:{pubType:['Retracted Publication','Trial']},
    commentCorrectionList:{commentCorrection:[
      {type:'Retraction in',source:'MED',id:'52',reference:'Ex. 2012; doi: 10.12345/test(1).'},
      {type:'Comment on',source:'MED',id:'53'}
    ]}});
  assert.deepEqual(row.types,['Retracted Publication']);
  assert.equal(row.notices.length,1);
  assert.equal(row.notices[0].relation,'received');
  assert.equal(row.notices[0].doi,doi);
  const correction=crossrefRecord({DOI:doi,title:['Correction'],'update-to':[{type:'correction',DOI:'10.5555/other'}]});
  assert.equal(correction.notices[0].relation,'issued');
  assert.equal(correction.notices[0].doi,'10.5555/other');
});
test('monitor resolves PMID, PMC-only records and DOI aliases before flagging missing notices',async()=>{
  const cases=[article('alpha',[pmc(7),'https://doi.org/'+doi]),article('beta',[med(57)]),
    article('gamma',[med(23),pmc(7)]),article('delta',[pmc(12)])];
  const callback=async raw=>{
    const u=new URL(raw);
    if(u.hostname==='api.crossref.org') return {message:{DOI:doi,title:['Correction']}};
    assert(u.searchParams.get('query').includes('PMCID:PMC7'));
    return {resultList:{result:[
      {source:'MED',pmid:'23',pmcid:'PMC7',title:'Original',
        commentCorrectionList:{commentCorrection:[{source:'MED',id:'42',type:'Erratum in'}]}},
      {source:'MED',pmid:'42',title:'Correction',doi,
        commentCorrectionList:{commentCorrection:[{source:'MED',id:'23',type:'Erratum for'}]}},
      {source:'PMC',pmcid:'PMC12',title:'PMC without PMID'}
    ]}};
  };
  const result=await monitor(cases,{request:callback,pause:echo});
  assert.equal(result.counts.matchedIdentifiers,4);
  assert.equal(result.noMatch.length,1);
  assert.equal(result.noMatch[0].id,'pmid:57');
  assert.equal(result.versions[0].slug,'gamma');
  assert(result.alerts.filter(a=>a.slug==='alpha').every(a=>!a.review));
  assert.deepEqual(result.alerts.find(a=>a.slug==='alpha'&&a.number===1).links[0].citedAs,[2]);
  assert(result.alerts.filter(a=>a.slug==='gamma').every(a=>a.review));
  const failed=await monitor(cases,offline);
  assert.equal(failed.counts.matchedIdentifiers,0);
  assert(failed.noMatch.every(row=>row.reason==='request-failed'));
});
test('institutional checks are restricted to eligible public references and never follow redirects',async()=>{
  const cases=[article('alpha',[agency,agency+'#section','https://example.org/secret'])];
  for(const bad of ['http://www.mext.go.jp/a_menu/jinzai/fusei/1','https://www.mext.go.jp/user',
    agency+'?url=foo','https://user@www.mext.go.jp/a_menu/jinzai/fusei/1','https://www.mext.go.jp:81/a_menu/jinzai/fusei/1']) {
    assert.equal(reportURL(bad),'');
  }
  assert.equal(reportURL('https://arxiv.org/pdf/2303.00001.pdf'),'https://arxiv.org/abs/2303.00001');
  const request=async (url,opt)=>{
    assert.equal(url,agency);
    assert.equal(opt.redirect,'manual');
    return new Response('report',{headers:{'content-type':'text/html'}});
  };
  const first=await monitorReports(cases,{request,pause:echo});
  assert.equal(first.pages.length,1);
  assert.equal(first.pages[0].references.length,2);
  assert.equal(first.pages[0].changed,null);
  first.pages.push({url:'https://example.org/private',sha256:'xxxx'});
  const next=await monitorReports(cases,{request,pause:echo,previous:first});
  assert.equal(next.pages[0].changed,false);
  const changed=await monitorReports(cases,{request:async()=>new Response('other'),pause:echo,previous:first});
  assert.equal(changed.counts.changed,1);
  const bad=await monitorReports(cases,{request:async()=>Response.redirect('https://example.org/'),pause:echo});
  assert.equal(bad.pages[0].state,'redirect');
  assert.equal(bad.counts.unverified,1);
});
test('editor queue accepts monitor reports, keeps candidates separate and leaves the archive intact',()=>{
  const cases=[article('one',[med(1)]),article('two',[med(2),med(3)]),article('three',[med(1)],'未検証候補')];
  const before=JSON.stringify(cases);
  const out=reviewQueue(cases,{asOf:'2026-12-01',days:90,reports:[{alerts:[{slug:'two',number:2,review:true}]}]});
  assert.equal(out.counts.stale,2);
  assert.equal(out.counts.singleAbstract,1);
  assert.equal(out.queue[0].slug,'two');
  assert.equal(out.candidates[0].slug,'three');
  assert.equal(JSON.stringify(cases),before);
  assert.throws(()=>reviewQueue(cases,{asOf:'2026-02-31'}));
});
test('offline collection and malformed input cannot trigger outbound calls',async()=>{
  const draft=await research(repo,'collect',['--stdin'],stdin([{title:'火星運河仮説'}]));
  assert(draft.items[0].checkExisting.some(a=>a.slug==='mars-canals'));
  await assert.rejects(research(repo,'collect',['--stdin','wrong'],stdin([])));
  await assert.rejects(research(repo,'collect',['--stdin'],stdin([{aliases:'not-an-array'}])));
  await assert.rejects(research(repo,'monitor',['--web','missing-slug'],offline));
  await assert.rejects(research(repo,'review',['--limit=NaN'],offline));
});

test('Diet speech checks match the exact identifier and ignore API envelope changes',async()=>{
  const quoted='https://kokkai.ndl.go.jp/txt/114204816X00719980409/5';
  const id='114204816X00719980409_005';
  assert.equal(reportURL(quoted),'https://kokkai.ndl.go.jp/api/speech?speechID='+id+'&recordPacking=json');
  const cases=[article('example',[quoted])];
  const check=(speechID,speech,timestamp,previous)=>monitorReports(cases,{previous,pause:echo,
    request:async()=>new Response(JSON.stringify({timestamp,speechRecord:[{speechID,date:'1998-04-09',speaker:'test',speech}]}))});
  const first=await check(id,'記録',1);
  const second=await check(id,'記録',2,first);
  assert.equal(second.pages[0].changed,false);
  assert.equal((await check(id,'追加',3,first)).pages[0].changed,true);
  assert.equal((await check(id+'1','記録',4,first)).pages[0].state,'unexpected-content');
});
