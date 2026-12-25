// Controlled editorial fields. Nothing here infers a date, place or verdict from prose.
import {regions} from './geography.mjs';

export const comparisonFields = ['類型','比較軸','比較の焦点','関連地域','年表','年差'];
export const historyTitle = '再評価履歴（Review History）';
export const outcomes = {
  '主張の否定':'特定の説明や予測を、観測や検証の結果から退けた。',
  '範囲・解釈の修正':'観測された事実があっても、そこから言えることや適用できる範囲が変わった。',
  '裏付け不足':'主張を支える比較や証拠が足りない。反対の結論が証明されたとは限らない。',
  '追試で未再現':'記事で扱う追試では同じ結果を確認できなかった。条件の違いも確認したい。',
  '期待・宣伝の先行':'研究で確かめたことを超える期待や利用法が広まった。',
  '対応の遅れ':'危険を示す情報があり、対策の時期や範囲が問題になった。',
  '安全対策の再検討':'事故や被害などから設計、監視、防護の前提を問い直した。',
  '研究不正の認定':'調査機関などが特定の研究記録について不正を認定した。対象と責任の範囲は記事を参照。',
  '偽造・虚偽の記録':'標本や番組、書類などの偽造や虚偽記載が確認された。',
  '未決着':'解釈・検証方法などに未解決の争点がある。対立する説の確からしさは同じとは限らない。',
  '後に支持':'疑問を持たれた説や予測の一部または全体が、後から得られた証拠で支持された。',
  '対照例':'検証方法や受容の経緯を比較するために収録した例。誤りの認定を意味しない。'
};
export const scopes = {
  '原著全文':'原著を冒頭から末尾まで確認。短報を含む。',
  '原著本文':'原著の本文・図表など、要旨より先の該当部分を確認。プレプリントも含む。',
  '原資料':'当事者の文書、法令、告知、議事録、原典の翻訳などを確認。',
  '公的調査報告':'公的機関などによる調査報告書の該当部分を確認。',
  '公的調査概要':'調査・認定を公表した機関による概要を確認。',
  '調査委員会報告':'大学や民間などの調査委員会による報告の該当部分を確認。',
  '公的総括資料':'公的機関の回顧・教訓集などで複数の調査を整理した部分を確認。',
  '総説・論評本文':'レビューや論評の本文の該当部分を確認。',
  '機関解説':'研究機関・学会・行政機関などの解説を確認。',
  '二次資料':'専門事典、調査報道などを確認。',
  '要旨':'論文・報告の要旨まで確認。要旨から読めない細部は保留。',
  '書誌のみ':'題名、著者、年、撤回・訂正の書誌などを確認。内容の裏付けには単独で用いない。'
};
export const topics = [
  '信号と背景','混入と由来','資料の真正性','記録と原データ','再現の条件','比較対照',
  '相関と因果','一般化の範囲','代理指標','選択的な報告','モデルの仮定','検証可能な予測',
  '情報の伝わり方','引用と根拠','利害関係と制度','警告と初動','防護の前提','複数の要因の連鎖',
  '長期の影響','代替策の副作用','利益と害','不確かさの解釈','測定と定義','競合する説明',
  '期待と暗示','独立した証拠','対策の実効性','集団の選び方','権威と慣習','史料の読み方',
  '評価データの独立性','分析の選択'
];
export const intervals = [
  '報告から修正','報告から否定','提案から支持','公表から撤回','報告から再検討',
  '警告から対応','発生から調査・対策','公表から不正認定','観察から原因の特定',
  '報告から追試','申立て受理から報告受理'
];
export const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value??'') &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;

export function citations(text) {
  return Array.from(text.matchAll(/\[(\d+)(?::[^\]\n]+)?\](?!\()/g),m=>Number(m[1]));
}

export function parseComparison(meta, refs, historyText, fail) {
  const hasData = comparisonFields.some(key=>key in meta);
  const scoped = refs.some(ref=>ref.scope);
  const verified = meta['検証状態']==='出典確認済み';
  const referenceIds = new Set(refs.map(ref=>ref.number));
  const allUnique = list => new Set(list).size===list.length;
  if (hasData || scoped) {
    if (refs.some(ref=>!Object.hasOwn(scopes,ref.scope))) fail('invalid or missing source scope');
    if (verified && (!meta['類型'] || !meta['比較軸'] || !meta['比較の焦点'])) fail('incomplete comparison metadata');
  }
  function checked(text) {
    const ids = citations(text);
    if (!ids.length || !allUnique(ids) || ids.some(id=>!referenceIds.has(id))) fail('invalid comparison citation: '+text);
    return ids;
  }
  const history=[];
  for (const line of historyText?.trim().split('\n')??[]) {
    const match = line.match(/^- (\d{4}-\d{2}-\d{2}) (.+)$/);
    if (!match || !validDate(match[1]) || match[1]>meta['最終確認日'] ||
        match[1]<(history.at(-1)?.date??'') || !match[2].replace(/\[\d+\]/g,'').trim()) {
      fail('invalid review history (check dates and format)');
      continue;
    }
    history.push({date:match[1],note:match[2],sources:checked(match[2])});
  }
  if (!hasData) return {comparison:null,history};
  if (!verified) fail('candidate must not have comparison metadata');
  const types = meta['類型']?.split(/[,、，]/).map(s=>s.trim())??[];
  if (!allUnique(types)||types.some(t=>!Object.hasOwn(outcomes,t))) fail('invalid or duplicate 類型');
  const topic = meta['比較軸'], focus=meta['比較の焦点'];
  if (!topics.includes(topic)) fail('invalid 比較軸');
  if (!focus || /[<>\[\]|]|[?？]$/u.test(focus)) fail('invalid 比較の焦点');
  const places=[];
  for (const location of meta['関連地域']?.split(/[,、，]/)??[]) {
    const found = location.trim().match(/^([A-Z]{2})((?:\[[1-9]\d*\])+)$/);
    if (!found || !regions.has(found[1]) || places.some(p=>p.code===found[1])) {
      fail('invalid or duplicate 関連地域: '+location);
      continue;
    }
    places.push({code:found[1],name:regions.get(found[1]).name,sources:checked(found[2])});
  }
  const events=[];
  for (const item of meta['年表']?.split('|')??[]) {
    const found=item.trim().match(/^(-?[1-9]\d{0,3}) ([^\[\]<>]+?)((?:\[[1-9]\d*\])+)$/);
    if (!found || !found[2].trim() || +found[1]>(+meta['最終確認日']?.slice(0,4)) ||
        +found[1]<(events.at(-1)?.year??-Infinity)) {
      fail('invalid or out-of-order 年表: '+item);
      continue;
    }
    const event={year:+found[1],label:found[2].trim(),sources:checked(found[3])};
    if (events.some(e=>e.year===event.year&&e.label===event.label)) fail('duplicate event');
    events.push(event);
  }
  let interval=null;
  if (meta['年差']) {
    const [,from,to,label]=meta['年差'].match(/^([1-9]\d*)→([1-9]\d*) (.+)$/)??[];
    if (!intervals.includes(label)||+from>=+to||+to>events.length) fail('invalid 年差');
    else {
      // The two editorial references use one-based event numbers. There is no year zero.
      const start=events[+from-1].year, end=events[+to-1].year;
      interval={from:+from,to:+to,label,start,end,years:end-start-Number(start<0&&end>0)};
    }
  }
  return {comparison:{types,topic,focus,places,events,interval},history};
}
