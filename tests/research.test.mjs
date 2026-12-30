import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {cleanDoi,sourceKey,recordKeys,matchCandidates} from '../scripts/identity.mjs';
import {readJSON,collectOnline,monitor,crossrefRecord,europeRecord,noticeCounts} from '../scripts/literature.mjs';
import {monitorReports,reportURL} from '../scripts/check-reports.mjs';
import {reviewQueue} from '../scripts/review.mjs';
import {noteIndex} from '../scripts/notice-notes.mjs';
import {readFileSync} from 'node:fs';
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
test('older Wiley DOI delimiters survive URL decoding and a single encoding in each lookup',async()=>{
  const raw='10.1002/1521-4095(200010)12:20<1539::aid-adma1539>3.0.co;2-s';
  const encoded=raw.replace('<','%3c').replace('>','%3e');
  const url='https://doi.org/'+encoded.replace('(','%28').replace(')','%29');
  assert.equal(cleanDoi(raw.toUpperCase()),encoded);
  assert.equal(sourceKey(url),'doi:'+encoded);
  assert.equal(cleanDoi('10.1002/x<unsafe>'),'');
  assert.notEqual(cleanDoi(raw.replace(/[<>]/g,'')),encoded);
  assert.equal(cleanDoi('10.1002/(SICI)1521-3951(200105)225:1<209::AID-PSSB209>3.3.CO;2-K'),
    '10.1002/(sici)1521-3951(200105)225:1%3c209::aid-pssb209%3e3.3.co;2-k');
  const queries=[];
  const result=await monitor([article('a',[url])],{pause:async()=>{},request:async endpoint=>{
    queries.push(endpoint);
    if(endpoint.includes('europepmc')) return {resultList:{result:[]}};
    return {message:{DOI:raw,title:['Archived paper']}};
  }});
  assert.equal(result.counts.matchedIdentifiers,1);
  assert.ok(new URL(queries[0]).searchParams.get('query').includes(raw));
  assert.equal(decodeURIComponent(new URL(queries[1]).pathname),'/works/'+raw);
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
test('a conflicting journal, volume and first page do not transfer a DOI notice to a different PubMed article',async()=>{
  const cases=[article('notice',['https://doi.org/'+doi]),article('comment',[med(97)])];
  const medRecord={title:'A clinical trial',source:'MED',pmid:'97',doi,pageInfo:'354-355',
    journalInfo:{journal:{title:'Another journal',issn:'1234-5678',essn:'2345-6789'},volume:'15'}};
  const cross={title:['A Clinical Trial'],DOI:doi,ISSN:['3456-789X'],'container-title':['Trial Journal'],
    volume:'361',page:'2004-2004','update-to':[{type:'correction',DOI:'10.1234/original'}]};
  const request=async url=>url.includes('crossref.org')?
    {message:{...cross,items:[cross]}}:{resultList:{result:[medRecord]}};
  const run=()=>monitor(cases,{request,pause:echo});
  const report=await run();
  assert.equal(report.counts.metadataConflicts,1);
  assert.equal(report.counts.matchedIdentifiers,2);
  assert.equal(report.conflicts[0].references.length,2);
  assert.deepEqual(report.matched.map(r=>r.identifiers),[['pmid:97'],['doi:'+doi]]);
  assert.deepEqual(report.alerts.map(r=>r.slug),['notice']);
  const queue=reviewQueue(cases,{reports:[report],asOf:'2026-12-29'});
  assert.equal(queue.counts.metadataConflicts,1);
  assert(queue.queue.every(row=>row.reasons.some(s=>s.includes('掲載誌・巻・開始頁が不一致'))));
  const online=await collectOnline('clinical trial',['europepmc','crossref'],2,request);
  assert.equal(online.conflicts.length,1);
  assert.equal(online.records[0].doi,'');
  assert.equal(online.records[1].doi,doi);
  for(const change of [{volume:'15'},{page:'354–355'},{ISSN:['2345-6789']},{ISSN:undefined},{page:undefined}]) {
    const previous={...cross};
    Object.assign(cross,change);
    assert.equal((await run()).conflicts.length,0,'insufficient evidence to separate');
    Object.assign(cross,previous);
  }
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
test('resuming a web report reuses successful observations and only checks current missing or new sources',async()=>{
  const b=agency.replace('example','second'),c=agency.replace('example','third'),d=agency.replace('example','fourth');
  const html=t=>new Response('<p>'+t+'</p>',{headers:{'Content-Type':'text/html'}});
  const cases=[article('first',[agency,b,c])];
  const base=await monitorReports(cases,{pause:echo,request:async()=>html('before')});
  const prior=await monitorReports(cases,{previous:base,pause:echo,request:async url=>
    url===agency?html('revised'):new Response('busy',{status:503})});
  assert.equal(prior.counts.requested,2);
  assert.equal(prior.counts.deferred,1);
  assert.equal(prior.pages[1].state,'unverified');
  assert.equal(prior.pages[1].lastRetrieved.sha256,base.pages[1].sha256);
  assert.equal(prior.pages[2].lastRetrieved.sha256,base.pages[2].sha256);
  prior.pages[0].checkedAt='2026-01-20T12:34:56.000Z';
  prior.pages[0].extra='not part of an observation';
  prior.pages.push({url:'https://example.org/never-contact',state:'unverified'});
  const calls=[];
  const current=[article('edited',[d,agency,b,c]),article('second',[agency])];
  const report=await monitorReports(current,{pause:echo,previous:prior,resume:true,request:async url=>{
    calls.push(url);
    return html(url===b?'before':'after');
  }});
  assert.deepEqual(calls,[d,b,c]);
  assert.equal(report.counts.targets,4);
  assert.equal(report.counts.requested,3);
  assert.equal(report.counts.reused,1);
  assert.equal(report.counts.unverified,0);
  assert.deepEqual(report.pages.map(p=>p.textChanged),[null,true,false,true]);
  assert.deepEqual(report.pages.map(p=>p.changed),[null,true,false,true]);
  const saved=report.pages[1];
  assert.equal(saved.reused,true);
  assert.equal(saved.checkedAt,'2026-01-20T12:34:56.000Z');
  assert(!('extra' in saved));
  assert.deepEqual(saved.references,[{slug:'edited',number:2},{slug:'second',number:1}]);
  const follow=await monitorReports([article('second',[agency])],{previous:report,pause:echo,request:async()=>html('revised')});
  assert.equal(follow.pages.length,1);
  assert.equal(follow.counts.reused,0);
  assert.equal(follow.pages[0].changed,false);
});
test('web resume validates the CLI report and never uses a malformed digest to skip a request',async()=>{
  const cases=[article('first',[agency])];
  const previous={checkedAt:'2026-02-10T10:00:00.000Z',pages:[{state:'retrieved',url:agency,sha256:'bad'}]};
  const report=await monitorReports(cases,{pause:echo,resume:true,previous,request:async()=>new Response('ok')});
  assert.equal(report.counts.requested,1);
  assert.equal(report.pages[0].changed,null);
  const legacy={pages:[{url:agency,sha256:report.pages[0].sha256}]};
  const retried=await monitorReports(cases,{pause:echo,resume:true,previous:legacy,request:async()=>new Response('ok')});
  assert.equal(retried.counts.requested,1);
  assert.equal(retried.pages[0].changed,false);
  const args=['--web','--resume'];
  for(const [flags,input] of [[args,{matched:[]}],[args,{pages:[null]}],[['--resume'],previous],
    [[...args,'--baseline'],previous]]) {
    await assert.rejects(research(repo,'monitor',flags,stdin(input)),/--resume|monitor --web/);
  }
  const initial=await research(repo,'monitor',['--web','amtrak-188-2015'],{pause:echo,
    request:async url=>url.endsWith('.pdf')?new Response('%PDF-1.3',{headers:{'Content-Type':'application/pdf'}}):new Response('ok')});
  initial.checkedAt=previous.checkedAt;
  delete initial.pages[0].checkedAt;
  const done=await research(repo,'monitor',[...args,'amtrak-188-2015'],stdin(initial));
  assert.equal(done.counts.requested,0);
  assert.equal(done.pages[0].checkedAt,previous.checkedAt);
  assert.equal(done.counts.reused,initial.counts.retrieved);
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

test('NVA monitoring matches the cited Handle and public PDFs and ignores transient repository fields',async()=>{
  const url='https://hdl.handle.net/11250/3078096';
  const target='https://api.nva.unit.no/search/resources?query=11250%2F3078096';
  assert.equal(reportURL(url),target);
  for(const bad of [url+'?x=y',url+'x',url+'/file',url.replace('11250','11251'),target])
    assert.equal(reportURL(bad),'');
  const file={type:'OpenFile',mimeType:'application/pdf',identifier:'pdf1',name:'report.pdf',size:'941'};
  const entityDescription={mainTitle:'Research',contributors:[{role:{type:'Creator'},identity:{name:'A'}}]};
  const hit={identifier:'id',status:'PUBLISHED',entityDescription,
    additionalIdentifiers:[{type:'HandleIdentifier',value:url}],associatedArtifacts:[file]};
  const run=async (patch,previous,totalHits=1)=>{
    const result=await monitorReports([article('alpha',[url])],{pause:echo,previous,request:async endpoint=>{
      assert.equal(endpoint,target);
      return Response.json({totalHits,hits:[{...hit,...patch}]});
    }});
    return result;
  };
  const first=await run({});
  assert.equal(first.pages[0].state,'retrieved');
  assert.equal((await run({modifiedDate:'later',associatedArtifacts:[file,{type:'HiddenFile'}]},first)).pages[0].changed,false);
  assert.equal((await run({associatedArtifacts:[{...file,identifier:'pdf2'}]},first)).pages[0].changed,true);
  assert.equal((await run({entityDescription:{...entityDescription,abstract:'Updated'}},first)).pages[0].changed,true);
  assert.equal((await run({},first,2)).pages[0].state,'unexpected-content');
  for(const patch of [{additionalIdentifiers:[{type:'HandleIdentifier',value:url+'1'}]},{status:'DRAFT'},
    {associatedArtifacts:[{...file,type:'HiddenFile'}]},{entityDescription:{}}])
    assert.equal((await run(patch)).pages[0].state,'unexpected-content');
});

test('model card checks request only the pinned article text',async()=>{
  const url='https://huggingface.co/andreas122001/roberta-academic-detector/blob/f5aa02611897ad2cf981cad63d1f9fd462081414/README.md';
  const target=url.replace('/blob/','/raw/');
  for(const bad of [url.replace(/[0-9a-f]{40}/,'main'),url.replace('README.md','data.zip'),url+'?download=true',target])
    assert.equal(reportURL(bad),'');
  const run=async body=>(await monitorReports([article('alpha',[url])],{pause:echo,request:async endpoint=>{
    assert.equal(endpoint,target);
    return new Response(body);
  }})).pages[0].state;
  assert.equal(await run('---\nlicense: openrail\n---\nroberta-academic-detector'),'retrieved');
  assert.equal(await run('---\nother model'),'unexpected-content');
});

test('HAL compares the abstract and version of a single deposit, not search scores or external downloads',async()=>{
  const id='hal-05607749',url='https://hal.science/'+id;
  for(const invalid of [url+'v1',url+'0',url+'/document',url+'?q=*',url.slice(0,-1),url.replace('science','science.example')])
    assert.equal(reportURL(invalid),'');
  const target=reportURL(url);
  assert.equal(target,'https://api.archives-ouvertes.fr/search/?q=halId_s:'+id+
    '&fl=halId_s,version_i,doiId_s,title_s,authFullName_s,producedDateY_i,abstract_s,openAccess_bool,files_s&wt=json');
  assert.equal(reportURL(target),'');
  const cases=[article('alpha',[url])],record={halId_s:id,version_i:1,doiId_s:'10.1234/test',
    title_s:['原題'],authFullName_s:['A','B'],abstract_s:['要旨'],files_s:['file2','file1']};
  const run=(docs,previous,numFound=1)=>monitorReports(cases,{pause:echo,previous,request:async actual=>{
    assert.equal(actual,target);
    return Response.json({response:{numFound,docs}});
  }});
  const first=await run([record]);
  assert.equal(first.pages[0].state,'retrieved');
  assert.equal((await run([{...record,score:0,files_s:['file1','file2']}],first)).pages[0].changed,false);
  for(const update of [{version_i:2},{title_s:['訂正']},{authFullName_s:['B','A']},{abstract_s:['改訂']},
    {openAccess_bool:true},{files_s:['file2']},{doiId_s:'10.1234/revision'}])
    assert.equal((await run([{...record,...update}],first)).pages[0].changed,true);
  for(const docs of [null,[],[null],[record,record],[{...record,version_i:0}],[{...record,halId_s:'hal-00000000'}],
      [{...record,abstract_s:[' ']}],[{...record,files_s:'error'}]])
    assert.equal((await run(docs)).pages[0].state,'unexpected-content');
  assert.equal((await run([record],null,2)).pages[0].state,'unexpected-content');
});

test('DOAJ monitoring checks the article id and distinguishes abstract changes from directory maintenance',async()=>{
  const id='8d90cea8913e47d39ea70c7d32febb77', url='https://doaj.org/api/articles/'+id;
  for(const bad of [url.slice(0,-1),url+'0',url+'?format=xml',url+'/file',url.replace('doaj.org','doaj.org.example')]) {
    assert.equal(reportURL(bad),'');
  }
  const cases=[article('alpha',[url])];
  const run=(value,previous,mime='application/json')=>monitorReports(cases,{pause:echo,previous,request:async target=>{
    assert.equal(target,url);
    return new Response(JSON.stringify(value),{headers:{'content-type':mime}});
  }});
  const bibjson={title:'題名',abstract:'要旨',identifier:[{type:'doi',id:'10.1234/test'}],author:[{name:'A'}]};
  const first=await run({id,bibjson});
  assert.equal(first.pages[0].state,'retrieved');
  assert.equal((await run({id,bibjson,last_updated:'2026-12-30'},first)).pages[0].changed,false);
  for(const patch of [{title:'変更'},{abstract:'変更'},{author:[{name:'B'}]},{identifier:[{type:'doi',id:'10.1234/new'}]}]) {
    assert.equal((await run({id,bibjson:{...bibjson,...patch}},first)).pages[0].changed,true);
  }
  for(const invalid of [null,{id:id+'0',bibjson},{id,bibjson:{...bibjson,abstract:' '}},{id,bibjson:{...bibjson,identifier:[]}}]) {
    assert.equal((await run(invalid)).pages[0].state,'unexpected-content');
  }
});

test('WHO, Iranian and Korean trial pages must identify the record in the registry, not only in a link',async()=>{
  const id='IRCT20251007067537N1',other='ISRCTN10480033';
  const record='https://en.irct.ir/trial/86685';
  const korean='https://cris.nih.go.kr/cris/search/detailSearch.do?seq=11460&search_page=L&search_lang=E&lang=E';
  const root='https://trialsearch.who.int/Trial2.aspx?TrialID=';
  for(const invalid of [korean.replace('11460','11424'),korean+'&seq=11460',root+'KCT00030020',
    record+'/pdf',record+'0',record+'?tag=a',root,root+id+'X',root+id+'&TrialID='+other,
    root+other+'2',root+'1',root+id.replace('N1','N0'),root.replace('who.int','who.int.example')+id]) {
    assert.equal(reportURL(invalid),'',invalid);
  }
  for(const [url,number,markup] of [
    [record,id,'<strong>'+id+'</strong>'],
    [korean,'KCT0003002','<th>CRIS<br>Registration Number</th>\n<td>KCT0003002\n</td>'],
    [root+'KCT0003002','KCT0003002','<span id="DataList3_ctl01_TrialIDLabel">KCT0003002</span>'],
    [root+id,id,'<span id="DataList3_ctl01_TrialIDLabel">'+id+'</span>'],
    [root+other,other,'<span id="DataList3_ctl02_TrialIDLabel">'+other+'</span>']
  ]) {
    assert.equal(reportURL(url+'#outcomes'),url);
    const run=async text=>(await monitorReports([article('alpha',[url])],{pause:echo,
      request:async()=>new Response(text,{headers:{'content-type':'text/html'}})})).pages[0];
    assert.equal((await run(markup)).state,'retrieved');
    assert.equal((await run(markup.replace(number,number+'0'))).state,'unexpected-content');
    assert.equal((await run('<form action="'+url+'"></form>')).state,'unexpected-content');
  }
});

test('trial registry checks require the cited identifier and a valid JSON record',async()=>{
  const url='https://clinicaltrials.gov/api/v2/studies/NCT00000526';
  assert.equal(reportURL(url+'#study'),url);
  for(const bad of [url.slice(0,-1),url+'1',url+'?format=json',url+'/results',url.replace('/NCT','/ABC'),
    url.replace('/v2','/v1'),url.replace('clinicaltrials.gov','clinicaltrials.gov.example')]) {
    assert.equal(reportURL(bad),'');
  }
  const cases=[article('alpha',[url,url+'#results'])];
  const run=async (body,mime='application/json')=>(await monitorReports(cases,{pause:echo,request:async (target,opts)=>{
    assert.equal(target,url);
    assert.equal(opts.redirect,'manual');
    return new Response(body,{headers:{'content-type':mime}});
  }})).pages[0];
  const valid=JSON.stringify({protocolSection:{identificationModule:{nctId:'NCT00000526'}}});
  assert.equal((await run(valid,'text/html')).state,'unexpected-type');
  for(const text of ['{}','{','null',valid.replace('526','527'),valid.replace('{','{"resultsSection":[],')]) {
    const result=await run(text);
    assert.equal(result.state,'unexpected-content');
    assert(!result.sha256);
  }
  const trial=await run(valid,'application/json; charset=UTF-8');
  assert.equal(trial.references.length,2);
  assert.equal(trial.trial.id,'NCT00000526');
  assert.equal(trial.trialChanges,null);
});

test('trial updates identify changed sections and distinguish derived metadata in review',async()=>{
  const url='https://clinicaltrials.gov/api/v2/studies/NCT00981019';
  const cases=[article('alpha',[url])];
  const protocolSection={identificationModule:{nctId:'NCT00981019'},designModule:{enrollmentInfo:{count:300}}};
  const run=(extra={},previous)=>monitorReports(cases,{pause:echo,previous,
    request:async()=>Response.json({protocolSection,hasResults:false,...extra})});
  const first=await run();
  const noChange=await run({},first);
  assert.equal(noChange.pages[0].changed,false);
  assert.deepEqual(noChange.pages[0].trialChanges,[]);
  const ancillary=await run({derivedSection:{timestamp:'other'}},first);
  assert.equal(ancillary.pages[0].changed,true);
  assert.deepEqual(ancillary.pages[0].trialChanges,[]);
  const changed=await run({protocolSection:{...protocolSection,eligibilityModule:{criteria:'sample text'}},
    resultsSection:{participantFlowModule:{}},hasResults:true},first);
  assert.deepEqual(changed.pages[0].trialChanges,['protocolSection','resultsSection']);
  const resumed=await monitorReports(cases,{previous:changed,resume:true,...offline});
  assert.equal(resumed.counts.reused,1);
  assert.deepEqual(resumed.pages[0].trialChanges,changed.pages[0].trialChanges);
  assert.deepEqual((await run({hasResults:true},resumed)).pages[0].trialChanges,['protocolSection','resultsSection']);
  assert(!JSON.stringify(changed).includes('sample text'));
  assert.deepEqual((await run({hasResults:true},first)).pages[0].trialChanges,['resultsSection']);
  assert.deepEqual((await run({documentSection:{largeDocumentModule:{}}},first)).pages[0].trialChanges,['documentSection']);
  const item=report=>reviewQueue(cases,{reports:[report]}).queue[0];
  assert.match(item(changed).reasons.join(' '),/試験計画・結果.*\[1\]/);
  assert.match(item(ancillary).reasons.join(' '),/文書情報に差なし/);
  assert(item(changed).priority>item(ancillary).priority);
  for(const trial of [null,{...first.pages[0].trial,id:'NCT00000000'},{...first.pages[0].trial,digests:{}}]) {
    const old={pages:[{...first.pages[0],trial}]};
    assert.equal((await run({hasResults:true},old)).pages[0].trialChanges,null);
  }
});

test('journal article URLs resolve only their own DOI on a supported publisher path',()=>{
  for (const [url,id] of [
    ['www.bmj.com/content/362/bmj.k2937','10.1136/bmj.k2937'],
    ['www.nature.com/articles/35069145?error=cookies_not_supported','10.1038/35069145'],
    ['www.nature.com/articles/ncomms2783','10.1038/ncomms2783'],
    ['www.nature.com/articles/hdy195536.pdf','10.1038/hdy.1955.36'],
    ['www.nature.com/articles/hdy195628','10.1038/hdy.1956.28'],
    ['www.nature.com/articles/23856.pdf','10.1038/23856'],
    ['www.nature.com/articles/ncomms3747.pdf','10.1038/ncomms3747'],
    ['www.nature.com/articles/s41586-019-1256-6','10.1038/s41586-019-1256-6'],
    ['www.nature.com/articles/s41591-025-04046-2.pdf','10.1038/s41591-025-04046-2'],
    ['www.nature.com/articles/s41599-026-09364-5.pdf','10.1057/s41599-026-09364-5'],
    ['www.nature.com/articles/423688a.pdf','10.1038/423688a'],
    ['www.nature.com/articles/news030609-11','10.1038/news030609-11'],
    ['www.nature.com/articles/d41586-021-03469-4.pdf','10.1038/d41586-021-03469-4'],
    ['journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0201424','10.1371/journal.pone.0201424'],
    ['www.aeaweb.org/articles?id=10.1257/aer.100.2.573','10.1257/aer.100.2.573'],
    ['api.crossref.org/works/10.1103/PhysRevLett.22.1320','10.1103/physrevlett.22.1320'],
    ['iopscience.iop.org/article/10.1088/0031-9112/38/12/022/pdf','10.1088/0031-9112/38/12/022'],
    ['www.frontiersin.org/journals/abc/articles/10.3389/test.1234/full','10.3389/test.1234']
  ]) assert.equal(sourceKey('https://'+url),'doi:'+id);
  for(const url of ['www.bmj.com/content/362/bmj.k2937/reply','www.nature.com/articles/news',
    'www.nature.com/articles/s41599-026-09364-5/figures/1',
    'www.nature.com/articles/s41591-025-04046-2/supplementary','www.nature.com/articles/423688a.pdf/other',
    'journals.plos.org/plosone/article?id=10.1371/a&id=10.1371/b','www.aeaweb.org/search?id=10.1257/a',
    'example.org/articles?id=10.1257/a','www.aeaweb.org/articles?id=10.1111/b'])
    assert(sourceKey('https://'+url).startsWith('url:'));
});
test('PMC ID fallback uses only the requested ID and an independently verified MED record',async()=>{
  const cases=[article('test',[pmc(7)])];
  const run=(pair,record,urls=[])=>monitor(cases,{pause:echo,request:async raw=>{
    const url=new URL(raw);
    urls.push(url.hostname);
    if(url.hostname==='pmc.ncbi.nlm.nih.gov') {
      assert.equal(url.searchParams.get('ids'),'PMC7');
      return {records:[{'requested-id':'PMC7',pmcid:'PMC7',pmid:11,doi,...pair}]};
    }
    const query=url.searchParams.get('query');
    if(query==='PMCID:PMC7') return {resultList:{result:[]}};
    assert.equal(query,'(SRC:MED AND EXT_ID:11)');
    return {resultList:{result:[{source:'MED',pmid:'11',doi,title:'History',...record}]}};
  }});
  const out=await run();
  assert.equal(out.resolvedPMC[0].pmid,'11');
  assert.equal(out.counts.linkedReferences,1);
  for (const record of [{pmid:'12'},{title:''},{doi:'10.5555/other'},{pmcid:'PMC8'}]) {
    const missing=await run({},record);
    assert.equal(missing.noMatch.length,1);
    assert.equal(missing.resolvedPMC.length,0);
  }
  for (const pair of [{pmid:'11 OR DOI:a'},{'requested-id':'PMC6'},{pmcid:'PMC17'},{pmid:['11']}]) {
    const calls=[];
    const result=await run(pair,{},calls);
    assert.equal(result.counts.matchedIdentifiers,0);
    assert.equal(calls.length,2);
  }
  let count=0;
  const failed=await monitor(cases,{pause:echo,request:async()=>{count++;throw new Error('offline');}});
  assert.equal(count,1);
  assert.equal(failed.noMatch[0].reason,'request-failed');
  await assert.rejects(readJSON('https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/?ids=other',offline),/endpoint/);
});
test('metadata requests use a bounded backoff and respect longer Retry-After periods',async()=>{
  const url='https://api.crossref.org/works';
  const pauses=[];
  let tries=0;
  const result=await readJSON(url,{pause:async ms=>pauses.push(ms),request:async()=>{
    tries++;
    if(tries===1) return new Response(null,{status:429,headers:{'retry-after':'2'}});
    if(tries===2) return new Response(null,{status:503});
    return Response.json({ok:true});
  }});
  assert.deepEqual(pauses,[2000,6000]);
  assert.equal(result.ok,true);
  for(const time of ['99',new Date(Date.now()+60000).toUTCString()]) {
    await assert.rejects(readJSON(url,{pause:assert.fail,request:async()=>
      new Response(null,{status:429,headers:{'retry-after':time}})}),/retry later/);
  }
  tries=0;
  await assert.rejects(readJSON(url,{pause:echo,request:async()=>{tries++;return new Response(null,{status:429});}}),/HTTP 429/);
  assert.equal(tries,3);
});
test('notice changes track the cited work across renumbering without losing outstanding alerts',async()=>{
  const before=[article('alpha',[med(15)])],after=[article('alpha',[agency,med(15)])];
  const run=(cases,ids,previous)=>monitor(cases,{previous,pause:echo,request:async()=>({
    resultList:{result:[{source:'MED',pmid:'15',title:'An article',commentCorrectionList:{
      commentCorrection:ids.map(id=>({source:'MED',id,type:'Erratum in'}))
    }}]}})});
  const first=await run(before,[]);
  const next=await run(after,['31','32'],first);
  assert.deepEqual(next.changes,[{slug:'alpha',number:2,change:'appeared'}]);
  const pending=await run(before,['32','31'],next);
  assert.equal(pending.counts.changed,0);
  assert.equal(pending.counts.review,1);
  const update=await run(after,['32'],pending);
  assert.equal(update.changes[0].change,'updated');
  const missing=await run(after,[],update);
  assert.equal(missing.changes[0].change,'not-seen');
  const queue=reviewQueue(after,{reports:[missing]});
  assert(queue.queue[0].reasons.some(s=>s.includes('通知に変化')));
  const outage=await monitor(after,{...offline,previous:update});
  assert.equal(outage.changes.length,0);
  assert.equal((await run(after,[],outage)).changes.length,0);
  let contacted=false;
  await assert.rejects(research(repo,'monitor',['--baseline','mars-canals'],{
    ...stdin({pages:[]}),request:async()=>{contacted=true;}}),/monitor/);
  assert(!contacted);
});
test('report checks distinguish a paper number containing 404 from a missing page served as HTML',async()=>{
  const cases=[article('ruler',['https://arxiv.org/pdf/2404.06654'])];
  async function run(title) {
    const got=await monitorReports(cases,{pause:echo,request:async()=>new Response(
      '<title>'+title+'</title>',{headers:{'content-type':'text/html'}})});
    assert.equal(got.pages[0].url,'https://arxiv.org/abs/2404.06654');
    return got.pages[0].state;
  }
  for (const title of ['[2404.06654] RULER','Paper 40402']) assert.equal(await run(title),'retrieved');
  for (const title of ['404','arXiv | 404 - Missing','[2404.06654] Not Found','エラー404：ページなし'])
    assert.equal(await run(title),'unexpected-content');
});

test('case law links require the correct court series and matching judgment year',()=>{
  for (const path of [
    'www.judgments.fedcourt.gov.au/judgments/Judgments/fca/single/2021/2026fca1029',
    'caselaw.nationalarchives.gov.uk/ewca/crim/2021/search',
    'www.legislation.gov.uk/ukpga/2024/14/revised',
    'www.judiciary.uk/wp-content/uploads/2022/07/other.pdf',
    'www.ombudsman.gov.au/__data/assets/pdf_file/0022/43528/other.pdf'
  ]) assert.equal(reportURL('https://'+path),'');
});
test('additional agency checks stay on fixed report and investigation pages',async()=>{
  const pages=['www.isas.jaxa.jp/topics/002513.html','evostc.state.ak.us/status-of-restoration/lingering-oil/',
    'www.bousai.go.jp/jishin/nankai/yosoku/pdf/20130528yosoku_houkoku1.pdf',
    'www.faa.gov/lessons_learned/transport_airplane/accidents/N963AS',
    'www.gov.uk/raib-reports/example-railway-incident',
    'www.nobelprize.org/uploads/2020/10/advanced-physicsprize2020.pdf','www.faa.gov/sites/faa.gov/files/AAR89-03.pdf'];
  for (const path of pages) {
    const url='https://'+path;
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?extra=1'),'');
    assert.equal(reportURL(url+'/extra'),'');
  }
  const cases=[article('html',['https://'+pages[0]]),article('pdf',['https://'+pages[2]])];
  const got=await monitorReports(cases,{pause:echo,request:async()=>new Response('test',{headers:{'content-type':'Text/HTML; charset=utf-8'}})});
  assert.deepEqual(got.pages.map(p=>p.state),['retrieved','unexpected-content']);
});

test('accident reports include only approved documents and reject partial replies or sign-in pages',async()=>{
  const links=['https://damfailures.org/case-study/st-francis-dam-california-1928',
    'https://damfailures.org/sites/default/files/wp-pdf/IR_St.-Francis.pdf',
    'https://damfailures.org/sites/default/files/wp-pdf/120_Reassessment-of-the-St.-Francis-Dam-Failure.pdf',
    'https://www.usbr.gov/ssle/damsafety/risk/BestPractices/Chapters/E4-RiskAnalysisForConcreteArchDams.pdf',
    'https://assets.publishing.service.gov.uk/media/5a7f70ed40f0b6230268f83c/COMARE_17th_Report.pdf',
    'https://iopscience.iop.org/article/10.1088/1361-6498/aa7788/pdf'];
  for(const url of links) {
    assert.equal(reportURL(url+'#page=2'),url);
    assert.equal(reportURL(url+'?next=1'),'');
    assert.equal(reportURL(url+'/extra'),'');
  }
  for(const url of [links[1].replace('IR_St.-Francis','other'),links[3].replace('Chapters','other'),
    links[4].replace('COMARE_17th_Report','other'),links[5].replace('pdf','preview')]) assert.equal(reportURL(url),'');
  const feed=async(status,headers)=>monitorReports([article('partial',[links.at(-1)])],{pause:echo,
    request:async()=>new Response(status===206||headers['content-range']?'%PDF-1.4':'<p>Sign in</p>',{status,headers})});
  for(const [status,extra] of [[206,{}],[200,{'content-range':'bytes 0-7/85'}]]) {
    const partial=await feed(status,{'content-type':'application/pdf',...extra});
    assert.equal(partial.pages[0].state,'unverified');
    assert.equal(partial.counts.retrieved,0);
  }
  assert.equal((await feed(200,{'content-type':'text/html'})).pages[0].state,'unexpected-content');
});
test('whole-issue PDF limits are specific to two Federal Register scans',async()=>{
  const chunk=Buffer.alloc(1024*1024);
  chunk.write('%PDF-1.4');
  for(const [date,limit] of [['1977-09-09',64],['1978-03-17',112],['1978-03-16',32]]) {
    const url=`https://www.govinfo.gov/content/pkg/FR-${date}/pdf/FR-${date}.pdf`;
    for(const extra of [false,true]) {
      async function* scan() {
        for(let i=0;i<limit;i++) yield chunk;
        if(extra) yield chunk.subarray(0,1);
      }
      const r=await monitorReports([article('register',[url+'#page=207'])],{pause:echo,
        request:async()=>({ok:true,status:200,headers:new Headers({'content-type':'application/pdf'}),body:scan()})});
      assert.equal(r.pages[0].state,extra?'oversize':'retrieved');
      if(!extra) assert.equal(r.pages[0].bytes,limit*chunk.length);
    }
  }
});

test('check excavation documents, matching Cambridge supplements and park releases on narrow paths',async()=>{
  const portal='https://birkaportalen.historiska.se/wp-content/uploads/2025/04/';
  const paper='https://www.cambridge.org/core/services/aop-cambridge-core/content/view/S0003598X18002582';
  const supp='https://static.cambridge.org/content/id/urn:cambridge.org:id:article:S0003598X18002582/resource/name/S0003598X18002582sup001.pdf';
  const park='https://pompeiisites.org/en/';
  for(const url of [portal+'Stolpe1878.pdf',portal+'Bok8.pdf',paper,supp,
    park+'archaeological-site/house-of-marcus-fabius-rufus-and-the-golden-bracelet/',park+'comunicati/the-dna-of-the-inhabitants-of-pompeii/']) {
    assert.equal(reportURL(url+'#details'),url);
    assert.equal(reportURL(url+'?target=x'),'');
    assert.equal(reportURL(url+'extra'),'');
  }
  for(const url of [portal+'Bok8.zip',portal+'Other.pdf',paper.slice(0,-1),supp.replace('2582sup','2583sup'),
    park+'admin/house/',park+'comunicati/a/b/']) assert.equal(reportURL(url),'');
  const run=async html=>monitorReports([article('site',[paper])],{pause:echo,
    request:async()=>new Response(html?'<p>Log in</p>':'%PDF-1.4',{headers:{'content-type':html?'text/html':'application/pdf'}})});
  assert.equal((await run(true)).pages[0].state,'unexpected-content');
  assert.equal((await run(false)).pages[0].state,'retrieved');
});
test('field reports, journal and university copies use document paths and require actual PDFs',async()=>{
  const archive='https://fundacionmonteverde.cl/', index=archive+'repositorio/';
  const docs=[archive+'wp-content/uploads/2026/05/Waters-et-al.-Rebuttal-to-Surovell-et-al.-2026.pdf',
    'https://open.uct.ac.za/server/api/core/bitstreams/25c8fa28-1bf1-4aac-8f17-9fecef9e8970/content',
    'https://www.sahumanities.org/index.php/sah/article/download/479/749',
    'https://pure.au.dk/ws/files/333328219/10.1515_pz_2021_2012.pdf',
    'https://www.env.go.jp/content/900399368.pdf',
    'https://www.courts.go.jp/assets/hanrei/hanrei-pdf-35923.pdf',
    'https://www.pref.okinawa.jp/_res/projects/default_project/_page_/001/036/097/r06_03_futenma.pdf',
    'https://www.iqwig.de/download/a05-20c_abschlussbericht_bupropion_mirtazapin_und_reboxetin_bei_depressionen.pdf',
    'https://www.iqwig.de/download/a05-20c_abschlussbericht_1-1_bupropion_mirtazapin_und_reboxetin_bei_depressionen.pdf',
    'https://www.jmlr.org/papers/volume23/20-1335/20-1335.pdf',
    'https://www.jstage.jst.go.jp/article/jsppj/5/1/5_KJ00001491034/_pdf/-char/ja',
    'https://www.jstage.jst.go.jp/article/jhej1951/18/6/18_6_434/_pdf/-char/ja',
    'https://www.jstage.jst.go.jp/article/fiber1968/4/5/4_5_257/_pdf',
    'https://www.jstage.jst.go.jp/article/cgafa/20/1/20_KJ00001537006/_pdf/-char/ja',
    'https://www.jstage.jst.go.jp/article/kobunshi1952/19/3/19_3_231/_pdf',
    'https://www.biochemia-medica.com/assets/images/upload/xml_tif/Lima-Oliveira_G_et_al_-_Sample_contamination_by_EDTA.pdf',
    'https://he02.tci-thaijo.org/index.php/sirirajmedj/article/download/205234/142876',
    'https://www.ftc.gov/system/files/documents/commission_decision_volumes/volume-15/vol15.pdf',
    'https://digital.csic.es/bitstream/10261/15776/1/TjioJH_Hereditas_1956.pdf',
    'https://www.gsj.jp/data/actfault-eq/h21seika/pdf/namegaya.pdf',
    'https://www.adep.jp/public/img/68.pdf',
    'https://www.legislation.gov.uk/eur/2013/485/pdfs/eur_20130485_adopted_en.pdf',
    'https://www.pref.fukushima.lg.jp/uploaded/attachment/700909.pdf',
    'https://www.pref.fukushima.lg.jp/uploaded/attachment/768875.pdf',
    'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/210132s013lbl.pdf',
    'https://www.accessdata.fda.gov/drugsatfda_docs/label/2018/210365lbl.pdf',
    'https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/210365s024s029s030lbl.pdf',
    'https://discovery.ucl.ac.uk/id/eprint/10184202/1/tc-2023-058253.R1_Proof_hi.pdf',
    'https://www.jstage.jst.go.jp/article/geosoc/119/Supplement/119_2013.0029/_pdf',
    'https://www.jstage.jst.go.jp/article/jaqua/55/2/55_59/_pdf',
    'https://www.jstage.jst.go.jp/article/jgeography/123/6/123_123.797/_pdf',
    'https://www.jstage.jst.go.jp/article/synth/5/4/5_234/_pdf',
    'https://www.db-thueringen.de/servlets/MCRFileNodeServlet/dbt_derivate_00064522/10.1177_00218286241256345.pdf',
    'https://www.nies.go.jp/gio/archive/nir/jqjm1000001v3c7t-att/NIR-JPN-2023-v3.0_J_gioweb.pdf',
    'https://www.nies.go.jp/gio/archive/nir/qu9bd60000050ys2-att/NID-JPN-2026-v3.0_J_gioweb.pdf',
    'https://semspub.epa.gov/work/02/704674.pdf',
    'https://treaties.un.org/doc/Publication/UNTS/Volume%201302/volume-1302-I-21623-English.pdf',
    'https://treaties.un.org/doc/Publication/UNTS/Volume%201480/volume-1480-I-25247-English.pdf',
    'https://bhi.co.uk/wp-content/uploads/2020/12/BHI-Antikythera-Mechanism-Evidence-of-a-Lunar-Calendar.pdf',
    'https://bhi.co.uk/wp-content/uploads/2024/06/07-HJJuly24-AOTM-2.pdf',
    'https://pompeiisites.org/wp-content/uploads/E-Journal-Insula-10_def_2532024.pdf',
    'https://economics.mit.edu/sites/default/files/2022-08/nejmp1609533.pdf',
    'https://www.hse.gov.uk/statistics/assets/docs/mesothelioma.pdf',
    'https://pure.iiasa.ac.at/id/eprint/7368/1/IR-04-082.pdf',
    'https://repository.library.noaa.gov/view/noaa/62878/noaa_62878_DS1.pdf',
    'https://oig.justice.gov/sites/default/files/archive/special/s1105.pdf',
    'https://cases.justia.com/texas/court-of-criminal-appeals/2018-wr-84-091-01.pdf',
    'https://journals.plos.org/plosmedicine/article/file?id=10.1371/journal.pmed.0040019&type=printable',
    'https://www.icmje.org/icmje-recommendations.pdf',
    'https://www.ojp.gov/pdffiles1/nij/grants/247180.pdf',
    'https://www.ojp.gov/pdffiles1/nij/grants/304645.pdf',
    'https://www.huduser.gov/portal/sites/default/files/publications/pdf/MTOFHD_fullreport_v2.pdf',
    'https://www.princeton.edu/~ota/disk2/1990/9044/9044.PDF',
    'https://www.gao.gov/assets/hehs-95-141.pdf',
    'https://faculty.washington.edu/agg/pdf/Gwald_Spang_Pratk_Esk_PsychSci_1991.OCR.pdf',
    'https://articles.adsabs.harvard.edu/pdf/1973LPSC....4.1559E',
    'https://ejm.copernicus.org/articles/36/123/2024/ejm-36-123-2024.pdf',
    'https://www.wicourts.gov/sc/opinion/DisplayDocument.pdf?content=pdf&seqNo=171690',
    'https://www.uscourts.gov/sites/default/files/80_2_6_0.pdf',
    'https://www.judiciary.uk/wp-content/uploads/2022/07/bates-v-post-office-judgment-1.pdf',
    'https://www.postofficehorizoninquiry.org.uk/sites/default/files/2025-07/Post%20Office%20Horizon%20IT%20Inquiry%20Final%20Report%20Volume%201_0.pdf',
    'https://www.ombudsman.gov.au/__data/assets/pdf_file/0022/43528/Report-Centrelinks-automated-debt-raising-and-recovery-system-April-2017.pdf',
    'https://www.aeaweb.org/conference/2010/retrieve.php?pdfid=460',
    'https://economics.mit.edu/sites/default/files/publications/spandana_Mar14_final.pdf',
    'https://www.srf.or.jp/wordpress/wp-content/uploads/2026/06/report2025_01.pdf',
    'https://sites.pitt.edu/~jdnorton/papers/Phys_Content_Gen_Cov.pdf',
    'https://spiral.imperial.ac.uk/server/api/core/bitstreams/909f319a-d291-4d70-85b1-2312aad737dc/content',
    'https://pure.mpg.de/rest/items/item_2098699_8/component/file_2098698/content',
    'https://www.ntsb.gov/safety/safety-recs/recletters/A-15-019-026.pdf',
    'https://www.e-rara.ch/zut/download/pdf/23964717',
    'https://devonian.stratigraphy.org/archive/SDS-Newsletter-11.pdf',
    'https://palaeontologicalsociety.in/vol58_14/11.pdf',
    'https://upload.wikimedia.org/wikiversity/en/1/13/The_Himalayan_fossil_hoax.pdf',
    'https://www.penn.museum/documents/MortonCommitteeReport.pdf',
    'https://nhess.copernicus.org/articles/13/91/2013/nhess-13-91-2013.pdf',
    'https://nhess.copernicus.org/articles/15/1061/2015/nhess-15-1061-2015.pdf',
    'https://www.govinfo.gov/content/pkg/USCOURTS-pamd-4_04-cv-02688/pdf/USCOURTS-pamd-4_04-cv-02688-12.pdf',
    'https://www.govinfo.gov/content/pkg/USCOURTS-ca2-22-02057/pdf/USCOURTS-ca2-22-02057-0.pdf',
    'https://www.judiciary.uk/wp-content/uploads/2025/06/Ayinde-v-London-Borough-of-Haringey-and-Al-Haroun-v-Qatar-National-Bank.pdf',
    'https://www.govinfo.gov/content/pkg/USCOURTS-ilnd-1_03-cv-03578/pdf/USCOURTS-ilnd-1_03-cv-03578-2.pdf',
    'https://oig.justice.gov/sites/default/files/archive/reports/2014/e1404.pdf',
    'https://www.fbi.gov/file-repository/laboratory/second-governor-letter-061016.pdf',
    'https://obamawhitehouse.archives.gov/sites/default/files/microsites/ostp/PCAST/pcast_forensic_science_report_final.pdf',
    'https://comptes-rendus.academie-sciences.fr/biologies/item/10.1016/j.crvi.2006.03.002.pdf',
    'https://www.ema.europa.eu/en/documents/product-information/herceptin-epar-product-information_en.pdf',
    'https://www.faa.gov/sites/faa.gov/files/2022-10/G-ALYP_Report_0.pdf',
    'https://assets.publishing.service.gov.uk/media/6329e57de90e0737279c012a/02_2022_Carmont.pdf',
    'https://www.faa.gov/sites/faa.gov/files/2022-08/Final_JATR_Submittal_to_FAA_Oct_2019.pdf',
    'https://www.faa.gov/sites/faa.gov/files/2022-08/737_RTS_Summary.pdf',
    'https://www.faa.gov/sites/faa.gov/files/2022-11/AD2010_0262_0.pdf',
    'https://www.faa.gov/sites/faa.gov/files/2022-11/AD2010-0242CN.pdf',
    'https://www.faa.gov/sites/faa.gov/files/2022-11/EASA_AD_2010-0262-CN_1.pdf',
    'https://www.nasa.gov/wp-content/uploads/2015/01/149414main_Genesis_MIB.pdf',
    'https://cdn.coastalscience.noaa.gov/page-attachments/Forecast/2026GulfofAmericaHypoxiaOnePager.pdf',
    'https://www.waterboards.ca.gov/board_decisions/adopted_orders/water_quality/1985/wq1985_01.pdf',
    'https://www.waterboards.ca.gov/board_decisions/adopted_orders/water_quality/1987/wq1987_03.pdf',
    'https://biolincc.nhlbi.nih.gov/media/studies/cast/Analysis_Notes.pdf',
    'https://www.bmj.com/content/bmj/suppl/2004/12/16/329.7480.1450.DC1/harlow.pdf',
    'https://pmc-oa-opendata.s3.amazonaws.com/PMC13323591.1/JAH3-15-e049081-s002.pdf',
    'https://web.stanford.edu/class/archive/cs/cs240/cs240.1236/old/sp2014/readings/therac-25.pdf',
    'https://briandeer.com/mmr/lancet-retraction.pdf',
    'https://briandeer.com/solved/lancet-retraction-2010.pdf',
    'https://pmc-oa-opendata.s3.amazonaws.com/PMC9691824.1/bmjebm-2021-111846supp001.pdf',
    'https://theicct.org/wp-content/uploads/2021/06/WVU_LDDV_in-use_ICCT_Report_Final_may2014.pdf',
    'https://www.epa.gov/sites/default/files/2015-10/documents/vw-nov-caa-09-18-15.pdf',
    'https://www.mhlw.go.jp/file/05-Shingikai-10601000-Daijinkanboukouseikagakuka-Kouseikagakuka/0000066481.pdf',
    'https://assets.publishing.service.gov.uk/media/5b6c3f57ed915d30f140f822/Ecigarettes_an_evidence_update_A_report_commissioned_by_Public_Health_England_FINAL.pdf',
    'https://www.mhlw.go.jp/file/05-Shingikai-10601000-Daijinkanboukouseikagakuka-Kouseikagakuka/0000086464_1.pdf',
    'https://www.mhlw.go.jp/file/05-Shingikai-10601000-Daijinkanboukouseikagakuka-Kouseikagakuka/0000086465_1.pdf',
    'https://www.epa.gov/system/files/documents/2022-09/EPA%20PFAS%20Container%20Leaching%20Study%2008122022_0.pdf',
    'https://www.ca5.uscourts.gov/opinions/pub/23/23-60620-CV0.pdf',
    'https://ojs.bibl.u-szeged.hu/index.php/suc/article/download/46555/44919',
    'https://biotech.law.lsu.edu/cphl/history/reports/tuskegee/complete%20report.pdf',
    'https://sitearchives.georgetown.edu/kie-pcsbi/sites/default/files/Ethically%20Impossible%20%28with%20linked%20historical%20documents%29%202.7.13.pdf',
    'https://pure.bond.edu.au/ws/files/149049346/AM_Corrigendum_Supports_Therapeutic_Contribution_of_Acupoint_Tapping.pdf',
    'https://jyx.jyu.fi/bitstreams/dcaa73a4-311c-4190-8849-fad1e1187362/download',
    'https://www.justice.gov/archives/opa/press-release/file/924436/dl',
    'https://journal.iwc.int/index.php/jcrm/article/download/556/281',
    'https://journal.iwc.int/index.php/jcrm/article/download/427/170',
    'https://journal.iwc.int/index.php/jcrm/article/download/428/171',
    'https://www.int-res.com/articles/esr_oa/n025p249.pdf',
    'https://pearl.plymouth.ac.uk/cgi/viewcontent.cgi?article=1169&context=gees-research',
    'https://pearl.plymouth.ac.uk/cgi/viewcontent.cgi?article=2209&context=bms-research',
    'https://digitalcommons.chapman.edu/cgi/viewcontent.cgi?article=1161&context=psychology_articles',
    'https://scholarship.claremont.edu/cgi/viewcontent.cgi?article=1213&context=pitzer_fac_pub',
    'https://scholarworks.boisestate.edu/cgi/viewcontent.cgi?article=1098&context=chem_facpubs'];
  for(const paper of docs.slice(-5)){
    for(const url of [paper.split('?')[0],paper.replace(/article=\d+/,'article=new'),paper+'&next=1',
      paper.replace(/context=.*/,'context=other')]) assert.equal(reportURL(url),'');
  }
  assert.equal(reportURL(docs.at(-2).replace('pitzer_fac_pub','psychology_articles')),'');
  const europe='https://europepmc.org/articles/PMC5502906';
  assert.equal(reportURL(europe+'?pdf=render#page=3'),'https://europepmc.org/api/getPdf?pmcid=PMC5502906');
  for(const url of [europe,europe+'?pdf=render&ref=a',europe+'?pdf=1',europe+'?pdf=render&pdf=render'])
    assert.equal(reportURL(url),'');
  for(const suffix of ['','?pdfid=1','?pdfid=460&next=1'])
    assert.equal(reportURL('https://www.aeaweb.org/conference/2010/retrieve.php'+suffix),'');
  const ssrn='https://papers.ssrn.com/sol3/papers.cfm';
  const plos='https://journals.plos.org/plosone/article';
  const comment='/comment?id=10.1371/annotation/9dafbd6f-91ab-4479-ae56-27e983d6e077';
  const id='?id=10.1371/journal.pone.0303032';
  const comp=plos.replace('plosone','ploscompbiol'),compId='?id=10.1371/journal.pcbi.1007258';
  assert.equal(reportURL(comp+compId),comp+compId);
  for(const bad of [plos+compId,comp+id,comp+comment,comp+compId+'&type=other',comp+'/file'+compId])
    assert.equal(reportURL(bad),'');
  for(const suffix of ['',id+'&type=printable','/file'+id,'/file'+id+'&type=supplementary',
    id.replace('pone','pmed'),'/comment'+id,comment.slice(0,-1),comment+'&redirect=external'])
    assert.equal(reportURL(plos+suffix),'');
  for(const suffix of ['','?abstract_id=0','?id=1234','?abstract_id=5711653&v=1','?abstract_id=abc'])
    assert.equal(reportURL(ssrn+suffix),'');
  for(const query of ['','?content=pdf&seqNo=123456','?content=pdf&seqNo=171690&extra=yes'])
    assert.equal(reportURL('https://www.wicourts.gov/sc/opinion/DisplayDocument.pdf'+query),'');
  for(const url of [...docs,index,'https://www.env.go.jp/kijun/oto2.html',
    'https://openresearch-repository.anu.edu.au/items/609ab83e-4564-46cb-948c-2d52d2233ba0',
    'https://food.ec.europa.eu/plants/pesticides/approval-active-substances-safeners-and-synergists/renewal-approval/neonicotinoids_en',
    'https://ora.ox.ac.uk/objects/uuid:9a487cdb-d7a0-4d18-9943-3781a5e44e60',
    'https://researcharchive.lincoln.ac.nz/items/5dc774df-b100-41eb-865d-3811b924a985',
    ssrn+'?abstract_id=5711653',
    plos+id,plos+comment,plos+'/file'+id+'&type=printable',
    'https://www.gla.ac.uk/news/archiveofnews/2024/june/headline_1086643_en.html',
    'https://www.propublica.org/article/how-we-analyzed-the-compas-recidivism-algorithm',
    'https://www.propublica.org/article/technical-response-to-northpointe',
    'https://www.inchem.org/documents/ehc/ehc/ehc195.htm',
    'https://caselaw.nationalarchives.gov.uk/ewca/crim/2021/577',
    'https://www.legislation.gov.uk/ukpga/2024/14/enacted',
    'https://www.judgments.fedcourt.gov.au/judgments/Judgments/fca/single/2021/2021fca0634',
    'https://www.judgments.fedcourt.gov.au/judgments/Judgments/fca/single/2026/2026fca1029',
    'https://stat.ethz.ch/R-manual/R-devel/library/stats/html/fisher.test.html',
    'https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html',
    'https://www.rba.gov.au/publications/bulletin/2018/sep/money-in-the-australian-economy.html',
    'https://www.fenimorefarm.org/explore/',
    'https://www.nist.gov/pml/fall-parity/reversal-parity-law-nuclear-physics',
    'https://www.jstage.jst.go.jp/article/ajscs/19/0/19_0_95/_article/-char/ja',
    'https://www.luegensteinmuseum-wuerzburg.com/ueber-die-luegensteine/',
    'https://www.spektrum.de/kolumne/johann-beringer-und-die-wuerzburger-luegensteine/1734820',
    'https://www.penn.museum/about/statements-and-policies/morton-cranial-collection',
    'https://www.marxists.org/reference/archive/lysenko/works/1940s/report.htm',
    'https://talkorigins.org/faqs/dover/kitzmiller_v_dover_decision.html',
    'https://talkorigins.org/faqs/dover/kitzmiller_v_dover_decision2.html',
    'https://law.justia.com/cases/federal/district-courts/new-york/nysdce/1:2022cv01461/575368/54/',
    'https://talkorigins.org/faqs/mclean-v-arkansas.html',
    'https://law.justia.com/cases/federal/appellate-courts/ca7/07-1662/07-1662-2008-01-03-opinion-2011-02-25.html',
    'https://talkorigins.org/faqs/archaeopteryx/forgery.html',
    'https://www.bco-dmo.org/dataset/831202/description',
    'https://roderic.uv.es/items/960acb18-4e79-46e9-94d0-46985717c86f',
    'https://www.asha.org/policy/tr2004-00260/',
    'https://www.asha.org/policy/ps2004-00218/',
    'https://www.nice.org.uk/guidance/cg170/chapter/Recommendations',
    'https://www.musictherapy.org.nz/journal/2021-2/',
    'https://www.noaa.gov/news-release/noaa-and-partners-find-smaller-than-anticipated-hypoxic-zone-in-gulf-of-america',
    'https://api.parliament.uk/historic-hansard/commons/1986/oct/24/food-protection',
    'https://publications.gc.ca/site/eng/9.926585/publication.html',
    'https://www.iisd.org/ela/blog/algal-blooms-matter/',
    'https://www.data.jma.go.jp/eqev/data/higai/higai-1995.html',
    'https://gulfwatchalaska.org/monitoring/lingering-oil/lingering-oil-weathering-and-tracking/',
    'https://quackwatch.org/related/ttresponse/',
    'https://web.mit.edu/6.033/2004/wwwdocs/papers/Therac_1.html',
    'https://web.mit.edu/6.033/2004/wwwdocs/papers/Therac_2.html',
    'https://web.mit.edu/6.033/2004/wwwdocs/papers/Therac_3.html',
    'https://web.mit.edu/6.033/2004/wwwdocs/papers/Therac_4.html',
    'https://web.mit.edu/6.033/2004/wwwdocs/papers/Side_bar_2.html',
    'https://www.fda.gov/media/73141/download',
    'https://briandeer.com/mmr/lancet-paper.htm',
    'https://www.who.int/news/item/11-12-2025-statement-gacvs-vaccines-autism',
    'https://www.fda.gov/drugs/fraudulent-products/fda-warns-about-heavy-metal-poisoning-associated-certain-unapproved-ayurvedic-drug-products',
    'https://www.iisd.org/ela/research_projects/atmospheric-mercury/',
    'https://publications.iarc.who.int/Book-And-Report-Series/Iarc-Monographs-On-The-Identification-Of-Carcinogenic-Hazards-To-Humans/Tobacco-Smoke-And-Involuntary-Smoking-2004',
    'https://www.mhlw.go.jp/stf/shingi2/0000070496.html',
    'https://www.mhlw.go.jp/stf/shingi2/0000088825.html',
    'https://news.nd.edu/news/plastic-containers-can-contain-pfas-and-its-getting-into-food/',
    'https://www.ntvg.nl/artikelen/onterechte-diagnose-lithiumintoxicatie-door-gebruik-van-bloedafnamebuizen-met-lithium',
    'https://www.labcorp.com/tests/007708/lithium',
    'https://ltd.aruplab.com/Tests/Pub/0090005',
    'https://www.hhs.gov/ohrp/regulations-and-policy/belmont-report/read-the-belmont-report/index.html',
    'https://www.hhs.gov/ohrp/regulations-and-policy/regulations/45-cfr-46/common-rule-subpart-c/index.html',
    'https://www.cdc.gov/tuskegee/about/timeline.html',
    'https://clintonwhitehouse4.archives.gov/textonly/New/Remarks/Fri/19970516-898.html',
    'https://www.cdc.gov/tuskegee/about/index.html',
    'https://www.cambridge.org/core/journals/cambridge-archaeological-journal/article/times-of-execution-transit-and-use-of-the-palaeolithic-rock-art-of-the-cave-of-altamira-cantabria-spain-a-case-study/CC9F1594A5D7300407AE14236086007C',
    'https://www.lorentz.leidenuniv.nl/history/Friedmann_archive/Friedmann_1922_letter_manuscript/letter/Pages/Friedmann_May_June_1922_0.html',
    'https://www.lorentz.leidenuniv.nl/history/Friedmann_archive/On_the_curvature_of_space/Friedmann_translation.txt',
    'https://www.lorentz.leidenuniv.nl/history/Friedmann_archive/Friedmann_1922_letter_manuscript/Pages/Friedmann_1922_b11.html',
    'https://www.lorentz.leidenuniv.nl/history/Friedmann_archive/',
    'https://animaldiversity.org/accounts/Salamandra_salamandra/',
    'https://medlineplus.gov/ency/article/002404.htm',
    'https://publications.gc.ca/site/eng/9.610673/publication.html',
    'https://publications.gc.ca/site/eng/9.942219/publication.html',
    'https://publications.gc.ca/site/eng/9.963381/publication.html',
    'https://www.dfo-mpo.gc.ca/fisheries-peches/decisions/fm-2024-gp/atl-30-eng.html',
    'https://www.dfo-mpo.gc.ca/fisheries-peches/decisions/fm-2025-gp/atl-20-eng.html',
    'https://www.dfo-mpo.gc.ca/fisheries-peches/decisions/fm-2026-gp/atl-32-eng.html',
    'https://api.parliament.uk/historic-hansard/commons/1934/nov/15/industrial-diseases-asbestosis',
    'https://api.parliament.uk/historic-hansard/commons/1967/jul/10/asbestos-regulations',
    'https://api.parliament.uk/historic-hansard/written-answers/1953/jan/21/hospitals-deaths-and-admissions',
    'https://api.parliament.uk/historic-hansard/commons/1955/feb/04/clean-air-bill']){
    assert.equal(reportURL(url+'#page=3'),url);
    assert.equal(reportURL(url+'?query=1'),'');
    assert.equal(reportURL(url+'extra'),'');
  }
  for(const url of [
    'https://www.ftc.gov/news-events/news/press-releases/2016/03/ftc-charges-volkswagen-deceived-consumers-its-clean-diesel-campaign',
    'https://www.justice.gov/archives/opa/pr/volkswagen-ag-sentenced-connection-conspiracy-cheat-us-emissions-tests',
  ]){
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?query=1'),'');
  }
  docs.push(europe+'?pdf=render');
  for(const [host,from,to] of [
    ['fundacionmonteverde.cl','/05/','/15/'],['open.uct.ac.za','/content','/metadata'],
    ['www.sahumanities.org','/download/','/view/'],['pure.au.dk','/10.1515','/other'],
    ['www.env.go.jp','900399368','current'],['www.courts.go.jp','35923','draft'],
    ['www.pref.okinawa.jp','futenma','other'],['www.jmlr.org','20-1335','20-1336'],
    ['www.iqwig.de','a05-20c','a05-20d'],['www.iqwig.de','_1-1_','_1-2_']
  ]){
    const original=docs.find(url=>new URL(url).hostname===host && url.includes(from));
    assert.ok(original,host+' '+from);
    assert.equal(reportURL(original.replace(from,to)),'');
  }
  const run=ok=>monitorReports([article('archaeology',docs)],{pause:echo,request:async()=>
    new Response(ok?'%PDF-1.4':'<p>Sign in</p>',{headers:{'content-type':ok?'application/pdf':'text/html'}})});
  assert.equal((await run(true)).counts.retrieved,docs.length);
  assert.deepEqual((await run(false)).pages.map(p=>p.state),docs.map(()=>'unexpected-content'));
});
test('Figshare PDF links use a verified item and file pair without requesting download URLs',async()=>{
  assert.equal(reportURL('https://ndownloader.figshare.com/files/39493661'),
    'https://api.figshare.com/v2/articles/22220453/files/39493661');
  assert.equal(reportURL('https://ndownloader.figshare.com/files/5114980'),
    'https://api.figshare.com/v2/articles/3277234/files/5114980');
  const source='https://ndownloader.figshare.com/files/43576896';
  const endpoint='https://api.figshare.com/v2/articles/24742710/files/43576896';
  assert.equal(reportURL(source+'#page=206'),endpoint);
  assert.equal(reportURL('https://ndownloader.figshare.com/files/70706786'),
    'https://api.figshare.com/v2/articles/34802492/files/70706786');
  for(const [id,article] of [
    ['24704428','12967918'],['43957491','24962187'],['69677571','34078374'],
    ['4759240','3053572'],['13184939','7166573'],['386019','136146'],
    ['4141645','2498770'],['3719563','2086345']
  ]) {
    assert.equal(reportURL('https://ndownloader.figshare.com/files/'+id),
      'https://api.figshare.com/v2/articles/'+article+'/files/'+id);
  }
  for(const url of [source+'9',source+'?file=1',endpoint,source+'/preview']) assert.equal(reportURL(url),'');
  const file={id:43576896,name:'Thesis.pdf',size:1501056,is_link_only:false,
    mimetype:'application/pdf',computed_md5:'a'.repeat(32)};
  const run=(data,previous,mime='application/json')=>monitorReports([article('thesis',[source])],
    {pause:echo,previous,request:async(target,options)=>{
      assert.equal(target,endpoint);
      assert.equal(options.redirect,'manual');
      return new Response(JSON.stringify({...file,...data}),{headers:{'content-type':mime}});
    }});
  const before=await run({});
  assert.equal(before.counts.retrieved,1);
  assert.equal((await run({download_url:'https://invalid.example/new'},before)).pages[0].changed,false);
  for(const change of [{size:12},{name:'new.pdf'},{computed_md5:'b'.repeat(32)}])
    assert.equal((await run(change,before)).pages[0].changed,true);
  for(const bad of [{id:70706786},{size:0},{name:'other.txt'},{is_link_only:true},
    {mimetype:'text/html'},{computed_md5:'?'},{computed_md5:null}])
    assert.equal((await run(bad)).pages[0].state,'unexpected-content');
  assert.equal((await run({},null,'text/html')).pages[0].state,'unexpected-type');
});
test('Figshare table metadata must match the registered extension and MIME type',async()=>{
  for(const [id,name,mimetype] of [
    [386019,'Dataset_S3.xls','application/vnd.ms-excel'],
    [13184939,'pbio.2007008.s007.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
  ]) {
    const url='https://ndownloader.figshare.com/files/'+id;
    const file={id,name,mimetype,size:1000,is_link_only:false,computed_md5:'f'.repeat(32)};
    const run=async data=>(await monitorReports([article('table',[url])],{
      request:async target=>{
        assert.ok(target.startsWith('https://api.figshare.com/v2/articles/'));
        return Response.json({...file,...data});
      }
    })).pages[0].state;
    assert.equal(await run({}),'retrieved');
    for(const bad of [{name:'a.xlsm'},{mimetype:'text/html'},{id:id+1},
      {name:'a.pdf',mimetype:'application/pdf'}]) assert.equal(await run(bad),'unexpected-content');
  }
});
test('CaltechAUTHORS checks the cited public PDF record and never requests temporary storage',async()=>{
  const url='https://authors.library.caltech.edu/records/mgsba-68448/files/jgrd766.pdf';
  const anderson='https://authors.library.caltech.edu/records/3cqmp-9q965/files/ANDpr33b.pdf';
  assert.equal(reportURL(anderson),anderson.replace('/records/','/api/records/'));
  assert.equal(reportURL(anderson.replace('ANDpr33b','ANDpr34z')),'');
  const endpoint=url.replace('/records/','/api/records/');
  const item={key:'jgrd766.pdf',status:'completed',mimetype:'application/pdf',access:{hidden:false},
    links:{self:endpoint},size:925004,checksum:'md5:'+'a'.repeat(32)};
  assert.equal(reportURL(url+'#page=5'),endpoint);
  assert.equal(reportURL(endpoint),'');
  const run=(changes,previous)=>monitorReports([article('snow',[url])],{pause:echo,previous,
    request:async(target,options)=>{
      assert.equal(target,endpoint);
      assert.equal(options.redirect,'manual');
      return Response.json({...item,...changes});
    }});
  const before=await run({});
  assert.equal(before.counts.retrieved,1);
  assert.equal((await run({updated:'new'},before)).pages[0].changed,false);
  for(const change of [{size:100},{checksum:'md5:'+'b'.repeat(32)}])
    assert.equal((await run(change,before)).pages[0].changed,true);
  for(const change of [{key:'other.pdf'},{access:{hidden:true}},{links:{self:'other'}},{status:'pending'},
    {checksum:null},{size:0},{mimetype:'text/html'}])
    assert.equal((await run(change)).pages[0].state,'unexpected-content');
});

test('the cruise data and expedition report share a listing with the exact file, checksum and link',async()=>{
  const csv='https://datadocs.bco-dmo.org/dataset/831202/file/YVVZwrVhg5QMzw/Pb.csv';
  const pdf='https://datadocs.bco-dmo.org/docs/302/geotraces/KH-09-5/data_docs/hakuhomaru_kh-09-5.pdf';
  const target='https://www.bco-dmo.org/dataset/831202/description';
  const listing='<strong>Pb.csv</strong><span>MD5:'+'a'.repeat(32)+'</span><a href="'+pdf+'">Report</a>';
  for(const url of [csv,pdf]){
    assert.equal(reportURL(url),target);
    assert.equal(reportURL(url+'?download=1'),'');
  }
  const run=body=>monitorReports([article('water',[csv,pdf])],{pause:echo,request:async url=>{
    assert.equal(url,target);
    return new Response(body,{headers:{'content-type':'text/html'}});
  }});
  const found=await run(listing);
  assert.equal(found.counts.retrieved,1);
  for(const bad of ['Pb.csv','MD5:',pdf]) assert.equal((await run(listing.replace(bad,''))).pages[0].state,'unexpected-content');
});
test('the GI04 manuscript must occur exactly once in the cited MIT bundle',async()=>{
  const id='88b0383f-44b7-44e8-a36b-22ada3cfd703';
  const url='https://dspace.mit.edu/server/api/core/bitstreams/'+id+'/content';
  const target='https://dspace.mit.edu/server/api/core/bundles/7bb540d3-2ceb-4b8d-87ac-9387ea30eef3/bitstreams';
  assert.equal(reportURL(url+'#page=42'),target);
  assert.equal(reportURL(target),'');
  const record={id,type:'bitstream',name:'Impact.pdf',bundleName:'ORIGINAL',sizeBytes:900,
    checkSum:{checkSumAlgorithm:'MD5',value:'d'.repeat(32)}};
  const run=(bitstreams,href=target)=>monitorReports([article('water',[url])],{pause:echo,
    request:async ref=>{
      assert.equal(ref,target);
      return Response.json({_links:{self:{href}},_embedded:{bitstreams}});
    }});
  assert.equal((await run([record])).counts.retrieved,1);
  for(const rows of [[],[record,record],[{...record,id:'none'}],[{...record,bundleName:'LICENSE'}]])
    assert.equal((await run(rows)).pages[0].state,'unexpected-content');
  assert.equal((await run([record],url)).pages[0].state,'unexpected-content');
});

test('MIT download references monitor the stable PDF record without following storage links',async()=>{
  const id='1a054e38-29b9-49f6-91ed-1283807d4df3';
  const url='https://dspace.mit.edu/server/api/core/bitstreams/'+id;
  const file={id,type:'bitstream',bundleName:'ORIGINAL',sizeBytes:100,name:'article.pdf',
    checkSum:{checkSumAlgorithm:'MD5',value:'a'.repeat(32)}};
  const run=(data,previous,mime='application/hal+json;charset=UTF-8')=>monitorReports(
    [article('bar',[url+'/content#page=3'])],{pause:echo,previous,request:async(target,options)=>{
      assert.equal(target,url);
      assert.equal(options.redirect,'manual');
      return new Response(JSON.stringify({...file,...data}),{headers:{'content-type':mime}});
    }});
  const before=await run({});
  assert.equal(before.counts.retrieved,1);
  assert.equal((await run({_links:{self:'temporary'}},before)).pages[0].changed,false);
  assert.equal((await run({sizeBytes:101},before)).pages[0].changed,true);
  assert.equal((await run({checkSum:{...file.checkSum,value:'b'.repeat(32)}},before)).pages[0].changed,true);
  for(const change of [{id:'other'},{bundleName:'THUMBNAIL'},{checkSum:null},{name:'other.txt'},{sizeBytes:0}])
    assert.equal((await run(change)).pages[0].state,'unexpected-content');
  assert.equal((await run({},null,'text/html')).pages[0].state,'unexpected-type');
});
test('a change of column in the public trial sheet is visible even if the row total stays the same',async()=>{
  const url='https://quackwatch.org/related/ttdata/';
  assert.equal(reportURL(url+'extra/'),'');
  const run=(a,b,previous)=>monitorReports([article('trial',[url])],{pause:echo,previous,
    request:async()=>new Response(`<table><tr><td>${a}</td><td>${b}</td><td>1</td></tr></table>`,
      {headers:{'content-type':'text/html'}})});
  const first=await run('C','');
  const moved=await run('','C',first);
  assert.equal(moved.pages[0].textChanged,true);
  assert.equal((await run(' ',' C ',moved)).pages[0].textChanged,false);
});
test('non-text changes remain in review behind changed HTML text',async()=>{
  const cases=[article('style',[agency]),article('words',[agency.replace('example','changed')])];
  const check=(pass,previous)=>monitorReports(cases,{pause:echo,previous,request:async url=>{
    const changed=pass===2&&url.endsWith('changed.html');
    const body='<html><style>p{color:'+pass+'}</style><script>t='+pass+';if (a < b) go()</SCRIPT>'
      +'<!-- '+pass+' --><p title="a > b" class="c'+pass+'">  2026   年 '+(changed?'訂正':'発行')
      +'</p><a href="doc'+pass+'.pdf">本文</a></html>';
    return new Response(body,{headers:{'content-type':'text/html; charset="UTF-8"'}});
  }});
  const first=await check(1);
  assert.equal(first.counts.textCompared,0);
  const next=await check(2,first);
  assert.equal(next.counts.changed,2);
  assert.equal(next.counts.textCompared,2);
  assert.equal(next.counts.textChanged,1);
  assert.deepEqual(next.pages.map(p=>p.textChanged),[false,true]);
  const {queue}=reviewQueue(cases,{reports:[next]});
  assert.deepEqual(queue.map(c=>c.slug),['words','style']);
  assert.match(queue[1].reasons.join(' '),/抽出テキストに差なし/);
  const old={pages:first.pages.map(({url,sha256})=>({url,sha256}))};
  const legacy=await check(2,old);
  assert.equal(legacy.counts.textCompared,0);
  assert.equal(legacy.counts.changed,2);
  first.pages[0].textMethod='older';
  assert.equal((await check(2,first)).pages[0].textChanged,null);
});

test('no textual equality is claimed for documents without extractable text',async()=>{
  const cases=[article('alpha',[agency])];
  const check=(body,mime,previous)=>monitorReports(cases,{pause:echo,previous,
    request:async()=>new Response(body,{headers:{'content-type':mime}})});
  const first=await check('<p>例</p>','text/html');
  for(const [body,mime] of [['%PDF-1.6','application/pdf'],['<script>1</script>','text/html'],
    ['<p>文</p><!--','text/html'],['<p>example</p>','text/html; charset=invalid'],
    [Uint8Array.of(255,255),'text/html'],['<p>文</p><style>abc','text/html']]) {
    const next=await check(body,mime,first);
    assert.equal(next.pages[0].textChanged,null);
    assert.equal(next.pages[0].changed,true);
  }
});

test('additional archive and research URLs follow tightly scoped path and query rules',()=>{
  for(const id of ['ncomms2783','ncomms3747','ncomms10641.pdf','hdy195536.pdf','hdy195628.pdf','23856.pdf']){
    const url='https://www.nature.com/articles/'+id;
    assert.equal(reportURL(url),url+'?error=cookies_not_supported');
    for(const suffix of ['/figures/1','?action=test','.txt']) assert.ok(!reportURL(url+suffix));
  }
  for(const path of ['www.gutenberg.org/cache/epub/1234/pg1234.txt','www.gutenberg.org/files/123/123-h/123-h.htm',
    'www.riken.jp/en/news_pubs/research_news/pr/2014/20140401_2/','www.atsdr.cdc.gov/toxprofiles/tp66.pdf',
    'www.atsdr.cdc.gov/HAC/hair_analysis/hairanalysis.pdf',
    'publications.parliament.uk/pa/cm200910/cmselect/cmsctech/45/45.pdf','www.osti.gov/servlets/purl/5144772',
    'www.accessdata.fda.gov/cdrh_docs/pdf22/P220026B.pdf','www.jstage.jst.go.jp/article/jjpsy/85/2/85_85.13016/_pdf/-char/ja',
    'www.legislation.gov.uk/wsi/2012/2978/made','yoda.yale.edu/wp-content/uploads/2023/01/York-rhBMP-2-Final-Report.pdf',
    'www.povertyactionlab.org/sites/default/files/research-paper/33%20Textbooks%20Kenya.pdf',
    'www.osti.gov/biblio/5716119','www.povertyactionlab.org/evaluation/textbooks-and-test-scores-kenya',
    'www.socialscienceregistry.org/trials/2197','epic.uchicago.in/publication/maharashtra-star-ratings/',
    'epic.uchicago.in/wp-content/uploads/2020/11/Information-Disclosure.pdf',
    'www.mext.go.jp/content/20250924-mxt_kyokasyo01-000045017_1.pdf',
    'www.fda.gov/cosmetics/cosmetics-news-events/fda-releases-data-agencys-2023-testing-talc-containing-cosmetic-products-asbestos',
    'www.fda.gov/news-events/press-announcements/fda-converts-novel-alzheimers-disease-treatment-traditional-approval',
    'www.iwanami.co.jp/news/n29826.html',
    'www.eso.org/public/news/eso2208-eht-mw/','opentextbc.ca/physicalgeology2ed/chapter/10-3-geological-renaissance-of-the-mid-20th-century/',
    'www.nasa.gov/history/a-new-discovery/','www.bpo.gr.jp/?p=11824&meta_key=2023']) {
    const url='https://'+path;
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?redirect=1'),'');
    assert.equal(reportURL(url+'/test'),'');
  }
  for(const path of ['www.gutenberg.org/cache/epub/1234/pg123.txt','www.bpo.gr.jp/?p=11824&meta_key=other',
    'www.socialscienceregistry.org/trials/search','epic.uchicago.in/wp-content/uploads/2020/21/test.pdf',
    'www.mext.go.jp/content/20250924-mxt_kyokasyo01-000045017_1.html',
    'www.accessdata.fda.gov/drugsatfda_docs/label/2026/210365s024s029s030s000lbl.pdf',
    'www.fda.gov/news-events/other/article','www.iwanami.co.jp/news/catalog.html',
    'www.accessdata.fda.gov/cdrh_docs/pdf22/P210026B.pdf','publications.parliament.uk/pa/cm200910/cmselect/cmsctech/45/46.pdf',
    'www.osti.gov/servlets/purl/example','yoda.yale.edu/wp-content/uploads/2023/01/other.pdf',
    'www.povertyactionlab.org/sites/default/files/research-paper/33%2Ftest.pdf','www.osti.gov/search/123']) {
    assert.equal(reportURL('https://'+path),'');
  }
});

test('official notices, reports and archival sources use the expected identifiers',()=>{
  const valid=[
    'www.data.jma.go.jp/env/ozonehp/report2026/o3assessment2026.pdf',
    'www.jsps.go.jp/j-kousei/sochi/2024-4-2.html',
    'www.jstage.jst.go.jp/article/jhs/56/6/56_6_717/_pdf',
    'www.jstage.jst.go.jp/article/pjab1945/35/2/35_2_99/_pdf',
    'www.jstage.jst.go.jp/article/cytologia1929/5/4/5_4_472/_pdf',
    'www.nhlbi.nih.gov/health/heart/blood-flow',
    'uspstf.ahrq.gov/uspstf/recommendation/menopausal-hormone-therapy-preventive-medication',
    'www.gov.uk/government/statistics/measuring-tax-gaps/3-tax-gaps-excise-including-alcohol-tobacco-and-oils',
    'www.chiropractic.org/immune-function-and-chiropractic-what-does-the-evidence-provide-revised/',
    'www.chiropractic.org/new-study-unveils-relationship-between-chiropractic-care-and-immune-response/',
    'www.bto.org/get-involved/volunteer/projects/bird-ringing-scheme/about-ringing/history-ringing',
    'www.bto.org/learn/about-birds/birdfacts/swallow',
    'www6.slac.stanford.edu/news/2026-01-29-x-rays-slacs-synchrotron-reveal-star-maps-centuries-old-manuscript',
    'www.orau.org/health-physics-museum/collection/radioactive-quack-cures/pills-potions-and-other-miscellany/radithor.html',
    'sites.pitt.edu/~jdnorton/teaching/HPS_0410/chapters/origins_pathway/On-the_electrodynamics/index.html',
    'en.wikisource.org/wiki/On_the_Relative_Motion_of_the_Earth_and_the_Luminiferous_Ether',
    'www.jstage.jst.go.jp/article/ase1911/94/3/94_3_325/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/jaqua1957/28/4/28_4_269/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/chitoka/43/0/43_KJ00005483557/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/geosocabst/2007/0/2007_0_79/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/pacjpa/74/0/74_2EV015/_pdf/-char/ja',
    'www.ktv.jp/corp/history/',
    'www.bmj.com/content/349/bmj.g7346/T2',
    'www.kokusen.go.jp/news/data/n-20161215_2.html',
    'www.kokusen.go.jp/pdf/n-20161215_2.pdf',
    'www.jstage.jst.go.jp/article/cookeryscience/42/4/42_255/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/shokueishi/55/1/55_55/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/mibyou1998/12/2/12_2_296/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/jfw/12/1/12_17/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/driftological/20/0/20_21/_pdf/-char/ja',
    'www.jstage.jst.go.jp/article/membrane/35/4/35_160/_article/-char/ja/',
    'www.chem.ucla.edu/~craigim/pdfmanuals/misc/Lucent_researchreview.pdf',
    'www.kyoto-u.ac.jp/uni_int/kitei/reiki_honbun/w002RG00001171.html',
    'www.govinfo.gov/content/pkg/STATUTE-82/pdf/STATUTE-82-Pg815.pdf',
    'www.govinfo.gov/content/pkg/FR-1971-04-27/pdf/FR-1971-04-27.pdf',
    'www.govinfo.gov/content/pkg/FR-2009-08-04/html/E9-18619.htm',
    'www.ftc.gov/sites/default/files/documents/reports_annual/annual-report-1932/ar1932_0.pdf',
    'www.legislation.gov.uk/eudr/2012/18/pdfs/eudr_20120018_adopted_en.pdf',
    'www.griffith.ox.ac.uk/discoveringTut/journals-and-diaries/season-4/journal.html',
    'www.accc.gov.au/system/files/public-registers/undertaking/964065-1-Undertaking.pdf',
    'consumeraffairs.gov.in/public/upload/files/CP%20Act%202019_1732700731.pdf'
  ];
  for(const path of valid) {
    const url='https://'+path;
    assert.equal(reportURL(url+'#page=2'),url);
    for(const bad of [url+'?next=1',url+'/extra','http://'+path]) assert.equal(reportURL(bad),'');
  }
  for(const path of ['www.data.jma.go.jp/env/ozonehp/report2026/o3assessment2025.pdf',
    'www.jsps.go.jp/j-kousei/sochi/other.html','www.jstage.jst.go.jp/article/jhs/56/6/55_6_717/_pdf',
    'www.ftc.gov/sites/default/files/documents/reports_annual/annual-report-1932/ar1933_0.pdf',
    'www.ftc.gov/system/files/documents/commission_decision_volumes/volume-15/vol14.pdf',
    'en.wikisource.org/wiki/Special:Random','digital.csic.es/bitstream/10261/15776/1/other.html',
    'www.legislation.gov.uk/eudr/2012/18/pdfs/eudr_201119_adopted_en.pdf',
    'ntrs.nasa.gov/api/citations/100/downloads/101.pdf','www.govinfo.gov/content/pkg/STATUTE-82/pdf/STATUTE-81-Pg815.pdf',
    'www.govinfo.gov/content/pkg/FR-1971-04-27/pdf/FR-1971-04-28.pdf',
    'consumeraffairs.gov.in/public/upload/files/test%2Fother.pdf']) assert.equal(reportURL('https://'+path),'');
});

test('downloads with temporary redirects use one stable citation per repository record',async()=>{
  const nasa='https://ntrs.nasa.gov',nipr='https://nipr.repo.nii.ac.jp';
  const links=[nasa+'/api/citations/123/downloads/123.pdf',nipr+'/record/1666/files/KJ00000012298.pdf'];
  const expected=[nasa+'/citations/123',nipr+'/records/1666'];
  for(const [i,url] of links.entries()) {
    assert.equal(reportURL(url+'#page=3'),expected[i]);
    assert.equal(reportURL(url+'?id=7'),'');
  }
  const called=[];
  const result=await monitorReports([article('test',[...links,...expected])],{pause:echo,request:async(url,options)=>{
    assert.equal(options.redirect,'manual');
    called.push(url);
    return new Response('ok');
  }});
  assert.deepEqual(called,expected);
  assert.equal(result.counts.eligibleReferences,4);
  assert.equal(result.counts.targets,2);
});

test('one numbered reference can carry several notices, in different articles',()=>{
  const rows=[{slug:'a',number:1,review:true},{slug:'a',number:1,review:true},
    {slug:'a',number:2,review:false},{slug:'b',number:1,review:false}];
  assert.deepEqual(noticeCounts(rows),{noticeReferences:4,noticeSources:3,noticeArticles:2,
    review:2,reviewSources:1,reviewArticles:1});
});

test('review distinguishes one non-abstract source from a set of abstracts or several texts',()=>{
  const cases=['one','none','two'].map(s=>article(s,[med(1),med(2)]));
  cases[0].references[0].scope='原著本文';
  cases[0].references[1].scope='書誌のみ';
  for(const r of cases[2].references) r.scope='原資料';
  const result=reviewQueue(cases);
  assert.equal(result.counts.oneSource,0);
  assert.equal(result.counts.oneBeyondAbstract,1);
  assert.equal(result.counts.abstractOrBibliographyOnly,1);
  assert.deepEqual(result.queue.filter(c=>c.reasons.some(s=>s.includes('要旨・書誌以外'))).map(c=>c.slug),['one']);
});

function jointReports() {
  const slug='paper-check';
  const target=article(slug,[med(50),med(60)]);
  target.publications={items:[1,2].map(number=>({number,url:med(number),outcome:'撤回',noticeUrl:med(60)}))};
  const issue={slug,number:2,identifiers:['pmid:60'],types:['Retraction of Publication'],review:true,
    links:['1','2'].map(pmid=>({pmid,type:'Retraction of',relation:'issued',citedAs:[]}))};
  const alerts=target.publications.items.flatMap(({number})=>[
    {slug,number,identifiers:['pmid:'+number],types:['Retracted Publication'],review:false,
      links:[{pmid:'60',type:'Retraction in',relation:'received',citedAs:[number]}]},
    {...structuredClone(issue),number,review:false}]);
  return {target,ordinary:{alerts:[issue]},papers:{referenceKind:'paper',alerts,errors:[]}};
}

test('review joins both directions of a shared notice and preserves unrelated alerts and changes',()=>{
  const {target,ordinary,papers}=jointReports();
  papers.alerts[0].review=true;
  papers.alerts[0].links.push({type:'Erratum in',relation:'received',pmid:'72'});
  ordinary.changes=[{slug:target.slug,number:2,change:'appeared'}];
  const reports=[papers,ordinary];
  const original=structuredClone(reports);
  const result=reviewQueue([target],{reports});
  assert.deepEqual(result.linkedPaperNotices,[{slug:target.slug,number:2,identifiers:['pmid:60'],papers:[1,2]}]);
  const why=result.queue[0].reasons;
  assert.ok(why.includes('論文番号別の関連書誌の確認 [1]'));
  assert.ok(why.includes('訂正・撤回などの通知に変化 [2]'));
  assert.ok(!why.includes('関連書誌の確認 [2]'));
  assert.deepEqual(reports,original);
});

test('review only groups warnings that match the recorded stage on each paper',()=>{
  const {target,ordinary,papers}=jointReports();
  for(const row of [...ordinary.alerts,...papers.alerts]) {
    const issued=row.links[0].relation==='issued';
    row.types=issued?['Expression of Concern']:[];
    for(const l of row.links) l.type=issued?'Expression of concern for':'Expression of concern in';
  }
  const matches=()=>reviewQueue([target],{reports:[ordinary,papers]}).linkedPaperNotices;
  assert.deepEqual(matches(),[]);
  for(const item of target.publications.items) item.outcome='懸念表明';
  assert.deepEqual(matches()[0].papers,[1,2]);
  papers.alerts[0].links[0].type='Erratum in';
  assert.deepEqual(matches(),[]);
});

test('previous checks require a complete result with the same source, notice and date range',()=>{
  const {target,ordinary}=jointReports();
  const run=(notes=[],asOf='2026-06-01')=>reviewQueue([target],{reports:[ordinary],notes,asOf});
  const first=run(),[{key}]=first.noticeChecks;
  assert.match(key,/^[0-9a-f]{64}$/);
  const note={key,slug:target.slug,kind:'source',number:2,identifier:'pmid:60',
    checked:'2026-06-01',status:'書誌確認',finding:'二つの原報への撤回通知。'};
  const notes=[note];
  const before=structuredClone(ordinary);
  const reviewed=run(notes);
  assert.equal(reviewed.counts.previousNotes,1);
  assert.equal(reviewed.noticeChecks[0].previous.finding,note.finding);
  assert.deepEqual(reviewed.queue,first.queue);
  assert.deepEqual(ordinary,before);
  ordinary.alerts[0].links.reverse();
  assert.equal(run(notes).counts.previousNotes,1);
  assert.equal(run(notes,'2026-05-31').counts.previousNotes,0);
  for(const fields of [{number:1},{kind:'paper'},{slug:'other'},{identifier:'pmid:61'}]) {
    assert.equal(run([{...note,...fields}]).counts.previousNotes,0);
  }
  ordinary.errors=[{ids:['pmid:60']}];
  assert.equal(run(notes).noticeChecks[0].key,null);
  ordinary.errors=[];
  for(const fields of [{reference:'new page'},{type:'Erratum for'},{relation:'received'},
    {doi:'10.1234/extra'},{pmid:'40'},{citedAs:[3]}]) {
    ordinary.alerts=structuredClone(before.alerts);
    Object.assign(ordinary.alerts[0].links[0],fields);
    assert.equal(run(notes).counts.previousNotes,0);
  }
  ordinary.alerts=structuredClone(before.alerts);
  target.references[1].urls=[med(61)];
  assert.equal(run(notes).noticeChecks[0].key,null);
  assert.throws(()=>noteIndex([note,note]),/点検記録/);
  assert.throws(()=>noteIndex([{...note,checked:'2026-02-29'}]),/点検記録/);
  assert.throws(()=>noteIndex([{...note,status:'自動承認'}]),/点検記録/);
});

test('paper checks stay open and a change to the recorded outcome invalidates the old note',()=>{
  const {target,papers}=jointReports();
  papers.alerts[0].review=true;
  const run=(notes=[])=>reviewQueue([target],{reports:[papers],notes,asOf:'2026-06-01'});
  const [{key}]=run().noticeChecks;
  const notes=[{key,slug:target.slug,kind:'paper',number:1,identifier:'pmid:1',
    checked:'2026-06-01',status:'内容確認',finding:'原報と撤回を確認。'}];
  assert.equal(run(notes).counts.previousNotes,1);
  assert.deepEqual(run(notes).queue,run().queue);
  target.publications.items[0].outcome='訂正';
  assert.equal(run(notes).counts.previousNotes,0);
  assert.equal(run(notes).counts.noticeChecks,1);
});

test('the editorial log contains valid notes without duplicate keys',()=>{
  const notes=JSON.parse(readFileSync(new URL('../docs/notice-review.json',import.meta.url),'utf8'));
  assert.equal(noteIndex(notes).size,notes.length);
  assert.ok(notes.some(n=>n.kind==='source')&&notes.some(n=>n.kind==='paper'));
});

test('review leaves a notice open when a source, paper, or reciprocal link is missing or conflicting',()=>{
  for(const change of [
    data=>data.papers=null,
    data=>data.papers.errors.push({ids:[]}),
    data=>data.target.publications.items[1].outcome='訂正',
    data=>data.target.publications.items[1].noticeUrl=null,
    data=>data.target.references[1].urls=[med(61)],
    data=>data.ordinary.alerts[0].links.pop(),
    data=>data.ordinary.alerts[0].links[0].relation='received',
    data=>data.ordinary.alerts[0].links[0].doi='10.1234/conflict',
    data=>data.ordinary.alerts[0].types.push('Expression of Concern'),
    data=>data.papers.alerts[0].slug='other',
    data=>data.papers.alerts[2].links=[],
    data=>data.papers.alerts[1].review=true,
    data=>data.papers.alerts[1].links.push({type:'Retraction of',relation:'issued',pmid:'66'})
  ]) {
    const data=jointReports();
    change(data);
    const result=reviewQueue([data.target],{reports:[data.ordinary,data.papers].filter(Boolean)});
    assert.equal(result.counts.linkedPaperNotices,0);
    assert.ok(result.queue[0].reasons.includes('関連書誌の確認 [2]'));
  }
});

test('scanned archival publications must actually have a PDF header',async()=>{
  for(const url of ['https://iiif.wellcomecollection.org/pdf/b22324665','https://articles.adsabs.harvard.edu/pdf/1925PA.....33..252H']){
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?callback=test'),'');
    const res=await monitorReports([article('report',[url])],{pause:echo,request:async()=>new Response('<html>trial</html>',
      {headers:{'Content-Type':'text/html'}})});
    assert.equal(res.pages[0].state,'unexpected-content');
  }
});

test('verified FDA warnings, recall, consumer guidance and historical rule have bounded paths',()=>{
  const warnings='https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/';
  for(const url of [warnings+'total-thermal-imaging-inc-567742-02222019',
    warnings+'colloidal-vitality-llcvital-silver-604885-03062020',
    'https://www.fda.gov/consumers/consumer-updates/breast-cancer-screening-thermogram-no-substitute-mammogram',
    'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/mcdaniel-life-line-llc-issues-voluntary-worldwide-recall-indian-herb',
    'https://www.govinfo.gov/content/pkg/FR-1999-08-17/pdf/99-21253.pdf']) {
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?test=1'),'');
    assert.equal(reportURL(url+'/redirect'),'');
  }
  assert.equal(reportURL(warnings+'total-thermal-imaging-inc-567742-02222018'),'');
  assert.equal(reportURL('https://www.govinfo.gov/content/pkg/FR-1998-08-17/pdf/99-21253.pdf'),'');
  assert.equal(reportURL('https://www.govinfo.gov/content/pkg/FR-1999-08-17/pdf/9-21253.pdf'),'');
});

test('clinical guidance and original reviews use their verified pages or documents',()=>{
  for(const url of ['https://www.aafp.org/afp/2018/1015/p525',
    'https://www.aor.org.uk/home/about-us/what-is-reflexology/',
    'https://www.nice.org.uk/guidance/cg116/chapter/Recommendations',
    'https://njl-admin.nihr.ac.uk/document/download/2004189',
    'https://smw.ch/index.php/smw/article/download/1167/1218',
    'https://www.fda.gov/regulatory-information/search-fda-guidance-documents/cpg-sec-370100-cytotoxic-testing-allergic-diseases']) {
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?file=other'),'');
    assert.equal(reportURL(url+'/download'),'');
  }
  // A different trial is listed alongside the NIHR eczema review in Crossref.
  assert.equal(reportURL('https://njl-admin.nihr.ac.uk/document/download/2014644'),'');
  assert.equal(reportURL('https://smw.ch/index.php/smw/article/download/1167/1217'),'');
});

test('early astronomy papers and the cited edition of Stellar Atmospheres stay in scope',()=>{
  const microscope='https://archive.org/download/in.ernet.dli.2015.52894/2015.52894.Quarterly-Journal-Of-Microscopical-Science--Vol-8.pdf';
  assert.equal(reportURL(microscope),'https://archive.org/metadata/in.ernet.dli.2015.52894');
  assert.equal(reportURL(microscope.replace('Vol-8','Vol-7')),'');
  const scan='https://archive.org/download/in.ernet.dli.2015.212833/2015.212833.Stellar-Atmospheres.pdf';
  assert.equal(reportURL(scan),'https://archive.org/metadata/in.ernet.dli.2015.212833');
  assert.equal(reportURL(scan.replace('/2015.212833','/2015.212834')),'');
  const host='https://link.springer.com/';
  for(const doi of ['10.1007/s10508-012-9966-y','10.1007/s12024-025-01003-w','10.1023/A:1025647527010']) {
    for(const path of ['article/'+doi,'article/'+doi+'/', 'content/pdf/'+doi+'.pdf'])
      assert.equal(sourceKey(host+path),sourceKey('https://doi.org/'+doi));
    for(const path of ['article/'+doi+'/tables/1','article/'+doi+'.pdf','content/pdf/'+doi+'/suppl.pdf'])
      assert(sourceKey(host+path).startsWith('url:'));
  }
  for(const id of ['BF01332580','BF01328424','BF01327395']) {
    const doi='10.1007/'+id;
    for(const path of ['article/'+doi,'article/'+doi+'/','content/pdf/'+doi+'.pdf']) {
      assert.equal(sourceKey(host+path),sourceKey('https://doi.org/'+doi));
      assert.equal(reportURL(host+path),''); // The publisher redirects through a session service.
    }
  }
  for(const path of ['article/10.1007/BF01328424.pdf','article/10.1007/BF01328424/tables/1',
    'content/pdf/10.1007/BF01332580','content/pdf/10.1007/BF01332580-1.pdf','content/pdf/10.1007/BF013325800.pdf'])
    assert(sourceKey(host+path).startsWith('url:'));
  for(const link of ['https://www.harvardmagazine.com/2020/04/feature-vita-cecila-payne-gaposchkin',
    'https://articles.adsabs.harvard.edu/pdf/1927ASSB...47...49L']) {
    assert.equal(reportURL(link),link);
    assert.equal(reportURL(link+'?name=test'),'');
    assert.equal(reportURL(link+'/test'),'');
  }
  assert.equal(reportURL('https://articles.adsabs.harvard.edu/pdf/1927ASSB..47...49L'),'');
});

test('historical journals, a letter and natural history texts use the cited editions',()=>{
  const darwin='https://darwin-online.org.uk/content/contentblock';
  const opts='?basepage=1&itemID=F800&hitpage=1&viewtype=text';
  for(const url of [darwin+opts,'https://www.darwinproject.ac.uk/view/letters/DCP-LETT-3411',
    'https://www.nasonline.org/wp-content/uploads/2024/06/patterson-clair-c.pdf',
    'https://authors.library.caltech.edu/records/5q1f7-93x50',
    'https://people.wku.edu/charles.smith/wallace/S140.htm','https://www.nasonline.org/wp-content/uploads/2024/06/griffin-donald.pdf',
    ...['1917PASP...29..206C','1935ApJ....81..336V','1945MNRAS.105..138M','1995PASP..107.1133T'].map(bib=>'https://articles.adsabs.harvard.edu/pdf/'+bib)])
    assert.equal(reportURL(url),url);
  for(const url of [darwin,darwin+opts+'&itemID=F801',darwin+opts.replace('text','images'),
    'https://www.darwinproject.ac.uk/view/letters/DCP-LETT-x','https://people.wku.edu/charles.smith/wallace/test.htm',
    'https://authors.library.caltech.edu/records/5q1f7-93x50/files/blah.pdf',
    'https://roderic.uv.es/items/a',
    'https://www.nasonline.org/wp-content/uploads/2024/06/news.pdf',
    'https://articles.adsabs.harvard.edu/pdf/1917PASP...29..206','https://articles.adsabs.harvard.edu/pdf/1925PA....33..252H'])
    assert.equal(reportURL(url),'');
});

test('supplementary files and scans require consistent identifiers and filenames',()=>{
  const supplement='https://static-content.springer.com/esm/art%3A10.1038%2Fs41591-025-03675-x/MediaObjects/41591_2025_3675_MOESM1_ESM.pdf';
  const journal='https://nzmj.org.nz/media/pages/journal/vol-136-no-1572/stars/3ecc6790ea-1696473280/stars.pdf';
  const archive='https://archive.org/download/101770367.nlm.nih.gov/101770367.pdf';
  assert.equal(reportURL(archive),'https://archive.org/metadata/101770367.nlm.nih.gov');
  const historical='https://archive.org/download/60510830R.nlm.nih.gov/60510830R.pdf';
  assert.equal(reportURL(historical),'https://archive.org/metadata/60510830R.nlm.nih.gov');
  assert.equal(reportURL(historical.replace('830R.pdf','831R.pdf')),'');
  const scan='https://archive.org/download/jbc.bj.uj.edu.pl.NDIGSTDR047117/NDIGSTDR047117_text.pdf';
  assert.equal(reportURL(scan),'https://archive.org/metadata/jbc.bj.uj.edu.pl.NDIGSTDR047117');
  assert.equal(reportURL(scan.replace('047117_text','044351_text')),'');
  for(const url of ['https://articles.adsabs.harvard.edu/pdf/1971JHA.....2..195F',
    'https://oceanexplorer.noaa.gov/expedition-feature/19biolum-logs-jun20/',
    'https://eclipse.gsfc.nasa.gov/SEsaros/SEsaros057.html',
    'https://eclipse.gsfc.nasa.gov/SEhelp/dates.html',
    'https://www.cambridge.org/engage/api-gateway/coe/assets/orp/resource/item/6b098fa02aa156238b40d894/original/the-saros-cycle-and-thales-of-miletus-reconstructing-the-astronomical-prediction-of-the-585-bc-total-eclipse.pdf',
    'https://eclipse.gsfc.nasa.gov/transit/catalog/VenusCatalog.html']) {
    assert.equal(reportURL(url),url);
    assert.equal(reportURL(url+'?file=other'),'');
    assert.equal(reportURL(url+'/other'),'');
  }
  assert.equal(sourceKey(supplement),'url:'+supplement);
  for(const id of ['news030609-11','d41586-021-03469-4.pdf','423688a.pdf','s41591-025-04045-3.pdf','35069145','nature.2013.12202']) {
    const link='https://www.nature.com/articles/'+id;
    const stable=link+'?error=cookies_not_supported';
    assert.equal(reportURL(link),stable);
    assert.equal(reportURL(stable),stable);
    assert.equal(reportURL(stable+'&code=unused'),'');
    assert.equal(reportURL(link+'?other=value'),'');
  }
  for(const link of [supplement,journal,
    'https://www.atsdr.cdc.gov/toxfaqs/tfacts2.pdf','https://www.ices.on.ca/publications/journal-articles/test/'])
    assert.equal(reportURL(link),link);
  for(const link of [supplement.replace('_2025','_2024'),supplement.replace('41591_','41592_'),
    supplement.replace('_3675_','_3676_'),journal.replace('stars.pdf','other.pdf'),
    'https://www.nature.com/articles/123456a.pdf/test',archive.replace('367.pdf','368.pdf')])
    assert.equal(reportURL(link),'');
});

test('historical sources and agency publications use bounded, matching paths',()=>{
  const paths=[
    'jahis.law.nagoya-u.ac.jp/lawdb/l/210a0061','www.srf.or.jp/about/about.html',
    'www.legislation.gov.uk/ukpga/Edw7/8/42/pdfs/ukpga_19080042_en.pdf',
    'www.imf.org/-/media/websites/imf/imported-full-text-pdf/external/pubs/ft/wp/2014/_wp1434.pdf',
    'www.unscear.org/unscear/en/areas-of-work/fukushima-report-faq.html',
    'www.sec.gov/files/litigation/admin/2024/ia-6573.pdf','www.sec.gov/newsroom/press-releases/2024-36',
    'publikationen.bibliothek.kit.edu/1000010972/901157','www.eso.org/public/archives/releases/sciencepapers/eso2204/eso2204a.pdf',
    'home.cern/science/accelerators/large-hadron-collider','phys-astro.sonoma.edu/brucemedalists/ira-bowen',
    'sites.astro.caltech.edu/~srk/Ay102/Lecture9/Nebulium.pdf','proceedings.mlr.press/v119/engstrom20a/engstrom20a.pdf',
    'aclanthology.org/2024.tacl-1.9/','journals.openedition.org/bibnum/499','www.econstor.eu/bitstream/10419/45314/1/655942777.pdf',
    'aclanthology.org/N19-1061.pdf','aclanthology.org/2023.findings-emnlp.467.pdf',
    'proceedings.neurips.cc/paper_files/paper/2016/file/a486cd07e4ac3d270571622f4f316ec5-Paper.pdf',
    'dam-prod.media.mit.edu/x/2019/01/24/AIES-19_paper_223.pdf','dspace.mit.edu/entities/publication/25684286-3243-4215-af72-fa2626b3847f',
    'blogs.microsoft.com/on-the-issues/2022/06/21/microsofts-framework-for-building-ai-systems-responsibly/',
    'learn.microsoft.com/en-us/azure/ai-services/face/overview-identity','blogs.bing.com/search-quality-insights/2023/2/Building-the-New-Bing/',
    'www.anthropic.com/research/reasoning-models-dont-say-think',
    'eprints.gla.ac.uk/170404/13/170404.pdf','escholarship.org/content/qt6h92v832/qt6h92v832.pdf?t=q5l8ac',
    'www.cdc.gov/mmwr/PDF/wk/mm4626.pdf','acmelab.yale.edu/sites/default/files/1996_automaticity_of_social_behavior.pdf',
    'www.fsc.go.jp/fsciis/attachedFile/download?fileId=02-001&retrievalId=cho20060331050'
  ];
  for(const part of paths) {
    const url='https://'+part;
    assert.equal(reportURL(url+'#page=12'),url);
    for(const bad of ['http://'+part,url+'?other=1',url+'/more','https://name@'+part]) assert.equal(reportURL(bad),'',bad);
  }
  const bad=['www.fsc.go.jp/fsciis/attachedFile/download','www.fsc.go.jp/fsciis/attachedFile/download?fileId=02-001&retrievalId=cho20060331050&next=1',
    'www.legislation.gov.uk/ukpga/Edw7/8/42/pdfs/ukpga_19080043_en.pdf','www.eso.org/public/archives/releases/sciencepapers/eso2204/eso2222a.pdf',
    'www.imf.org/-/media/websites/imf/imported-full-text-pdf/external/pubs/ft/wp/2014/_wp1334.pdf','eprints.gla.ac.uk/170404/13/170504.pdf',
    'proceedings.mlr.press/v119/engstrom20a/other.pdf','escholarship.org/content/qt6h92v832/qt6h92v821.pdf',
    'aclanthology.org/N19-1061.bib','aclanthology.org/other.pdf','dspace.mit.edu/entities/publication/latest',
    'dspace.mit.edu/server/api/core/bitstreams/latest/content',
    'dspace.mit.edu/server/api/core/bitstreams/1a054e38-29b9-49f6-91ed-1283807d4df3/metadata',
    'blogs.bing.com/search-quality-insights/2023/2/redirect%2Fnext/','www.anthropic.com/research/login/new',
    'archive.org/metadata/a','archive.org/download/a/x%2Fy.pdf','archive.org/download/a/other/file.pdf','archive.org/details/scan?url=test'];
  for(const path of bad) assert.equal(reportURL('https://'+path),'',path);
});

test('archived scans check the cited PDF inventory and ignore mirror and traffic data',async()=>{
  const page='https://archive.org/details/book_1864/page/20/mode/2up';
  const first='https://archive.org/download/book_1864/paper.pdf';
  const next='https://archive.org/download/book_1864/other.pdf';
  const lookup='https://archive.org/metadata/book_1864';
  const voyage='https://archive.org/details/india.history.resource.86166/page/n265/mode/1up';
  assert.equal(reportURL(voyage),'https://archive.org/metadata/india.history.resource.86166');
  assert.ok(!reportURL(voyage.replace('86166','86166.evil')));
  for(const ref of [page,first,next]) assert.equal(reportURL(ref+'#page=7'),lookup);
  let calls=0;
  const listing={metadata:{identifier:'book_1864',title:'Book',date:'1864'},
    files:[{name:'paper.pdf',size:'300',sha1:'a'.repeat(40)},{name:'extra.pdf'},{name:'ocr.txt'},
      {name:'Waterston 1913 nature9219131914lock.pdf'},{name:'nested/invalid.pdf'}]};
  const request=async url=>{calls++;assert.equal(url,lookup);return Response.json(listing);};
  const run=(refs,previous,resume=false)=>monitorReports([article('nebula',refs)],{request,pause:echo,previous,resume});
  const a=await run([page,first]);
  assert.equal(calls,1);
  assert.equal(a.pages[0].references.length,2);
  assert.deepEqual(a.pages[0].indexedPDFs,['extra.pdf','paper.pdf','Waterston 1913 nature9219131914lock.pdf']);
  listing.downloads=19;listing.server='example.invalid';listing.files.reverse();
  const stable=await run([first],a);
  assert.equal(stable.pages[0].changed,false);
  assert.equal((await run([page],a,true)).counts.reused,1);
  assert.equal(calls,2);
  const mismatch=await run([first,next],a,true);
  assert.equal(calls,3);
  assert.equal(mismatch.pages[0].state,'unexpected-content');
  assert.equal(mismatch.pages[0].lastRetrieved.sha256,a.pages[0].sha256);
  listing.files.find(f=>f.name==='paper.pdf').sha1='b'.repeat(40);
  assert.equal((await run([first],mismatch)).pages[0].changed,true);
  listing.metadata.identifier='other';
  assert.equal((await run([page])).counts.retrieved,0);
  listing.metadata.identifier='book_1864';
  listing.files.find(f=>f.name==='paper.pdf').private='true';
  assert.equal((await run([first])).counts.retrieved,0);
  listing.metadata['access-restricted-item']='true';
  assert.equal((await run([page])).counts.retrieved,0);
});

test('court records require the cited volume or opinion, including on partial retries',async()=>{
  const id='micro_IA40386407_0207';
  const viewer='https://archive.org/details/'+id+'/'+id+'%2003.%20Volume%20XII%20/page/11768/mode/1up';
  const listing='https://archive.org/metadata/'+id;
  const decision='https://static.case.law/f2d/197/cases/0771-01.json';
  const official='https://tile.loc.gov/storage-services/service/ll/usrep/usrep346/usrep346015/usrep346015.pdf';
  assert.equal(reportURL(viewer),listing);
  assert.equal(reportURL(official),official);
  assert.equal(reportURL(decision),decision);
  for(const invalid of [viewer.replace('0207%20','0208%20'),viewer.replace('XII%20','%2F'),
    official.replace('346015.pdf','346016.pdf'),official.replace('usrep346/','usrep345/'),
    decision.replace('0771','unrelated'),decision+'?page=3']) assert.equal(reportURL(invalid),'');
  const volume=id+' 03. Volume XII .pdf';
  const files=[{name:volume},{name:'catalog.pdf'}];
  const metadata={identifier:id};
  const record={file_name:'0771-01',citations:[{cite:'197 F.2d 771'}],casebody:{opinions:[{text:'Opinion of the court'}]}};
  const request=async url=>{
    if(url===decision) return Response.json(record);
    assert.equal(url,listing);
    return Response.json({metadata,files});
  };
  const run=(refs,previous)=>monitorReports([article('appeal',refs)],{request,pause:echo,previous,resume:!!previous});
  const first=await run([viewer,decision]);
  assert.equal(first.counts.retrieved,2);
  assert.equal((await run([viewer],first)).counts.reused,1);
  const next=viewer.replace('XII','XXVII');
  assert.equal((await run([next],first)).pages[0].state,'unexpected-content');
  metadata['access-restricted-item']='true';
  const limited=await run([viewer]);
  assert.equal(limited.pages[0].state,'restricted-item');
  assert.equal(limited.counts.retrieved,0);
  assert.equal((await run([viewer],limited)).counts.reused,0);
  files[0].private='true';
  assert.equal((await run([viewer])).pages[0].state,'unexpected-content');
  for(const other of [decision.replace('197','198'),decision.replace('0771','0772'),decision.replace('-01','-02')])
    assert.equal((await monitorReports([article('appeal',[other])],{request:async()=>Response.json(record)})).pages[0].state,'unexpected-content');
  record.casebody.opinions=[];
  assert.equal((await run([decision])).counts.retrieved,0);
});

test('PMC supplement served as a binary object must still have PDF bytes',async()=>{
  const url='https://pmc-oa-opendata.s3.amazonaws.com/PMC13323591.1/JAH3-15-e049081-s002.pdf';
  const run=async body=>(await monitorReports([article('rdn',[url])],{
    request:async()=>new Response(body,{headers:{'content-type':'binary/octet-stream'}})})).pages[0].state;
  assert.equal(await run('%PDF-1.7 sample'),'retrieved');
  assert.equal(await run('Not Available'),'unexpected-content');
  assert.equal(reportURL(url.replace('s002','s003')),'');
});
test('conference abstracts and versioned PMC data packages are checked only on supported paths',async()=>{
  const url='https://pmc-oa-opendata.s3.amazonaws.com/PMC11338042.1/ehp13421.s002.codeanddata.acco.zip';
  const abstract='https://studio.m-anage.com/gsa/2020AM/webprogram/Paper355533.html';
  assert.equal(reportURL(abstract),abstract);
  assert.equal(reportURL('https://archive.varsity.co.uk/693.pdf'),'https://archive.varsity.co.uk/693.pdf');
  assert.equal(reportURL('https://archive.varsity.co.uk/693.pdf?item=other'),'');
  assert.equal(reportURL('https://archive.varsity.co.uk/issue/693.pdf'),'');
  assert.equal(reportURL(url),url);
  for(const other of [abstract.replace('Paper','Other'),url.replace('.1/','/'),url.replace('ehp','other'),
    url.replace('.zip','.html'),url+'?version=0',url.replace('pmc-oa-opendata','other')])
    assert.equal(reportURL(other),'');
  const run=async (mime,body)=> (await monitorReports([article('wells',[url])],{
    request:async()=>new Response(body,{headers:{'content-type':mime}})})).pages[0].state;
  assert.equal(await run('text/html','Download'),'unexpected-type');
  assert.equal(await run('application/zip','Not an archive'),'unexpected-content');
  assert.equal(await run('binary/octet-stream','PK\x03\x04sample'),'retrieved');
});

test('NASA LAMBDA spectrum monitoring requires the calibrated table with 43 complete uncertainties',async()=>{
  const url='https://lambda.gsfc.nasa.gov/data/cobe/firas/monopole_spec/firas_monopole_spec_v1.txt';
  const notes='https://lambda.gsfc.nasa.gov/product/cobe/firas_monopole_spect.html';
  for(const u of [url,notes]){
    assert.equal(reportURL(u),u);
    assert.equal(reportURL(u+'?next=abc'),'');
    assert.equal(reportURL(u.replace('firas_','other_')),'');
  }
  const header='# COBE/FIRAS CMB monopole spectrum\n# 2.725 K\n\n';
  const row='   2.27 200.723  5 14 4\n';
  const correct=header+row.repeat(43);
  const run=async text=>(await monitorReports([article('cmb',[url])],{
    request:async()=>new Response(text,{headers:{'content-type':'text/plain'}})})).pages[0].state;
  assert.equal(await run(correct),'retrieved');
  for(const other of [correct.replace('2.725','2.728'),correct+row,correct+'incomplete',
    correct.replace('5 14','5 0'),correct.replace(row,''),correct.slice(1)])
    assert.equal(await run(other),'unexpected-content');
});

test('Cambridge manuscript viewer links share a manifest, checking both the inscription and remedy',async()=>{
  const ms='MS-TRINITY-COLLEGE-O-00009-00039';
  const prefix='https://cudl.lib.cam.ac.uk/view/'+ms+'/';
  const index='https://cudl.lib.cam.ac.uk/iiif/'+ms;
  const canvases=[];
  for(const [page,label] of [[21,'1:17'],[271,'3:22r']]) {
    canvases[page-1]={label,'@id':index+'/canvas/'+page,images:[{resource:{
      '@id':'https://images.lib.cam.ac.uk/iiif/'+ms+'-000-'+String(page).padStart(5,'0')+'.jp2'}}]};
    assert.equal(reportURL(prefix+page),index);
  }
  assert.equal(reportURL(prefix+'271?next=page'),'');
  assert.equal(reportURL(prefix+'272'),'');
  const run=async()=>{
    const result=await monitorReports([article('salve',[prefix+'21',prefix+'271'])],{request:async url=>{
      assert.equal(url,index);
      return new Response(JSON.stringify({'@id':index,label:'MS O.9.39',sequences:[{canvases}]}),
        {headers:{'content-type':'application/json'}});
    }});
    assert.equal(result.counts.targets,1);
    return result.pages[0].state;
  };
  assert.equal(await run(),'retrieved');
  canvases[20].label='1:18';
  assert.equal(await run(),'unexpected-content');
  canvases[20].label='1:17';
  canvases[270].images=[];
  assert.equal(await run(),'unexpected-content');
});

test('NDL checks the public book and its full frame list once, without downloading linked images',async()=>{
  const pid='759894';
  const viewer='https://dl.ndl.go.jp/pid/'+pid+'/1/';
  const root='https://dl.ndl.go.jp/api/iiif/'+pid+'/';
  const url=root+'manifest.json';
  const canvases=Array.from({length:87},(_,i)=>({
    label:String(i+1),'@id':root+'canvas/'+(i+1),
    images:[{resource:{'@id':root+'R'+String(i+1).padStart(7,'0')+'/full/full/0/default.jpg'}}]
  }));
  const manifest={'@id':url,label:'千里眼実験録',sequences:[{canvases}],metadata:[
    {label:'Persistent ID',value:'info:ndljp/pid/'+pid},{label:'Access Restrictions',value:'PDM'}]};
  for(const suffix of ['','1/2','1?next=abc','0','01','88']) assert.equal(reportURL(viewer+suffix),'');
  assert.equal(reportURL(viewer.replace(pid,'999999')+'42'),'');
  assert.equal(reportURL(viewer+'87'),url);
  assert.equal(reportURL(viewer.replace(pid,'951182')+'207'),url.replace(pid,'951182'));
  assert.equal(reportURL(url),'');
  const run=async(data,contentType='application/json')=>{
    const calls=[];
    const result=await monitorReports([article('box',[viewer+'20',viewer+'36'])],{request:async target=>{
      calls.push(target);
      return new Response(JSON.stringify(data),{headers:{'content-type':contentType}});
    }});
    assert.deepEqual(calls,[url]);
    return result.pages[0].state;
  };
  assert.equal(await run(manifest),'retrieved');
  assert.equal(await run(manifest,'text/html'),'unexpected-type');
  assert.equal(await run({...manifest,label:'別の本'}),'unexpected-content');
  assert.equal(await run({...manifest,metadata:[] }),'unexpected-content');
  assert.equal(await run({...manifest,sequences:[{canvases:canvases.slice(0,-1)}]}),'unexpected-content');
  canvases[35].images[0].resource['@id']='https://example.org/elsewhere';
  assert.equal(await run(manifest),'unexpected-content');
});

test('vinyl chloride rules are limited to the standard and dated register issues',()=>{
  const regulation='https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.1017';
  assert.equal(reportURL(regulation),regulation);
  assert.equal(reportURL(regulation+'/extra'),'');
  for(const date of ['1974-04-05','1974-10-04']) {
    const issue='https://www.govinfo.gov/content/pkg/FR-'+date+'/pdf/FR-'+date+'.pdf';
    assert.equal(reportURL(issue),issue);
    assert.equal(reportURL(issue.replace('1974','1975')),'');
  }
});

test('PMC supplementary Word documents have a version, a named path and Word package markers',async()=>{
  const url='https://pmc-oa-opendata.s3.amazonaws.com/PMC8006541.1/Data_Sheet_1.DOCX';
  const es='https://pmc-oa-opendata.s3.amazonaws.com/PMC7329871.1/41598_2020_67470_MOESM1_ESM.docx';
  assert.equal(reportURL(es),es);
  for(const bad of [es.replace('.1/','/'),es.replace('MOESM1','MOESM0'),es+'?file=x',es.replace('docx','docm')])
    assert.equal(reportURL(bad),'');
  assert.equal(reportURL(url),url);
  for(const other of [url.replace('.1/','/'),url.replace('Sheet','Macro'),url+'?dl=1',url.replace('DOCX','docm')])
    assert.equal(reportURL(other),'');
  const run=async (body,type='binary/octet-stream')=>(await monitorReports([article('oxygen',[url])],{
    request:async()=>new Response(body,{headers:{'content-type':type}})})).pages[0].state;
  const data='PK\x03\x04[Content_Types].xml\nword/document.xml\nPK\x05\x06';
  assert.equal(await run(data),'retrieved');
  assert.equal(await run(data.replace('word/document.xml','xl/workbook.xml')),'unexpected-content');
  assert.equal(await run(data.slice(0,-3)),'unexpected-content');
  assert.equal(await run(data,'text/html'),'unexpected-type');
});

test('the Japanese 2006 food poisoning table requires an XLS MIME type and compound file signature',async()=>{
  const url='https://www.mhlw.go.jp/topics/syokuchu/06hassei/xls/jirei18.xls';
  const mime='application/vnd.ms-excel';
  const bytes=Buffer.from('d0cf11e0a1b11ae1000000','hex');
  assert.equal(reportURL(url),url);
  for(const bad of [url+'m',url+'?view=1',url.replace('jirei18','other')]) assert.equal(reportURL(bad),'');
  const run=async(type,body)=>(await monitorReports([article('bean',[url])],{
    request:async()=>new Response(body,{headers:{'content-type':type}})})).pages[0].state;
  assert.equal(await run('text/html',bytes),'unexpected-type');
  assert.equal(await run(mime,'PK\x03\x04sample'),'unexpected-content');
  assert.equal(await run(mime,bytes.subarray(0,7)),'unexpected-content');
  assert.equal(await run(mime,bytes),'retrieved');
});

test('Lake 658 source data must be the cited spreadsheet with workbook parts',async()=>{
  const url='https://static-content.springer.com/esm/art%3A10.1038%2Fs41586-021-04222-7/MediaObjects/41586_2021_4222_MOESM4_ESM.xlsx';
  assert.equal(reportURL(url),url);
  for(const wrong of ['MOESM3','MOESM40']) assert.equal(reportURL(url.replace('MOESM4',wrong)),'');
  for(const wrong of ['xlsm','zip']) assert.equal(reportURL(url.replace('xlsx',wrong)),'');
  const run=async body=>(await monitorReports([article('lake',[url])],{
    request:async()=>new Response(body,{headers:{'content-type':'application/octet-stream'}})})).pages[0].state;
  const sheet='PK\x03\x04[Content_Types].xml xl/workbook.xml xl/worksheets/sheet1.xml PK\x05\x06';
  assert.equal(await run('PK\x03\x04sample'),'unexpected-content');
  assert.equal(await run(sheet.replace('workbook','wrong')),'unexpected-content');
  assert.equal(await run(sheet),'retrieved');
});

test('Ontario workbook checks require the data path, a spreadsheet type and a ZIP header',async()=>{
  const url='https://files.ontario.ca/moe_mapping/downloads/2Water/fish_contaminant_data/Fish%20Contaminant%20Data%202005-2018.xlsx';
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  assert.equal(reportURL(url),url);
  assert.equal(reportURL(url.replace('2005-2018','all')),'');
  assert.equal(reportURL(url.replace('.xlsx','.xlsm')),'');
  const run=async (type,body)=> (await monitorReports([article('fish',[url])],{
    request:async()=>new Response(body,{headers:{'content-type':type}})})).pages[0].state;
  assert.equal(await run('text/html','file unavailable'),'unexpected-type');
  assert.equal(await run(mime,'not a workbook'),'unexpected-content');
  assert.equal(await run(mime,'PK\x03\x04sample'),'retrieved');
});
