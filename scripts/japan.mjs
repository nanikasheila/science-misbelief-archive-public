// On-demand searches for Japanese public sources. The search results are
// editor leads only. No remote feed or transcript is written to the site.
import {cleanDoi} from './identity.mjs';
import {validDate} from './comparison.mjs';

const stage='https://api.jstage.jst.go.jp/searchapi/do';
const diet='https://kokkai.ndl.go.jp/api/speech';
export const credits={
  jstage:{credit:'Powered by J-STAGE',url:'https://www.jstage.jst.go.jp/',
    terms:'https://www.jstage.jst.go.jp/static/pages/WebAPI/-char/ja',
    usage:'検索結果の機械可読なサーバー・クラウド上での保存は24時間未満。営利利用には事前申請と承認が必要です。'},
  kokkai:{credit:'国立国会図書館 国会会議録検索システム',url:'https://kokkai.ndl.go.jp/',
    terms:'https://kokkai.ndl.go.jp/api.html',
    usage:'連続して調べるときは同時に実行せず、応答後に数秒空けてください。発言の前後も確認してください。'}
};

export function japanURL(provider,query,limit) {
  if(provider==='jstage') return stage+'?'+new URLSearchParams({service:'3',article:query,count:String(limit)});
  if(provider==='kokkai') return diet+'?'+new URLSearchParams({any:query,maximumRecords:String(limit),recordPacking:'json'});
  throw new Error('unknown catalogue');
}

// Never use URLs from articles or feeds as search endpoints.
export function japanEndpoint(url) {
  const origin=url.origin+url.pathname;
  const provider=origin===stage?'jstage':origin===diet?'kokkai':'';
  if(!provider||url.hash||url.username||url.password||url.search.length>2000) return '';
  const q=url.searchParams.get(provider==='jstage'?'article':'any');
  const n=Number(url.searchParams.get(provider==='jstage'?'count':'maximumRecords'));
  return q?.trim()&&q.length<=450&&!/[\u0000-\u001f]/.test(q)&&Number.isInteger(n)&&n>0&&n<=30&&
    japanURL(provider,q,n)===url.href?provider:'';
}

const line=value=>String(value??'').replace(/[\s\u0000-\u001f]+/g,' ').trim();
function dietRecords(data,query,limit) {
  if(data?.numberOfRecords===0&&data.numberOfReturn===0&&!data.speechRecord?.length) return [];
  const rows=data?.speechRecord;
  if(!Array.isArray(rows)||!rows.length||rows.length>limit||rows.length!==data.numberOfReturn||
      !Number.isInteger(data.numberOfRecords)||data.numberOfRecords<rows.length)
    throw new Error('国会会議録の検索結果を確認できません');
  return rows.map(r=>{
    const {date,issueID:id,speechOrder:order,speechID,speechURL:url}=r;
    if(!validDate(date)||!/^[A-Z0-9]{21}$/.test(id)||!id.endsWith(date.replaceAll('-',''))||
        !Number.isInteger(order)||order<0||speechID!==id+'_'+String(order).padStart(3,'0')||
        url!=='https://kokkai.ndl.go.jp/txt/'+id+'/'+order||!r.nameOfMeeting||!r.nameOfHouse||!r.speech)
      throw new Error('国会会議録の発言と識別子が一致しません');
    const text=line(r.speech);
    const hit=query.split(/\s+/).map(w=>text.indexOf(w)).filter(i=>i>=0);
    let start=hit.length?Math.max(0,Math.min(...hit)-38):0;
    if(start&&/[\uDC00-\uDFFF]/.test(text[start])) start--;
    const snippet=Array.from(text.slice(start)).slice(0,110).join('');
    const authors=line(r.speaker);
    const title=[date,r.nameOfHouse,r.nameOfMeeting,r.issue,authors,'発言'+order].filter(Boolean).join(' ');
    return {provider:'kokkai',title:line(title),authors,year:Number(date.slice(0,4)),date,speechID,url,
      excerpt:(start?'…':'')+snippet+(text.length>start+snippet.length?'…':'')};
  });
}

// Extract only the fields in the J-STAGE service=3 Atom format. Shield
// CDATA before looking for tags. Do not resolve DTDs or external entities.
function stageRecords(xml,limit) {
  if(typeof xml!=='string'||/<!DOCTYPE|<!ENTITY/i.test(xml)||!/<feed\s/.test(xml)||!/<\/feed>\s*$/.test(xml))
    throw new Error('J-STAGEの応答形式が不正です');
  const feed=xml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,(_,s)=>s.replaceAll('<','&lt;').replaceAll('>','&gt;'));
  const field=(s,key)=>s.match(new RegExp('<'+key+'>([\\s\\S]*?)</'+key+'>'))?.[1]??'';
  const decode=s=>line(s.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
    .replaceAll('&quot;','"').replaceAll('&apos;',"'").replace(/<[^<>]*>/g,''));
  const localized=(s,key)=>{
    const block=field(s,key);
    return field(block,'ja')||field(block,'en');
  };
  const status=field(feed,'status');
  if(status==='ERR_001') return []; // Documented no-results status.
  if(status!=='0') throw new Error('J-STAGE '+(/^ERR_\d{3}$/.test(status)?status:'検索失敗'));
  const entries=[...feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  if(!entries.length||entries.length>limit||entries.length!==Number(field(feed,'opensearch:itemsPerPage')))
    throw new Error('J-STAGEの取得件数が一致しません');
  return entries.map(([,s])=>{
    const title=decode(localized(s,'article_title')||field(s,'title'));
    const url=decode(localized(s,'article_link')||field(s,'id'));
    if(!title||!/^https:\/\/www\.jstage\.jst\.go\.jp\/article\/(?:[\w.-]+\/){4}_article(?:\/-char\/(?:ja|en))?\/?$/.test(url)||
        new URL(url).href!==url) throw new Error('J-STAGEの題名または記事URLを確認できません');
    const year=field(s,'pubyear');
    const authors=[...localized(s,'author').matchAll(/<name>([\s\S]*?)<\/name>/g)].map(m=>decode(m[1])).join(', ');
    return {provider:'jstage',title,authors,year:/^\d{4}$/.test(year)?Number(year):null,
      journal:decode(localized(s,'material_title')),doi:cleanDoi(decode(field(s,'prism:doi'))),url};
  });
}

export async function searchJapan(request,provider,query,limit) {
  const url=japanURL(provider,query,limit);
  if(!japanEndpoint(new URL(url))) throw new Error('検索語を短くしてください');
  const data=await request(url);
  return provider==='jstage'?stageRecords(data,limit):dietRecords(data,query,limit);
}
