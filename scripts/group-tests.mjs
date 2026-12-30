// A separate editorial calculation, never the authors' adjusted model.
// Each row vs all OTHER rows forms one 2x2 table. Input counts are mutually
// exclusive within one table. The trials for different rows are dependent.
function choose(n,k) {
  let value=1n;
  for(let j=1;j<=Math.min(k,n-k);j++) value=value*BigInt(n-j+1)/BigInt(j);
  return value;
}

// Hypergeometric weights share a denominator. Sum exact integers so that
// equally probable tables on opposite sides always enter the two-sided tail.
function compare(yes,no,first,second,tests) {
  const size=yes+no;
  const weight=k=>choose(first,k)*choose(second,size-k);
  const observed=weight(yes);
  const denom=choose(first+second,size);
  let tail=0n;
  for(let k=Math.max(0,size-second);k<=Math.min(size,first);k++) {
    const count=weight(k);
    if(count<=observed) tail+=count;
  }
  const corrected=tail*BigInt(tests);
  return {
    p:Number(tail)/Number(denom),
    bonferroni:corrected>=denom?1:Number(corrected)/Number(denom),
    below05:20n*tail<denom,correctedBelow05:20n*corrected<denom
  };
}

const label=s=>s.length>0&&s.length<=36&&s.trim()===s&&!/[\[\]<>／,=]/.test(s);
const integer=s=>/^(?:0|[1-9]\d{0,3})$/.test(s);
export function parseGroupTable(line,claim,refs) {
  const parts=line.slice('- 群別表: '.length).split('｜');
  if(parts.length!==6) return null;
  const [title,unit,columns,counts,sums,comment]=parts;
  const observation=claim(comment);
  const outcomes=columns.split('／');
  if(!observation||!label(title)||!/^[ぁ-んァ-ヶ一-龯々]{1,8}$/u.test(unit)||
    outcomes.length!==2||!outcomes.every(label)||outcomes[0]===outcomes[1]) return null;
  // First citation must point to a source for counts, before calculation notes.
  const source=refs.find(r=>r.number===observation.sources[0]);
  if(!['原著全文','原著本文','公的調査報告','原資料','調査委員会報告'].includes(source?.scope)) return null;
  const cells=sums.split(',');
  if(cells.length!==2||!cells.every(integer)) return null;
  const [first,second]=cells.map(Number),total=first+second;
  // C(1000,500) < Number.MAX_VALUE. Keep the final conversions finite and
  // bound the amount of work per source table in generation and CLI calls.
  if(!first||!second||total>1000) return null;
  const entries=counts.split('／');
  if(entries.length<3||entries.length>total) return null;
  const names=new Set(),groups=[];
  let sumFirst=0,sumSecond=0;
  for(const entry of entries) {
    const fields=entry.split('=');
    if(fields.length!==2) return null;
    const [name,pair]=fields,values=pair.split(',');
    if(!label(name)||names.has(name)||values.length!==2||!values.every(integer)) return null;
    const [a,b]=values.map(Number);
    if(!a&&!b) return null;
    names.add(name);
    groups.push({name,first:a,second:b});
    sumFirst+=a;
    sumSecond+=b;
  }
  if(first!==sumFirst||second!==sumSecond) return null;
  for(const row of groups) Object.assign(row,compare(row.first,row.second,first,second,groups.length));
  return {title,unit,outcomes,first,second,total,groups,...observation};
}
