// An editor describes one change in judgement and the relationship of
// specific sources. Neither agreement nor independence follows from a URL.
import {citations} from './comparison.mjs';
import {parseMatrix} from './matrices.mjs';
import {parseGroupTable} from './group-tests.mjs';
import {parseSelection} from './selections.mjs';
import {parseMeasurement} from './measurements.mjs';
import {parseRateTable} from './rate-tables.mjs';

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
// Discrepancies are about the records themselves, not competing theories.
// Both sides can cite one paper. Keep the locations and citations separate.
export const differenceKinds={
  '人数と件数':'参加人数や行数、内訳、集計の分母がそろわない。',
  '数値と単位':'測定値、割合、単位や桁が資料の中や資料間で異なる。',
  '対応関係':'表の行や列、資料番号と説明などの対応が異なる。',
  '日時と場所':'時刻、日付、観測地点などの記録が合わない。',
  '判定と説明':'同じ結果について要旨と本文、表と考察などで説明が異なる。'
};
// Name the open part of the claim separately from the assessment. An
// unresolved detail need not put a well-established result in doubt.
export const issueKinds={
  '検出と再現':'信号や現象が、別の測定でも背景の変動と区別できるか。',
  '年代と由来':'試料の一部や痕跡が、いつ、どこで、何から生じたか。',
  '測り方と集計':'尺度、対照、標本の選択、集計の仕方で結論がどこまで変わるか。',
  '機序と因果':'観測された変化を何が引き起こし、どのように作用したか。',
  '定義と判定基準':'何を測れば、ある性質が備わった、あるいは説明がついたと言えるか。',
  '反証の条件':'どの観察なら予測を退けたり、競合する説明を区別したりできるか。',
  '効果の範囲':'対象、期間、評価項目が変わっても、効果や影響について同じことが言えるか。'
};

// One inquiry can reach different conclusions for different figures or people.
// These describe the language of the decision, never a score for an individual.
export const intentFindings={
  '故意を認定':'調査機関などが特定の行為について故意や意図的な操作を明記した。動機や、ほかの行為の故意まで示すものではない。',
  '認識または故意':'問題となる事実を知っていたか、意図して行ったと判断した。どちらか一方に限定していない。',
  '重大な注意不足':'注意義務を著しく怠ったなどの判断が示された。米国の reckless など、正確な表現と基準は調査ごとに異なる。',
  '複数の要件を併記':'故意や認識のほか、重大な注意不足なども選択肢に含めて認定した。故意だけに絞れない。',
  '認定に至らず':'別の行為や関係者について、関与や故意などを認定できなかったと資料に明記されている。',
  '資料では不明':'不正が認定された行為のうち、故意の扱いを確認できないもの。故意がなかったという判断は含まない。'
};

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
  if(lines[0]?.startsWith('- 争点:')) {
    if(!comparison.types.includes('未決着')) return invalid('争点は未決着に記録');
    const [,kind,body]=lines.shift().match(/^- 争点: ([^｜]+)｜(.+)$/)??[];
    const entry=claim(body);
    if(!Object.hasOwn(issueKinds,kind)||!entry||entry.note===result.assessment.note)
      return invalid('争点の区分・現在の評価と区別した問い・出典');
    result.issue={kind,...entry};
    if(lines[0]?.startsWith('- 争点:')) return invalid('争点は1件だけ記録');
  }
  const findings=[],seen=new Set();
  while(lines[0]?.startsWith('- 故意の扱い:')) {
    if(!comparison.types.includes('研究不正の認定')) return invalid('故意の扱いは研究不正の認定に記録');
    const [,intent,body]=lines.shift().match(/^- 故意の扱い: ([^｜]+)｜(.+)$/)??[];
    const entry=claim(body);
    if(!Object.hasOwn(intentFindings,intent)||!entry||seen.has(entry.note)) return invalid('故意の扱い・対象の説明・出典');
    if(intent==='故意を認定'&&!refs.some(r=>entry.sources.includes(r.number)&&
      ['公的調査報告','公的調査概要','調査委員会報告','原資料'].includes(r.scope)))
      return invalid('故意を認定した機関の原資料か調査結果が必要');
    seen.add(entry.note);
    findings.push({intent,...entry});
  }
  if(findings.length) {
    if(findings.every(row=>row.intent==='認定に至らず')) return invalid('不正が認定された行為の故意の扱いも必要');
    result.findings=findings;
  }
  if(!lines[0]?.startsWith('- 照合:')) return invalid('照合が必要');
  result.checks=[];
  const pairs=new Set();
  while(lines[0]?.startsWith('- 照合:')) {
    const line=lines.shift();
    const [,relation,body]=line.match(/^- 照合: ([^｜]+)｜(.+)$/)??[];
    const entry=claim(body);
    if(!Object.hasOwn(evidenceRelations,relation)||entry?.sources.length!==2) return invalid('照合の分類・説明・出典2項目');
    const pair=[...entry.sources].sort((a,b)=>a-b).join('/');
    if(pairs.has(pair)) return invalid('同じ出典の組み合わせ '+pair);
    pairs.add(pair);
    result.checks.push({relation,...entry});
  }
  if(lines[0]?.startsWith('- 記載差:')) {
    result.differences=[];
    const keys=new Set(),titles=new Set();
    while(lines[0]?.startsWith('- 記載差:')) {
      const fields=lines.shift().slice('- 記載差:'.length);
      const [key,kind,title,a,b,resolution]=fields.slice(1).split('｜');
      const first=claim(a),second=claim(b),handling=claim(resolution);
      if(!fields.startsWith(' ')||fields.split('｜').length!==6||
        !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key)||key.length>48||keys.has(key)||
        /-(?:first|second|handling)$/.test(key)||
        !Object.hasOwn(differenceKinds,kind)||!title||title!==title.trim()||title.length>48||
        /[\[\]<>]/.test(title)||titles.has(title)) return invalid('記載差の識別名・区分・見出し');
      if(!first||!second||!handling||new Set([first.note,second.note,handling.note]).size!==3||
        ![...first.sources,...second.sources].some(n=>refs.some(r=>r.number===n&&r.scope!=='要旨')))
        return invalid('記載差は二つの記述と扱いにそれぞれ出典を示し、少なくとも片方は要旨より先を確認');
      keys.add(key);
      titles.add(title);
      result.differences.push({anchor:'difference-'+key,kind,title,first,second,handling});
    }
  }
  if(lines[0]?.startsWith('- 判定表: ')) {
    const titles=new Set();
    result.matrices=[];
    while(lines[0]?.startsWith('- 判定表: ')) {
      const row=parseMatrix(lines.shift(),claim,refs);
      if(!row) return invalid('判定表の見出し・単位・2種のラベル・件数・総数・説明・原表の出典');
      if(titles.has(row.title)) return invalid('判定表の見出しが重複');
      titles.add(row.title);
      result.matrices.push(row);
    }
  }
  if(lines[0]?.startsWith('- 群別表: ')) {
    const titles=new Set();
    result.groupTables=[];
    while(lines[0]?.startsWith('- 群別表: ')) {
      const row=parseGroupTable(lines.shift(),claim,refs);
      if(!row) return invalid('群別表の見出し・単位・列・3群以上の内訳・各列の合計・説明・原表の出典');
      if(titles.has(row.title)) return invalid('群別表の見出しが重複');
      titles.add(row.title);
      result.groupTables.push(row);
    }
  }
  if(lines[0]?.startsWith('- 選定表: ')) {
    result.selections=[];
    while(lines[0]?.startsWith('- 選定表: ')) {
      const row=parseSelection(lines.shift(),claim,refs);
      if(!row) return invalid('選定表の識別名・見出し・単位・3段階以上の件数・2種類以上の比率と除外数・原表の出典');
      if(result.selections.some(r=>r.anchor===row.anchor||r.title===row.title)) return invalid('選定表の識別名か見出しが重複');
      result.selections.push(row);
    }
  }
  if(lines[0]?.startsWith('- 測定表: ')) {
    result.measurements=[];
    while(lines[0]?.startsWith('- 測定表: ')){
      const row=parseMeasurement(lines.shift(),claim,refs,invalid);
      if(!row) return invalid('測定表の識別名・見出し・単位・比較値・列と行・数値と欠測・原表の出典');
      if(result.measurements.some(r=>r.anchor===row.anchor||r.title===row.title)) return invalid('測定表の識別名か見出しが重複');
      result.measurements.push(row);
    }
  }
  if(lines.length){
    result.rateTables=[];
    for(const line of lines){
      if(!line.startsWith('- 割合表: ')) return invalid('照合の後は記載差・判定表・群別表・選定表・測定表・割合表の順');
      const row=parseRateTable(line,claim,refs);
      if(!row) return invalid('割合表の識別名・見出し・単位・結果・2群の分子と分母・総数・原表の出典');
      if(result.rateTables.some(r=>r.anchor===row.anchor||r.title===row.title)) return invalid('割合表の識別名か見出しが重複');
      result.rateTables.push(row);
    }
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
