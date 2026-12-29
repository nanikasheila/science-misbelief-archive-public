import {validDate} from './comparison.mjs';

// A release groups cases investigated together. A later edit or a new
// citation must not move an old article into the latest release.
export function parseIntake(meta,fail) {
  const text=meta['追加収録'];
  if(text===undefined) return null;
  const [,wave,date,candidate]=text.match(/^([1-9]\d{0,5}) (\d{4}-\d{2}-\d{2})(?: ([A-Z]\d{2}))?$/)??[];
  if(meta['検証状態']!=='出典確認済み'||!validDate(date)) {
    fail('追加収録には収録回、日付、任意の候補IDを出典確認済み記事に記入してください');
    return null;
  }
  return {wave:Number(wave),date,candidate:candidate??null};
}

export function checkIntakes(cases,fail) {
  const candidates=new Map(),waves=new Map();
  for(const {intake,file} of cases) {
    if(!intake) continue;
    const {wave,date,candidate}=intake;
    if(candidate) {
      if(candidates.has(candidate)) fail(file,'追加収録の候補IDが重複 '+candidate+' '+candidates.get(candidate));
      candidates.set(candidate,file);
    }
    if(waves.has(wave)&&waves.get(wave).date!==date) fail(file,'同じ収録回の日付が不一致');
    waves.set(wave,{date,file});
  }
  let last='';
  for(const [,row] of [...waves].sort(([a],[b])=>a-b)) {
    if(row.date<last) fail(row.file,'追加収録の日付が前の回より早くなっています');
    last=row.date;
  }
}
