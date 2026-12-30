// Ratio-scale measurements only. Preserve the printed precision as decimal
// strings. Null denotes an unavailable result, never a measured zero.
const decimal=/^(?:0|[1-9]\d{0,11})(?:\.\d{1,9})?$/;
const label=s=>s.length>0&&s.length<=48&&s===s.trim()&&!/[\[\]<>／=]/.test(s);
const scopes=['原著全文','原著本文','公的調査報告','原資料','調査委員会報告'];

export function parseMeasurement(line,claim,refs){
  const parts=line.slice('- 測定表: '.length).split('｜');
  if(parts.length!==7) return null;
  const [key,title,unit,reference,heads,values,comment]=parts;
  const note=claim(comment);
  if(!note||!scopes.includes(refs.find(r=>r.number===note.sources[0])?.scope)||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key)||key.length>32||!label(title)||
    !label(unit)||unit.length>24) return null;
  let benchmark=null;
  if(reference!=='なし'){
    const [name,value,...rest]=reference.split('=');
    if(rest.length||!label(name)||!decimal.test(value)||Number(value)===0) return null;
    benchmark={name,value};
  }
  const columns=heads.split('／'),rows=[];
  if(columns.length>12||!columns.every(label)||new Set(columns).size!==columns.length) return null;
  for(const entry of values.split('／')){
    const [name,list,...rest]=entry.split('=');
    if(!list||rest.length||!label(name)||name===benchmark?.name||rows.some(r=>r.name===name)) return null;
    const vals=list.split(',');
    if(vals.length!==columns.length||!vals.every(s=>s==='-'||decimal.test(s))||vals.every(s=>s==='-')) return null;
    rows.push({name,values:vals.map(s=>s==='-'?null:s)});
  }
  if(rows.length<2||rows.length>24||columns.some((_,i)=>rows.every(r=>r.values[i]===null))) return null;
  return {anchor:'measure-'+key,title,unit,benchmark,columns,rows,...note};
}
