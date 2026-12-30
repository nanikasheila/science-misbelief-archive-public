import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {loadArchive,requiredSections} from '../scripts/archive.mjs';

import finder from '../site/finder.js';
import {graph,searchData} from '../scripts/discovery.mjs';
import {manage} from '../scripts/manage.mjs';
import {research} from '../scripts/research.mjs';
import {Readable} from 'node:stream';

const repo=fileURLToPath(new URL('..',import.meta.url));
const temp=fs.realpathSync(os.tmpdir());
function article(name,tag='分類A',status='出典確認済み',related='なし') {
  const sections=[...requiredSections.slice(0,4),'社会的影響（Impact）','現在の評価（Current Assessment）',...requiredSections.slice(4)];
  return `# テスト用記録 ${name}\n\n- 年代: 1900年\n- 分野: 検査用の架空資料\n- カテゴリ: ${tag}\n- 事例区分: テスト用\n- 検証状態: ${status}\n- 最終確認日: 2026-09-30\n\n${status==='未検証候補'?'> 未検証候補。検査用の架空記録です。\n\n':''}`+
    sections.map(s=>`## ${s}\n\n${s==='出典（Sources）'?'1. [検査用URL](https://example.invalid/source)。外部アクセスはしない。':s==='関連事件（Related Cases）'?related:'これは自動テスト専用の文章。[1]'}`).join('\n\n')+'\n';
}
function fixture(t) {
  const root=fs.mkdtempSync(path.join(temp,'science-archive-test-'));
  t.after(()=>{
    // Delete only the exact temporary directory created by this test.
    assert.equal(path.dirname(root),temp);
    assert(path.basename(root).startsWith('science-archive-test-'));
    fs.rmSync(root,{recursive:true,force:true});
  });
  fs.mkdirSync(path.join(root,'cases'));
  fs.cpSync(path.join(repo,'site'),path.join(root,'site'),{recursive:true});
  fs.writeFileSync(path.join(root,'taxonomy.md'),'# 分類\n\n## 1. 分類A（Category A）\n\n## 2. 分類B（Category B）\n');
  fs.writeFileSync(path.join(root,'cases/alpha.md'),article('alpha'));
  fs.writeFileSync(path.join(root,'cases/beta.md'),article('beta'));
  return root;
}
const read=(root,file)=>fs.readFileSync(path.join(root,file),'utf8');
const write=(root,file,text)=>fs.writeFileSync(path.join(root,file),text);
function run(root,script='build.mjs') {
  const result=spawnSync(process.execPath,[path.join(repo,'scripts',script),root],{encoding:'utf8'});
  if(result.error)throw result.error;
  return result;
}
function build(root){const result=run(root);assert.equal(result.status,0,result.stdout+result.stderr);}
function search(root){return JSON.parse(read(root,'_site/search-data.js').replace(/^window\.archiveSearch = /,'').replace(/;\s*$/,''));}

test('rejects unfinished paragraph breaks after a sentence or its citations',t=>{
  const root=fixture(t);
  for(const ending of ['。','。[1]','？[1][1]']) {
    write(root,'cases/alpha.md',article('alpha').replace('文章。[1]','文章'+ending+'／／次の文。[1]'));
    assert.throws(()=>loadArchive(root),/alpha\.md: .*段落区切り/);
  }
  write(root,'cases/alpha.md',article('alpha').replace('文章。[1]','文章。[1]\n\n記号「／／」について。[1]'));
  assert.doesNotThrow(()=>loadArchive(root));
});

test('adding and deleting one Markdown updates pages, catalog, search and related suggestions',t=>{
  const root=fixture(t);build(root);
  assert(!fs.existsSync(path.join(root,'index.md')),'no hand-maintained index input');
  assert(!fs.existsSync(path.join(root,'site/public-content.json')),'no article allowlist input');
  write(root,'cases/gamma.md',article('gamma'));
  build(root);
  assert(read(root,'_site/index.html').includes('data-slug="gamma"'));
  assert(read(root,'_site/catalog.md').includes('全3件'));
  assert(search(root).gamma);
  assert(read(root,'_site/cases/alpha.html').includes('href="gamma.html"'));
  assert(fs.existsSync(path.join(root,'_site/cases/gamma.html')));
  fs.unlinkSync(path.join(root,'cases/gamma.md'));
  build(root);
  assert(!read(root,'_site/index.html').includes('data-slug="gamma"'));
  assert(!read(root,'_site/catalog.md').includes('gamma'));
  assert(!search(root).gamma);
  assert(!read(root,'_site/cases/alpha.html').includes('href="gamma.html"'));
  assert(!fs.existsSync(path.join(root,'_site/cases/gamma.html')),'stale page removed');
});

test('category and status changes update filters, grouped catalog, search and related suggestions',t=>{
  const root=fixture(t);build(root);
  assert(read(root,'_site/cases/alpha.html').includes('href="beta.html"'));
  write(root,'cases/beta.md',article('beta','分類B','未検証候補'));
  build(root);
  const catalog=read(root,'_site/catalog.md');
  assert(!catalog.split('### 1. 分類A')[1].split('### 2. 分類B')[0].includes('beta'));
  assert(catalog.split('### 2. 分類B')[1].includes('beta'));
  assert.deepEqual(search(root).beta.tags,['分類B']);
  assert.equal(search(root).beta.status,'未検証候補');
  assert(read(root,'_site/index.html').includes('<option>分類B</option>'));
  assert(!read(root,'_site/cases/alpha.html').includes('href="beta.html"'));
});

test('explicit related links are preserved and dangling links block deletion',t=>{
  const root=fixture(t);
  write(root,'cases/alpha.md',article('alpha','分類A','出典確認済み','- [比較対象](beta.md): 人が記した関連理由。'));
  build(root);
  assert.equal((read(root,'_site/cases/alpha.html').match(/href="beta.html"/g)||[]).length,1,'automatic list does not duplicate explicit relation');
  fs.unlinkSync(path.join(root,'cases/beta.md'));
  assert.throws(()=>loadArchive(root),/invalid public article link/);
  assert.notEqual(run(root).status,0,'one-command build propagates failure');
});

test('only cases Markdown and fixed public assets are published; stale output is removed',t=>{
  const root=fixture(t);
  fs.mkdirSync(path.join(root,'docs'));
  write(root,'docs/private.md','PRIVATE_DO_NOT_PUBLISH');
  write(root,'cases/private.csv','PRIVATE_DO_NOT_PUBLISH');
  write(root,'site/unapproved.txt','PRIVATE_DO_NOT_PUBLISH');
  build(root);
  assert(!fs.existsSync(path.join(root,'_site/docs')));
  assert(!read(root,'_site/search-data.js').includes('PRIVATE_DO_NOT_PUBLISH'));
  write(root,'_site/leak.txt','PRIVATE_DO_NOT_PUBLISH');
  assert.notEqual(run(root,'check-site.mjs').status,0,'extra output file rejected');
  build(root);assert(!fs.existsSync(path.join(root,'_site/leak.txt')));
});

test('source URLs are local to an article and retain page anchors and secondary links',t=>{
  const root=fixture(t);
  write(root,'cases/alpha.md',article('alpha').replace('外部アクセスはしない。',
    '外部アクセスはしない。\n2. [別の箇所](https://example.invalid/source#p2)（[出典集](https://example.invalid/source)）。'));
  assert.doesNotThrow(()=>loadArchive(root));
});

const invalid=[
  ['same source URL under two labels',s=>s.replace('外部アクセスはしない。',
    '外部アクセスはしない。\n2. [別の解説](https://EXAMPLE.invalid:443/source)。'),/duplicate source URL in \[1\] and \[2\]/],
  ['empty title',s=>s.replace('# テスト用記録 alpha','#   '),/non-empty title/],
  ['missing metadata',s=>s.replace(/^- 年代:.*\n/m,''),/invalid metadata: 年代/],
  ['duplicate metadata',s=>s.replace('- 年代: 1900年','- 年代: 1900年\n- 年代: 1901年'),/invalid metadata: 年代/],
  ['invalid state',s=>s.replace('検証状態: 出典確認済み','検証状態: 多分正しい'),/unknown status/],
  ['invalid date',s=>s.replace('2026-09-30','2026-02-30'),/invalid review date/],
  ['unknown category',s=>s.replace('カテゴリ: 分類A','カテゴリ: 未定義'),/undefined category/],
  ['duplicate category',s=>s.replace('カテゴリ: 分類A','カテゴリ: 分類A, 分類A'),/duplicate category/],
  ['missing required section',s=>s.replace('## 概要（Overview）','## 別見出し'),/required section/],
  ['empty section',s=>s.replace('## 現在の評価（Current Assessment）\n\nこれは自動テスト専用の文章。[1]','## 現在の評価（Current Assessment）'),/empty section/],
  ['duplicate section',s=>s+'\n## 出典（Sources）\n\n重複。\n',/duplicate section/],
  ['missing source with page citation',s=>s.replace('[1]','[99: p.2]'),/missing source \[99\]/],
  ['source without URL',s=>s.replace('[検査用URL](https://example.invalid/source)','リンクのない資料'),/source needs an external link/],
  ['duplicate source ID',s=>s.replace('## 留保・未確認事項','1. [重複](https://example.invalid/other)\n\n## 留保・未確認事項'),/duplicate source number/],
  ['unwarned candidate',s=>s.replace('検証状態: 出典確認済み','検証状態: 未検証候補'),/candidate warning required/],
  ['broken internal link',s=>s+'\n[存在しない記事](missing.md)\n',/invalid public article link/],
  ['private document link',s=>s+'\n[非公開](../docs/private.md)\n',/non-public data/],
  ['unsafe URL scheme',s=>s+'\n[不正なリンク](javascript:alert)\n',/invalid public article link/],
  ['credentials in URL',s=>s+'\n[不正なURL](https://user:password@example.invalid/)\n',/credentials in source URL/],
  ['local machine path',s=>s+'\nC:\\Users\\private.txt\n',/non-public data/],
];
for(const[name,mutate,error]of invalid)test('rejects '+name,t=>{
  const root=fixture(t);write(root,'cases/alpha.md',mutate(read(root,'cases/alpha.md')));
  assert.throws(()=>loadArchive(root),error);
});

test('nonconforming filenames and nested cases are rejected rather than silently omitted',t=>{
  const root=fixture(t);write(root,'cases/Bad Name.md',article('invalid'));
  assert.throws(()=>loadArchive(root),/filename must use/);
  fs.unlinkSync(path.join(root,'cases/Bad Name.md'));
  write(root,'cases/upper.MD',article('invalid'));
  assert.throws(()=>loadArchive(root),/filename must use/);
  fs.unlinkSync(path.join(root,'cases/upper.MD'));
  fs.mkdirSync(path.join(root,'cases/drafts'));
  assert.throws(()=>loadArchive(root),/keep drafts outside cases/);
});

test('rendering escapes raw HTML and remains deterministic',t=>{
  const root=fixture(t);write(root,'cases/alpha.md',read(root,'cases/alpha.md')+'\n<script>alert(1)</script>\n');
  build(root);
  const first=read(root,'_site/cases/alpha.html');
  assert(!first.includes('<script>alert(1)</script>'));
  assert(first.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  build(root);assert.equal(read(root,'_site/cases/alpha.html'),first);
});

test('article template and real archive are compatible with the shared schema',()=>{
  const template=read(repo,'templates/case.md');
  for(const section of requiredSections)assert(template.includes('## '+section));
  assert(loadArchive(repo).cases.length>0);
});

test('browsing groups, return anchors and controls work with new fields',t=>{
  const root=fixture(t);
  write(root,'cases/beta.md',article('beta').replace('検査用の架空資料','天文学'));
  build(root);
  const html=read(root,'_site/index.html');
  assert.match(html,/id="case-alpha" data-slug="alpha" data-subject="その他"/);
  assert.match(html,/id="case-beta" data-slug="beta" data-subject="天文・宇宙"/);
  assert.match(html,/<option>天文・宇宙<\/option>/);
  assert.match(html,/<option>その他<\/option>/);
  assert.doesNotMatch(html,/id="reset"/,'Do not shadow HTMLFormElement.reset');
  assert.match(read(root,'_site/cases/beta.html'),/href="\.\.\/index.html#browse"/);
});

test('kana, width, accents, aliases and single typos help find real cases',()=>{
  const find=finder.prepare(searchData(loadArchive(repo).cases));
  for (const [query,first] of [
    ['ﾀｺﾏ橋','tacoma-narrows-1940'], ['火星の運河','mars-canals'],
    ['すたっぷ細胞','stap-cells'], ['ＳＴＡＰ　捏造','stap-cells'],
    ['センメルワイス','semmelweis-handwashing'],['SCHON','schon-fabrication'],
    ['lk99','lk-99'],['エヌせん','n-rays'],['ピーナッツ','peanut-allergy-leap'],
    ['サリドマイト','thalidomide'],['STPA','stap-cells']
  ]) assert.equal(find(query)[0]?.slug,first,query);
  assert.deepEqual(find('サリドマイト')[0].hints,['サリドマイド']);
  assert(find('にせかがく').some(hit=>hit.hints.includes('疑似科学')));
  assert.equal(find('LK-98').some(hit=>hit.slug==='lk-99'),false,'no typo guess on numbers');
  assert.equal(find('タコマ橋　すたっぷ細胞').length,0);
});

test('Japanese noun phrases find separated terms without breaking up names or identifiers',()=>{
  const find=finder.prepare(searchData(loadArchive(repo).cases));
  for(const [query,slug,hint] of [
    ['フリントの水道','flint-water-crisis','フリント ＋ 水道'],
    ['フリントと水道','flint-water-crisis','フリント ＋ 水道'],
    ['年輪と太陽','miyake-774-solar','年輪 ＋ 太陽'],
    ['７７４年の太陽嵐','miyake-774-solar','年表 774年 ＋ 太陽嵐'],
    ['1181年の客星','sn1181-remnant','年表 1181年 ＋ 客星'],
    ['ヴァイキングの兜','viking-horned-helmets','ヴァイキング ＋ 兜'],
    ['バイキングのかぶと','viking-horned-helmets','バイキング ＋ かぶと'],
    ['フリントの水道の鉛','flint-water-crisis','フリント ＋ 水道 ＋ 鉛'],
    ['フリントの水道の鉛汚染？','flint-water-crisis','フリント ＋ 水道 ＋ 鉛汚染'],
    ['イギリスでの工業暗化','peppered-moth-predation','英国 ＋ 工業暗化'],
    ['ピロリ菌の胃潰瘍','helicobacter-pylori','ピロリ菌 ＋ 胃潰瘍']
  ]) {
    const [hit]=find(query);
    assert.equal(hit?.slug,slug,query);
    assert.deepEqual(hit.hints,[hint]);
  }
  assert.deepEqual(find('ソ連の捕鯨')[0].hints,[],'literal match first');
  assert.equal(find('INDEC')[0].slug,'argentina-inflation-index');
  assert(!find('INDEC').some(h=>h.slug==='diclofenac-vultures'));
  for(const query of ['フリントノ水道','フリントの水道の隕石','フリントの水道　火星の運河',
    'フリントの水道 10.1038/23856','doi:フリントの水道','10.1038/23856の工業暗化'])
    assert.equal(find(query).length,0,query);
});

test('a three-kanji question retains its named compound and needs two strong matches',()=>{
  const row={title:'水の分布',aliases:['月の石'],text:'水の量は不明',meta:''};
  const find=finder.prepare({
    lunar:row,
    incidental:{...row,title:'酸素'},
    partial:{...row,aliases:['月','石']},
    longer:{...row,aliases:['月の石板']}
  });
  for(const q of ['月の石の水','月の石と水','水と月の石']) {
    assert.deepEqual(find(q).map(hit=>hit.slug),['lunar'],q);
  }
  assert.deepEqual(find('月の石の水？')[0].hints,['月の石 ＋ 水']);
  assert.deepEqual(find('月の石ノ水'),[]);
  assert.deepEqual(find('月の石の火'),[]);
});

test('years in separated phrases refer to events and preserve the era',()=>{
  const row={title:'ポンペイ',aliases:[],meta:'',text:'報告は2025年。',years:[79]};
  const find=finder.prepare({
    early:row,
    bce:{...row,years:[-79],text:'紀元前79年のポンペイ'},
    late:{...row,years:[1979],text:'1979年のポンペイ'},
    literal:{...row,years:[],text:'79年のポンペイ'},
    uncited:{...row,years:[],meta:'79年',text:'79 ポンペイ'},
    other:{...row,title:'イタリア',text:'ポンペイ'}
  });
  const matches=q=>find(q).map(x=>x.slug);
  assert.deepEqual(matches('79年のポンペイ'),['literal','early']);
  assert.deepEqual(matches('西暦79年のポンペイ'),['early']);
  assert.deepEqual(matches('紀元前79年のポンペイ'),['bce']);
  for(const q of ['2025年のポンペイ','9年のポンペイ','0年のポンペイ','079年のポンペイ',
    '79のポンペイ','79年とポンペイ','ポンペイト79年','79年のポンペイと隕石'])
    assert.deepEqual(matches(q),[],q);
});

test('standalone years retain the era and never match the last digits of a different year',()=>{
  const item={title:'タレスの日食',aliases:[],meta:'',text:'',years:[]};
  const find=finder.prepare({
    ancient:{...item,years:[-603,-585],text:'紀元前603年と585年の候補'},
    later:{...item,years:[1651],text:'1651年の報告'},
    undated:{...item,text:'紀元前585年の記録'}
  });
  const matches=q=>find(q).map(r=>r.slug).sort();
  for(const q of ['紀元前585年','紀元前 ５８５ 年 日食','紀元前585年の日食']) {
    assert.deepEqual(matches(q),q.endsWith('の日食')?['ancient']:['ancient','undated'],q);
  }
  for(const q of ['585年','585年 日食','西暦585年','585年の日食','651年']) assert.deepEqual(matches(q),[],q);
  assert.deepEqual(matches('西暦 1651 年'),['later']);
});

test('related titles alone do not pollute searches on the linking page',t=>{
  const root=fixture(t);
  write(root,'cases/alpha.md',article('alpha','分類A','出典確認済み','- [海水の金](beta.md) — 数値の引用方法を比較。'));
  write(root,'cases/beta.md',article('beta').replace('テスト用記録 beta','海水の金'));
  const find=finder.prepare(searchData(loadArchive(root).cases));
  assert.deepEqual(find('海水の金').map(h=>h.slug),['beta']);
  assert.equal(find('引用方法')[0].slug,'alpha');
  assert.equal(find('検査用URL').length,2,'keep external source titles');
});

test('phrase expansion needs a title or alias and does not apply typos to individual words',()=>{
  const find=finder.prepare({
    alpha:{title:'水道と配管',text:'鉛管の調査がある。Wild-life in declining habitats',aliases:[],meta:''},
    beta:{title:'調査報告',text:'水道と鉛管',aliases:[],meta:''},
    gamma:{title:'鉛管の水道',text:'',aliases:[],meta:''}
  });
  assert.deepEqual(find('鉛管の水道').map(h=>h.slug),['gamma','alpha']);
  assert.deepEqual(find('鉛管の水道')[0].hints,[]);
  assert.deepEqual(find('INDEC'),[]);
  assert.equal(find('wildlife')[0].slug,'alpha');
  assert.deepEqual(find('水道の鉛').map(h=>h.slug),['gamma'],'single kanji needs both parts in titles or aliases');
  assert.deepEqual(find('水の鉛'),[],'two isolated characters are not a search expansion');
  assert.deepEqual(find('水道のある'),[],'do not split incidental hiragana text');
});

test('ranking puts literal matches ahead of fuzzy matches and restores full coverage',t=>{
  const root=fixture(t);
  const change=(file,alias)=>write(root,file,read(root,file).replace('- 年代:',`- 検索語: ${alias}\n- 年代:`));
  change('cases/alpha.md','テレビジョン');
  change('cases/beta.md','テレピジョン');
  build(root);
  const find=finder.prepare(search(root));
  assert.deepEqual(find('テレビジョン').map(hit=>hit.slug),['alpha','beta']);
  assert.deepEqual(find('てれぴじょん').map(hit=>hit.slug),['beta','alpha']);
  assert.equal(find('').length,2);
  assert(!read(root,'_site/cases/alpha.html').includes('検索語: テレビジョン'));
  write(root,'cases/alpha.md',article('alpha'));
  build(root);
  assert.equal(finder.prepare(search(root))('テレビジョン').length,1);
  for (const malformed of ['別名, 読み仮名, 通称','同じ, 同じ','a、','テスト, てすと','<script>']) {
    write(root,'cases/alpha.md',article('alpha'));
    change('cases/alpha.md',malformed);
    assert.throws(()=>loadArchive(root),/search alias/);
  }
});

test('reverse links cross category boundaries and disappear with the source link',t=>{
  const root=fixture(t);
  write(root,'cases/beta.md',article('beta','分類B','未検証候補'));
  write(root,'cases/alpha.md',article('alpha','分類A','出典確認済み','- [理由](beta.md) — 比較'));
  build(root);
  const html=read(root,'_site/cases/beta.html');
  assert.match(html,/id="cited-by"/);
  assert.equal(html.match(/href="alpha.html"/g).length,1);
  assert(!html.includes('id="suggestions"'));
  write(root,'cases/alpha.md',article('alpha'));
  build(root);
  assert(!read(root,'_site/cases/beta.html').includes('href="alpha.html"'));
});

test('mutual recommendations have matching reasons, limits and no inferred candidate or explicit pair',()=>{
  const {cases}=loadArchive(repo);
  const nodes=graph(cases);
  for(const [slug,node] of nodes) {
    assert(node.suggestions.length<=3);
    for(const {slug:dest,reasons} of node.suggestions) {
      assert.notEqual(slug,dest);
      assert.equal(node.article.meta['検証状態'],'出典確認済み');
      assert(!node.outgoing.includes(dest) && !node.incoming.includes(dest));
      assert(reasons.length);
      assert.deepEqual(nodes.get(dest).suggestions.find(s=>s.slug===slug)?.reasons,reasons);
    }
  }
});

test('editor CLI can write a draft and a reviewed link from outside the repository',t=>{
  const root=fixture(t);
  for (const folder of ['templates','scripts']) fs.cpSync(path.join(repo,folder),path.join(root,folder),{recursive:true});
  const cli=(...args)=>{
    const result=spawnSync(process.execPath,[path.join(root,'scripts/manage.mjs'),...args],{cwd:temp,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    return JSON.parse(result.stdout);
  };
  assert.equal(cli('new','next','下書き').file,'.drafts/next.md');
  assert.match(read(root,'.drafts/next.md'),/^# 下書き/);
  assert.equal(cli('link','alpha','beta','関係を確認','--write').written,true);
  assert.match(read(root,'cases/alpha.md'),/\(beta\.md\) — 関係を確認/);
});

test('editor workflow supports drafts, backlinks, safe updates and JSON audit',t=>{
  const root=fixture(t);
  fs.cpSync(path.join(repo,'templates'),path.join(root,'templates'),{recursive:true});
  const m=(cmd,...args)=>manage(root,cmd,args);
  assert.throws(()=>m('new','../evil','題名'));
  assert.throws(()=>m('new','alpha','題名'));
  assert.throws(()=>m('new','other','テスト用記録 alpha'));
  const draft=m('new','next','下書きの題名').file;
  assert.match(read(root,draft),/^# 下書きの題名/);
  assert.throws(()=>m('new','next','再作成'));
  assert.equal(m('audit').total,2);
  assert.deepEqual(m('audit').unmatchedFields,[{term:'検査用の架空資料',slugs:['alpha','beta']}]);
  assert.equal(m('find','下書き').length,0);
  const prior=read(root,'cases/beta.md');
  assert(!m('link','alpha','beta','比較理由').written);
  assert.deepEqual(m('info','alpha').outgoing,[]);
  for (const dest of ['missing','alpha']) assert.throws(()=>m('link','alpha',dest,'理由','--write'));
  assert.throws(()=>m('link','alpha','beta','外部リンク[不正](bad)','--write'));
  m('link','alpha','beta','比較理由','--write');
  assert.equal(read(root,'cases/beta.md'),prior);
  assert.equal(m('info','beta').incoming[0].slug,'alpha');
  assert.equal(m('audit').backlinks,1);
  assert.throws(()=>m('link','alpha','beta','重複','--write'));
  assert.throws(()=>m('link','beta','alpha','逆向き','--write'));
  build(root);
  assert(!read(root,'_site/index.html').includes('下書きの題名'));
  assert.match(read(root,'_site/cases/beta.html'),/id="cited-by"/);
  write(root,'_site/cases/beta.html',read(root,'_site/cases/beta.html').replace('href="alpha.html"','href="beta.html"'));
  assert.notEqual(run(root,'check-site.mjs').status,0);
});

test('source links preserve parenthesized paths and escaped queries through publication',t=>{
  const root=fixture(t);
  const url='https://example.invalid/text_(1846)/Definitions?id=1&lang=en';
  write(root,'cases/alpha.md',article('alpha').replace('https://example.invalid/source',url));
  build(root);
  const html=read(root,'_site/cases/alpha.html');
  const href=url.replace('&','&amp;');
  assert(html.includes('href="'+href+'"'));
  assert(!search(root).alpha.text.includes('/Definitions'));
  write(root,'_site/cases/alpha.html',html.replace(href,href.split(')')[0]));
  assert.match(run(root,'check-site.mjs').stderr,/alpha source URLs/);
});

function described(name) {
  return article(name).replace('検査用の架空資料','天文学、統計学、天文学')
    .replace('1. [検査用URL]', '1. 〔原著本文〕[検査用URL]')
    .replace('- 年代:', [
      '- 類型: 後に支持, 対照例',
      '- 比較軸: 信号と背景',
      '- 比較の焦点: 別の観察で裏付けられたか',
      '- 関連地域: JP[1], US[1]',
      '- 年表: 1900 提案[1] | 1900 再検証[1]',
      '- 年差: 1→2 提案から支持',
      '- 年代:'
    ].join('\n'))+
    '\n## 再評価履歴（Review History）\n\n- 2026-08-01 原著を再確認。[1]\n- 2026-09-30 説明を修正。[1]\n';
}
function describedFixture(t) {
  const root=fixture(t);
  for(const name of ['alpha','beta']) write(root,'cases/'+name+'.md',described(name));
  return root;
}
test('trace and the reader share passage boundaries and source-specific links in both directions',t=>{
  const root=describedFixture(t);
  const input=described('alpha')
    .replace('これは自動テスト専用の文章。[1]',[
      '**冒頭[1: 表2]**。続き。[2][1]', '改行も同じ段落。[3](https://example.org/label)', '',
      '- 一つ目。[2]', '- 二つ目の項目。', 'ここまで。[1]', '',
      '1. 高さ。[2]', '2. 質量。[1]', '', '> 本文を照合。[2]'
    ].join('\n'))
    .replace('外部アクセスはしない。','外部アクセスはしない。注記は[2]。\n\n2. 〔要旨〕[追加](https://example.org/2)');
  write(root,'cases/alpha.md',input.replaceAll('\n','\r\n'));
  build(root);
  const data=manage(root,'trace',['alpha']);
  const trace=manage(root,'trace',['--source=2','alpha']);
  const lines=input.split('\n');
  assert.equal(trace.references.length,1);
  assert.equal(lines[trace.references[0].line-1].slice(0,2),'2.');
  assert.deepEqual(trace.passages.map(p=>p.anchor),['part-1-1','part-1-2','part-1-4','part-1-6','source-1']);
  assert.deepEqual(trace.references[0].uses,trace.passages.map(p=>p.anchor));
  assert.deepEqual(trace.passages[0].sources,[1,2]);
  assert.equal(trace.passages[0].text,'冒頭[1: 表2]。続き。[2][1] 改行も同じ段落。3');
  assert(lines[trace.passages[1].line-1].startsWith('- 一つ目'));
  for(const p of data.passages) assert(lines[p.line-1]?.trim(),p.anchor);
  assert.equal(data.passages.find(p=>p.anchor==='place-US').line,lines.findIndex(s=>s.includes('関連地域'))+1);
  assert.equal(data.passages.find(p=>p.anchor==='review-2').line,lines.findIndex(s=>s.includes('説明を修正'))+1);
  const json=JSON.parse(read(root,'_site/data/archive.json')).articles[0];
  assert.deepEqual(json.passages,data.passages.map(({line,...p})=>p));
  const csv=read(root,'_site/data/passages.csv');
  assert(csv.includes('"part-1-3","body","概要","二つ目の項目。 ここまで。[1]","1"'));
  const page=read(root,'_site/cases/alpha.html');
  assert(page.includes('冒頭<a class="citation" href="#source-1" aria-label="出典 1: 表2"'));
  assert.equal(page.match(/href="#part-1-1"/g).length,2);
  assert(page.includes('href="#source-1"><b>出典 1 の注記'));
  write(root,'_site/cases/alpha.html',page.replace('href="#part-1-2"','href="#part-1-3"'));
  assert.match(run(root,'check-site.mjs').stderr,/alpha return links for 2/);
  for(const id of [1,8]) {
    write(root,'cases/alpha.md',input.replace('注記は[2]','注記は['+id+']'));
    assert.throws(()=>loadArchive(root),/invalid cross-reference/);
  }
});

test('passage review separates absent numbers, metadata and abstract, with an explicit scope for lessons',t=>{
  const root=describedFixture(t);
  const input=described('alpha')
    .replace('これは自動テスト専用の文章。[1]','番号なし。\n\n@書誌。[2]\n\n要旨まで。[3][2]\n\n本文も。[1][3]')
    .replace('教訓（Lessons）\n\nこれは自動テスト専用の文章。[1]','教訓（Lessons）\n\n一例。')
    .replace('外部アクセスはしない。','説明。\n2. 〔書誌のみ〕[B](https://example.org/b)\n3. 〔要旨〕[C](https://example.org/c)');
  write(root,'cases/alpha.md',input);
  const run=(...args)=>manage(root,'trace',args);
  const first=run('--gaps','--limit=2');
  assert.deepEqual(first.counts,{metadata:1,missing:1,abstract:1});
  assert.equal(first.nextOffset,2);
  assert.deepEqual(first.items.map(p=>p.flag),['metadata','missing']);
  const rest=run('--gaps','alpha','--offset=2');
  assert.deepEqual(rest.items[0].scopes,['要旨','書誌のみ']);
  assert.equal(rest.nextOffset,null);
  assert.equal(run('--gaps','--section=教訓','--kind=missing').total,1);
  assert.equal(run('--gaps','--section=教訓','--kind=abstract').total,0);
  assert.equal(run('--gaps','beta').total,0);
  build(root);
  assert(read(root,'_site/data/passages.csv').includes('"\'@書誌。[2]"'));
  for(const args of [[],['none'],['--source=2'],['alpha','--source=0'],['alpha','--source=4'],['alpha','beta'],
    ['--gaps','--kind=all'],['--gaps','--offset=-1'],['--gaps','--source=1'],['--gaps','--section=不明'],
    ['alpha','--limit=1'],['--gaps','--limit=101'],['--gaps','--gaps'],['--value=1']]) assert.throws(()=>run(...args));
});
test('source tables are traceable in HTML, JSON and CSV and stale formulas are detected',t=>{
  const root=describedFixture(t);
  const record=name=>described(name)
    .replace('外部アクセスはしない。','外部アクセスはしない。\n2. 〔要旨〕[記録B](https://example.org/another)')
    .replace('文章。[1]','文章。[1][2]')+
    '\n## 判断の変化（Evidence）\n\n'+[
      '- 経緯: 異論の後に支持','- 当初: 異論。[2]',
      '- 転機: 観測を追加した。[2][1]','- 現在: 範囲。[1]',
      '- 照合: 根拠の重なり｜再分析した対象。[1][2]'].join('\n')+'\n';
  const table='- 判定表: 観測A｜件｜高／低｜あり／なし｜10,4,2,15｜31｜図2の件数。[1]';
  const groups='- 群別表: 観測B｜人｜あり／なし｜甲=3,0／乙=0,2／丙=0,1｜3,3｜表1の内訳。[1][2]';
  const selection='- 選定表: people｜観測C｜人｜依頼=60／面接=32／適格=24｜回答=3/1-8／面接の割合=2/1｜図3の人数。[1]';
  const values='- 測定表: trial｜測定値｜g/km｜比較=0.043｜車両1／車両2｜コース1=0.614,0.344／コース2=-,0.070／コース3=n.d.,0｜表4の値。[1]';
  const proportions='- 割合表: history｜比較対象｜件｜発見数｜黒／白｜春=3/10,5/50／秋=2/10,1/20｜90｜表4の分母。[1]';
  const first=[record('alpha').trimEnd(),table,groups,selection,values,proportions,''].join('\n');
  write(root,'cases/alpha.md',first);
  write(root,'cases/beta.md',record('beta'));
  build(root);
  const {articles}=JSON.parse(read(root,'_site/data/archive.json'));
  assert.equal(articles[0].evidence.matrices[0].fp,4);
  assert.equal(articles[0].evidence.groupTables[0].groups[0].bonferroni,0.3);
  const flow=articles[0].evidence.selections[0];
  assert.deepEqual(flow.shares[0],{name:'回答',outcome:3,base:1,excluded:8,numerator:24,denominator:52});
  assert.deepEqual(manage(root,'info',['alpha']).evidence.selections[0],flow);
  assert(!articles[1].evidence.selections);
  assert(!articles[1].evidence.groupTables);
  assert(!articles[1].evidence.matrices);
  const [measure]=articles[0].evidence.measurements;
  assert.deepEqual(measure.rows[1],{name:'コース2',values:[null,'0.070']});
  assert.deepEqual(manage(root,'info',['alpha']).evidence.measurements,[measure]);
  assert(!articles[1].evidence.measurements);
  const [rate]=articles[0].evidence.rateTables;
  assert.deepEqual(rate.rows[0].cells[0],{numerator:3,denominator:10});
  assert.deepEqual(manage(root,'info',['alpha']).evidence.rateTables,[rate]);
  assert(!articles[1].evidence.rateTables);
  const trace=manage(root,'trace',['alpha','--source=1']);
  const passage=trace.passages.find(p=>p.kind==='matrix');
  assert.equal(first.split('\n')[passage.line-1],table);
  assert.equal(first.split('\n')[trace.passages.find(p=>p.kind==='groups').line-1],groups);
  assert.equal(first.split('\n')[trace.passages.find(p=>p.kind==='selection').line-1],selection);
  assert.equal(first.split('\n')[trace.passages.find(p=>p.kind==='measurement').line-1],values);
  assert.equal(first.split('\n')[trace.passages.find(p=>p.kind==='rates').line-1],proportions);
  assert(read(root,'_site/data/rates.csv').includes('"alpha","rates-history","比較対象","発見数","件","1","春","2","白","5","50","90","表4の分母。","1"'));
  const csv=read(root,'_site/data/measurements.csv');
  assert(csv.includes('"alpha","measure-trial","測定値","g/km","2","コース2","1","車両1","","false","比較","0.043","表4の値。","1"'));
  assert(csv.includes('"車両2","0.070","true"'));
  assert(csv.includes('"車両1","","false","比較","0.043","表4の値。","1","n.d."'));
  assert(csv.includes('"車両2","0","true"'));
  assert(read(root,'_site/data/selections.csv').includes('"alpha","selection-people","観測C","人","3","適格","24","8","図3の人数。","1"'));
  assert(read(root,'_site/data/shares.csv').includes('"alpha","selection-people","観測C","人","1","回答","3","1","8","24","52","0.46153846153846156"'));
  assert(read(root,'_site/data/groups.csv').includes('"alpha","groups-1","観測B","人","あり","なし","甲","3","0","3","3","3","0.1","0.3","false","false","表1の内訳。","1 2"'));
  assert(read(root,'_site/data/matrices.csv').includes('"alpha","matrix-1","観測A","件","高","低","あり","なし","10","4","2","15","31","図2の件数。","1"'));
  const page=read(root,'_site/cases/alpha.html');
  assert(page.includes('href="#matrix-1"')&&page.includes('10 ÷ 14'));
  assert(page.includes('href="#many-tests"')&&page.includes('0.3000'));
  assert(page.includes('href="#selection-people"')&&page.includes('24 ÷ (60 − 8)')&&page.includes('46.2%'));
  assert(read(root,'_site/data.html').includes('href="cases/alpha.html#selection-people"'));
  assert(read(root,'_site/data.html').includes('href="cases/alpha.html#measure-trial"'));
  assert(page.includes('measure.js')&&page.includes('measure.css')&&page.includes('14.28倍'));
  assert(!read(root,'_site/cases/beta.html').includes('measure.js'));
  assert(read(root,'_site/data.html').includes('href="cases/alpha.html#rates-history"'));
  assert(page.includes('rates.js')&&page.includes('rates.css')&&page.includes('黒が20ポイント高い'));
  assert(!read(root,'_site/cases/beta.html').includes('rates.js'));
  write(root,'_site/cases/alpha.html',page.replace('黒が20ポイント高い','黒が25ポイント高い'));
  assert.match(run(root,'check-site.mjs').stderr,/stale rates plot/);
  write(root,'_site/cases/alpha.html',page.replace('14.28倍','14.29倍'));
  assert.match(run(root,'check-site.mjs').stderr,/stale measure plot/);
  write(root,'_site/cases/alpha.html',page.replace('24 ÷ (60 − 8)','24 ÷ 60'));
  assert.match(run(root,'check-site.mjs').stderr,/selection counts and fractions/);
  assert(read(root,'_site/data.html').includes('href="cases/alpha.html#many-tests"'));
  write(root,'_site/cases/alpha.html',page.replace('0.3000','0.4000'));
  assert.match(run(root,'check-site.mjs').stderr,/group test calculations/);
  assert(read(root,'_site/data.html').includes('href="cases/alpha.html#counts"'));
  write(root,'_site/cases/alpha.html',page.replace('10 ÷ 14','10 ÷ 22'));
  assert.match(run(root,'check-site.mjs').stderr,/decision table results/);
});
test('judgement changes link each step, preserve existing anchors and export only editorial evidence',t=>{
  const root=describedFixture(t);
  const withNotes=name=>described(name)
    .replace('外部アクセスはしない。','外部アクセスはしない。\n2. 〔原資料〕[記録B](https://example.org/another)')
    .replace('文章。[1]','文章。[1][2]')+
    '\n## 判断の変化（Evidence）\n\n'+[
      '- 経緯: 異論の後に支持','- 当初: A & B の異論。[2]',
      '- 転機: 観測を追加した。[2][1]','- 現在: +適用範囲。[1]',
      '- 照合: 根拠の重なり｜再分析した同じ対象。[1][2]'].join('\n')+'\n';
  const alpha=withNotes('alpha').replace('- 年代:', '- 追加収録: 1 2026-09-30 Z81\n- 年代:');
  write(root,'cases/alpha.md',alpha);
  assert.throws(()=>loadArchive(root),/beta.*判断の変化/);
  const beta=withNotes('beta').replace('後に支持, 対照例','未決着')
    .replace('- 経緯: 異論の後に支持\n','');
  write(root,'cases/beta.md',beta);
  assert(!loadArchive(root).cases[1].evidence.issue); // Before this field was introduced.
  write(root,'cases/alpha.md',alpha.replace('対照例','未決着')
    .replace('- 照合:', '- 争点: 効果の範囲｜どこまでか。[2]\n- 照合:'));
  assert.throws(()=>loadArchive(root),/beta.*未決着.*争点/);
  write(root,'cases/alpha.md',alpha);
  write(root,'cases/beta.md',beta.replace('- 照合:', '- 争点: 年代と由来｜A & B の年代は。[2][1]\n- 照合:'));
  build(root);
  const page=read(root,'_site/cases/alpha.html');
  assert.equal((page.match(/id="evidence"/g)??[]).length,1);
  assert(page.includes('href="#evidence"')&&page.includes('A &amp; B の異論。'));
  assert(page.indexOf('id="evidence"')<page.indexOf('id="comparison"'));
  assert(page.includes('id="section-2"')&&page.includes('id="review-history"'));
  assert(!page.includes('判断の変化（Evidence）')&&!page.includes('Z81'));
  const json=read(root,'_site/data/archive.json'),csv=read(root,'_site/data/evidence.csv');
  assert(!json.includes('Z81')&&!csv.includes('Z81'));
  const {articles,definitions}=JSON.parse(json);
  assert(definitions.evidenceRelations['根拠の重なり']);
  assert.deepEqual(articles[0].evidence.turn.sources,[2,1]);
  assert.deepEqual(manage(root,'info',['alpha']).evidence,articles[0].evidence);
  assert(!Object.hasOwn(articles[1].evidence,'path'));
  assert.equal(articles[1].evidence.issue.kind,'年代と由来');
  assert(read(root,'_site/cases/beta.html').includes('A &amp; B の年代は。'));
  assert(read(root,'_site/data/issues.csv').includes('"beta","年代と由来","\'+適用範囲。","1","A & B の年代は。","2 1"'));
  assert.equal(csv.trim().split('\r\n').length,9);
  assert(csv.includes('"alpha","異論の後に支持","転機","","観測を追加した。","2 1"'));
  assert(csv.includes('"beta","","照合","根拠の重なり"'));
  assert(csv.includes('"\'+適用範囲。"'));
  write(root,'_site/cases/alpha.html',page.replace('A &amp; B の異論。<a class="citation" aria-label="出典 2" href="#source-2"',
    'A &amp; B の異論。<a class="citation" aria-label="出典 2" href="#source-1"'));
  assert.match(run(root,'check-site.mjs').stderr,/alpha evidence citations/);
  write(root,'cases/alpha.md',alpha.replace('判断の変化（Evidence）','判断の変化'));
  assert.throws(()=>loadArchive(root),/invalid section name/);
});
function withPapers() {
  return described('alpha')+'\n## 論文別の確認記録（Publication Checks）\n\n'+[
    '2026-09-30 全3編[1]','',
    '- 1｜2019｜Journal A｜[Sample study & validation](https://doi.org/10.1234/main)｜[撤回の書誌](https://doi.org/10.1234/note)',
    '- 2｜2020｜Journal B｜[追試の結果](https://example.invalid/title)｜処理未確認',
    '- 3｜2021｜Journal B｜[別の追試](https://doi.org/10.1234/rep)｜[訂正の告知](https://example.invalid/update)'
  ].join('\n')+'\n';
}
test('publication pairs survive grouped rendering, machine-readable export and identifier matching',async t=>{
  const root=describedFixture(t);
  write(root,'cases/alpha.md',withPapers());
  build(root);
  const html=read(root,'_site/cases/alpha.html');
  assert.match(html,/href="#publications"/);
  assert.match(html,/Sample study &amp; validation/);
  assert.equal((html.match(/id="paper-/g)??[]).length,3);
  assert(html.indexOf('id="paper-2"')<html.indexOf('id="paper-1"'));
  const json=JSON.parse(read(root,'_site/data/archive.json'));
  assert.equal(json.counts.total,2);
  assert.equal(json.articles[0].references.length,1);
  assert(!json.articles[1].publications);
  const {items,sources}=json.articles[0].publications;
  assert.deepEqual(sources,[1]);
  assert.deepEqual(items.map(p=>p.outcome),['撤回','処理未確認','訂正']);
  assert.equal(items[1].noticeUrl,null);
  const csv=read(root,'_site/data/publications.csv');
  assert(csv.includes('"https://doi.org/10.1234/main","撤回","撤回の書誌","https://doi.org/10.1234/note"'));
  const stream=Readable.from([JSON.stringify([{doi:'10.1234/NOTE'},{title:'追試の結果'}])]);
  const result=await research(root,'collect',['--stdin'],{stream});
  assert.deepEqual(result.items.map(r=>r.checkExisting[0].papers),[[1],[2]]);
  assert.deepEqual(result.items[0].checkExisting[0].sources,[]);
  write(root,'_site/cases/alpha.html',html.replace('10.1234/note','10.1234/main'));
  assert.match(run(root,'check-site.mjs').stderr,/alpha paper 1/);
});
test('publication list rejects missing or repeated identifiers, ambiguous dates and invented outcomes',t=>{
  const root=describedFixture(t);
  for(const [old,value] of [
    ['2026-09-30 全','2026-10-01 全'],['3編','4編'],['3編[1]','3編[2]'],['3編[1]','3編[1][1]'],
    ['- 3｜','- 2｜'],['2020｜','2027｜'],['10.1234/rep','10.1234/MAIN'],
    ['[撤回の書誌]','[要請だけで撤回]'],['処理未確認','撤回'],['https://example.invalid/title','javascript:void(0)'],
    ['Journal A','<em>unsafe</em>'],['[追試の結果]','[ ]']
  ]) {
    write(root,'cases/alpha.md',withPapers().replace(old,value));
    assert.throws(()=>loadArchive(root),/論文別の確認記録|missing source|invalid public/);
  }
});
test('paper monitoring uses a separate namespace, reports journal-only rows and checks notice types',async t=>{
  const root=describedFixture(t);
  write(root,'cases/alpha.md',withPapers());
  const request=async url=>{
    if(url.includes('europepmc')) return {resultList:{result:[]}};
    const DOI=decodeURIComponent(url.split('/works/')[1]);
    const item={DOI,title:['Example']};
    if(DOI==='10.1234/main') item['updated-by']=[{type:'retraction',DOI:'10.1234/note'}];
    if(DOI==='10.1234/note') item['update-to']=[{type:'retraction',DOI:'10.1234/main'}];
    if(DOI==='10.1234/rep') item['updated-by']=[{type:'retraction',DOI:'10.1234/rep'}];
    return {message:item};
  };
  const run=(args,previous)=>research(root,'monitor',args,{request,pause:async()=>{},stream:Readable.from([JSON.stringify(previous??{})])});
  const out=await run(['--papers','alpha']);
  assert.equal(out.referenceKind,'paper');
  assert.equal(out.counts.totalReferences,3);
  assert.deepEqual(out.unlinkedRows,[{slug:'alpha',number:2}]);
  assert.deepEqual(out.alerts.filter(a=>a.review).map(a=>a.number),[3]);
  assert.deepEqual((await run(['--papers','--baseline'],out)).changes,[]);
  await assert.rejects(run(['--baseline'],out),/別々に/);
  await assert.rejects(run(['--papers','--baseline'],await run([])),/別々に/);
  await assert.rejects(run(['--web','--papers']),/別々に/);
  await assert.rejects(run(['--papers','beta']),/ありません/);
  const result=await research(root,'review',['--stdin'],{stream:Readable.from([JSON.stringify(out)])});
  assert.match(JSON.stringify(result),/論文番号別の関連書誌の確認 \[3\]/);
});
test('joint notices are not duplicate originals and must explicitly cover each listed paper',async t=>{
  const root=describedFixture(t);
  const shared=withPapers().replace('https://example.invalid/title)｜処理未確認',
    'https://europepmc.org/article/MED/222)｜[撤回の書誌](https://doi.org/10.1234/note)');
  write(root,'cases/alpha.md',shared);
  const run=async (targets,direction='update-to')=>{
    const request=async url=>{
      if(url.includes('europepmc')) return {resultList:{result:[
        {source:'MED',id:'222',doi:'10.1234/second',title:'Another work'}
      ]}};
      const DOI=decodeURIComponent(url.split('/works/')[1]);
      const item={DOI,title:['Example']};
      if(DOI==='10.1234/note') item[direction]=targets.map(target=>typeof target==='string'?
        {type:'retraction',DOI:'10.1234/'+target}:target);
      return {message:item};
    };
    return research(root,'monitor',['--papers','alpha'],{request,pause:async()=>{}});
  };
  const flagged=out=>out.alerts.filter(a=>a.review).map(a=>a.number).sort();
  const both=await run(['main','second']);
  assert.equal(both.counts.sharedNotices,1);
  assert.deepEqual(both.sharedNotices[0].sources.toSorted(),[1,2]);
  assert.deepEqual(both.versions,[]);
  assert.deepEqual(flagged(both),[]);
  assert.deepEqual(flagged(await run(['main'])),[2]);
  for(const extra of ['unknown','rep','note']) {
    assert.deepEqual(flagged(await run(['main','second',extra])),[1,2]);
  }
  assert.deepEqual(flagged(await run(['main','second'],'updated-by')),[1,2]);
  write(root,'cases/alpha.md',shared.replace('｜[撤回の書誌]','｜[訂正の書誌]'));
  assert.deepEqual(flagged(await run(['main','second'])),[1,2]);
  write(root,'cases/alpha.md',shared.replace('｜[撤回の書誌]','｜[懸念表明の書誌]'));
  const warning={type:'expression_of_concern',DOI:'10.1234/main'};
  assert.deepEqual(flagged(await run([warning,'second'])),[]);
  assert.deepEqual(flagged(await run(['main',{...warning,DOI:'10.1234/second'}])),[1,2]);
});
test('a journal warning has its own label, evidence and export value',t=>{
  const root=describedFixture(t);
  write(root,'cases/alpha.md',withPapers().replace('撤回の書誌','懸念表明の告知'));
  build(root);
  const html=read(root,'_site/cases/alpha.html');
  assert.match(html,/懸念表明を確認した論文<span>（1編）/);
  assert.match(html,/懸念表明は、掲載誌/);
  assert.doesNotMatch(html,/撤回を確認した論文/);
  assert.match(html,/href="\.\.\/data\.html#publications"/);
  const index=read(root,'_site/data.html');
  assert.match(index,/1 記事から、延べ 3 編/);
  assert.match(index,/href="cases\/alpha\.html#publications"/);
  assert.match(index,/<dt>懸念表明<\/dt><dd>1<span> 編/);
  assert.match(index,/処理未確認 1編/);
  const {articles}=JSON.parse(read(root,'_site/data/archive.json'));
  assert.equal(articles[0].publications.items[0].outcome,'懸念表明');
  assert.match(read(root,'_site/data/publications.csv'),/"懸念表明","懸念表明の告知"/);
});
test('citation names keep page details and safely escape the text in attributes',t=>{
  const root=describedFixture(t);
  write(root,'cases/alpha.md',described('alpha').replace('文章。[1]','文章。[1: pp.2–4, "A & B"]'));
  build(root);
  const label='1: pp.2–4, &quot;A &amp; B&quot;';
  assert.ok(read(root,'_site/cases/alpha.html').includes('aria-label="出典 '+label+'">['+label+']</a>'));
});
test('one annotated article drives linked events, source scopes, filters, reviews, JSON and CSV',t=>{
  const root=describedFixture(t);
  build(root);
  const html=read(root,'_site/cases/alpha.html');
  const articleSearch=search(root).alpha;
  assert.match(html,/id="comparison"/);
  assert.match(html,/href="#source-1"/);
  assert.match(html,/id="event-2"/);
  assert.match(html,/id="review-history"/);
  assert.match(html,/同じ年/);
  assert.match(html,/href="\.\.\/data\.html#scope-\d+"/);
  assert.deepEqual(articleSearch.subjects,['天文・宇宙','科学史・方法論']);
  assert.deepEqual(articleSearch.places,['JP','US']);
  assert.deepEqual(articleSearch.types,['後に支持','対照例']);
  assert.deepEqual(articleSearch.scopes,['原著本文']);
  const data=JSON.parse(read(root,'_site/data/archive.json'));
  assert.deepEqual(data.counts,{total:2,confirmed:2,candidates:0});
  assert.equal(data.articles[0].comparison.interval.years,0);
  assert.equal(data.articles[0].comparison.events[0].label,'提案');
  assert.deepEqual(data.articles[0].history.map(h=>h.date),['2026-08-01','2026-09-30']);
  assert.deepEqual(data.articles[0].references[0].urls,['https://example.invalid/source']);
  assert.equal(data.articles[1].links.automatic[0].slug,'alpha');
  assert.equal(read(root,'_site/data/links.csv').match(/automatic/g).length,1);
  assert(read(root,'_site/data/events.csv').includes('"alpha","2","1900","再検証","1"'));
  assert.equal(read(root,'_site/data/places.csv').split('\r\n').length,6);
  write(root,'_site/data/history.csv','');
  assert.match(run(root,'check-site.mjs').stderr,/history.csv export/);
});
test('unlocated cases, optional spans, years BCE and dates spanning the era boundary',t=>{
  const root=describedFixture(t);
  write(root,'cases/alpha.md',described('alpha').replace(/^- (関連地域|年表|年差):.*\n/gm,''));
  write(root,'cases/beta.md',described('beta').replace('1900 提案','-3 提案').replace('1900 再検証','2 再検証'));
  const [a,b]=loadArchive(root).cases;
  assert.deepEqual(a.comparison.places,[]);
  assert.deepEqual(a.comparison.events,[]);
  assert.equal(a.comparison.interval,null);
  assert.equal(b.comparison.interval.years,4);
  build(root);
  assert.match(read(root,'_site/cases/beta.html'),/紀元前3年/);
  assert.match(read(root,'_site/cases/beta.html'),/<span class="before-era">紀元前<\/span>3年/);
});
test('validation fails on invented labels, misplaced citations, missing fields and inconsistent dates',t=>{
  const root=describedFixture(t);
  const check=(text,problem)=>{
    write(root,'cases/alpha.md',text);
    assert.throws(()=>loadArchive(root),problem);
  };
  const a=described('alpha');
  for(const [before,after,problem] of [
    ['原著本文','全文推定',/scope/],
    ['〔原著本文〕','',/scope/],
    ['後に支持, 対照例','後に支持, 後に支持',/類型/],
    ['後に支持','未認定の評決',/類型/],
    ['信号と背景','未定義',/比較軸/],
    ['- 比較の焦点:', '- 誤記:',/incomplete comparison/],
    ['JP[1]','JP',/関連地域/],
    ['JP[1]','ZZ[1]',/関連地域/],
    ['JP[1]','US[1]',/関連地域/],
    ['JP[1]','JP[9]',/comparison citation/],
    ['1900 提案','0 提案',/年表/],
    ['1900 提案','1901 提案',/年表/],
    ['再検証[1]','再検証',/年表/],
    ['再検証[1]','提案[1]',/duplicate event/],
    ['再検証[1]','再検証[1][1]',/comparison citation/],
    ['1900 再検証','2030 再検証',/年表/],
    ['1→2','2→1',/年差/],
    ['1→2','1→3',/年差/],
    ['提案から支持','疑問から断定',/年差/],
    ['2026-08-01','2026-02-30',/history/],
    ['2026-08-01','2026-10-01',/history/],
    ['2026-09-30 説明','2026-07-31 説明',/history/],
    ['原著を再確認。[1]','原著を再確認。[2]',/comparison citation/],
    ['原著を再確認。[1]','原著を再確認。',/comparison citation/],
    ['出典確認済み','未検証候補',/candidate must not/]
  ]) check(a.replace(before,after),problem);
  check(a.replaceAll('文章。[1]','文章。'),/inline citation/);
  check(article('alpha'),/missing comparison/);
});
test('scope and dated review on a candidate do not imply identification or verification',t=>{
  const root=describedFixture(t);
  write(root,'cases/beta.md',article('beta','分類A','未検証候補')
    .replace('1. [検査','1. 〔二次資料〕[検査')+
    '\n## 再評価履歴（Review History）\n\n- 2026-09-30 別件と判明。[1]\n');
  build(root);
  const data=JSON.parse(read(root,'_site/data/archive.json'));
  assert.equal(data.counts.confirmed,1);
  assert.equal(data.articles[1].comparison,null);
  assert.equal(data.articles[1].history.length,1);
  assert(!read(root,'_site/data/events.csv').includes('"beta"'));
  assert.deepEqual(data.articles[1].links.automatic,[]);
});
test('export handles quotes and newlines and prevents spreadsheet formulas while preserving numeric years',async()=>{
  const {csv}=await import('../scripts/public-data.mjs');
  const text=csv(['s','t','n'],[['x, "y"\nz','=123',-44],['+1','  ＠test','-a']]);
  assert.equal(text,'\uFEFF"s","t","n"\r\n"x, ""y""\nz","\'=123","-44"\r\n"\'+1","\'  ＠test","\'-a"\r\n');
});
test('shared filters and search for the former name of category 8 keep working',()=>{
  const old='意図的な捏造・不正', category=finder.currentCategory(old);
  assert.equal(category,'研究不正・偽造');
  assert.equal(finder.currentCategory(category),category);
  assert.equal(finder.currentCategory('__proto__'),'__proto__');
  const row={title:'記録',text:'',aliases:[]};
  const find=finder.prepare({a:{...row,meta:category},b:{...row,meta:'別の分類'}});
  assert.deepEqual(find(old).map(({slug,hints})=>[slug,hints]),[['a',[category]]]);
});

test('short English searches respect word boundaries without losing Japanese aliases',t=>{
  const root=fixture(t);
  write(root,'cases/alpha.md',article('alpha').replace('検査用の架空資料','生成ＡＩ・医療情報'));
  const find=finder.prepare(searchData(loadArchive(root).cases));
  for (const word of ['AI','人工知能','ＡＩ','えーあい']) {
    assert.deepEqual(find(word).map(x=>x.slug),['alpha'],word+' should not match Claims');
  }
});

test('a four-letter search can match within one word but cannot splice two unrelated words',()=>{
  const row=(text,aliases=[])=>({title:'事例',meta:'資料',text,aliases});
  const find=finder.prepare({report:row('Test Part 3, ChatGPT, 研究者 Schön'),case:row('細胞',['STAP']),other:row('固有名',['F-X-Y-Z'])});
  assert.deepEqual(find('ＳＴＰＡ').map(hit=>[hit.slug,hit.hints]),[['case',['STAP']]]);
  for (const query of ['chat','schö','ｆｘｙｚ']) assert.equal(find(query)[0]?.slug,query==='ｆｘｙｚ'?'other':'report');
  assert.deepEqual(find('test part').map(hit=>hit.slug),['report']);
});
