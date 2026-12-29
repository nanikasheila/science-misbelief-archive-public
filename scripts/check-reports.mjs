// Optional checks for selected public archives. Only URLs from existing
// articles on these HTTPS origins qualify. Never request a URL from a report
// fed back on stdin, nor follow redirects or load embedded resources.
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

const paths=new Map([
  ['www.mext.go.jp',/^\/a_menu\/jinzai\/fusei\//],
  ['www.caa.go.jp',/^\/(?:notice|policies)\//],
  ['www.jma.go.jp',/^\/jma\//],
  ['www.data.jma.go.jp',/^\/eqev\/data\/gaikyo\/monthly\/\d{6}\/\d{6}monthly\.pdf$/],
  ['www.isas.jaxa.jp',/^\/topics\/\d{6}\.html$/],
  ['www.env.go.jp',/^\/(?:policy\/hakusyo\/[a-z]\d+\/\d+\.html|en\/focus\/docs\/files\/[\d-]+\.pdf)$/],
  ['nimd.env.go.jp',/^\/english\/qa\/$/],
  ['www.mhlw.go.jp',/^\/(?:toukei\/saikin\/hw\/jinkou|file\/\d+-[a-zA-Z0-9-]+)\/[\w/-]+\.pdf$/],
  ['www.bousai.go.jp',/^\/jishin\/nankai\/yosoku\/pdf\/[\w-]+\.pdf$/],
  ['www.nihs.go.jp',/^\/tox\/history\.html$/],
  ['jtsb.mlit.go.jp',/^\/(?:railway|aircraft|ship|jtsb|kaisetsu|fukuchiyama)\//],
  ['kokkai.ndl.go.jp',/^\/txt\/[A-Z0-9]+\/\d+\/?$/i],
  ['www.bpo.gr.jp',/^\/$/],
  ['www.ntsb.gov',/^\/investigations\//],
  ['www.faa.gov',/^\/lessons_learned\/transport_airplane\/accidents\/[A-Z0-9-]+\/?$/],
  ['www.hse.gov.uk',/^\/comah\/sragtech\/case\w+\.htm$/],
  ['www.gov.uk',/^\/raib-reports\/[a-z0-9-]+\/?$/],
  ['assets.publishing.service.gov.uk',/^\/media\/[a-f0-9]{24}\/R[\w-]+\.pdf$/],
  ['evostc.state.ak.us',/^\/(?:status-of-restoration\/[a-z-]+\/|media\/\d+\/[\w.-]+\.pdf)$/],
  ['ori.hhs.gov',/^\/(?:content\/)?case-summary-/],
  ['www.govinfo.gov',/^\/content\/pkg\/FR-\d{4}-\d{2}-\d{2}\/(?:pdf\/\d{4}-\d+\.pdf|html\/\d{4}-\d+\.htm)$/],
  ['www.ftc.gov',/^\/(?:(?:news-events|legal-library)\/|system\/files\/ftc_gov\/pdf\/[\w.-]+\.pdf$)/],
  ['www.cancer.gov',/^\/about-cancer\/(?:treatment\/cam\/hp|causes-prevention\/risk\/hormones)\/[a-z-]+$/],
  ['www.nccih.nih.gov',/^\/health\/[a-z-]+$/],
  ['www.who.int',/^\/news-room\/fact-sheets\/detail\/[a-z-]+$/],
  ['www.nobelprize.org',/^\/(?:prizes\/|uploads\/\d{4}\/\d{2}\/[\w.-]+\.pdf$)/],
  ['www.nasa.gov',/^\/(?:history\/[\w/-]+\.html?|wp-content\/uploads\/static\/history\/[\w/-]+\.pdf)$/],
  ['www.esa.int',/^\/(?:media-advisories\/news-media\/media\/media-advisories|articles\/about-us\/directorates\/(?:science\/[a-z-]+|earth-observation-programmes))\/[a-z0-9-]+$/],
  ['oceanservice.noaa.gov',/^\/(?:education\/tutorial_tides|facts)\/\w+\.html$/],
  ['nvlpubs.nist.gov',/^\/nistpubs\/(?:ir\/\d{4}|Legacy\/IR)\/[\w.-]+\.pdf$/],
  ['science.nasa.gov',/^\/[a-z0-9-]+\//],
  ['www.epa.gov',/^\/[a-z0-9-]+\//],
  ['www.eea.europa.eu',/^\/(?:en\/analysis\/)?publications\//],
  ['plato.stanford.edu',/^\/entries\/[a-z0-9-]+\/?$/],
  ['mathshistory.st-andrews.ac.uk',/^\/(?:Biographies|HistTopics)\//],
  ['arxiv.org',/^\/(?:abs|html|pdf)\/(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?(?:\.pdf)?\/?$/i]
]);
export function reportURL(raw) {
  let u;
  try { u=new URL(raw); } catch { return ''; }
  if (u.protocol!=='https:'||u.port||u.username||u.password||!paths.get(u.hostname)?.test(u.pathname)) return '';
  if (u.hostname==='www.bpo.gr.jp') {
    if(!/^\?p=\d+$/.test(u.search)) return '';
  } else if(u.hostname==='jtsb.mlit.go.jp' && /^\/jtsb\/(?:railway|aircraft|ship)\/detail\.php$/.test(u.pathname)) {
    if (!/^\?id=\d+$/.test(u.search)) return '';
  } else if (u.search) return '';
  if(u.hostname==='kokkai.ndl.go.jp') {
    const [,session,speech]=u.pathname.match(/^\/txt\/([A-Z0-9]+)\/(\d+)\/?$/i);
    return 'https://kokkai.ndl.go.jp/api/speech?speechID='+session+'_'+speech.padStart(3,'0')+'&recordPacking=json';
  }
  // Check the arXiv version history page once, even if both PDF and HTML are cited.
  if(u.hostname==='arxiv.org') u.pathname=u.pathname.replace(/^\/(pdf|html)\//,'/abs/').replace(/\.pdf$/,'');
  u.hash='';
  return u.href;
}

const MB=1024*1024;
async function inspect(url,request) {
  const r=await request(url,{redirect:'manual',signal:AbortSignal.timeout(25000),
    headers:{'user-agent':'ScienceMisbeliefArchive/1.0 (https://github.com/nanikasheila/science-misbelief-archive-public)'}});
  const status=r.status;
  if(!r.ok||!r.body) {
    await r.body?.cancel();
    return {status,state:status>=300&&status<400?'redirect':'unverified'};
  }
  const mime=(r.headers.get('content-type')??'').split(';')[0].toLowerCase().trim();
  const ndl=url.startsWith('https://kokkai.ndl.go.jp/api/speech?');
  if(!ndl&&!['application/pdf','text/html','application/xhtml+xml','text/plain'].includes(mime)) {
    await r.body.cancel();
    return {status,state:'unexpected-type',mime};
  }
  let length=0;
  const hash=createHash('sha256');
  const sample=[];
  for await(const chunk of r.body) {
    if(ndl) sample.push(chunk);
    else if(length<16000) sample.push(chunk.subarray(0,16000-length));
    length+=chunk.byteLength;
    if(length>(mime==='application/pdf'?32:12)*MB) return {status,state:'oversize',mime};
    hash.update(chunk);
  }
  const header=Buffer.concat(sample).toString('utf8');
  if (ndl) {
    const record=JSON.parse(header)?.speechRecord?.[0];
    if (!record?.speech || record.speechID!==new URL(url).searchParams.get('speechID')) return {status,state:'unexpected-content',mime};
    const content=JSON.stringify([record.date,record.speaker,record.speech]);
    return {status,state:'retrieved',mime,bytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex')};
  }
  if (!length||(/\.pdf$/i.test(url)&&!header.startsWith('%PDF-'))||
      /<title>[^<]*(?:access denied|forbidden|not found|404|just a moment|captcha|ページが見つかりません)/i.test(header)) {
    return {status,state:'unexpected-content',mime};
  }
  return {status,state:'retrieved',mime,bytes:length,sha256:hash.digest('hex')};
}

export async function monitorReports(cases,{request=fetch,pause=delay,previous=null}={}) {
  const targets=new Map(),hostTimes=new Map(),blocked=new Set();
  let all=0,covered=0;
  for(const c of cases) for(const r of c.references) {
    all++;
    const urls=new Set(r.urls.map(reportURL).filter(Boolean));
    if(urls.size) covered++;
    for(const url of urls) {
      if(!targets.has(url)) targets.set(url,[]);
      targets.get(url).push({slug:c.slug,number:r.number});
    }
  }
  const before=new Map((previous?.pages??[]).filter(p=>p.sha256).map(p=>[p.url,p.sha256]));
  const pages=[];
  for(const [url,references] of targets) {
    const host=new URL(url).hostname;
    const wait=(host==='arxiv.org'?3100:1100)-(Date.now()-(hostTimes.get(host)??0));
    if(wait>0) await pause(wait);
    let check;
    if(blocked.has(host)) check={state:'deferred'};
    else {
      hostTimes.set(host,Date.now());
      try {
        check=await inspect(url,request);
        if([429,503].includes(check.status)) blocked.add(host);
      } catch(e) { check={state:'unverified',message:e.name}; }
    }
    const changed=check.sha256&&before.has(url)?check.sha256!==before.get(url):null;
    pages.push({url,references,...check,changed});
  }
  const ok=pages.filter(p=>p.state==='retrieved').length;
  return {guidance:'公開資料の取得状況を確認しました。arXivは要旨ページ、国会会議録は会議録APIで日付・発言者・発言本文を照合します。バイト単位の変化には書式や広告の変更も含まれます。資料の同一性や主張の根拠は別途確認してください。',
    counts:{totalReferences:all,eligibleReferences:covered,targets:pages.length,retrieved:ok,
      unverified:pages.length-ok,changed:pages.filter(p=>p.changed).length},pages};
}
