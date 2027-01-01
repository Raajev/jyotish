// Ashtakoota (36 guna) matching from two sidereal Moon longitudes. Pure functions.
// Vashya and Yoni follow the Maitreya tables (saravali.github.io/astrology/astakoota.html).
// Gana, and the exceptions shown as notes, follow Muhurta Chintamani chapter 6 ("MC") with the
// Piyushadhara and Pitambara commentaries, ed. Kedar Datt Joshi; Gana table on p. 340.
// Graha Maitri uses its 5/4/3/1/0.5/0 scale. Tables are indexed [bride][groom].
import {
  avakahada, rasiOf, nakshatraOf, padaOf, navamsaRasiOf, houseOf, signLordOf, relationOf,
  SIGNS, VASHYA_NAMES, vashyaClass,
} from './jyotish.js';

const VARNA_RANK = { Shudra: 0, Vaishya: 1, Kshatriya: 2, Brahmin: 3 };

// Rows and columns in VASHYA_NAMES order.
const VASHYA_POINTS = [
  [2, 0, 0, 0.5, 0],
  [1, 2, 1, 0.5, 1],
  [0.5, 1, 2, 1, 1],
  [0, 0, 0, 2, 0],
  [1, 1, 1, 0, 2],
];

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
  [6, 5, 1],
  [6, 6, 0],
  [0, 0, 6],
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

// Houses of Mars that make a chart Manglik: verse quoted in the commentary on MC 6.7.
const MANGLIK_HOUSES = [1, 4, 7, 8, 12];

// Mars counted from the lagna, Moon and Venus: [{from, house, manglik}].
export function manglik({ asc, planets }) {
  const lon = key => planets.find(p => p.key === key).lon;
  return [['Lagna', asc], ['Moon', lon('Mo')], ['Venus', lon('Ve')]].map(([from, ref]) => {
    const house = houseOf(lon('Ma'), ref);
    return { from, house, manglik: MANGLIK_HOUSES.includes(house) };
  });
}

// MC 6.37: why a shared Nadi (or a Gana mismatch) is not counted, or '' if it is.
function closeStarException(brideMoon, groomMoon) {
  const sameSign = rasiOf(brideMoon) === rasiOf(groomMoon);
  const sameNak = nakshatraOf(brideMoon) === nakshatraOf(groomMoon);
  if (sameSign && !sameNak) return 'same sign but different nakshatras';
  if (sameNak && !sameSign) return 'same nakshatra but different signs';
  if (sameNak && padaOf(brideMoon) !== padaOf(groomMoon)) {
    return 'same nakshatra but different padas; the commentary allows this only when needed';
  }
  return '';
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
  const closeStars = closeStarException(brideMoon, groomMoon);
  const signPoints = maitriPoints(bl, gl);
  const bnl = signLordOf(navamsaRasiOf(brideMoon) * 30), gnl = signLordOf(navamsaRasiOf(groomMoon) * 30);
  const navamsaFriends = maitriPoints(bnl, gnl) === 5;
  const lords = (x, y) => (x === y ? `the same lord (${x})` : `friendly lords (${x} and ${y})`);

  if (sameNadi) {
    notes.push(`Same Nadi (${b.nadi}): 0 of 8. Traditionally called Nadi dosha. `
      + (closeStars ? `Exception applies (6.37): ${closeStars}.` : 'No exception found in 6.37.'));
  }
  if (b.gana !== g.gana && (b.gana === 'Rakshasa' || g.gana === 'Rakshasa')) {
    let why = '';
    if (signPoints === 5) why = `(6.33): the Moon signs have ${lords(bl, gl)}`;
    else if (navamsaFriends) why = `(6.33): the Moon navamsas have ${lords(bnl, gnl)}`;
    else if (closeStars) why = `(6.37): ${closeStars}`;
    notes.push(`Gana ${b.gana} and ${g.gana}. Traditionally called Gana dosha. `
      + (why ? `Exception applies ${why}.` : 'No exception found in 6.33 or 6.37.'));
  }
  if (badBhakoot) {
    const pair = { 2: '2/12', 12: '2/12', 5: '5/9', 9: '5/9', 6: '6/8', 8: '6/8' }[apart];
    // The commentary lists the friendly 6/8 pairs, and they include friend-neutral lords.
    // For 5/9 it accepts only mutual friends; 2/12 is treated the same way here.
    const friendly = signPoints >= (pair === '6/8' ? 4 : 5);
    let verdict = 'No exception found in 6.32.';
    if (sameNadi && !closeStars) verdict = 'The exceptions in 6.32 need the Nadi to be clear, and it is not.';
    else if (friendly) verdict = `Exception applies (6.32): the signs have ${lords(bl, gl)}.`;
    else if (navamsaFriends) verdict = `Possible exception (6.32): the Moon navamsas have ${lords(bnl, gnl)}, but those lords must also be strong, which is not checked here.`;
    notes.push(`Moon signs are ${pair} from each other: 0 of 7. Traditionally called Bhakoot dosha. ${verdict}`);
  }
  return { total: kootas.reduce((s, k) => s + k.points, 0), max: 36, kootas, notes };
}
