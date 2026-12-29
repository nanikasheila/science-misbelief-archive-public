import {articleLayout,bySource} from './passages.mjs';

const caution='同じ段落・項目にある番号の対応です。各文の裏付けや出典の独立性は原資料で確認してください。';
const sections=['概要','当時信じられていた主張','反証と終息','社会的影響','現在の評価','誤認の原因構造','留保・未確認事項','教訓'];
const flags=['metadata','missing','abstract'];
const usage='trace <slug> [--source=N] または trace --gaps [slug] [--kind=metadata|missing|abstract] [--section=節名] [--limit=1..100] [--offset=N]';

function options(args) {
  const o={};
  for(const arg of args) {
    const m=arg.match(/^--(source|kind|section|limit|offset)=(.+)$/u);
    const key=m?.[1]??(arg==='--gaps'?'gaps':'slug');
    if(Object.hasOwn(o,key)||key==='slug'&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(arg)) throw new Error(usage);
    const value=m?.[2]??(key==='slug'?arg:true);
    if(['limit','offset','source'].includes(key)){
      if(!/^(?:0|[1-9]\d*)$/.test(value)||!Number.isSafeInteger(+value)||
        key!=='offset'&&+value<1||key==='limit'&&+value>100) throw new Error(usage);
      o[key]=+value;
    } else o[key]=value;
  }
  if(o.gaps) {
    if(o.source||o.section&&!sections.includes(o.section)||o.kind&&!flags.includes(o.kind)) throw new Error(usage);
  } else if(!o.slug||o.section||o.kind||o.limit||o.offset!==undefined) throw new Error(usage);
  return o;
}

const identify=c=>({slug:c.slug,file:c.file,title:c.title,status:c.meta.検証状態});
function detail(c,source) {
  const {passages,sourceLines}=articleLayout(c);
  const index=bySource(passages);
  const references=c.references.filter(r=>!source||r.number===source).map(r=>({
    ...r,line:sourceLines.get(r.number),uses:(index.get(r.number)??[]).map(p=>p.anchor)
  }));
  if(source&&!references.length) throw new Error('出典番号が見つかりません: '+source);
  return {...identify(c),caution,references,passages:source?index.get(source)??[]:passages};
}

// Prioritise a place to read, never assign a truth or quality score.
// Keep all section counts and pagination deterministic for batch review.
function gaps(cases,{section,kind,offset=0,limit=20}){
  const entries=[],counts={metadata:0,missing:0,abstract:0},bySection={};
  for(const c of cases) {
    if(c.meta.検証状態!=='出典確認済み') continue;
    const scopes=new Map(c.references.map(r=>[r.number,r.scope]));
    for(const p of articleLayout(c).passages) {
      if(p.kind!=='body'||!sections.includes(p.label)||section&&section!==p.label) continue;
      // Lessons and limitations often state the editor's advice or a boundary.
      if(!section&&['留保・未確認事項','教訓'].includes(p.label)) continue;
      const labels=p.sources.map(n=>scopes.get(n));
      const flag=!labels.length?'missing':labels.every(x=>x==='書誌のみ')?'metadata':
        labels.every(x=>x==='要旨'||x==='書誌のみ')?'abstract':null;
      if(!flag||kind&&kind!==flag) continue;
      counts[flag]++;
      bySection[p.label]=(bySection[p.label]??0)+1;
      entries.push({...identify(c),flag,...p,scopes:labels});
    }
  }
  entries.sort((a,b)=>flags.indexOf(a.flag)-flags.indexOf(b.flag)||sections.indexOf(a.label)-sections.indexOf(b.label));
  const items=entries.slice(offset,offset+limit);
  return {caution,scope:section??'確認済み記事の主要6節。教訓・留保は節名を指定して点検できます。',
    flags:{metadata:'書誌のみ',missing:'番号なし',abstract:'要旨まで（書誌との併記を含む）'},
    total:entries.length,articles:new Set(entries.map(p=>p.slug)).size,counts,bySection,
    offset,nextOffset:offset+items.length<entries.length?offset+items.length:null,items};
}

export function trace(cases,args) {
  const o=options(args);
  const selected=o.slug?cases.filter(c=>c.slug===o.slug):cases;
  if(o.slug&&!selected.length) throw new Error('記事が見つかりません: '+o.slug);
  if(o.gaps&&o.slug&&selected[0].meta.検証状態!=='出典確認済み')
    throw new Error('未検証候補の記述を確認するには --gaps を外してください');
  return o.gaps?gaps(selected,o):detail(selected[0],o.source);
}
