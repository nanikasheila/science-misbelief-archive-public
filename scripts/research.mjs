import {createReadStream,existsSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {loadArchive} from './archive.mjs';
import {matchCandidates,recordKeys,sourceKey} from './identity.mjs';
import {collectOnline,monitor,noticeCounts} from './literature.mjs';
import {openProgress} from './monitor-progress.mjs';
import {credits} from './japan.mjs';
import {citations} from './citations.mjs';
import {retractions} from './retractions.mjs';
import {monitorReports} from './check-reports.mjs';
import {reviewQueue} from './review.mjs';
import {coverage} from './coverage.mjs';
import {publicationSources,noticeKinds} from './publications.mjs';
import {readTable} from './identifier-table.mjs';
import {verifyIdentifiers} from './verify-identifiers.mjs';
import {fulltext} from './fulltext.mjs';
import {maturity} from './maturity.mjs';

export const researchCommands=['collect','citations','gaps','monitor','fulltext','identifiers','retractions','review','maturity'];
export const researchHelp=`  collect <語句> [--from=both|europepmc|crossref|jstage|kokkai] [--limit=6]  公開資料から候補を収集
  collect --from=jstage <題名の一部>  J-STAGEの論文（営利利用は要事前承認、利用条件は docs/research-tools.md）
  collect --from=kokkai <発言中の語句>  国会会議録の発言（連続照会は数秒空ける）
  collect --stdin                JSONの候補と出典を既存記事と比較（通信なし）
  citations <DOI|pmid:番号> [--since=年] [--until=年] [--limit=10] [--offset=0] [--baseline]  引用した研究を探す
  gaps --stdin                   候補の分野と比較軸を照合し、未収録の組み合わせを抽出
  monitor [slug...] [--baseline] PubMed・PMC・DOIの関連書誌を照合し、前回と比較
  monitor --papers [slug...] [--baseline]  論文別の確認記録の原報・通知を照合
  monitor [--papers] [slug...] --checkpoint=名前  24時間以内の同じ照会結果を再利用
  monitor --web [slug...] [--baseline|--resume]  前回JSONと比較、または未取得・新規の資料だけ点検
  fulltext [slug...] [--baseline]  要旨・書誌の出典を照合し、PMCの本文候補と公開待ちを抽出
  identifiers --stdin            全件の照合結果をPubMedで確認し、検索用の識別子対応表を提案
  retractions <CSV> [--stdin]   Retraction WatchのCSVを原報・通知の両側から照合（通信なし）
  review [--days=180] [--limit=25] [--as-of=YYYY-MM-DD] [--stdin] [--differences]
         [--type=類型] [--path=支持の経緯] [--without-history]  再確認の順番を提案
  maturity [--days=180] [--as-of=YYYY-MM-DD]  収録の偏り、出典・再評価、収録回別の比較を集計`;
function requireValue(valid,message) {
  if(!valid) throw new Error(message);
}
async function inputJSON(stream) {
  const chunks=[];
  let length=0;
  requireValue(!stream.isTTY,'標準入力にJSONを渡してください');
  for await(const value of stream) {
    const chunk=Buffer.from(value);
    length+=chunk.length;
    requireValue(length<=16*1024*1024,'入力が16MiBを超えています');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/,'')); }
  catch { throw new Error('標準入力にJSONが必要です'); }
}
function parseArgs(command,args) {
  const options={};
  const positionals=[];
  const keys={collect:['from','limit','stdin'],citations:['since','until','limit','offset','baseline'],
    gaps:['stdin'],monitor:['web','papers','baseline','resume','checkpoint'],fulltext:['baseline'],identifiers:['stdin'],retractions:['stdin'],
    review:['stdin','days','limit','as-of','differences','type','path','without-history'],maturity:['days','as-of']};
  for (const arg of args) {
    if (!arg.startsWith('--')) {positionals.push(arg);continue;}
    const [name,...rest]=arg.slice(2).split('=');
    const isFlag=['stdin','web','papers','baseline','resume','differences','without-history'].includes(name);
    requireValue(keys[command]?.includes(name)&&!Object.hasOwn(options,name)&&
      (isFlag?!rest.length:rest.length===1&&rest[0]),'オプションを確認してください '+arg);
    options[name]=isFlag?true:rest[0];
  }
  for(const name of ['limit','days']) {
    if (name in options) {
      requireValue(/^[1-9]\d{0,4}$/.test(options[name]),'件数・日数は正の整数です');
      options[name]=Number(options[name]);
    }
  }
  return {options,positionals};
}
function parseCandidates(input) {
  const records=Array.isArray(input)?input:[input];
  // An entire batch can have been published. Empty input still has to be valid JSON.
  requireValue(records.length<=500,'候補は500件以下です');
  for (const row of records) {
    requireValue(row&&typeof row==='object'&&!Array.isArray(row),'候補はJSONオブジェクトで指定します');
    for (const key of ['title','topic','url','doi','pmcid']) if(key in row) {
      requireValue(typeof row[key]==='string'&&row[key].length<=2000,'項目の形式を確認してください '+key);
    }
    for (const key of ['urls','aliases']) if(key in row) {
      requireValue(Array.isArray(row[key])&&row[key].length<=100&&row[key].every(v=>typeof v==='string'&&v.length<=2000),
        '配列の形式を確認してください '+key);
    }
    requireValue(row.title?.trim()||recordKeys(row).length,'題名または有効な出典識別子が必要です');
  }
  return records;
}

// A single published notice may cover several originals. Keep its complete
// bibliography, but require a link to the specific original on each row.
function checkPaperNotices(out,cases) {
  const papers=new Map(cases.map(c=>[c.slug,c.publications?.items]));
  const aliases=new Map(out.matched.flatMap(w=>w.identifiers.map(k=>[k,w.identifiers])));
  const shared=new Map();
  out.sharedNotices=[];
  out.versions=out.versions.filter(work=>{
    const items=work.sources.map(n=>papers.get(work.slug)[n-1]);
    if(!items.every(p=>work.identifiers.includes(sourceKey(p.noticeUrl))&&
        !work.identifiers.includes(sourceKey(p.url)))) return true;
    out.sharedNotices.push(work);
    for(const key of work.identifiers) shared.set(work.slug+':'+key,items);
    return false;
  });
  for(const row of out.alerts) {
    const item=papers.get(row.slug)[row.number-1];
    const expected=noticeKinds.get(item.outcome)?.relation;
    if(!expected) {row.review=true;continue;}
    const group=shared.get(row.slug+':'+row.identifiers[0]);
    // A same-DOI withdrawal, or a normal one-to-one notice.
    if(!group) {
      if(!item.evidence||row.links.some(l=>!expected.test(l.type)||!l.citedAs.includes(row.number))) row.review=true;
      continue;
    }
    const targets=new Set();
    for(const link of row.links) {
      const ids=recordKeys(link);
      const target=group.find(p=>{
        const key=sourceKey(p.url);
        return ids.length&&ids.every(id=>(aliases.get(key)??[key]).includes(id));
      });
      // A single notice can retract one paper and warn about another.
      // Verify each link against the outcome of its own target.
      if(!target||link.relation!=='issued'||!noticeKinds.get(target.outcome)?.relation.test(link.type)) {
        row.review=true;
      } else {
        targets.add(target.number);
      }
    }
    if(!targets.has(row.number)) row.review=true;
  }
  Object.assign(out.counts,noticeCounts(out.alerts));
  out.counts.sharedNotices=out.sharedNotices.length;
}

export async function research(root,command,args,{stream=process.stdin,...services}={}) {
  const {options,positionals}=parseArgs(command,args);
  const archive=loadArchive(root);
  if(command==='maturity') {
    requireValue(!positionals.length,'maturity [--days=180] [--as-of=YYYY-MM-DD]');
    return maturity(archive,{days:options.days,asOf:options['as-of']??new Date().toISOString().slice(0,10)});
  }
  if(command==='identifiers') {
    requireValue(options.stdin&&!positionals.length,'identifiers --stdin に照合結果を指定してください');
    return verifyIdentifiers(archive.cases,await inputJSON(stream),readTable(root),services);
  }
  if(command==='citations') {
    requireValue(positionals.length===1,'citations には起点の DOI または pmid:番号 を一つ指定してください');
    return citations(archive.cases,positionals[0],options,{
      ...services,table:readTable(root),previous:options.baseline?await inputJSON(stream):undefined});
  }
  if(command==='retractions') {
    requireValue(positionals.length===1,'retractions <CSV> [--stdin]');
    const file=positionals[0],stat=statSync(file);
    requireValue(stat.isFile()&&stat.size<=256*1024*1024,'256MiB以下のCSVファイルを指定してください');
    const input=options.stdin?await inputJSON(stream):[];
    const csv=createReadStream(file,{encoding:'utf8'});
    try {return await retractions(archive.cases,csv,Array.isArray(input)?input:[input]);}
    finally {csv.destroy();}
  }
  if(command==='gaps') {
    requireValue(options.stdin&&!positionals.length,'gaps --stdin に JSON を指定してください');
    return coverage(archive.cases,parseCandidates(await inputJSON(stream)),readTable(root));
  }
  if (command==='collect') {
    let result;
    if (options.stdin) {
      requireValue(!positionals.length&&!options.from&&!options.limit,'--stdin は単独で指定します');
      result={records:parseCandidates(await inputJSON(stream)),errors:[]};
    } else {
      const source=options.from??'both';
      requireValue(['both','crossref','europepmc','jstage','kokkai'].includes(source)&&positionals.length,researchHelp);
      result=await collectOnline(positionals.join(' '),source==='both'?['europepmc','crossref']:[source],options.limit??6,services.request);
    }
    const items=matchCandidates(archive.cases,result.records,readTable(root));
    return {guidance:'書誌の一致は重複の手掛かりです。各記事が扱う主張・年代・対象を確認してください。原稿や状態は変更しません。',
      ...(Object.hasOwn(credits,options.from)?{attribution:credits[options.from]}:{}),
      count:items.length,errors:result.errors,conflicts:result.conflicts??[],items};
  }
  if(command==='monitor'||command==='fulltext') {
    const slugs=new Set(positionals);
    const cases=slugs.size?archive.cases.filter(c=>slugs.has(c.slug)):archive.cases;
    requireValue(!slugs.size||cases.length===slugs.size,'該当しないslugがあります');
    if(command==='fulltext') return fulltext(cases,readTable(root),{
      ...services,previous:options.baseline?await inputJSON(stream):undefined});
    requireValue(!options.web||!options.papers,'--papers と --web は別々に実行してください');
    requireValue(!options.checkpoint||!(options.web||options.baseline),'--checkpoint は --web、--baseline と分けて指定します');
    requireValue(!options.resume||(options.web&&!options.baseline),'--resume は monitor --web で --baseline と分けて指定します');
    const previous=options.baseline||options.resume?await inputJSON(stream):null;
    if(options.web) {
      if(options.baseline||options.resume) requireValue(Array.isArray(previous?.pages)&&previous.pages.every(p=>typeof p?.url==='string'),
        '前回の monitor --web のJSONを指定してください');
      return monitorReports(cases,{...services,previous,resume:options.resume});
    }
    if(options.baseline) requireValue(previous!==null,'前回の monitor のJSONを指定してください');
    if(options.baseline) requireValue((previous.referenceKind==='paper')===Boolean(options.papers),
      '論文別の確認記録と通常の出典は別々に比較してください');
    const settings={...services,previous};
    if(options.checkpoint) settings.progress=openProgress(root,options.checkpoint);
    if(options.papers) {
      const list=publicationSources(cases);
      requireValue(list.length,'指定の範囲に論文別の確認記録がありません');
      const out=await monitor(list,settings);
      checkPaperNotices(out,cases);
      out.referenceKind='paper';
      out.guidance='number は論文番号です。原報や通知に識別子がある場合だけ照合します。記録した処理や論文番号と通知が合わない場合も review に含めます。別途、掲載誌の告知と調査報告を確認してください。';
      out.unlinkedRows=list.flatMap(c=>c.references.filter(r=>!recordKeys(r).some(k=>/^(doi|pmid|pmcid):/.test(k)))
        .map(r=>({slug:c.slug,number:r.number})));
      return out;
    }
    return monitor(cases,settings);
  }
  requireValue(command==='review'&&!positionals.length,researchHelp);
  const input=options.stdin?await inputJSON(stream):[];
  const path=join(root,'docs','notice-review.json');
  const notes=options.stdin&&existsSync(path)?JSON.parse(readFileSync(path,'utf8')):[];
  return reviewQueue(archive.cases,{days:options.days,limit:options.limit,asOf:options['as-of'],
    type:options.type,path:options.path,withoutHistory:options['without-history'],
    reports:Array.isArray(input)?input:[input],notes,differencesOnly:options.differences});
}
