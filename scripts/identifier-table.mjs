// A lookup aid, never a source of article content or publication outcomes.
// Only one identifier of each kind is allowed. The table cannot supply a
// URL, a slug, an anchor, or the text of a result.
import {readInput} from './archive.mjs';
import {resolve} from 'node:path';

export const header='PMID\tPMCID\tDOI';
const pmid=/^[1-9]\d{0,9}$/,pmcid=/^PMC[1-9]\d{0,9}$/;
// Two older psychology records use a doubled slash in both PubMed and
// Europe PMC. Preserve their literal spelling, including the second slash.
const doi=/^10\.\d{4,9}\/{1,2}[a-z0-9_():.;+\[\]=-]+(?:\/[a-z0-9_():.;+\[\]=-]+)*$/;
export function tableRow(ids) {
  const values=['pmid:','pmcid:','doi:'].map(prefix=>{
    const matches=ids.filter(k=>k.startsWith(prefix));
    return matches.length===1?matches[0].slice(prefix.length):'-';
  });
  const [p,c,d]=values;
  if(!pmid.test(p)||c==='-'&&d==='-'||c!=='-'&&!pmcid.test(c)||
    d!=='-'&&(!doi.test(d)||d.length>220||d.split('/').some(part=>part==='.'||part==='..'))||
    ids.length!==values.filter(k=>k!=='-').length) return null;
  return values.join('\t');
}

export function parseTable(text) {
  const [first,...rows]=text.replace(/\n$/,'').split('\n');
  if(first!==header) throw new Error('識別子の対応表の見出しを確認してください');
  const table=new Map();
  let last=0;
  for(const [i,row] of rows.entries()) {
    const [p,c,d]=row.split('\t');
    const ids=['pmid:'+p,...(c==='-'?[]:['pmcid:'+c]),...(d==='-'?[]:['doi:'+d])];
    if(row!==tableRow(ids)||Number(p)<=last||ids.some(k=>table.has(k)))
      throw new Error('識別子の対応表の形式・順序・重複を確認してください '+(i+2)+'行目');
    last=Number(p);
    for(const id of ids) table.set(id,ids);
  }
  return table;
}

export const readTable=root=>parseTable(readInput(resolve(root),'site/identifiers.tsv'));
