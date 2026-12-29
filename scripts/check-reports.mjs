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
  ['www.bpo.gr.jp',/^\/(?:wordpress\/wp-content\/themes\/codex\/pdf\/kensyo\/determination\/\d{4}\/\d+\/dec\/\d+\.pdf)?$/],
  ['www-sk.icrr.u-tokyo.ac.jp',/^\/sk\/(?:neutrino\/kajita\/vibration|about\/research)\/$/],
  ['www.ntsb.gov',/^\/investigations\//],
  ['www.osti.gov',/^\/biblio\/\d+$/],
  ['pubs.usgs.gov',/^\/gip\/dynamic\/[a-z]+\.html$/],
  ['www.osha.gov',/^\/(?:laws-regs\/federalregister\/\d{4}-\d\d-\d\d|publications\/hib\d+)$/],
  ['www.cdc.gov',/^\/(?:mmwr\/preview\/mmwrhtml\/\d+\.htm|vaccine-safety\/historical-concerns\/index\.html|niosh\/bulletin\/\d{4}\/[a-z-]+\.html)$/],
  ['www.fda.gov',/^\/(?:files\/about%20fda\/published\/[\w-]+\.pdf|about-fda\/fda-history-exhibits\/[a-z-]+|cosmetics\/cosmetic-ingredients\/[a-z-]+)$/],
  ['www-pub.iaea.org',/^\/MTCD\/[Pp]ublications\/PDF\/[\w-]+\.pdf$/],
  ['www.bankofengland.co.uk',/^\/(?:quarterly-bulletin\/\d{4}\/q[1-4]\/[a-z-]+|-\/media\/boe\/files\/quarterly-bulletin\/\d{4}\/[a-z-]+\.pdf)$/],
  ['www.povertyactionlab.org',/^\/(?:evaluation\/[a-z0-9-]+|sites\/default\/files\/research-paper\/(?:[\w-]|%20)+\.pdf)$/],
  ['www.jameslindlibrary.org',/^\/(?:articles\/[a-z0-9-]+|[a-z-]+-\d{4})\/$/],
  ['www.gutenberg.org',/^\/(?:cache\/epub\/(\d+)\/pg\1\.txt|files\/(\d+)\/\2-h\/\2-h\.htm)$/],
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
  ['www.nasa.gov',/^\/(?:history\/[\w/-]+\.html?|history\/[a-z0-9-]+\/|science-research\/heliophysics\/[a-z0-9-]+\/|wp-content\/uploads\/static\/history\/[\w/-]+\.pdf)$/],
  ['ntrs.nasa.gov',/^\/citations\/\d+$/],
  ['astrobiology.nasa.gov',/^\/news\/[a-z0-9-]+\/$/],
  ['curator.jsc.nasa.gov',/^\/antmet\/mmc\/[a-z0-9]+\.pdf$/],
  ['www.eso.org',/^\/public\/news\/eso\d+(?:-[a-z0-9-]+)?\/$/],
  ['www.esa.int',/^\/(?:media-advisories\/news-media\/media\/media-advisories|articles\/about-us\/directorates\/(?:science\/[a-z-]+|earth-observation-programmes))\/[a-z0-9-]+$/],
  ['oceanservice.noaa.gov',/^\/(?:education\/tutorial_tides|facts)\/\w+\.html$/],
  ['nvlpubs.nist.gov',/^\/nistpubs\/(?:ir\/\d{4}|Legacy\/IR)\/[\w.-]+\.pdf$/],
  ['science.nasa.gov',/^\/[a-z0-9-]+\//],
  ['www.epa.gov',/^\/[a-z0-9-]+\//],
  ['www.eea.europa.eu',/^\/(?:en\/analysis\/)?publications\//],
  ['plato.stanford.edu',/^\/entries\/[a-z0-9-]+\/?$/],
  ['opentextbc.ca',/^\/physicalgeology2ed\/chapter\/[a-z0-9-]+\/$/],
  ['mathshistory.st-andrews.ac.uk',/^\/(?:Biographies|HistTopics)\//],
  ['arxiv.org',/^\/(?:abs|html|pdf)\/(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?(?:\.pdf)?\/?$/i]
]);
export function reportURL(raw) {
  let u;
  try { u=new URL(raw); } catch { return ''; }
  if (u.protocol!=='https:'||u.port||u.username||u.password||!paths.get(u.hostname)?.test(u.pathname)) return '';
  if (u.hostname==='www.bpo.gr.jp'&&u.pathname==='/') {
    if(!/^\?p=\d+(?:&meta_key=\d{4})?$/.test(u.search)) return '';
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
// A secondary signal for triage, never a substitute for comparing the bytes.
// Do not render, execute, or fetch anything referenced by the document.
function htmlFingerprint(bytes,contentType) {
  const encoding=/charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1]??'utf-8';
  let html;
  try { html=new TextDecoder(encoding,{fatal:true}).decode(bytes); }
  catch { return {}; }
  const hash=createHash('sha256');
  const tag=/<\/?([a-z][\w:-]*)\b|<![^-]|<\?/iy;
  let pos=0,hasText=false;
  const add=s=>{
    const text=s.replace(/\s+/g,' ').trim();
    if(text) { hash.update(text).update('\n'); hasText=true; }
  };
  while(pos<html.length) {
    const start=html.indexOf('<',pos);
    if(start===-1) { add(html.slice(pos)); break; }
    add(html.slice(pos,start));
    if(html.startsWith('<!--',start)) {
      const end=html.indexOf('-->',start+4);
      if(end===-1) return {};
      pos=end+3;
      continue;
    }
    tag.lastIndex=start;
    const match=tag.exec(html);
    if(!match) { add('<'); pos=start+1; continue; }
    let quote='';
    pos=tag.lastIndex;
    for(;pos<html.length;pos++) {
      const ch=html[pos];
      if(quote) { if(ch===quote) quote=''; }
      else if(ch==='"'||ch==="'") quote=ch;
      else if(ch==='>') break;
    }
    if(pos===html.length) return {};
    pos++;
    const name=match[1]?.toLowerCase();
    if(html[start+1]!=='/'&&(name==='script'||name==='style')) {
      const close=name==='script'?/<\/script\s*>/ig:/<\/style\s*>/ig;
      close.lastIndex=pos;
      if(!close.test(html)) return {};
      pos=close.lastIndex;
    }
  }
  return hasText?{textMethod:'html-v1',textSha256:hash.digest('hex')}:{};
}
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
  const html=mime==='text/html'||mime==='application/xhtml+xml';
  const hash=createHash('sha256');
  const sample=[];
  for await(const chunk of r.body) {
    if(ndl||html) sample.push(chunk);
    else if(length<16000) sample.push(chunk.subarray(0,16000-length));
    length+=chunk.byteLength;
    if(length>(mime==='application/pdf'?32:12)*MB) return {status,state:'oversize',mime};
    hash.update(chunk);
  }
  const bytes=Buffer.concat(sample);
  const header=bytes.subarray(0,ndl?bytes.length:16000).toString('utf8');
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
  const text=html?htmlFingerprint(bytes,r.headers.get('content-type')):{};
  return {status,state:'retrieved',mime,bytes:length,sha256:hash.digest('hex'),...text};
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
  const before=new Map((previous?.pages??[]).filter(p=>p.sha256).map(p=>[p.url,p]));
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
    const old=before.get(url);
    const changed=check.sha256&&old?check.sha256!==old.sha256:null;
    const textChanged=check.textSha256&&old?.textSha256&&check.textMethod===old.textMethod
      ?check.textSha256!==old.textSha256:null;
    pages.push({url,references,...check,changed,textChanged});
  }
  const ok=pages.filter(p=>p.state==='retrieved').length;
  return {guidance:'arXivは要旨ページ、国会会議録は会議録APIで日付・発言者・発言本文を照合します。changed は書式の変更も含みます。textChanged はHTMLから抽出できた文字列の比較で、リンク先や図の変更を見逃します。null は比較不能です。資料の同一性や主張の根拠は別途確認してください。',
    counts:{totalReferences:all,eligibleReferences:covered,targets:pages.length,retrieved:ok,
      unverified:pages.length-ok,changed:pages.filter(p=>p.changed).length,
      textChanged:pages.filter(p=>p.textChanged).length,textCompared:pages.filter(p=>p.textChanged!==null).length},pages};
}
