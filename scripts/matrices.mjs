// Rows are the predictions. Columns are the measured reference (not necessarily
// ground truth). Use counts, never back-calculate cells from rounded percentages.
export const rates={
  ppv:{label:'陽性的中率',numerator:['tp'],denominator:['tp','fp'],explain:'陽性と判定した中で、基準にも該当した割合'},
  sensitivity:{label:'感度',numerator:['tp'],denominator:['tp','fn'],explain:'基準に該当した中で、陽性と判定できた割合'},
  fpr:{label:'偽陽性率',numerator:['fp'],denominator:['fp','tn'],explain:'基準に該当しない中で、陽性と判定した割合'},
  fnr:{label:'見逃し率',numerator:['fn'],denominator:['tp','fn'],explain:'基準に該当した中で、陰性と判定した割合'},
  accuracy:{label:'正解率',numerator:['tp','tn'],denominator:['tp','fp','fn','tn'],explain:'全体のうち、判定と基準が一致した割合'}
};
export function fraction(matrix,metric) {
  const sum=keys=>keys.reduce((s,k)=>s+matrix[k],0);
  const numerator=sum(metric.numerator),denominator=sum(metric.denominator);
  return {numerator,denominator};
}
export function parseMatrix(line,claim,refs) {
  const parts=line.slice('- 判定表: '.length).split('｜');
  if(parts.length!==7) return null;
  const [title,unit,predicted,observed,cells,count,comment]=parts;
  const result=claim(comment);
  const pair=s=>s.split('／');
  const validLabel=s=>s.trim()===s&&s.length>0&&s.length<=36&&!/[\[\]<>／]/.test(s);
  if(!result||!validLabel(title)||!/^[ぁ-んァ-ヶ一-龯々]{1,8}$/u.test(unit)||
     ![predicted,observed].every(s=>pair(s).length===2&&pair(s).every(validLabel)&&new Set(pair(s)).size===2)) return null;
  if(!refs.some(r=>result.sources.includes(r.number)&&
    ['原著全文','原著本文','公的調査報告','原資料','調査委員会報告'].includes(r.scope))) return null;
  const values=cells.split(',');
  if(values.length!==4||![...values,count].every(s=>/^(?:0|[1-9]\d{0,11})$/.test(s))) return null;
  const [tp,fp,fn,tn]=values.map(Number),total=Number(count);
  if(tp+fp+fn+tn!==total||Math.min(tp+fp,fn+tn,tp+fn,fp+tn)===0) return null;
  return {title,unit,predicted:pair(predicted),observed:pair(observed),tp,fp,fn,tn,total,...result};
}
