'use strict';
/* ============================================================
   portraits.js — портреты персонажей.
   У героев из стартовой партии свои портреты. Новый персонаж, которого
   вводит ведущий, получает свободное лицо из запаса: по полу, происхождению,
   одежде и возрасту. Выбор хранится в S.portraits и больше не меняется.
   Реальным историческим лицам и странам лица из запаса не выдаются.
   ============================================================ */
const PORTRAIT_DIR = 'img/portraits/';
const PORTRAIT_HEROES = ['sarr', 'diallo', 'mariam', 'sekou_ba', 'fatouma', 'kamara', 'konate', 'toure', 'dieng', 'gaye', 'leroy', 'bamako',
  'ndao', 'sane', 'sylla', 'badiane', 'fall', 'gomis', 'barry', 'cisse', 'ndiaye', 'mendy', 'thiam', 'mbaye', 'lu_traore', 'lu_mensah', 'lu_diop', 'lu_okafor', 'lu_ako', 'lu_soumare', 'kande', 'keita'];
/* org: wa — Западная и Чёрная Африка, na — Северная Африка и Сахара, eu — Европа и Америка */
const PORTRAIT_POOL = [
  {"id": "p001", "sex": "m", "age": 24, "org": "wa", "dress": "army"},
  {"id": "p002", "sex": "m", "age": 36, "org": "wa", "dress": "army"},
  {"id": "p003", "sex": "m", "age": 52, "org": "wa", "dress": "army"},
  {"id": "p004", "sex": "m", "age": 31, "org": "wa", "dress": "suit"},
  {"id": "p005", "sex": "m", "age": 45, "org": "wa", "dress": "suit"},
  {"id": "p006", "sex": "m", "age": 61, "org": "wa", "dress": "suit"},
  {"id": "p007", "sex": "m", "age": 40, "org": "wa", "dress": "trad"},
  {"id": "p008", "sex": "m", "age": 58, "org": "wa", "dress": "trad"},
  {"id": "p009", "sex": "m", "age": 72, "org": "wa", "dress": "trad"},
  {"id": "p010", "sex": "m", "age": 22, "org": "wa", "dress": "work"},
  {"id": "p011", "sex": "m", "age": 35, "org": "wa", "dress": "work"},
  {"id": "p012", "sex": "m", "age": 50, "org": "wa", "dress": "work"},
  {"id": "p013", "sex": "f", "age": 30, "org": "wa", "dress": "suit"},
  {"id": "p014", "sex": "f", "age": 48, "org": "wa", "dress": "trad"},
  {"id": "p015", "sex": "f", "age": 63, "org": "wa", "dress": "trad"},
  {"id": "p016", "sex": "f", "age": 23, "org": "wa", "dress": "work"},
  {"id": "p017", "sex": "m", "age": 42, "org": "na", "dress": "army"},
  {"id": "p018", "sex": "m", "age": 38, "org": "na", "dress": "suit"},
  {"id": "p019", "sex": "m", "age": 60, "org": "na", "dress": "trad"},
  {"id": "p020", "sex": "f", "age": 33, "org": "na", "dress": "suit"},
  {"id": "p021", "sex": "m", "age": 55, "org": "eu", "dress": "suit"},
  {"id": "p022", "sex": "m", "age": 39, "org": "eu", "dress": "army"},
  {"id": "p023", "sex": "m", "age": 34, "org": "eu", "dress": "work"},
  {"id": "p024", "sex": "f", "age": 41, "org": "eu", "dress": "suit"}
];

const PORTRAIT_WORDS = {
  army: /офицер|полковник|майор|капитан|лейтенант|генерал|сержант|солдат|военн|команд|жандарм|армии|арми[яю]/i,
  trad: /вожд|имам|марабут|старейшин|торгов|купец|хранител|шейх|эмир|караван/i,
  work: /рабоч|докер|рыбак|шоф[её]р|крестьян|железнодорож|профсоюз|студент|медсестр|журналист|активист|радист/i,
  eu: /француз|француж|британ|англи|португал|американ|совет?ск|бельги|немец|немк|европе|париж|марсел|москв|лондон|вашингтон|лиссабон/i,
  na: /марокк|алжир|тунис|египет|египт|ливи[ийя]|мавритан|туарег|араб|каир|рабат|нуакшот/i,
  f: /(^|\s)(она|женщина|вдова|жена|дочь|сестра|медсестра|секретарша|журналистка|активистка|француженка|торговка|учительница)(\s|,|$)/i
};
/* что известно о внешности: сначала поля карточки (sex, age, origin, dress), потом догадка по словам */
function portraitTraits(n) {
  const t = [n.role, n.faction].filter(Boolean).join(' '), W = PORTRAIT_WORDS;
  const org = /^(wa|na|eu)$/.test(n.origin || '') ? n.origin : W.eu.test(t) ? 'eu' : W.na.test(t) ? 'na' : 'wa';
  const dress = /^(army|suit|trad|work)$/.test(n.dress || '') ? n.dress : ['army', 'trad', 'work'].find(k => W[k].test(t)) || 'suit';
  const sex = n.sex === 'f' || n.sex === 'm' ? n.sex : W.f.test(t) ? 'f' : 'm';
  return { org, dress, sex, age: parseInt(n.age, 10) || 45 };
}
/* свободное лицо; пол и происхождение обязательны, иначе лучше инициалы, чем чужая внешность */
function pickPortrait(n, used) {
  const t = portraitTraits(n);
  let best = null, score = Infinity;
  PORTRAIT_POOL.forEach(p => {
    if (used.has(p.id) || p.sex !== t.sex || p.org !== t.org) return;
    const s = Math.abs(p.age - t.age) + (p.dress === t.dress ? 0 : 25);
    if (s < score) { score = s; best = p.id; }
  });
  return best;
}
/* адрес портрета персонажа или null */
function portraitFor(id) {
  if (!id) return null;
  if (PORTRAIT_HEROES.includes(id)) return PORTRAIT_DIR + id + '.webp';
  const N = (S.world_truth && S.world_truth.npcs) || {}, n = Object.prototype.hasOwnProperty.call(N, id) ? N[id] : null;
  if (!n || !n.name || n.real || id === 'conakry') return null;
  const P = S.portraits = S.portraits || {};
  if (!P[id]) {
    const f = pickPortrait(n, new Set(Object.values(P)));
    if (!f) return null;
    P[id] = f; save();
  }
  return PORTRAIT_DIR + P[id] + '.webp';
}
/* в донесениях отправитель записан словами: «Мариам Н’Дяй, секретариат», «Подполковник Конате» */
function npcIdByName(name) {
  const N = (S.world_truth && S.world_truth.npcs) || {}, s = String(name || '').trim();
  if (!s) return '';
  const ids = Object.keys(N).filter(id => N[id] && N[id].name);
  const full = ids.find(id => s === N[id].name || s.startsWith(N[id].name + ',') || s.startsWith(N[id].name + ' ('));
  if (full) return full;
  /* по фамилии — только если она одна такая, а перед ней стоит должность, а не чужое имя */
  const words = s.split(',')[0].split(/\s+/), last = words[words.length - 1];
  if (last.length < 3 || words.length > 2) return '';
  if (words.length === 2 && !/^(полковник|подполковник|майор|капитан|лейтенант|генерал|министр|замминистра|посол|советник|комендант|префект)$/i.test(words[0])) return '';
  const same = ids.filter(id => { const p = N[id].name.split(/\s+/); return p.length > 1 && p[p.length - 1] === last; });
  return same.length === 1 ? same[0] : '';
}
