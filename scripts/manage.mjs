#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {loadArchive,readInput,nonPublic} from './archive.mjs';
import {graph,searchData} from './discovery.mjs';
import {readTable} from './identifier-table.mjs';
import finder from '../site/finder.js';
import {research,researchCommands,researchHelp} from './research.mjs';
import {trace} from './trace.mjs';
import {fieldGroups} from './presentation.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const help=`node scripts/manage.mjs
  audit                         分類別件数・確認待ち・編集上の注意点をJSONで表示
  find <検索語...>              公開原稿を検索（空白区切りでAND）
  info <slug>                   出典URL・参照先・参照元・自動推薦を表示
  trace <slug> [--source=N]     段落・年表・判断・履歴と出典番号・原稿行を照合
  trace --gaps [slug] [--kind=missing|metadata|abstract] [--section=節名] [--limit=N] [--offset=N]
                                番号のない段落や要旨・書誌までの段落を抽出
  new <slug> <記事名>           .drafts/ に未検証の下書きを作成
  link <元slug> <先slug> <理由> [--write]  片側の関連リンクを提案、--write で追記
${researchHelp}
  check                         全テストと公開ビルドを実行`;

function requireValue(ok,message) {
  if (!ok) throw new Error(message);
}
function editorialText(text) {
  requireValue(text?.trim() && !/[\r\n<>\[\]`*]/u.test(text) && !nonPublic.test(text),
    '見出しと理由は公開できるプレーンテキスト1行で入力してください');
  return text.trim();
}
function summary(c) {
  return {slug:c.slug,title:c.title,file:c.file,status:c.meta['検証状態']};
}
export function audit({cases,categories},nodes) {
  const titles=new Map(), duplicates=[], unreferenced=[];
  const unknown=new Map();
  let backlinks=0, suggested=0;
  for (const c of cases) {
    const key=finder.normalize(c.title);
    if (titles.has(key)) duplicates.push([titles.get(key),c.slug]);
    else titles.set(key,c.slug);
    const node=nodes.get(c.slug);
    backlinks+=node.incoming.filter(s=>!node.outgoing.includes(s)).length;
    suggested+=node.suggestions.length;
    const unused=c.references.filter(r=>!c.citedIds.includes(r.number)).map(r=>String(r.number));
    if (unused.length) unreferenced.push({file:c.file,unused});
    for(const {term,names} of fieldGroups(c.meta['分野'])) {
      if(names.length) continue;
      if(!unknown.has(term)) unknown.set(term,[]);
      unknown.get(term).push(c.slug);
    }
  }
  const counts=categories.map(({number,name})=>{
    const articles=cases.filter(c=>c.tags.includes(name));
    return {number,name,total:articles.length,confirmed:articles.filter(c=>c.meta['検証状態']==='出典確認済み').length};
  }).sort((a,b)=>a.confirmed-b.confirmed || a.number-b.number);
  return {
    total:cases.length,counts,backlinks,suggestedPairs:suggested/2,
    candidates:cases.filter(c=>c.meta['検証状態']==='未検証候補').map(summary),
    missingAliases:cases.filter(c=>!c.aliases.length).map(c=>c.file),
    unmatchedFields:[...unknown].map(([term,slugs])=>({term,slugs}))
      .sort((a,b)=>b.slugs.length-a.slugs.length||a.term.localeCompare(b.term,'ja')),
    withoutEditorialLinks:cases.filter(c=>!nodes.get(c.slug).outgoing.length).map(c=>c.file),
    duplicateTitles:duplicates,unreferenced
  };
}

export function manage(directory,command,args) {
  if (command==='new') {
    const [slug,rawTitle]=args;
    requireValue(args.length===2 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug),'new <小文字英数字とハイフンのslug> <記事名>');
    const title=editorialText(rawTitle);
    const archive=loadArchive(directory);
    requireValue(!archive.cases.some(c=>c.slug===slug || finder.normalize(c.title)===finder.normalize(title)),
      '同じslugまたは題名の記事がすでにあります');
    const draft=readInput(directory,'templates/case.md').replace(/^# 記事名/m,()=>`# ${title}`);
    const folder=path.join(directory,'.drafts');
    if (!fs.existsSync(folder)) fs.mkdirSync(folder);
    requireValue(fs.lstatSync(folder).isDirectory(),'下書き先が通常のディレクトリではありません');
    const file='.drafts/'+slug+'.md';
    fs.writeFileSync(path.join(directory,file),draft,{flag:'wx'});
    return {file, next:'各節と確認日、出典ごとの確認範囲を記入し、docs/comparison.md に沿って比較情報を設定します。公開できる原稿のみ cases/ に移してください'};
  }
  const archive=loadArchive(directory);
  if (command==='trace') return trace(archive.cases,args);
  const nodes=graph(archive.cases);
  function get(slug) {
    requireValue(nodes.has(slug),'記事が見つかりません: '+slug);
    return nodes.get(slug);
  }
  if (command==='audit' && !args.length) return audit(archive,nodes);
  if (command==='find') {
    const query=args.join(' ');
    requireValue(query.trim(),'検索語が必要です');
    return finder.prepare(searchData(archive.cases,readTable(directory)))(query).map(({slug,hints,anchors,indirect,urlMatch})=>({
      ...summary(get(slug).article),hints,...(anchors?{anchors}:{}),...(indirect?{indirect}:{}),...(urlMatch?{urlMatch}:{})
    }));
  }
  if (command==='info' && args.length===1) {
    const {article:c,outgoing,incoming,suggestions,sources}=get(args[0]);
    const describe=slug=>summary(get(slug).article);
    return {...summary(c),metadata:c.meta,sources,comparison:c.comparison,evidence:c.evidence,intake:c.intake,pattern:c.pattern,references:c.references,history:c.history,publications:c.publications,outgoing:outgoing.map(describe),incoming:incoming.map(describe),
      suggestions:suggestions.map(({slug,reasons})=>({...describe(slug),reasons}))};
  }
  if (command==='link') {
    const [from,to,why,flag]=args;
    requireValue(args.length===3 || (args.length===4 && flag==='--write'),'link <元slug> <先slug> <理由> [--write]');
    const node=get(from), target=get(to).article;
    requireValue(from!==to && !node.outgoing.includes(to),'自分自身または既存のリンクです');
    requireValue(!node.incoming.includes(to),'相手から参照済みです。逆リンクは自動生成されます');
    const label=target.title.split(/[—―（]/)[0].trim() || target.title;
    const line=`- [${editorialText(label)}](${to}.md) — ${editorialText(why)}`;
    const {file,text,sections}=node.article;
    const heading='関連事件（Related Cases）';
    const section=sections[heading];
    const start=text.indexOf(section,text.indexOf('\n## '+heading)+heading.length+4);
    requireValue(start>=0 && (section==='なし' || section.startsWith('- ')),'関連事件の形式を確認してください');
    if (flag==='--write') {
      const updated=text.slice(0,start)+(section==='なし'?'':section+'\n')+line+text.slice(start+section.length);
      requireValue(readInput(directory,file)===text,'原稿が変更されています。再読み込みしてください');
      fs.writeFileSync(path.join(directory,file),updated);
    }
    return {file,line,written:flag==='--write',target:summary(target)};
  }
  throw new Error(help);
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [command,...args]=process.argv.slice(2);
  try {
    if (!command || command==='--help') console.log(help);
    else if (command==='check') {
      const tests=fs.readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.test.mjs')).sort();
      requireValue(tests.length,'テストが見つかりません');
      for (const argv of [['--test',...tests.map(f=>'tests/'+f)],['scripts/build.mjs']]) {
        const run=spawnSync(process.execPath,argv,{cwd:root,stdio:'inherit'});
        if (run.status!==0) process.exit(run.status??1);
      }
      const report=manage(root,'audit',[]);
      const summary=[
        '## アーカイブ自動点検',
        `全${report.total}件（未検証候補${report.candidates.length}件）、逆リンク${report.backlinks}件、自動推薦${report.suggestedPairs}組`,
        `検索語なし ${report.missingAliases.length}件、手動リンクなし ${report.withoutEditorialLinks.length}件、題名の重複候補 ${report.duplicateTitles.length}組、未引用の出典を含む記事 ${report.unreferenced.length}件`,
        '詳細は node scripts/manage.mjs audit で確認できます。'
      ].join('\n\n');
      console.log(summary);
      if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
    } else if (researchCommands.includes(command)) {
      const report=await research(root,command,args);
      if(command==='monitor'||command==='citations'||command==='identifiers') report.checkedAt=new Date().toISOString();
      console.log(JSON.stringify(report,null,2));
      if (report.errors?.length) process.exitCode=2;
    } else console.log(JSON.stringify(manage(root,command,args),null,2));
  } catch (error) {
    console.error(error.message);
    process.exitCode=1;
  }
}
