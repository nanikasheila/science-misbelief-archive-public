// One search implementation for the static site and the offline editorial CLI.
'use strict';
const archiveFinder = (() => {
  // Keep previously shared URLs and queries valid after renaming classification 8.
  const categoryRename=['意図的な捏造・不正','研究不正・偽造'];
  const currentCategory=value=>value===categoryRename[0]?categoryRename[1]:value;
  const groups = [
    categoryRename,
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
    ['大気汚染','空気汚染'], ['石綿','アスベスト'], ['栄養補助食品','サプリメント','サプリ'],
    ['研究不正','不正研究','研究の不正','研究データの不正'], ['研究倫理','研究公正'],
    ['誤報','誤った報道','報道の誤り'], ['偽造','にせもの','贋作'], ['撤回','取り下げ','取下げ','リトラクション'],
    ['比較対照','対照群','コントロール群'], ['二重盲検','ダブルブラインド','二重マスク'],
    ['後に支持','再評価で支持','後から支持','後に正しい','逆転事例'],
    ['混入','汚染','コンタミネーション'], ['利害関係','利益相反','COI'],
    ['空飛ぶ円盤','UFO','未確認飛行物体'], ['異常気象','気象災害'],
    ['測定機器','計測器','測定器'], ['発掘','出土','遺跡'], ['炭素年代','放射性炭素年代','炭素14','C14'],
    ['ネアンデルタール','ネアンデルタル'],['アスピリン','アセチルサリチル酸'],
    ['うそ','嘘','ウソ'],['発がん','発癌'],['血液型','けつえきがた'],
    ['人工知能','AI','えーあい'], ['大規模言語モデル','LLM'], ['生成AI','生成系AI'],
    ['テストデータ','評価データ','試験データ'], ['機械学習','マシンラーニング'],
    ['系統的レビュー','システマティックレビュー','システマチックレビュー'],
    ['米国','アメリカ','アメリカ合衆国'],['英国','イギリス'],
    ['事故調査','調査報告書'], ['津波','つなみ'],['地震','じしん'],['隕石','いん石','いんせき']
  ];
  const fold = value => value.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/gu,letter=>String.fromCharCode(letter.charCodeAt(0)-96))
    .normalize('NFD').replace(/[\u0300-\u036f]/gu,'').normalize('NFC');
  const normalize = value => fold(value).replace(/[\s・･_‐‑‒–—―−-]+/gu,'');

  // Some Wiley DOIs include a Serial Item and Contribution Identifier.
  // The delimiters are literal in Crossref work records and escaped in URLs
  // and Retraction Watch. A version with missing delimiters is not equivalent.
  const wiley=/^10\.1002\/(?:\(sici\))?\d{4}-\d{3}[\dx]\(\d{6,8}\)\d+:\d+<\d+::aid-[a-z\d-]+>3\.\d\.co;2-[a-z\d]$/;
  function doiLiteral(doi) {
    const decoded=doi.replaceAll('%3c','<').replaceAll('%3e','>');
    return wiley.test(decoded)?decoded:doi;
  }
  function cleanDoi(value='') {
    const text=String(value).trim().replace(/^(?:doi:\s*|https?:\/\/(?:dx\.)?doi\.org\/)/i,'').toLowerCase();
    if(wiley.test(text)) return text.replace('<','%3c').replace('>','%3e');
    if (/^10\.\d{4,9}\/[^\s<>"?#]+$/u.test(text)) return text;
    return '';
  }
  const pubmed=id=>/^[1-9]\d{0,9}$/.test(id)?'pmid:'+id:'';
  const pubcentral=id=>/^PMC[1-9]\d{0,9}$/i.test(id)?'pmcid:'+id.toUpperCase():'';
  function sourceKey(raw) {
    if (typeof raw!=='string') return '';
    if (/^(?:doi:|10\.)/i.test(raw)) {
      const doi=cleanDoi(raw);
      return doi?'doi:'+doi:'';
    }
    let u;
    try { u=new URL(raw); } catch { return ''; }
    if (!/^https?:$/.test(u.protocol)||u.username||u.password||u.port) return '';
    const host=u.hostname;
    let path;
    try { path=decodeURIComponent(u.pathname); } catch { path=u.pathname; }
    if (['doi.org','dx.doi.org'].includes(host)) {
      const doi=cleanDoi(path.slice(1));
      if (doi) return 'doi:'+doi;
    }
    // Only extract a publisher DOI from a canonical article path. Do not
    // treat a search result, attachment or a DOI in an arbitrary query as the work.
    if (u.searchParams.getAll('id').length===1) {
      const doi=cleanDoi(u.searchParams.get('id'));
      if (host==='journals.plos.org' && /^\/[a-z]+\/article\/?$/.test(path) && doi.startsWith('10.1371/')) return 'doi:'+doi;
      if (host==='www.aeaweb.org' && /^\/articles\/?$/.test(path) && doi.startsWith('10.1257/')) return 'doi:'+doi;
    }
    // These early Heredity URLs omit both dots in the DOI suffix.
    if(host==='www.nature.com'){
      const legacy=path.match(/^\/articles\/(hdy195536|hdy195628|23856)(?:\.pdf|\/)?$/i);
      if(legacy) return 'doi:10.1038/'+legacy[1].toLowerCase().replace(/^hdy(\d{4})(\d{2})$/,'hdy.$1.$2');
    }
    const rule=publisherPaths.get(host);
    if (rule) {
      const match=path.match(rule[0]);
      // Humanities and Social Sciences Communications keeps its Palgrave prefix on nature.com.
      const prefix=host==='www.nature.com'&&match&&/^s41599-/i.test(match[1])?'10.1057/':(rule[1]??'');
      const doi=match&&cleanDoi(prefix+match[1]);
      if(doi) return 'doi:'+doi;
    }
    let id;
    if (host==='pubmed.ncbi.nlm.nih.gov') id=path.match(/^\/(\d+)\/?$/)?.[1];
    if (['europepmc.org','www.europepmc.org'].includes(host)) id=path.match(/^\/article\/MED\/(\d+)\/?$/i)?.[1];
    const ncbi=['ncbi.nlm.nih.gov','www.ncbi.nlm.nih.gov'].includes(host);
    if (ncbi) id=path.match(/^\/pubmed\/(\d+)\/?$/i)?.[1];
    if (pubmed(id)) return pubmed(id);
    let pmc;
    if (['europepmc.org','www.europepmc.org'].includes(host))
      pmc=path.match(/^\/(?:articles|article\/PMC)\/(PMC\d+)\/?$/i)?.[1];
    if (host==='pmc.ncbi.nlm.nih.gov'||ncbi)
      pmc=(ncbi?path.replace(/^\/pmc\//i,'/'):path).match(/^\/articles\/(PMC\d+)(?:\.[1-9]\d{0,3})?(?:\/pdf\/[\w.-]+\.pdf|\/)?$/i)?.[1];
    if (pubcentral(pmc)) return pubcentral(pmc);
    if (['arxiv.org','www.arxiv.org'].includes(host)) {
      const arxiv=path.match(/^\/(?:abs|pdf|html)\/((?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7}))(?:v\d+)?(?:\.pdf)?\/?$/i);
      if (arxiv) return 'arxiv:'+arxiv[1].toLowerCase();
    }
    u.hash='';
    for (const key of [...u.searchParams.keys()]) if (/^(utm_.*|gclid|fbclid)$/i.test(key)) u.searchParams.delete(key);
    // The language of the J-STAGE interface and the PDF/abstract view can
    // differ for one work. Keep the journal, volume, issue and article ID.
    if (host==='www.jstage.jst.go.jp'&&!u.port&&!u.search) {
      const item=u.pathname.match(/^(\/article\/[\w.-]+\/[\w.-]+\/[\w.-]+\/[\w.-]+)\/_(?:article|pdf|html)(?:\/-char\/(?:en|ja))?\/?$/);
      if(item) return 'url:https://www.jstage.jst.go.jp'+item[1]+'/_article';
    }
    u.searchParams.sort();
    return 'url:'+u.href;
  }
  const publisherPaths=new Map([
    ['www.bmj.com',[/^\/content\/\d+\/(bmj\.[a-z]\d+)\/?$/i,'10.1136/']],
    ['www.nature.com',[/^\/articles\/(s\d{5}-\d{3}-\d{4,5}-[a-z0-9]|ncomms[1-9]\d{3,4}|nature\d+|d41586-\d{3}-\d{5}-[a-z0-9]|news\d{6}-\d+|\d{8}|\d{6}[a-z]\d?)(?:\.pdf|\/)?$/i,'10.1038/']],
    ['link.springer.com',[/^\/(?:article\/(?=[^/]+\/[^./]+\/?$)|content\/pdf\/(?=.+\.pdf$))(10\.1007\/(?:bf\d{8}|s\d{5}-\d{3}-\d{4,5}-[a-z0-9])|10\.1023\/a[:]\d{13})(?:\.pdf|\/)?$/i]],
    ['api.crossref.org',[/^\/works\/(10\.\d{4,9}\/.+)$/i]],
    ['iopscience.iop.org',[/^\/article\/(10\.\d{4,9}\/.+?)(?:\/(?:meta|pdf))?\/?$/i]],
    ['www.annualreviews.org',[/^\/content\/journals\/(10\.1146\/[^/]+)\/?$/i]],
    ['www.frontiersin.org',[/^\/journals\/[\w-]+\/articles\/(10\.3389\/[^/]+)(?:\/full)?\/?$/i]],
    ['onlinelibrary.wiley.com',[/^\/doi\/(?:pdf\/|full\/|abs\/)?(10\.1111\/[^/]+)\/?$/i]]
  ]);

  // Bibliographic identifiers use exact matches. Stripping punctuation or
  // applying spelling corrections here could point to an unrelated paper.
  const trialNumber=/^(?:nct\d{8}|isrctn\d{8}|kct\d{7}|irct\d{14}n[1-9]\d{0,3})$/;
  function identifier(raw) {
    if(typeof raw!=='string') return '';
    let token=raw.trim();
    if(/^(?:dx\.)?doi\.org\//i.test(token)) token='https://'+token;
    if(/^https?:\/\//i.test(token)) {
      const key=sourceKey(token);
      if(!key) return '';
      if(key.startsWith('url:')) {
        const u=new URL(key.slice(4));
        if(u.port) return '';
        if(u.hostname==='trialsearch.who.int'&&u.pathname==='/Trial2.aspx') {
          const id=u.search.match(/^\?TrialID=([a-z0-9]+)$/i)?.[1].toLowerCase()??'';
          return trialNumber.test(id)?id:'';
        }
        if(['www.isrctn.com','isrctn.com'].includes(u.hostname)&&!u.search) {
          return u.pathname.match(/^\/(isrctn\d{8})\/?$/i)?.[1].toLowerCase()??'';
        }
        if(!['clinicaltrials.gov','www.clinicaltrials.gov'].includes(u.hostname)) return '';
        return u.pathname.match(/^\/(?:study|ct2\/show|api\/v2\/studies)\/(nct\d{8})\/?$/i)?.[1].toLowerCase()??'';
      }
      token=key;
    }
    token=token.normalize('NFKC').toLowerCase();
    if(/^(?:doi\s*:?\s*)?10\.\d{4,9}\//.test(token)) {
      try {token=decodeURIComponent(token.replace(/^doi\s*:?\s*/,''));} catch {return '';}
      return /^10\.\d{4,9}\/[^\s"?#]+$/.test(token)?'doi:'+token.toLowerCase():'';
    }
    let m=token.match(/^pmid\s*:?\s*([1-9]\d{0,9})$/);
    if(m) return 'pmid:'+m[1];
    m=token.match(/^(?:pmcid\s*:?\s*)?(pmc[1-9]\d{0,9})(?:\.[1-9]\d{0,3})?$/);
    if(m) return 'pmcid:'+m[1];
    m=token.match(/^arxiv\s*:?\s*(\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?(?:\.pdf)?$/);
    if(m) return 'arxiv:'+m[1];
    token=token.replace(/^(nct|isrctn|irct|kct)\s*:?\s*(?=\d)/,'$1');
    return trialNumber.test(token)?token:'';
  }
  // A cited URL without a bibliographic identifier still has an exact
  // lookup key. It is never fetched or used as the target of a result link.
  function reference(raw) {
    const id=identifier(raw);
    if(id||!/^https?:\/\//i.test(raw)) return id;
    const key=sourceKey(raw);
    return key.startsWith('url:')?key:'';
  }

  const alternatives = new Map();
  for (const group of groups) for (const word of group) {
    const key=normalize(word);
    alternatives.set(key,[...new Set([...(alternatives.get(key)??[]), ...group])]);
  }

  // Split before folding kana. ノ and ト within a name are not particles.
  function nounPhrase(token) {
    const single=/^(紀元前|西暦)?([1-9]\d{0,3})年$/u.exec(token);
    if(single) return [{label:token,key:token,year:Number(single[2])*(single[1]==='紀元前'?-1:1)}];
    if (token.length>48 || !/[のと]/u.test(token)) return;
    // Keep a short compound such as 月の石 intact. Require the whole
    // compound as a curated alias and the other kanji in a strong field.
    const compound=/^(\p{Script=Han}の\p{Script=Han})(?:の|での|との?)(\p{Script=Han})$/u.exec(token)
      ??/^(\p{Script=Han})(?:の|での|との?)(\p{Script=Han}の\p{Script=Han})$/u.exec(token);
    if(compound) return compound.slice(1).map(label=>({label,key:normalize(label),aliasOnly:label.includes('の')}));
    // Leave readings such as かぶと intact.
    const parts=token.split(/での|(?<=[\p{Script=Han}々ァ-ヶーA-Za-z])との?(?=[\p{Script=Han}々ァ-ヶーA-Za-z])|の/u);
    if (parts.length<2 || parts.length>4 || parts.every(part=>part.length<2)) return;
    const words=[];
    // Only explicit event years may supply a separated date. A year found
    // only in a citation or in the review date doesn't describe the case.
    const date=/^(紀元前|西暦)?([1-9]\d{0,3})年の/u.exec(token);
    if(date) {
      const label=parts.shift(),year=Number(date[2])*(date[1]==='紀元前'?-1:1);
      words.push({label,key:label,year});
    }
    for(const label of parts) {
      if(label.length<2&&!/^\p{Script=Han}$/u.test(label)) return;
      const key=normalize(label);
      const aliasOnly=!/^[\p{Script=Han}々ァ-ヶーA-Za-z]+$/u.test(label)&&!alternatives.has(key);
      // Only accept additional hiragana readings when the editor listed
      // this exact term. Do not interpret numeric codes as noun phrases.
      if(aliasOnly&&!/^[\p{Script=Han}々ぁ-んァ-ヶー]+$/u.test(label)) return;
      words.push({label,key,aliasOnly});
    }
    return words;
  }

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
    const known=new Set();
    const rows=Object.entries(data).map(([slug,item])=>{
      const locations=new Map();
      for(const index of [item.identifiers,item.sourceURLs]) {
        if(Array.isArray(index)) for(const key of index) locations.set(key,[]);
        else for(const [key,targets] of Object.entries(index??{})) locations.set(key,targets);
      }
      for(const id of locations.keys()) known.add(id);
      const candidates=[...item.aliases,...item.title.split(/[\s（）、。のと「」—]+/u),...slug.split('-')];
      const terms=[...new Set(candidates)].map(label=>({label,key:normalize(label)}));
      // Keep word boundaries before stripping spaces. A short acronym such as
      // AI must not match the middle of the English heading "Claims".
      const words=fold([slug,item.text,item.title,item.meta,...item.aliases,...(item.subjects??[])].join('\n'));
      const shortWords=new Set(words.match(/(?<![a-z0-9])[a-z]{1,3}(?![a-z0-9])/g)??[]);
      // Preserve hyphenated compounds, but not the accidental acronym
      // across two words ("in declining" does not mention INDEC).
      const longWords=(words.replace(/[・･_‐‑‒–—―−-]+/gu,'').match(/[a-z]{4,}/g)??[]).join(' ');
      return {slug,locations,years:item.years??[],indirect:new Set(item.indirect),shortWords,longWords,title:normalize(item.title),aliases:item.aliases.map(normalize),
        meta:normalize(item.meta+' '+(item.subjects??[]).join(' ')),text:item.text.split('\n').map(normalize).join('\n'),slugKey:normalize(slug),
        terms:terms.filter(t=>t.key.length>=4 && t.key.length<=32 && !/\d/.test(t.key))};
    });
    function exact(row,key) {
      if (row.slugKey===key || row.title===key) return 130;
      if (/^[a-z]{1,3}$/.test(key)&&!row.shortWords.has(key)&&!row.aliases.includes(key)) return 0;
      if (/^[a-z]{4,}$/.test(key)&&!row.longWords.includes(key)&&!row.aliases.includes(key)) return 0;
      if (row.title.includes(key)) return 110;
      if (row.aliases.includes(key)) return 105;
      if (row.aliases.some(alias=>alias.includes(key))) return 90;
      if (row.meta.includes(key)) return 70;
      if (row.slug.includes(key)) return 60;
      if (row.text.includes(key)) return 40;
      return 0;
    }
    function knownWord(row,key) {
      const score=exact(row,key);
      if (score) return {score,anchor:score>=90};
      let best=null;
      for (const label of alternatives.get(key) || []) {
        const weight=exact(row,normalize(label));
        if (weight && (!best||weight/4>best.score)) best={score:weight/4,label,anchor:weight>=90};
      }
      return best;
    }
    function literalYear(row,key) {
      // Don't treat 1979年 or 紀元前79年 as literal matches for 79年.
      if(!/^\d/.test(key)) return true;
      for(const text of [row.title,...row.aliases,row.meta,row.text]) {
        for(let i=text.indexOf(key);i>=0;i=text.indexOf(key,i+1)) {
          if(!/\d/.test(text[i-1])&&!text.endsWith('紀元前',i)) return true;
        }
      }
      return false;
    }
    function match(row,key,parts) {
      const word=knownWord(row,key);
      const date=parts?.[0]?.year;
      if (date&&row.years.includes(date)&&parts.length===1) {
        return word&&word.score>=90?word:{score:70,label:'年表 '+parts[0].label};
      }
      // In a range such as 紀元前603年と585年, the era can be elided.
      const otherEra=date&&/^\d/.test(key)&&row.years.includes(-date)&&!row.years.includes(date);
      if (word&&(!date||(!otherEra&&literalYear(row,key)))) return word;
      if (parts) {
        // All parts must occur, with at least one in the title or aliases.
        // Guessing multiple typos can turn unrelated phrases into matches.
        const hits=parts.map(part=>part.year?
          row.years.includes(part.year)&&{score:70,label:'年表 '+part.label}:
          (!part.aliasOnly||row.aliases.includes(part.key))&&knownWord(row,part.key));
        // A single kanji like 兜 is useful, but matching 鉛 or 金 somewhere
        // in an article body would produce many incidental matches.
        if (hits.every(Boolean)&&hits.some(hit=>hit.anchor)&&
            (!parts.some(part=>part.key.length===1)||hits.every(hit=>hit.anchor))) {
          return {score:hits.reduce((sum,hit)=>sum+hit.score,0)/(4*hits.length),
            label:hits.map((hit,i)=>hit.label??parts[i].label).join(' ＋ ')};
        }
      }
      if (key.length>=4 && key.length<=32 && !/\d/.test(key)) {
        const hit=row.terms.find(term=>near(key,term.key));
        if (hit) return {score:5,label:hit.label};
      }
      return null;
    }
    function find(query) {
      // Preserve the path and query parameters of a URL exactly, including
      // case, punctuation and Unicode characters which NFKC could alter.
      const tokens=query.trim().split(/(https?:\/\/\S+)/i).map((part,i)=>i%2?part:
        part.normalize('NFKC').replace(/(紀元前|西暦)\s*([1-9]\d{0,3})\s*年/gu,'$1$2年')
          .replace(/\b(nct|isrctn|irct|kct)\s*:?\s*(?=\d)/gi,'$1')
          .replace(/\b(doi|pmid|pmcid|arxiv)\s*:\s*/gi,'$1:')
          .replace(/\b(doi|pmid|pmcid|arxiv)\s+(?=pmc\d|\d|[a-z.-]+\/\d{7})/gi,'$1:')
      ).join('').split(/\s+/u);
      const ids=new Set(),words=new Map();
      for(const token of tokens) {
        let id=reference(token);
        if(!id&&/^\d{6,9}$/.test(token)&&known.has('pmid:'+token)) id='pmid:'+token;
        if(!id&&/^(?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?$/i.test(token)) {
          const arxiv=identifier('arxiv:'+token);
          if(known.has(arxiv)) id=arxiv;
        }
        if(id) ids.add(id);
        else if(/^(?:https?:\/\/|(?:doi|pmid|pmcid|arxiv):|10\.\d{4,9}\/|pmc\d|(?:nct|isrctn|irct|kct)\d)/i.test(token)) return [];
        else {
          const word=/[\p{Script=Han}ぁ-んァ-ヶ]/u.test(token)?token.replace(/[?。]+$/u,''):token;
          const key=normalize(word);
          if(key) words.set(key,nounPhrase(word)??words.get(key));
        }
      }
      const results=[],urlMatch=[...ids].some(id=>id.startsWith('url:'));
      for (const row of rows) {
        const anchors=[];
        let indirect=false;
        let score=0;
        for(const id of ids) {
          if(!row.locations.has(id)) {score=-1;break;}
          anchors.push(...row.locations.get(id));
          if(row.indirect.has(id)) indirect=true;
          score+=150;
        }
        if(score<0) continue;
        const hints=[];
        for (const [key,parts] of words) {
          const hit=match(row,key,parts);
          if (!hit) { score=-1; break; }
          score+=hit.score;
          if (hit.label) hints.push(hit.label);
        }
        if (score>=0) results.push({slug:row.slug,score,hints,
          ...(anchors.length?{anchors:[...new Set(anchors)]}:{}),
          ...(urlMatch?{urlMatch:true}:{}),...(indirect?{indirect}:{})});
      }
      return results.sort((a,b)=>a.hints.length-b.hints.length || b.score-a.score);
    }
    // URL queries may contain tracking or private parameters. Keep only
    // identifiers or canonical URLs actually present in this public index.
    find.shareable=query=>{
      if(!/https?:\/\//i.test(query)) return query;
      const parts=[];
      for(const token of query.split(/\s+/u)) {
        if(!/https?:\/\//i.test(token)) {parts.push(token);continue;}
        const key=reference(token);
        if(!known.has(key)) return '';
        parts.push(key.replace(/^url:/,''));
      }
      return parts.join(' ');
    };
    return find;
  }
  return {prepare,normalize,identifier,currentCategory,sourceKey,cleanDoi,doiLiteral,pubmed,pubcentral};
})();
if (typeof module !== 'undefined') module.exports=archiveFinder;
