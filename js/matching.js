// Ashtakoota (36 guna) matching from two sidereal Moon longitudes. Pure functions.
// Vashya, Yoni and Gana follow the Maitreya tables (saravali.github.io/astrology/astakoota.html);
// Graha Maitri uses the common 5/4/3/1/0.5/0 scale. Tables are indexed [bride][groom].
import { avakahada, rasiOf, degInSign, nakshatraOf, signLordOf, relationOf, SIGNS } from './jyotish.js';

const VARNA_RANK = { Shudra: 0, Vaishya: 1, Kshatriya: 2, Brahmin: 3 };

const VASHYA_NAMES = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta'];
const VASHYA_POINTS = [
  [2, 0, 0, 0.5, 0],
  [1, 2, 1, 0.5, 1],
  [0.5, 1, 2, 1, 1],
  [0, 0, 0, 2, 0],
  [1, 1, 1, 0, 2],
];

// Sagittarius and Capricorn change class at 15 degrees.
export function vashyaClass(lon) {
  const firstHalf = degInSign(lon) < 15;
  const byRasi = [0, 0, 1, 2, 3, 1, 1, 4, firstHalf ? 1 : 0, firstHalf ? 0 : 2, 1, 2];
  return byRasi[rasiOf(lon)];
}

// Yoni index per nakshatra: horse, elephant, sheep, serpent, dog, cat, rat, cow,
// buffalo, tiger, deer, monkey, mongoose, lion.
const YONI_INDEX = [
  0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1,
];
// Symmetric. The source differs from itself for horse-deer (3 or 1) and
// buffalo-lion (1 or 2); 3 and 1 are used here.
const YONI_POINTS = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
];

const GANA_INDEX = { Deva: 0, Manushya: 1, Rakshasa: 2 };
const GANA_POINTS = [
  [6, 6, 0],
  [5, 6, 0],
  [1, 0, 6],
];

const TARAS = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhaka', 'Vadha', 'Mitra', 'Ati-Mitra'];

// Tara index (0-8) counted from one nakshatra to another.
function taraFrom(from, to) { return ((to - from + 27) % 27) % 9; }

function maitriPoints(a, b) {
  if (a === b) return 5;
  const pair = [relationOf(a, b), relationOf(b, a)].sort().join('-');
  return {
    'Friend-Friend': 5, 'Friend-Neutral': 4, 'Neutral-Neutral': 3,
    'Enemy-Friend': 1, 'Enemy-Neutral': 0.5, 'Enemy-Enemy': 0,
  }[pair];
}

// Returns {total, max, kootas: [{name, bride, groom, points, max}], notes: [string]}.
export function matchKundli(brideMoon, groomMoon) {
  const b = avakahada(brideMoon), g = avakahada(groomMoon);
  const bn = nakshatraOf(brideMoon), gn = nakshatraOf(groomMoon);
  const br = rasiOf(brideMoon), gr = rasiOf(groomMoon);
  const bv = vashyaClass(brideMoon), gv = vashyaClass(groomMoon);
  const bl = signLordOf(brideMoon), gl = signLordOf(groomMoon);

  const bTara = taraFrom(gn, bn), gTara = taraFrom(bn, gn);
  const taraPoints = t => ([2, 4, 6].includes(t) ? 0 : 1.5); // 3rd, 5th, 7th are adverse

  const apart = (br - gr + 12) % 12 + 1; // bride's sign counted from groom's
  const badBhakoot = [2, 12, 5, 9, 6, 8].includes(apart);
  const sameNadi = b.nadi === g.nadi;

  const kootas = [
    { name: 'Varna', bride: b.varna, groom: g.varna, points: VARNA_RANK[g.varna] >= VARNA_RANK[b.varna] ? 1 : 0, max: 1 },
    { name: 'Vashya', bride: VASHYA_NAMES[bv], groom: VASHYA_NAMES[gv], points: VASHYA_POINTS[bv][gv], max: 2 },
    { name: 'Tara', bride: TARAS[bTara], groom: TARAS[gTara], points: taraPoints(bTara) + taraPoints(gTara), max: 3 },
    { name: 'Yoni', bride: b.yoni, groom: g.yoni, points: YONI_POINTS[YONI_INDEX[bn]][YONI_INDEX[gn]], max: 4 },
    { name: 'Graha Maitri', bride: bl, groom: gl, points: maitriPoints(bl, gl), max: 5 },
    { name: 'Gana', bride: b.gana, groom: g.gana, points: GANA_POINTS[GANA_INDEX[b.gana]][GANA_INDEX[g.gana]], max: 6 },
    { name: 'Bhakoot', bride: SIGNS[br], groom: SIGNS[gr], points: badBhakoot ? 0 : 7, max: 7 },
    { name: 'Nadi', bride: b.nadi, groom: g.nadi, points: sameNadi ? 0 : 8, max: 8 },
  ];

  const notes = [];
  if (sameNadi) notes.push(`Same Nadi (${b.nadi}): 0 of 8. Traditionally called Nadi dosha.`);
  if (badBhakoot) {
    const pair = { 2: '2/12', 12: '2/12', 5: '5/9', 9: '5/9', 6: '6/8', 8: '6/8' }[apart];
    notes.push(`Moon signs are ${pair} from each other: 0 of 7. Traditionally called Bhakoot dosha.`);
  }
  return { total: kootas.reduce((s, k) => s + k.points, 0), max: 36, kootas, notes };
}
