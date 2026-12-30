// Ratio-scale measurements only. Preserve the printed precision as decimal
// strings. Null denotes an unavailable result, never a measured zero.
const decimal=/^(?:0|[1-9]\d{0,11})(?:\.\d{1,9})?$/;
const label=s=>s.length>0&&s.length<=48&&s===s.trim()&&!/[\[\]<>／=]/.test(s);
const scopes=['原著全文','原著本文','公的調査報告','原資料','調査委員会報告'];

// Compare the printed decimals without converting the fractional part to a
// floating-point number. Do not infer anything about omitted / censored cells.
function checkRange(rows,j){
  function read(key){
    const v=rows.find(r=>r.name===key||r.name===key+'値')?.values[j];
    if(v==null) return null;
    const [a,b='']=v.split('.');
    return a.padStart(12,'0')+b.padEnd(9,'0');
  }
  const [lo,avg,hi]=['最小','平均','最大'].map(read);
  if(lo&&hi&&lo>hi) return '最小が最大を上回る';
  if(avg&&lo&&avg<lo) return '平均が最小を下回る';
  if(avg&&hi&&avg>hi) return '平均が最大を上回る';
  return null;
}

export function parseMeasurement(line,claim,refs,invalid=()=>null){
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
  const labels=heads.split('／'),columns=labels.map(s=>s.replace(/^!/,'')),rows=[];
  if(columns.length>12||!columns.every(c=>label(c)&&!c.startsWith('!'))||new Set(columns).size!==columns.length) return null;
  for(const entry of values.split('／')){
    const [name,list,...rest]=entry.split('=');
    if(!list||rest.length||!label(name)||name===benchmark?.name||rows.some(r=>r.name===name)) return null;
    const vals=list.split(',');
    if(vals.length!==columns.length||!vals.every(s=>s==='-'||s==='n.d.'||decimal.test(s))||vals.every(s=>s==='-')) return null;
    // Keep an explicit entry in the source separate from a blank. Neither
    // has a numeric value, even if the entry is the only one in its column.
    const row={name,values:vals.map(s=>decimal.test(s)?s:null)};
    if(vals.includes('n.d.')) row.notation=vals.map(s=>s==='n.d.'?s:null);
    rows.push(row);
  }
  if(rows.length<2||rows.length>24||!rows.some(r=>r.values.some(v=>v!==null))||
    columns.some((_,i)=>rows.every(r=>r.values[i]===null&&!r.notation?.[i]))) return null;
  const rangeIssues=columns.map((_,j)=>checkRange(rows,j));
  for(const [j,issue] of rangeIssues.entries()){
    if(Boolean(issue)!==labels[j].startsWith('!')){
      invalid('測定表 '+key+'「'+columns[j]+'」'+(issue?
        issue+'。転記を確認し、原表の矛盾を残す場合だけ列名に ! を付ける':
        'の範囲に矛盾がないため ! を外す'));
      return null;
    }
  }
  return {anchor:'measure-'+key,title,unit,benchmark,columns,rows,...note,
    ...(rangeIssues.some(Boolean)?{rangeIssues}:{})};
}
