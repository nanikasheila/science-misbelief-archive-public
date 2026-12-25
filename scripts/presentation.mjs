// Browsing groups are separate from the editorial taxonomy in taxonomy.md.
const subjects = [
  ['天文・宇宙', /天文|宇宙論|惑星|太陽物理|宇宙航行/, 'galaxy'],
  ['心理・行動', /心理/, 'mind'],
  ['工学・交通', /工学|航空|鉄道|設計|船舶|建築|パイプライン|ガス輸送|核燃料|ソフトウェア/, 'gears'],
  ['環境・安全', /環境|労働衛生|^放射線防護|化学工業|化学安全|プラント|食品製造/, 'factory'],
  ['医学・健康', /医|臨床|疫学|看護|薬|小児|感染症|病因|がん|疼痛/, 'scope'],
  ['生物・地球', /生物|地球|遺伝|細胞|免疫|人類/, 'cell'],
  ['物理・化学', /物理|化学|電磁気|光学/, 'flask'],
];
export function classify(field) {
  const [subject,,defaultPlate] = subjects.find(([,pattern])=>pattern.test(field)) ?? ['その他',null,'scope'];
  const plate = /惑星|^天文学$/.test(field) ? 'planet'
    : /橋梁|土木/.test(field) ? 'bridge'
    : /航空/.test(field) ? 'plane'
    : /循環器/.test(field) ? 'heart'
    : /農学|栄養|予防医学/.test(field) ? 'plant'
    : /素粒子|高エネルギー/.test(field) ? 'gears'
    : defaultPlate;
  return {subject, plate};
}

const paths = {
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
