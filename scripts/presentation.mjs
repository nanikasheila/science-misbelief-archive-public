// Browsing groups are separate from the editorial taxonomy in taxonomy.md.
const subjects = [
  ['AI・情報', /(?:^|[^A-Za-z])AI(?![A-Za-z])|人工知能|情報科学|情報工学|画像認識|機械学習|自然言語処理|情報検索|予測アルゴリズム|データ科学|コンピュータ|自動運転|医療情報学/, 'gears'],
  ['考古・歴史', /考古|古代|古生物|古人類|文化財|歴史学|文献学|史料|思想史|古病理|進化人類|歴史人類/, 'plant'],
  ['天文・宇宙', /天文|宇宙|惑星|太陽物理|天体|隕石|相対論的宇宙/, 'galaxy'],
  ['工学・交通', /工学|航空|鉄道|交通安全|宇宙開発|設計|船舶|建築|パイプライン|ガス輸送|核燃料|ソフトウェア|機械安全|構造力学|ロケット|原子力安全/, 'gears'],
  ['環境・安全', /環境|労働衛生|産業保健|公害|廃棄物|放射線防護|化学工業|化学安全|プラント|食品製造|汚染|大気|水文|流域|資源循環|気候|生態毒性|放射生態|土壌|食品安全|生物保全|保全生物|水産資源/, 'factory'],
  ['法科学・社会', /法科学|法中毒|法医|法歯|調査報道|報道|広告|消費者|科学捜査|法律|裁判|社会科学|研究倫理|科学コミュニケーション|人口統計|社会学|放送|教育(?!心理)|出版/, 'mind'],
  ['経済・政策', /経済|金融|貨幣|公共政策|都市政策|財政|労働市場|開発援助/, 'factory'],
  ['心理・行動', /心理|行動科学|行動神経|認知|意識|会話分析|脳科学|神経科学|超常|知覚|言語聴覚|スポーツ|運動生理/, 'mind'],
  ['医学・健康', /医|臨床|疫学|看護|薬|小児|感染症|病因|がん|癌|疼痛|治療|内分泌|糖尿病|療法|麻酔|蘇生|保健|歯科|衛生|栄養|アレルギー|腫瘍|耳鼻|神経学|皮膚|診断|ワクチン|健康|放射線科学|中毒|病理/, 'scope'],
  ['生物・地球', /生物|地球|遺伝|細胞|免疫|人類|生命科学|地質|生態|生理|地震|気象|氷河|ウイルス|動物|農学|生化学|組織分析|微生物|顕微鏡|地理学/, 'cell'],
  ['物理・化学', /物理|化学|電磁気|光学|量子|相対|熱学|力学|物性|高分子|結晶|素粒子/, 'flask'],
  ['科学史・方法論', /科学史|科学哲学|統計|測定|科学論|研究評価|科学方法|計量|科学教育|実験計画/, 'scope'],
];
export const subjectNames=subjects.map(([name])=>name);

// A broad substring match can hide a second discipline (e.g. 環境経済学),
// or suggest the wrong one (生物統計). Curate these field names explicitly.
const namedFields=new Map();
const byName=new Map(subjects.map(row=>[row[0],row]));
function assign(fields,...names) {
  const rows=names.map(name=>byName.get(name));
  if(rows.some(row=>!row)) throw new Error('分野名を確認してください '+names.join('、'));
  for(const field of fields.split(' ')) {
    if(namedFields.has(field)) throw new Error('分野の定義が重複しています '+field);
    namedFields.set(field,rows);
  }
}
assign('計算機科学 推薦システム 情報通信 質問応答 説明可能性 信号処理 情報システム','AI・情報');
assign('写真史 北欧史 美術史 文化史 港湾史 ローマ史 航海史 農業史 産業史 宗教史 文学史 民間伝承 図像学 歴史資料 写本研究 保存科学 博物館資料','考古・歴史');
assign('軌道決定 恒星進化 超新星残骸','天文・宇宙');
assign('構造疲労 構造安全 金属疲労 施工管理 飛行試験 電子デバイス 操縦訓練 熱防護 設備保全 道路保全 道路管理 事故調査 生産技術 航法 水力発電 システム検証','工学・交通');
assign('産業安全 工程安全 海上安全 安全管理 安全性監督 地域防災 火災防護 津波防災 災害情報 プロセス安全 線源管理 安全規格 蓄電池安全 観光安全 水資源管理 飲料水の管理 水資源計画 放射線影響 研究室管理 代替物質評価','環境・安全');
assign('研究公正 利益相反 技術倫理 科学と社会 リスクコミュニケーション メディアリテラシー 社会調査 人口学 米国法 刑事司法 人口移動 情報公開 情報開示 製品表示 研究指導 リスクの伝達','法科学・社会');
assign('政策評価 行政評価 行政監査 水道行政 行政監督 経営学 政治学 会計 開発研究','経済・政策');
assign('視覚科学 意思決定 非言語コミュニケーション 行動観察 運動科学 行動評価','心理・行動');
assign('毒性学 生殖発生毒性 患者安全 整形外科 眼科学 産科学 産婦人科 婦人科学 血液学 製剤 血液製剤 検診 高血圧研究 神経内科学 痛みの研究 細胞診','医学・健康');
assign('海洋学 海洋学史 博物学 自然史 漁業科学 水産学 植物学 植物学史 鳥類学 頭足類 ゲノム科学 解剖学 解剖学史 形態の判定 細菌学 タンパク質分析 畜産 進化論史 初期生命史 地形学 地図学 化石の真正性 足跡化石 地下水学 津波堆積物 岩石学 鉱物学 堆積学 陸水学 湖沼学','生物・地球');
assign('材料科学 ナノ材料 音響学 放電現象 磁気学史 同位体分析 暗黒物質探索 錬金術','物理・化学');
assign('生物統計 自然哲学 科学と疑似科学の境界 観測史 博物学史 観察史 実験史 優生学史 占星術史 計測の哲学 研究方法論 実験方法論 研究報告 研究デザイン 研究データ管理 メタ解析 予測の検証 評価方法 データ解析 観測誤差 標本抽出 観察者間の一致 時系列分析 再現性 再現性研究 検査の評価 鑑定の評価 調査法 計測 計測科学 精密計測 幾何学','科学史・方法論');
assign('医療情報学','AI・情報','医学・健康');
assign('法遺伝学','法科学・社会','生物・地球');
assign('環境経済学','環境・安全','経済・政策');
assign('教育経済学','経済・政策','法科学・社会');
assign('環境疫学 環境保健 環境衛生 労働衛生 産業保健','環境・安全','医学・健康');
assign('生態毒性学','環境・安全','生物・地球');
assign('宇宙工学 宇宙工学史','天文・宇宙','工学・交通');
assign('臨床統計 医療統計 検診統計','医学・健康','科学史・方法論');
assign('経済統計 財政統計','経済・政策','科学史・方法論');
assign('教育統計 統計教育 教育測定','法科学・社会','科学史・方法論');
assign('研究管理 研究費審査 情報研究 教材 組織監査 市民科学 文化比較 言語学','法科学・社会');
assign('整備 維持管理 構造解析 映像技術','工学・交通');
assign('安全性評価 緊急時の意思決定 リスク評価','環境・安全');
assign('年輪年代学 火山灰編年学','生物・地球','科学史・方法論');
assign('災害史 国家形成論','考古・歴史');
assign('品質管理 画像解析 調査研究 観測機器 観測記録 シミュレーション テスト設計','科学史・方法論');

export function fieldGroups(field) {
  return [...new Set(field.split(/[,、，]/).map(value=>value.trim()).filter(Boolean))].map(term=>{
    const first=subjects.find(([,pattern])=>pattern.test(term));
    const groups=namedFields.get(term)??(first?[first]:[]);
    const names=groups.map(([name])=>name);
    if(/政策/.test(term)&&!names.includes('経済・政策')) names.push('経済・政策');
    return {term,names};
  });
}
export function subjectIndex(field) {
  const terms=new Map();
  for(const {term,names} of fieldGroups(field)) {
    for(const name of names) if(!terms.has(name)) terms.set(name,term);
  }
  if(!terms.size) terms.set('その他',field.split(/[,、，]/)[0].trim());
  return {subjects:[...terms.keys()],subjectTerms:[...terms.values()]};
}
export function classify(field) {
  const {subjects}=subjectIndex(field);
  const subject=subjects[0],defaultPlate=byName.get(subject)?.[2]??'scope';
  const plate = /惑星|^天文学$/.test(field) ? 'planet'
    : /橋梁|土木/.test(field) ? 'bridge'
    : /航空/.test(field) ? 'plane'
    : /循環器/.test(field) ? 'heart'
    : /農学|栄養|予防医学/.test(field) ? 'plant'
    : /素粒子|高エネルギー/.test(field) ? 'gears'
    : defaultPlate;
  return {subject,subjects,plate};
}

const paths = {
  timeline:'<path d="M5 6h16M5 12h10M5 18h13M2 3v18"/><circle cx="14" cy="6" r="2" fill="white"/><circle cx="8" cy="12" r="2" fill="white"/><circle cx="12" cy="18" r="2" fill="white"/>',
  map:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6.5Q12 10 19 6.5M5 17.5Q12 14 19 17.5"/>',
  network:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M6 15 11 8m2 0 5 7m-10 3h8"/>',
  intervals:'<path d="M5 2h14M5 22h14M7 2v3q0 4 5 7-5 3-5 7v3M17 2v3q0 4-5 7 5 3 5 7v3M8 7h8M8 18h8"/>',
  sources:'<path d="M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4"/>',
  reviews:'<path d="M3 10a9 9 0 1 1 1.6 7M3 4v6h6M12 7v5l4 2"/>',
  evidence:'<path d="M4 17h2a6 6 0 0 0 6-6 5 5 0 0 1 5-5h4m-4-4 4 4-4 4M3 6h4m7 11h7"/>',
  logo: '<circle cx="12" cy="12" r="7.6"/><ellipse cx="12" cy="12" rx="12.6" ry="4" transform="rotate(-36 12 12)"/><circle cx="7" cy="6.2" r="2.15" fill="currentColor" stroke="none"/><path d="M12 8.8v5m-2.5-2.5h5"/>',
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  shuffle:'<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  reset:'<path d="M3 10a9 9 0 1 1 1.6 7M3 4v6h6"/>',
  grid:'<g fill="currentColor" stroke="none">'+[3,13].flatMap(x=>[3,13].map(y=>`<rect x="${x}" y="${y}" width="8" height="8" rx="1"/>`)).join('')+'</g>',
  list:'<path d="M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.1"/>',
  arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
};
export const icon = name => `<svg aria-hidden="true" class="icon ${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='logo'?1.1:1.8}" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
