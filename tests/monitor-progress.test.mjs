import test from 'node:test';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {openProgress} from '../scripts/monitor-progress.mjs';
import {monitor,readJSON} from '../scripts/literature.mjs';
import {research} from '../scripts/research.mjs';

function temporary(t) {
  const root=mkdtempSync(join(tmpdir(),'monitor-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}
const paper='10.1234/paper',notice='10.1234/notice';
const inputs=(slug,n=1)=>[{slug,references:[paper,notice].map((id,i)=>({
  number:n+i,urls:['https://doi.org/'+id]
}))}];
const pause=async()=>{};
const dataCite='https://api.datacite.org/dois/';
const missing=()=>{throw Object.assign(new Error('HTTP 404'),{status:404});};
function edition(doi,relatedIdentifiers=[]) {
  return {data:{type:'dois',id:doi,attributes:{doi,state:'findable',titles:[{title:'Digital edition'}],
    url:'https://example.org/never-fetch',relatedIdentifiers}}};
}
const catalogue=(...ids)=>[{slug:'history',references:ids.map((doi,i)=>({number:i+1,urls:['https://doi.org/'+doi]}))}];
const noMED={resultList:{result:[]}};

test('DataCite fills Crossref 404s, saves its own record, and reconnects renumbered sources',async t=>{
  const dir=temporary(t),requests=[];
  const run=(ids)=>monitor(catalogue(...ids),{pause,progress:openProgress(dir,'books'),
    request:url=>readJSON(url,{pause,request:async (u,{redirect})=>{
      requests.push(u.href);
      assert.equal(redirect,'error');
      if(u.host==='www.ebi.ac.uk') return Response.json(noMED);
      if(u.host==='api.crossref.org') return new Response(null,{status:404});
      const id=u.href.slice(dataCite.length);
      return Response.json(edition(id,[{relatedIdentifierType:'DOI',
        relationType:id===paper?'IsPreviousVersionOf':'IsNewVersionOf',relatedIdentifier:id===paper?notice:paper},
        {relatedIdentifierType:'DOI',relationType:'Cites',relatedIdentifier:'10.5678/not-a-version'},
        {relatedIdentifierType:'URL',relationType:'IsNewVersionOf',relatedIdentifier:'https://example.org/not-a-doi'}]));
    }})});
  const first=await run([paper,notice]);
  assert.deepEqual(first.errors,[]);
  assert.equal(first.counts.matchedIdentifiers,2);
  assert.deepEqual(first.matched.map(r=>r.providers),[['datacite'],['datacite']]);
  assert.deepEqual(first.alerts.map(a=>[a.number,a.links[0].relation,a.links[0].citedAs,a.review]),
    [[2,'issued',[1],false],[1,'received',[2],false]]);
  assert.deepEqual(requests.slice(1),[notice,paper].flatMap(id=>['https://api.crossref.org/works/'+id,dataCite+id]));
  requests.length=0;
  const resumed=await run([notice,paper]);
  assert.equal(resumed.checkpoint.reused,2);
  assert(requests.every(u=>new URL(u).host==='www.ebi.ac.uk'));
  assert.deepEqual(resumed.alerts.map(a=>a.number),[1,2]);
});

const jalc='https://api.japanlinkcenter.org/v2/dois/';
const japanDOI='10.11372/souonseigyo.47.1_11';
const japanURL=jalc+'10.11372%252Fsouonseigyo.47.1_11';
const japanReply={status:'OK',apiType:'doi',apiVersion:'v2',message:{total:1},
  data:{ra:'JaLC',doi:japanDOI,title_list:[{lang:'en',title:'Manual'},{lang:'ja',title:'測定手引き'}],
    relation_list:[{relation:'fullTextPdf',content:'https://example.com/never-read'}]}};

test('JaLC resolves a Japanese registration after two 404s, with no false notice or duplicate request',async t=>{
  const dir=temporary(t),requests=[];
  const run=()=>monitor(catalogue(japanDOI),{pause,progress:openProgress(dir,'japan'),
    request:url=>readJSON(url,{pause,request:async (u,{redirect})=>{
      requests.push(u.href);
      assert.equal(redirect,'error');
      if(u.host==='www.ebi.ac.uk') return Response.json(noMED);
      if(u.href===japanURL) return Response.json(japanReply);
      return new Response(null,{status:404});
    }})});
  const a=await run();
  assert.deepEqual(requests.slice(1),['https://api.crossref.org/works/'+japanDOI,dataCite+japanDOI,japanURL]);
  assert.deepEqual(a.errors,[]);
  assert.deepEqual(a.alerts,[]);
  assert.deepEqual(a.matched[0].providers,['jalc']);
  assert.equal(a.matched[0].title,'測定手引き');
  requests.length=0;
  assert.deepEqual((await run()).matched,a.matched);
  assert(requests.every(url=>new URL(url).host==='www.ebi.ac.uk'));
  const previous=await monitor(catalogue(japanDOI),{pause,request:async url=>
    url.includes('ebi.ac.uk')?noMED:{message:{DOI:japanDOI,'updated-by':[{type:'correction',DOI:notice}]}}});
  assert.equal(previous.alerts.length,1);
  const fresh=await monitor(catalogue(japanDOI),{pause,previous,request:async url=>
    url.includes('ebi.ac.uk')?noMED:url===japanURL?japanReply:missing()});
  assert.deepEqual(fresh.changes,[]);
});

test('JaLC only accepts a canonical DOI path, a matching registration and a nonempty title',async()=>{
  for(const url of [jalc,japanURL+'?q=x',japanURL+'#page',jalc+japanDOI,jalc+'10.1111%252F..%252Fsearch',
    japanURL.replace('%252F','%2F'),jalc+'broken%','https://api.japanlinkcenter.org/v2/search/']) {
    await assert.rejects(readJSON(url,{request:assert.fail}),/unexpected bibliography endpoint/);
  }
  for(const bad of [{status:'error'},{message:{total:2}},{apiType:'search'},
    ...[{ra:'Crossref'},{doi:paper},{title_list:[{title:' '}]}].map(d=>({data:{...japanReply.data,...d}}))]) {
    const r=await monitor(catalogue(japanDOI),{pause,request:async url=>
      url.includes('ebi.ac.uk')?noMED:url===japanURL?{...japanReply,...bad}:missing()});
    assert.equal(r.noMatch[0].reason,'request-failed');
    assert.equal(r.errors[0].provider,'jalc');
  }
});

test('Only an actual 404 may switch registries. Failures stay attributed to the failing registry',async()=>{
  for(const problem of [()=>{throw new Error('offline');},()=>{throw new Error('HTTP 404');},
    ()=>{throw Object.assign(new Error('HTTP 503'),{status:503});},()=>({message:{DOI:notice}})]) {
    let switched=false;
    const result=await monitor(catalogue(paper),{pause,request:async url=>{
      if(url.includes('ebi.ac.uk')) return noMED;
      if(url.startsWith(dataCite)) switched=true;
      return problem();
    }});
    assert.equal(switched,false);
    assert.equal(result.errors[0].provider,'crossref');
  }
  for(const data of [undefined,edition(notice).data,{...edition(paper).data,id:notice},
    {...edition(paper).data,attributes:{doi:paper,titles:[]}},
    {...edition(paper).data,attributes:{...edition(paper).data.attributes,state:'draft'}},
    edition(paper,[{relatedIdentifierType:'DOI',relationType:'Obsoletes',relatedIdentifier:'bad'}]).data]) {
    const result=await monitor(catalogue(paper),{pause,request:async url=>
      url.includes('ebi.ac.uk')?noMED:url.startsWith(dataCite)?{data}:missing()});
    assert.equal(result.noMatch[0].reason,'request-failed');
    assert.equal(result.errors[0].provider,'datacite');
  }
  let called=false;
  const result=await monitor(catalogue(japanDOI),{pause,request:async url=>{
    if(url.includes('ebi.ac.uk')) return noMED;
    if(url.startsWith(dataCite)) throw Object.assign(new Error('HTTP 429'),{status:429});
    if(url.startsWith(jalc)) called=true;
    return missing();
  }});
  assert.equal(called,false);
  assert.equal(result.errors[0].provider,'datacite');
});

test('A registry change is not a lost correction, and DataCite version changes can be reviewed',async()=>{
  const check=(reply,previous)=>monitor(catalogue(paper),{pause,previous,request:async url=>
    url.includes('ebi.ac.uk')?noMED:url.startsWith(dataCite)?reply:reply.message?reply:missing()});
  const crossref=await check({message:{DOI:paper,title:['Paper'],'updated-by':[{type:'correction',DOI:notice}]}});
  const other=await check(edition(paper),crossref);
  assert.equal(crossref.counts.review,1);
  assert.deepEqual(other.changes,[]);
  const update=await check(edition(paper,[{relationType:'IsObsoletedBy',relatedIdentifierType:'DOI',relatedIdentifier:notice}]),other);
  assert.equal(update.alerts[0].review,true);
  assert.equal(update.changes[0].change,'appeared');
  assert.deepEqual((await check(edition(paper),update)).changes.map(c=>c.change),['not-seen']);
});

test('DataCite endpoint accepts individual DOI metadata only',async()=>{
  for(const url of [dataCite,dataCite+paper+'?x=1',dataCite+paper+'#bad',dataCite+'not-a-doi',
    dataCite+'10.1234/../search','http://api.datacite.org/dois/'+paper,'https://api.datacite.org/events/'+paper]) {
    await assert.rejects(readJSON(url,{request:assert.fail}),/unexpected bibliography endpoint/);
  }
});
const europe=()=>({resultList:{result:[{doi:paper,title:'Original',pmid:'2',abstractText:'not retained',
  commentCorrectionList:{commentCorrection:[{source:'MED',type:'Erratum in',id:'3'}]}},
  {doi:notice,title:'Correction',pmid:'3'}]}});
const response=url=>url.includes('ebi.ac.uk')?europe():{message:{DOI:url.split('/works/')[1],
  title:['Title'],abstract:'not retained',...(url.endsWith(paper)?{'updated-by':[{type:'correction',DOI:notice}]}:{})}};

test('a restart repeats failed calls, recalculates citations and keeps the time of the first lookup',async t=>{
  const root=temporary(t),start=Date.UTC(2026,11,1);
  const resume=elapsed=>openProgress(root,'day1',()=>start+elapsed);
  const first=await monitor(inputs('old'),{pause,progress:resume(0),request:async url=>{
    if(url.endsWith(notice)) throw new Error('HTTP 503');
    return response(url);
  }});
  assert.equal(first.errors.length,1);
  assert.deepEqual(first.checkpoint,{name:'day1',reused:0,saved:2,oldestReusedAt:null});
  const dir=join(root,'.drafts','monitor-day1');
  for(const name of readdirSync(dir)) assert.doesNotMatch(readFileSync(join(dir,name),'utf8'),/not retained|old|https:/);
  const requests=[];
  const resumed=await monitor(inputs('revised',5),{pause,progress:resume(3000),request:async url=>{
    requests.push(url);return response(url);
  }});
  assert.deepEqual(requests,['https://api.crossref.org/works/'+notice]);
  const {checkpoint,...result}=resumed;
  assert.deepEqual(checkpoint,{name:'day1',saved:1,reused:2,oldestReusedAt:new Date(start).toISOString()});
  assert.deepEqual(result,await monitor(inputs('revised',5),{request:response,pause}));
  assert.equal(result.alerts[0].slug,'revised');
  assert.deepEqual(result.alerts[0].links.map(l=>l.citedAs),[[6],[6]]);
  const timed=await monitor(inputs('next'),{pause,progress:resume(86400000),request:response});
  assert.equal(timed.checkpoint.reused,1);
  assert.equal(timed.checkpoint.saved,2);
  assert.equal((await monitor(inputs('next'),{pause,progress:resume(0),request:response})).checkpoint.reused,0);
});

test('a changed query never reuses old rows and an incomplete or damaged response is retried',async t=>{
  const root=temporary(t);
  const run=(cases,request)=>monitor(cases,{request,pause,progress:openProgress(root,'test')});
  const first=await run(inputs('x'),url=>url.includes('ebi.ac.uk')?{resultList:{result:[]}}:{message:{DOI:notice,title:['Correction']}});
  assert.equal(first.errors.length,1);
  assert.equal(first.checkpoint.saved,1);
  const dir=join(root,'.drafts','monitor-test');
  const file=join(dir,readdirSync(dir)[0]);
  const original=JSON.parse(readFileSync(file,'utf8'));
  for(const bad of ['{',JSON.stringify({...original,rows:[{...original.rows[0],doi:paper}]}),
    JSON.stringify({...original,rows:[{...original.rows[0],notices:[{}]}]})]) {
    writeFileSync(file,bad);
    const res=await run(inputs('x'),response);
    assert.equal(res.checkpoint.saved,bad==='{'?3:1);
  }
  const x=inputs('new');
  x[0].references.pop();
  const out=await run(x,()=>({resultList:{result:[{doi:paper,title:'Original',pmid:'2'}]}}));
  assert.equal(out.checkpoint.reused,1);
  assert.equal(out.matched.length,1);
  assert.deepEqual(out.alerts[0].links[0].citedAs,[]);
});

test('unsafe locations, flags and mixing a saved response with a fresh comparison are rejected',async t=>{
  const root=temporary(t);
  for(const name of ['','../here','run/new','x'.repeat(61)]) assert.throws(()=>openProgress(root,name),/checkpoint/);
  const progress=openProgress(root,'check-1');
  await assert.rejects(monitor([],{progress,previous:{}}),/比較/);
  const dir=join(root,'.drafts','monitor-check-1');
  if(process.platform!=='win32') {
    symlinkSync(dir,join(root,'.drafts','monitor-link'));
    assert.throws(()=>openProgress(root,'link'),/ディレクトリ/);
    const call=()=>monitor(inputs('x'),{pause,request:response,progress});
    await call();
    const file=join(dir,readdirSync(dir)[0]);
    rmSync(file);
    symlinkSync(join(root,'missing'),file);
    await assert.rejects(call(),/作業ファイル/);
  }
});

test('monitor --papers uses current article records on a restart and distinguishes a new check',async t=>{
  const root=temporary(t);
  mkdirSync(join(root,'cases'));
  copyFileSync(new URL('../taxonomy.md',import.meta.url),join(root,'taxonomy.md'));
  const source=readFileSync(new URL('../cases/aist-scale-bars.md',import.meta.url),'utf8')
    .replace(/(## 関連事件.*\n)[\s\S]*?(?=## 出典)/,'$1\nなし\n\n');
  writeFileSync(join(root,'cases','aist-scale-bars.md'),source);
  const request=url=>{
    if(url.includes('ebi.ac.uk')) return {resultList:{result:[]}};
    const row=response(url);
    if(url.endsWith('10.1039/d2qm00661h')) row.message['updated-by']=[{type:'retraction',DOI:'10.1039/d4qm90066a'}];
    return row;
  };
  const run=args=>research(root,'monitor',args,{pause,request});
  const args=['--checkpoint=papers','--papers'];
  const initial=await run(args);
  assert.equal(initial.referenceKind,'paper');
  assert.equal(initial.alerts[0].number,1);
  assert.equal(initial.alerts[0].review,false);
  assert(initial.checkpoint.saved>0);
  const next=await run(args);
  assert.equal(next.checkpoint.reused,initial.checkpoint.saved);
  assert.deepEqual(next.alerts,initial.alerts);
  assert.deepEqual(next.counts,initial.counts);
  for(const flag of ['--web','--baseline']) await assert.rejects(run([args[0],flag]),/checkpoint/);
  assert.equal((await run(['--papers'])).checkpoint,undefined);
});
