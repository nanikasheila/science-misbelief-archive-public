import {topics} from './comparison.mjs';
import {classify,subjectNames} from './presentation.mjs';
import {matchCandidates} from './identity.mjs';

const pairKey=(subject,topic)=>subject+' / '+topic;
const decisions=['新規候補','既存記事の補強','保留'];
export function coverage(cases,records,table) {
  const pairs=new Map();
  const confirmed=cases.filter(c=>c.meta['検証状態']==='出典確認済み');
  for(const c of confirmed) {
    for(const subject of classify(c.meta['分野']).subjects) {
      const key=pairKey(subject,c.comparison.topic);
      if(!pairs.has(key)) pairs.set(key,[]);
      pairs.get(key).push(c.slug);
    }
  }
  for(const [i,r] of records.entries()) {
    if(!subjectNames.includes(r.subject)||!topics.includes(r.topic)) {
      throw new Error((i+1)+'件目の subject と topic は既存の分野・比較軸で指定してください');
    }
    if('decision' in r&&!decisions.includes(r.decision)) throw new Error('decision を確認してください');
  }
  const missing=new Map();
  let candidates=0,uncoveredItems=0;
  const items=matchCandidates(cases,records,table).map(({item,record,checkExisting,compareWith,similarItems})=>{
    const {id,title,subject,topic,decision,rank}=record;
    const key=pairKey(subject,topic);
    const current=pairs.get(key)??[];
    if(!decision||decision==='新規候補') {
      candidates++;
      if(!current.length) {
        uncoveredItems++;
        if(!missing.has(key)) missing.set(key,{subject,topic,items:[]});
        missing.get(key).items.push(item);
      }
    }
    return {item,id,title,subject,topic,decision,rank,current,checkExisting,compareWith,similarItems};
  });
  return {
    guidance:'記事の分野は複数可、候補の分野は仮に一つ。未収録の組み合わせや出典の一致は調査の手掛かりです。主張と資料を個別に確認してください。',
    confirmed:confirmed.length,coveredPairs:pairs.size,possiblePairs:subjectNames.length*topics.length,
    count:items.length,candidates,uncoveredItems,uncoveredPairs:missing.size,uncovered:[...missing.values()],items
  };
}
