// Only nested sets, in one unit. Each later count is a subset of the
// previous one. Editors check membership and name each comparison.
const label=s=>s===s.trim()&&s.length>0&&s.length<=44&&!/[\[\]<>／=]/.test(s);
const pieces=s=>s.split('／').map(v=>v.split('='));

export function parseSelection(line,claim,refs) {
  const fields=line.slice('- 選定表: '.length).split('｜');
  if(fields.length!==6) return null;
  const [key,title,unit,counts,ratios,comment]=fields;
  const note=claim(comment);
  if(!note||!label(title)||!/^[a-z][a-z0-9-]{0,31}$/.test(key)||key.endsWith('-')||key.includes('--')||
    !/^[ぁ-んァ-ヶ一-龯々]{1,8}$/u.test(unit)) return null;
  const first=refs.find(r=>r.number===note.sources[0]);
  // A review is the original source for its own literature search. Keep
  // that exception distinct from patient counts cited second hand.
  const literature=first?.scope==='総説・論評本文'&&['件','報','編'].includes(unit)&&
    /^文献選定（[^（）]+）/.test(comment);
  if(!literature&&!['原著全文','原著本文','公的調査報告','原資料','調査委員会報告'].includes(first?.scope)) return null;

  const stages=[],shares=[];
  for(const row of pieces(counts)) {
    const [name,text]=row;
    if(row.length!==2||!label(name)||stages.some(r=>r.name===name)||!/^(?:0|[1-9]\d{0,11})$/.test(text)) return null;
    const count=Number(text),previous=stages.at(-1)?.count;
    if(previous!==undefined&&(!previous||previous<count)) return null;
    stages.push({name,count,drop:previous===undefined?null:previous-count});
  }
  if(stages.length<3||stages.length>20) return null;
  // 4/2-34 = count at stage 4 divided by (count at stage 2 minus 34).
  // An exclusion must match a single full drop after the base, before
  // or at the outcome. Never infer an exclusion from a rounded rate.
  for(const row of pieces(ratios)) {
    const [name,text]=row;
    const match=text?.match(/^([1-9]\d?)\/([1-9]\d?)(?:-([1-9]\d{0,11}))?$/);
    if(row.length!==2||!label(name)||!match||shares.some(r=>r.name===name)) return null;
    const outcome=Number(match[1]),base=Number(match[2]),excluded=Number(match[3]??0);
    if(outcome>stages.length||base>=outcome||shares.some(r=>r.base===base&&r.outcome===outcome&&r.excluded===excluded)) return null;
    const numerator=stages[outcome-1].count,denominator=stages[base-1].count-excluded;
    if(denominator<=0||denominator<numerator) return null;
    if(excluded&&stages.slice(base,outcome).filter(stage=>stage.drop===excluded).length!==1) return null;
    shares.push({name,outcome,base,excluded,numerator,denominator});
  }
  if(shares.length<2||shares.length>12) return null;
  return {anchor:'selection-'+key,title,unit,stages,shares,...note};
}

// The 12-digit input limit keeps these integer operations exact. Avoid
// rounding a nonzero minority to an apparent zero (or a majority to 100%).
export function shareText({numerator:n,denominator:d}) {
  const tenths=Math.floor((2000*n+d)/(2*d));
  if(n&&tenths===0) return '0.1%未満';
  if(n<d&&tenths===1000) return '99.9%超';
  return (tenths/10).toFixed(1)+'%';
}
