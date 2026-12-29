// An editor describes one change in judgement and the relationship of
// specific sources. Neither agreement nor independence follows from a URL.
import {citations} from './comparison.mjs';

export const evidenceTitle='判断の変化（Evidence）';
export const supportPaths={
  '本人の転換':'疑問を抱いた人が、その後どの主張を認めたかを確認できる。',
  '異論の後に支持':'具体的な異論や否定の記録があり、その後の証拠が主張を支えた。反対した本人の転向は前提にしない。',
  '予測の確認':'先に示された予測を、後の観測や実験と比べられる。予測への反対があったとは限らない。',
  '別の説明で再評価':'以前の説の一部が、別の現象を説明するために再評価された。もとの説全体が支持されたわけではない。',
  '証拠の蓄積':'測定や比較が加わり、支持できる範囲が明確になった。当初からの賛否の広がりは推定しない。'
};
export const evidenceRelations={
  '独立した観測':'別の研究者が別の対象やデータから得た結果を、記した論点について照合した。共有する仮定や偏りは残り得る。',
  '別の方法':'同じ対象や記録を、別の方法で検討した。新しい標本での再現とは区別する。',
  '史料の照合':'論文や当事者の記録などから、主張・対応とその時期を照合した。史料の数は実験の数を表さない。',
  '根拠の重なり':'同じ調査の紹介、同じデータの再解析、総説の改訂など。共通部分を別々の裏付けとして数えない。',
  '問いの違い':'比較する対象、条件や指標が異なる。結果の違いがそのまま反証にはならない。',
  '独立性を保留':'資料の範囲では標本や記録の重なりを十分に判断できない。'
};
export const stages={before:'当初',turn:'転機',assessment:'現在'};

export function parseEvidence(comparison,refs,section,fail) {
  if(section===undefined) return null;
  const invalid=what=>{fail('invalid 判断の変化: '+what);return null;};
  if(!comparison) return invalid('出典確認済みの記事のみ');
  const lines=section.split('\n');
  const result={};
  if(comparison.types.includes('後に支持')) {
    const path=lines.shift()?.match(/^- 経緯: (.+)$/)?.[1];
    if(!Object.hasOwn(supportPaths,path)) return invalid('経緯');
    result.path=path;
  }
  const usable=new Set(refs.filter(r=>r.scope&&r.scope!=='書誌のみ').map(r=>r.number));
  const claim=text=>{
    const match=text?.match(/^([^\[\]<>\n｜]+?)((?:\[[1-9]\d*\])+)$/);
    if(!match||!match[1].trim()) return null;
    const sources=citations(match[2]);
    if(sources.length!==new Set(sources).size||sources.some(n=>!usable.has(n))) return null;
    return {note:match[1].trim(),sources};
  };
  for(const [key,label] of Object.entries(stages)) {
    const line=lines.shift(),prefix='- '+label+': ';
    if(!line?.startsWith(prefix)||!(result[key]=claim(line.slice(prefix.length)))) return invalid(label);
  }
  if(!lines.length) return invalid('照合が必要');
  result.checks=[];
  const pairs=new Set();
  for(const line of lines) {
    const [,relation,body]=line.match(/^- 照合: ([^｜]+)｜(.+)$/)??[];
    const entry=claim(body);
    if(!Object.hasOwn(evidenceRelations,relation)||entry?.sources.length!==2) return invalid('照合の分類・説明・出典2項目');
    const pair=[...entry.sources].sort((a,b)=>a-b).join('/');
    if(pairs.has(pair)) return invalid('同じ出典の組み合わせ '+pair);
    pairs.add(pair);
    result.checks.push({relation,...entry});
  }
  return result;
}

// Exclude known aliases (including DOI/PMID/PMCID) from independent pairs.
// Distinct identifiers alone never add an independence label.
export function checkEvidenceLinks(cases,table,sourceKey) {
  for(const c of cases) {
    const pairs=c.evidence?.checks.filter(row=>row.relation==='独立した観測');
    if(!pairs?.length) continue;
    const keys=new Map(c.references.map(r=>[r.number,new Set(r.urls.flatMap(url=>{
      const key=sourceKey(url);
      return table?.get(key)??[key];
    }))]));
    for(const {sources:[a,b]} of pairs) {
      for(const key of keys.get(a)) if(key&&keys.get(b).has(key)) {
        throw new Error(c.slug+' 独立した観測の出典が重複 ['+a+']['+b+'] '+key);
      }
    }
  }
}
