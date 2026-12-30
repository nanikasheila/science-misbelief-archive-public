// Two groups, same outcome per row. Keep the integers, including observed
// zeros. An unknown denominator is not a proportion. Rows may overlap, so
// only check the sum when a source provides a total for disjoint groups.
const label=s=>s.length>0&&s.length<=48&&s.trim()===s&&!/[\[\]<>／=]/.test(s);
const primary=new Set(['原著全文','原著本文','公的調査報告','原資料','調査委員会報告']);

export function parseRateTable(line,claim,refs){
  const fields=line.slice('- 割合表: '.length).split('｜');
  if(fields.length!==8) return null;
  const [key,title,unit,outcome,labels,data,total,comment]=fields;
  const groups=labels.split('／');
  if(!/^[a-z][a-z0-9-]{0,31}$/.test(key)||groups.length!==2||groups[0]===groups[1]||
    unit.length>16||![title,unit,outcome,...groups].every(label)) return null;
  const note=claim(comment);
  if(!note||!primary.has(refs.find(r=>r.number===note.sources[0])?.scope)) return null;
  const rows=[];
  let sum=0;
  for(const entry of data.split('／')){
    const [name,values,...rest]=entry.split('=');
    if(!values||rest.length||!label(name)||rows.some(r=>r.name===name)) return null;
    const cells=[];
    for(const value of values.split(',')){
      const match=/^(0|[1-9]\d{0,8})\/([1-9]\d{0,8})$/.exec(value);
      if(!match||Number(match[1])>Number(match[2])) return null;
      const numerator=Number(match[1]),denominator=Number(match[2]);
      cells.push({numerator,denominator});
      sum+=denominator;
    }
    if(cells.length!==2) return null;
    rows.push({name,cells});
  }
  if(rows.length<2||rows.length>24||(total!=='なし'&&total!==String(sum))) return null;
  return {anchor:'rates-'+key,title,outcome,unit,groups,rows,total:total==='なし'?null:sum,...note};
}
