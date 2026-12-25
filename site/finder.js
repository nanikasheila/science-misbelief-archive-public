// One search implementation for the static site and the offline editorial CLI.
'use strict';
const archiveFinder = (() => {
  const groups = [
    ['捏造','ねつ造','ねつぞう'], ['改竄','改ざん','かいざん'],
    ['疑似科学','擬似科学','ニセ科学','偽科学','にせかがく'],
    ['誤認','勘違い','思い違い','ごにん'], ['再現','追試','再検証'],
    ['プラセボ','プラシーボ','偽薬'], ['曝露','暴露','ばく露','ばくろ'],
    ['被ばく','被曝','ひばく'], ['癌','がん','ガン'],
    ['アレルギー','アレルギ'], ['航空機','飛行機','ひこうき'],
    ['橋梁','橋りょう','橋の崩落','落橋'], ['地球外生命','宇宙人','宇宙生命'],
    ['超伝導','超電導','ちょうでんどう'], ['錯視','目の錯覚'],
    ['統計','とうけい'], ['確率','かくりつ'], ['反証','はんしょう'],
    ['有意差','統計的有意性'], ['有害事象','副作用'], ['臨床試験','治験'],
    ['手術','外科手術'], ['無作為化','ランダム化'], ['薬剤','医薬品'],
    ['実験汚染','コンタミ','コンタミネーション','試料汚染'],
    ['オカルト','超常現象'], ['公害','環境汚染'], ['リスク','危険性'],
    ['水銀','すいぎん'], ['ヒ素','砒素'], ['ふっ素','弗素'],
    ['大気汚染','空気汚染'], ['石綿','アスベスト'], ['栄養補助食品','サプリメント','サプリ']
  ];
  const normalize = value => value.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/gu,letter=>String.fromCharCode(letter.charCodeAt(0)-96))
    .normalize('NFD').replace(/[\u0300-\u036f]/gu,'').normalize('NFC')
    .replace(/[\s・･_‐‑‒–—―−-]+/gu,'');
  const alternatives = new Map();
  for (const group of groups) for (const word of group) alternatives.set(normalize(word),group);

  // One insertion, deletion, substitution or adjacent transposition.
  function near(a,b) {
    if (Math.abs(a.length-b.length)>1 || b.length<4) return false;
    if (a.length>b.length) [a,b]=[b,a];
    let i=0;
    while (i<a.length && a[i]===b[i]) i++;
    if (a.length!==b.length) return a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) ||
      (a[i]===b[i+1] && b[i]===a[i+1] && a.slice(i+2)===b.slice(i+2));
  }

  function prepare(data) {
    const rows=Object.entries(data).map(([slug,item])=>{
      const candidates=[...item.aliases,...item.title.split(/[\s（）、。のと「」—]+/u),...slug.split('-')];
      const terms=[...new Set(candidates)].map(label=>({label,key:normalize(label)}));
      return {slug,title:normalize(item.title),aliases:item.aliases.map(normalize),
        meta:normalize(item.meta),text:item.text.split('\n').map(normalize).join('\n'),slugKey:normalize(slug),
        terms:terms.filter(t=>t.key.length>=4 && t.key.length<=32 && !/\d/.test(t.key))};
    });
    function exact(row,key) {
      if (row.slugKey===key || row.title===key) return 130;
      if (row.title.includes(key)) return 110;
      if (row.aliases.includes(key)) return 105;
      if (row.aliases.some(alias=>alias.includes(key))) return 90;
      if (row.meta.includes(key)) return 70;
      if (row.slug.includes(key)) return 60;
      if (row.text.includes(key)) return 40;
      return 0;
    }
    function match(row,key) {
      const score=exact(row,key);
      if (score) return {score};
      for (const label of alternatives.get(key) || []) {
        const weight=exact(row,normalize(label));
        if (weight) return {score:weight/4,label};
      }
      if (key.length>=4 && key.length<=32 && !/\d/.test(key)) {
        const hit=row.terms.find(term=>near(key,term.key));
        if (hit) return {score:5,label:hit.label};
      }
      return null;
    }
    return query=>{
      const words=[...new Set(query.trim().split(/\s+/u).map(normalize).filter(Boolean))];
      const results=[];
      for (const row of rows) {
        let score=0;
        const hints=[];
        for (const key of words) {
          const hit=match(row,key);
          if (!hit) { score=-1; break; }
          score+=hit.score;
          if (hit.label) hints.push(hit.label);
        }
        if (score>=0) results.push({slug:row.slug,score,hints});
      }
      return results.sort((a,b)=>a.hints.length-b.hints.length || b.score-a.score);
    };
  }
  return {prepare,normalize};
})();
if (typeof module !== 'undefined') module.exports=archiveFinder;
