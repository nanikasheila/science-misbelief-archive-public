import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {matchCandidates,sourceKey,sourceIndex} from '../scripts/identity.mjs';
import {japanURL} from '../scripts/japan.mjs';
import {collectOnline,readJSON,readMetadata} from '../scripts/literature.mjs';
import {monitorReports,reportURL} from '../scripts/check-reports.mjs';
import {research} from '../scripts/research.mjs';

const repo=fileURLToPath(new URL('..',import.meta.url));
// Synthetic results refer to public URLs in the bibliography. No copied API feeds.
const work='https://www.jstage.jst.go.jp/article/jriet1972/5/4/5_4_307/';
const feed=`<feed xmlns="http://www.w3.org/2005/Atom">
  <result><status>0</status></result><opensearch:itemsPerPage>1</opensearch:itemsPerPage>
  <entry>
    <article_title><ja><![CDATA[試験 A &amp; B <sub>2</sub>]]></ja><en>Test</en></article_title>
    <article_link><ja>${work}_article/-char/ja/</ja></article_link>
    <material_title><ja/><en>Example</en></material_title>
    <author><ja><name>A</name><name>B</name></ja></author>
    <prism:doi>10.5555/Test</prism:doi><pubyear>1976</pubyear>
  </entry>
</feed>`;
const id='119214319X00520161124';
const speech=order=>({issueID:id,date:'2016-11-24',speaker:'例',nameOfHouse:'院',nameOfMeeting:'会議',
  issue:'第5号',speechOrder:order,speechID:id+'_'+String(order).padStart(3,'0'),
  speechURL:'https://kokkai.ndl.go.jp/txt/'+id+'/'+order,speech:'前文'.repeat(240)+'上野駅　地下水位\nの例'+'後文'.repeat(210)});
const diet={numberOfRecords:2,numberOfReturn:2,speechRecord:[speech(80),speech(81)]};

test('J-STAGE bibliographic records match the PDF in a source, without confusing issues',async()=>{
  const out=await research(repo,'collect',['--from=jstage','A & B'],{request:async url=>{
    const query=new URL(url);
    assert.equal(query.searchParams.get('article'),'A & B');
    assert.equal(query.searchParams.get('service'),'3');
    assert.equal(query.searchParams.get('count'),'6');
    return feed;
  }});
  assert.equal(out.attribution.credit,'Powered by J-STAGE');
  assert.deepEqual(out.errors,[]);
  const {record:r,checkExisting}=out.items[0];
  assert.equal(r.title,'試験 A & B 2');
  assert.equal(r.journal,'Example');
  assert.equal(r.doi,'10.5555/test');
  assert.equal(r.year,1976);
  assert.equal(r.authors,'A, B');
  assert.deepEqual(checkExisting.find(x=>x.slug==='yokkaichi-stack-dispersion').sources,[3]);
  for(const tail of ['_article','_pdf/-char/ja','_html/-char/en/','_pdf#page=3'])
    assert.equal(sourceKey(r.url),sourceKey(work+tail));
  for(const url of [work.replace('/4/','/5/')+'_pdf',work+'_pdf?file=other',work+'_supplement',work.replace('307','317')+'_article'])
    assert.notEqual(sourceKey(r.url),sourceKey(url));
});

test('Diet searches distinguish adjacent utterances and return only short leads',async()=>{
  const out=await research(repo,'collect',['--from=kokkai','--limit=2','上野駅','地下水位'],{request:async url=>{
    assert.equal(new URL(url).searchParams.get('any'),'上野駅 地下水位');
    assert.equal(new URL(url).searchParams.get('maximumRecords'),'2');
    return diet;
  }});
  assert.equal(out.count,2);
  const [first,second]=out.items;
  assert.equal(first.checkExisting.length,0);
  assert.deepEqual(second.checkExisting.find(x=>x.slug==='ueno-groundwater-buoyancy').sources,[4]);
  assert.match(second.record.excerpt,/上野駅 地下水位/);
  assert.ok(second.record.excerpt.length<=112);
  assert.ok(!('speech' in second.record));
  assert.deepEqual(second.similarItems,[]);
});

test('a DOI in the description is a duplicate lead, not a monitoring alias for the linked paper',()=>{
  const linked='https://doi.org/10.5555/notice';
  const cases=[{slug:'sample',title:'通知',meta:{検証状態:'出典確認済み'},aliases:[],references:[
    {number:1,urls:[linked],description:'[通知]('+linked+')。対象論文の DOI 10.5555/Study。'}
  ]}];
  const index=sourceIndex(cases);
  assert.ok(index.has('doi:10.5555/notice'));
  assert.ok(!index.has('doi:10.5555/study'));
  const [paper,notice,other]=matchCandidates(cases,[{doi:'10.5555/study'},{url:linked},{doi:'10.5555/study2'}]);
  assert.deepEqual(paper.checkExisting[0].sources,[1]);
  assert.deepEqual(paper.checkExisting[0].reasons,['出典の記述に同じ識別子']);
  assert.deepEqual(notice.similarItems,[]);
  assert.deepEqual(notice.checkExisting[0].reasons,['同一出典の識別子']);
  assert.deepEqual(other.checkExisting,[]);
});

test('Japanese search providers separate no results, incomplete responses and bad destinations',async()=>{
  const empty=async p=>p==='jstage'?'<feed xmlns="x"><result><status>ERR_001</status></result></feed>':
    {numberOfRecords:0,numberOfReturn:0};
  for(const source of ['jstage','kokkai']) {
    const r=await collectOnline('該当なし',[source],1,()=>empty(source));
    assert.deepEqual(r,{errors:[],conflicts:[],records:[]});
  }
  for(const data of [feed.replace('>0<','>ERR_003<'),feed.replace(work,'https://example.org/'),
      feed.replace('>1<','>2<'),'<!DOCTYPE x>'+feed,feed.slice(0,-20),
      {numberOfRecords:1},{...diet,speechRecord:[speech(80),{...speech(81),speechID:id+'_079'}]}]){
    const r=await collectOnline('語句',[typeof data==='string'?'jstage':'kokkai'],2,async()=>data);
    assert.equal(r.errors.length,1);
    assert.equal(r.records.length,0);
  }
});

test('Japanese catalogue URLs and content types are limited to each explicit search',async()=>{
  for(const provider of ['jstage','kokkai']) {
    const url=japanURL(provider,'試験 & #',2);
    const raw=await readMetadata(url,{request:async(u,options)=>{
      assert.equal(u.href,url);
      assert.equal(options.redirect,'error');
      return new Response(provider==='jstage'?feed:JSON.stringify(diet));
    }});
    assert.deepEqual(raw,provider==='jstage'?feed:diet);
    for(const other of [url+'&foo=1',url+'#x',url.replace('https:','http:'),url.replace('.jp/','.jp.example/'),
        japanURL(provider,'test',31)])
      await assert.rejects(readMetadata(other,{request:assert.fail}),/unexpected bibliography/);
    await assert.rejects(readJSON(url,{request:assert.fail}),/unexpected bibliography/);
  }
});

test('monitor checks the law identifier and PDF signature on public Japanese report routes',async()=>{
  const lawId='325AC0000000201',law='https://laws.e-gov.go.jp/api/1/lawdata/'+lawId;
  const routes=[law,work+'_pdf/-char/ja','https://www.mlit.go.jp/policy/shingikai/content/001447072.pdf',
    'https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/31/3102p/dl/pdf3102p.pdf',
    'https://www.data.jma.go.jp/eqev/data/study-panel/eew-hyoka/t07/20170301_siryou2.pdf',
    'https://www.shugiin.go.jp/internet/itdb_housei.nsf/html/housei/16420060621092.htm'];
  for(const url of routes) {
    assert.equal(reportURL(url),url);
    for(const tail of ['?unknown=1','/other']) assert.equal(reportURL(url+tail),'');
  }
  const run=async(url,body,mime)=>{
    const result=await monitorReports([{slug:'example',references:[{number:1,urls:[url]}]}],{
      request:async()=>new Response(body,{headers:{'content-type':mime}})});
    return result.pages[0].state;
  };
  const xml='<Result><Code>0</Code></Result><LawId>'+lawId+'</LawId><LawFullText>例</LawFullText>';
  assert.equal(await run(law,xml,'application/xml'),'retrieved');
  assert.equal(await run(law,xml.replace(lawId,'325AC0000000202'),'text/xml'),'unexpected-content');
  assert.equal(await run(law,xml.replace('>0<','>1<'),'text/xml'),'unexpected-content');
  assert.equal(await run(routes[1],'<html>Article</html>','text/html'),'unexpected-content');
});
