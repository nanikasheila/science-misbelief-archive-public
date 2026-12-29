// The first case illustrates the named outcome. The second can be a contrast.
// Questions are editorial. They never promote a candidate or label its peer.
const pairs=[
  ['後に支持','continental-drift','helicobacter-pylori','大陸移動説','ピロリ菌','疑われた説を、どんな証拠が支えたか'],
  ['主張の否定','hd166435-starspots','pegasi-short-orbit','恒星の黒点','ペガスス座51番星の惑星','星の光の周期的な変化を、惑星の証拠と見てよいか'],
  ['範囲・解釈の修正','takaki-navy-beriberi','semmelweis-handwashing','海軍の脚気予防','産褥熱と手洗い','予防策が効けば、病気の原因まで分かるか'],
  ['期待・宣伝の先行','cold-fusion-1989','resveratrol-wine-headlines','常温核融合','赤ワインの報道','何が確かめられ、どこから先は期待だったか'],
  ['対応の遅れ','minamata-disease','infant-sleep-position','水俣病','乳児の寝姿勢','危険を示す手がかりはいつからあったか'],
  ['研究不正の認定','stap-cells','schon-fabrication','STAP細胞','Schönの実験データ','故意を認定できた行為と、判断を保留した行為はどれか'],
  ['未決着','neonatal-imitation','mariel-wages','新生児の模倣','移住と賃金','比べる集団や条件を変えると、なぜ結論が変わるか'],
  ['追試で未再現','n-rays','elderly-walking-prime','N線','歩行速度の実験','実験者の予想と実際の変化をどう見分けるか'],
  ['裏付け不足','feng-shui-hospital-rooms','power-poses','病室の風水','パワーポーズ','感じ方の違いから行動や健康への効果まで言えるか'],
  ['偽造・虚偽の記録','donation-of-constantine','altamira-cave-art','皇帝の寄進状','アルタミラの壁画','本物かどうか、何と比べて確かめたか'],
  ['安全対策の再検討','fern-hollow-2022','fort-totten-2009','橋の崩落','地下鉄の追突','点検の仕組みがあっても、なぜ事故を防げなかったか'],
  ['対照例','draupner-rogue-wave','weber-coincidences','巨大波の観測','重力波の検出','現象の実在と、個々の観測の正しさはどう違うか']
];

export function readingPairs(articles) {
  const available=new Map(articles.filter(a=>a.evidence).map(a=>[a.slug,a.comparison.types]));
  return pairs.filter(([type,a,b])=>available.get(a)?.includes(type)&&available.has(b))
    .map(([type,left,right,leftLabel,rightLabel,question])=>({type,left,right,leftLabel,rightLabel,question}));
}
