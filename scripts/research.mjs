import {loadArchive} from './archive.mjs';
import {matchCandidates,recordKeys} from './identity.mjs';
import {collectOnline,monitor} from './literature.mjs';
import {monitorReports} from './check-reports.mjs';
import {reviewQueue} from './review.mjs';
import {coverage} from './coverage.mjs';

export const researchCommands=['collect','gaps','monitor','review'];
export const researchHelp=`  collect <語句> [--from=both|europepmc|crossref] [--limit=6]  公開書誌から候補を収集
  collect --stdin                JSONの候補と出典を既存記事と比較（通信なし）
  gaps --stdin                   候補の分野と比較軸を照合し、未収録の組み合わせを抽出
  monitor [slug...] [--baseline] PubMed・PMC・DOIの関連書誌を照合し、前回と比較
  monitor --web [slug...] [--baseline|--resume]  前回JSONと比較、または未取得・新規の資料だけ点検
  review [--days=180] [--limit=25] [--as-of=YYYY-MM-DD] [--stdin]  再確認の順番を提案`;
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
  const keys={collect:['from','limit','stdin'],gaps:['stdin'],monitor:['web','baseline','resume'],review:['stdin','days','limit','as-of']};
  for (const arg of args) {
    if (!arg.startsWith('--')) {positionals.push(arg);continue;}
    const [name,...rest]=arg.slice(2).split('=');
    const isFlag=['stdin','web','baseline','resume'].includes(name);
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
  requireValue(records.length&&records.length<=500,'候補は1〜500件です');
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

export async function research(root,command,args,{stream=process.stdin,...services}={}) {
  const {options,positionals}=parseArgs(command,args);
  const archive=loadArchive(root);
  if(command==='gaps') {
    requireValue(options.stdin&&!positionals.length,'gaps --stdin に JSON を指定してください');
    return coverage(archive.cases,parseCandidates(await inputJSON(stream)));
  }
  if (command==='collect') {
    let result;
    if (options.stdin) {
      requireValue(!positionals.length&&!options.from&&!options.limit,'--stdin は単独で指定します');
      result={records:parseCandidates(await inputJSON(stream)),errors:[]};
    } else {
      const source=options.from??'both';
      requireValue(['both','crossref','europepmc'].includes(source)&&positionals.length,researchHelp);
      result=await collectOnline(positionals.join(' '),source==='both'?['europepmc','crossref']:[source],options.limit??6,services.request);
    }
    const items=matchCandidates(archive.cases,result.records);
    return {guidance:'書誌の一致は重複の手掛かりです。各記事が扱う主張・年代・対象を確認してください。原稿や状態は変更しません。',
      count:items.length,errors:result.errors,items};
  }
  if(command==='monitor') {
    const slugs=new Set(positionals);
    const cases=slugs.size?archive.cases.filter(c=>slugs.has(c.slug)):archive.cases;
    requireValue(!slugs.size||cases.length===slugs.size,'該当しないslugがあります');
    requireValue(!options.resume||(options.web&&!options.baseline),'--resume は monitor --web で --baseline と分けて指定します');
    const previous=options.baseline||options.resume?await inputJSON(stream):null;
    if(options.web) {
      if(options.baseline||options.resume) requireValue(Array.isArray(previous?.pages)&&previous.pages.every(p=>typeof p?.url==='string'),
        '前回の monitor --web のJSONを指定してください');
      return monitorReports(cases,{...services,previous,resume:options.resume});
    }
    if(options.baseline) requireValue(previous!==null,'前回の monitor のJSONを指定してください');
    return monitor(cases,{...services,previous});
  }
  requireValue(command==='review'&&!positionals.length,researchHelp);
  const input=options.stdin?await inputJSON(stream):[];
  return reviewQueue(archive.cases,{days:options.days,limit:options.limit,asOf:options['as-of'],
    reports:Array.isArray(input)?input:[input]});
}
