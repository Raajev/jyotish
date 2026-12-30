// Pure Vedic astrology arithmetic on sidereal longitudes. No external data.

export const SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

export const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

const NAK_SPAN = 360 / 27;   // 13 deg 20 min
const PADA_SPAN = 360 / 108; // 3 deg 20 min

export function rasiOf(lon) { return Math.floor(lon / 30) % 12; }
export function degInSign(lon) { return lon % 30; }
export function nakshatraOf(lon) { return Math.floor(lon / NAK_SPAN) % 27; }
export function padaOf(lon) { return Math.floor(lon / PADA_SPAN) % 4 + 1; }

// Navamsa sign by continuous counting: each 3deg20' maps to successive signs
// from Aries; equivalent to the classical movable/fixed/dual rule.
export function navamsaRasiOf(lon) { return Math.floor(lon / PADA_SPAN) % 12; }

// Truncates (never rounds up), so the text always agrees with the sign and pada shown.
export function fmtDegree(lon) {
  const total = Math.floor(degInSign(lon) * 3600 + 1e-6);
  const deg = Math.floor(total / 3600);
  const min = Math.floor(total / 60) % 60;
  const sec = total % 60;
  return `${deg}°${String(min).padStart(2, '0')}'${String(sec).padStart(2, '0')}"`;
}

// Nearest pada boundary. arcsec: distance to it; past: true if the boundary is
// behind lon (lower longitude); otherLon: a longitude just across it.
export function nearestPadaBoundary(lon) {
  const n = Math.round(lon / PADA_SPAN);
  const gap = lon - n * PADA_SPAN;
  const past = gap >= 0;
  const otherLon = (n * PADA_SPAN + (past ? -0.001 : 0.001) + 360) % 360;
  return { arcsec: Math.abs(gap) * 3600, past, otherLon };
}

// ---------- Divisional charts (Parashari) ----------

export const VARGAS = [
  { n: 2, name: 'Hora' }, { n: 3, name: 'Drekkana' }, { n: 4, name: 'Chaturthamsa' },
  { n: 7, name: 'Saptamsa' }, { n: 10, name: 'Dasamsa' }, { n: 12, name: 'Dwadasamsa' },
  { n: 16, name: 'Shodasamsa' }, { n: 20, name: 'Vimsamsa' }, { n: 24, name: 'Chaturvimsamsa' },
  { n: 27, name: 'Saptavimsamsa' }, { n: 30, name: 'Trimsamsa' }, { n: 40, name: 'Khavedamsa' },
  { n: 45, name: 'Akshavedamsa' }, { n: 60, name: 'Shashtiamsa' },
];

// Trimsamsa parts: [end degree, sign].
const TRIMSAMSA_ODD = [[5, 0], [10, 10], [18, 8], [25, 2], [30, 6]];
const TRIMSAMSA_EVEN = [[5, 1], [12, 5], [20, 11], [25, 9], [30, 7]];

// Sign index of lon in divisional chart Dn.
export function vargaRasiOf(lon, n) {
  const r = rasiOf(lon);
  const deg = degInSign(lon);
  const part = Math.min(n - 1, Math.floor(deg * n / 30));
  const odd = r % 2 === 0;   // Aries, Gemini, ... are the odd signs
  const mode = r % 3;        // 0 movable, 1 fixed, 2 dual
  switch (n) {
    case 1: return r;
    case 2: return (part === 0) === odd ? 4 : 3;
    case 3: return (r + part * 4) % 12;
    case 4: return (r + part * 3) % 12;
    case 7: return (r + (odd ? 0 : 6) + part) % 12;
    case 9: return navamsaRasiOf(lon);
    case 10: return (r + (odd ? 0 : 8) + part) % 12;
    case 12: return (r + part) % 12;
    case 16: return ([0, 4, 8][mode] + part) % 12;
    case 20: return ([0, 8, 4][mode] + part) % 12;
    case 24: return ((odd ? 4 : 3) + part) % 12;
    case 27: return ([0, 3, 6, 9][r % 4] + part) % 12;
    case 30: return (odd ? TRIMSAMSA_ODD : TRIMSAMSA_EVEN).find(([end]) => deg < end)[1];
    case 40: return ((odd ? 0 : 6) + part) % 12;
    case 45: return ([0, 4, 8][mode] + part) % 12;
    case 60: return (r + part) % 12;
    default: throw new Error('Unsupported varga D' + n);
  }
}

// ---------- Vimshottari dasha ----------

export const DASHA_ORDER = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
];

const YEAR_MS = 365.25 * 86400000;

// Add (possibly fractional) months on the calendar, in the date's UTC fields.
// The day is clamped to the month end; a fraction counts as that part of 30 days.
function addMonths(ms, months) {
  const whole = Math.floor(months + 1e-9);
  const frac = Math.max(0, months - whole);
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + whole);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime() + frac * 30 * 86400000;
}

function addYears(ms, years, mode) {
  return mode === 'calendar' ? addMonths(ms, years * 12) : ms + years * YEAR_MS;
}

// Third dasha level: the nine parts of one antardasha from vimshottari().
export function pratyantardashas(antar) {
  const first = DASHA_ORDER.findIndex(d => d.lord === antar.lord);
  const list = [];
  let t = antar.start.getTime();
  let done = 0;
  for (let i = 0; i < 9; i++) {
    const { lord, years } = DASHA_ORDER[(first + i) % 9];
    done += years;
    const end = i === 8 ? antar.end.getTime() : addYears(antar.start.getTime(), antar.years * done / 120, antar.mode);
    list.push({ lord, start: new Date(t), end: new Date(end) });
    t = end;
  }
  return list;
}

// moonLon: sidereal Moon longitude; birth: JS Date.
// mode 'solar': 365.25-day years. mode 'calendar': balance and periods are added
// as calendar years/months/days, so pass birth with local time in its UTC fields.
// Returns [{lord, start, end, antardashas: [{lord, start, end}]}] covering 120y.
// Pass an antardasha to pratyantardashas() for the third level.
export function vimshottari(moonLon, birth, mode = 'solar') {
  const nak = nakshatraOf(moonLon);
  const startIdx = nak % 9; // Ashwini -> Ketu
  const elapsedFrac = (moonLon % NAK_SPAN) / NAK_SPAN;

  // Virtual start of the running mahadasha (before birth).
  const firstYears = DASHA_ORDER[startIdx].years;
  const calendar = mode === 'calendar';
  const add = (ms, years) => addYears(ms, years, mode);
  // Calendar mode counts forward from birth to the end of the first period, then back.
  const origin = calendar
    ? addMonths(add(birth.getTime(), (1 - elapsedFrac) * firstYears), -firstYears * 12)
    : birth.getTime() - elapsedFrac * firstYears * YEAR_MS;
  let t = origin;
  let yearsDone = 0;

  const mahas = [];
  for (let i = 0; i < 9; i++) {
    const { lord, years } = DASHA_ORDER[(startIdx + i) % 9];
    const start = t;
    yearsDone += years;
    const end = add(origin, yearsDone);

    const antardashas = [];
    let ta = start;
    let subDone = 0;
    for (let j = 0; j < 9; j++) {
      const sub = DASHA_ORDER[(startIdx + i + j) % 9];
      subDone += sub.years;
      const aEnd = j === 8 ? end : add(start, years * subDone / 120);
      antardashas.push({
        lord: sub.lord, start: new Date(ta), end: new Date(aEnd), years: years * sub.years / 120, mode,
      });
      ta = aEnd;
    }

    mahas.push({ lord, years, start: new Date(start), end: new Date(end), antardashas });
    t = end;
  }
  return mahas;
}

// Unexpired part of the birth mahadasha, in years, months and 30-day-month days.
export function dashaBalance(moonLon) {
  const { lord, years } = DASHA_ORDER[nakshatraOf(moonLon) % 9];
  const months = (1 - (moonLon % NAK_SPAN) / NAK_SPAN) * years * 12;
  const whole = Math.floor(months);
  return { lord, y: Math.floor(whole / 12), m: whole % 12, d: Math.floor((months - whole) * 30) };
}

export function nakshatraLordOf(lon) { return DASHA_ORDER[nakshatraOf(lon) % 9].lord; }

// ---------- Lords, houses, dignity, combustion ----------

const SIGN_LORDS = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];
export function signLordOf(lon) { return SIGN_LORDS[rasiOf(lon)]; }

// Whole-sign house, 1..12.
export function houseOf(lon, asc) { return (rasiOf(lon) - rasiOf(asc) + 12) % 12 + 1; }

// Exaltation sign; debilitation is the opposite sign.
const EXALTED = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };

// Natural (naisargika) relations; planets not listed are neutral.
const FRIENDS = {
  Sun: ['Moon', 'Mars', 'Jupiter'], Moon: ['Sun', 'Mercury'], Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'], Jupiter: ['Sun', 'Moon', 'Mars'], Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
};
const ENEMIES = {
  Sun: ['Venus', 'Saturn'], Moon: [], Mars: ['Mercury'], Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'], Venus: ['Sun', 'Moon'], Saturn: ['Sun', 'Moon', 'Mars'],
};

// How planet a regards planet b: 'Friend', 'Enemy' or 'Neutral'.
export function relationOf(a, b) {
  if (FRIENDS[a].includes(b)) return 'Friend';
  return ENEMIES[a].includes(b) ? 'Enemy' : 'Neutral';
}

// '' for Lagna, Rahu and Ketu (traditions differ on the nodes).
export function dignityOf(name, lon) {
  if (!(name in EXALTED)) return '';
  const rasi = rasiOf(lon);
  if (rasi === EXALTED[name]) return 'Exalted';
  if (rasi === (EXALTED[name] + 6) % 12) return 'Debilitated';
  const lord = SIGN_LORDS[rasi];
  if (lord === name) return 'Own';
  return relationOf(name, lord);
}

// Combustion limits in degrees from the Sun: [direct, retrograde].
const COMBUST = {
  Moon: [12, 12], Mars: [17, 17], Mercury: [14, 12], Jupiter: [11, 11], Venus: [10, 8], Saturn: [15, 15],
};
export function isCombust(name, lon, sunLon, retro) {
  if (!(name in COMBUST)) return false;
  const gap = Math.abs((lon - sunLon + 540) % 360 - 180);
  return gap <= COMBUST[name][retro ? 1 : 0];
}

// ---------- Sade Sati ----------

const SADE_SATI_PHASES = { 11: 'Rising (12th)', 0: 'Peak (1st)', 1: 'Setting (2nd)' };

// spans: [{rasi, start, end}] of Saturn in time order. Returns the Sade Sati periods
// [{start, end, phases: [{name, rasi, start, end}]}]. Saturn's short retrograde exits
// stay inside one period.
export function sadeSati(spans, moonRasi) {
  const periods = [];
  for (const s of spans) {
    const name = SADE_SATI_PHASES[(s.rasi - moonRasi + 12) % 12];
    if (!name) continue;
    const phase = { name, rasi: s.rasi, start: s.start, end: s.end };
    const last = periods[periods.length - 1];
    if (last && s.start - last.end < 2 * YEAR_MS) {
      last.phases.push(phase);
      last.end = s.end;
    } else {
      periods.push({ start: s.start, end: s.end, phases: [phase] });
    }
  }
  return periods;
}

// ---------- Avakahada attributes (fixed lookups from Moon's rasi/nakshatra) ----------

const VARNAS = ['Kshatriya', 'Vaishya', 'Shudra', 'Brahmin']; // fire, earth, air, water
const TATVAS = ['Agni (fire)', 'Prithvi (earth)', 'Vayu (air)', 'Jala (water)'];

export const VASHYA_NAMES = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta'];

// Sagittarius and Capricorn change class at 15 degrees.
export function vashyaClass(lon) {
  const firstHalf = degInSign(lon) < 15;
  const byRasi = [0, 0, 1, 2, 3, 1, 1, 4, firstHalf ? 1 : 0, firstHalf ? 0 : 2, 1, 2];
  return byRasi[rasiOf(lon)];
}

// Yoni animal per nakshatra (Ashwini..Revati).
const YONIS = [
  'Ashwa (horse)', 'Gaja (elephant)', 'Mesha (sheep)', 'Sarpa (serpent)', 'Sarpa (serpent)',
  'Shwana (dog)', 'Marjara (cat)', 'Mesha (sheep)', 'Marjara (cat)', 'Mushaka (rat)',
  'Mushaka (rat)', 'Gau (cow)', 'Mahisha (buffalo)', 'Vyaghra (tiger)', 'Mahisha (buffalo)',
  'Vyaghra (tiger)', 'Mriga (deer)', 'Mriga (deer)', 'Shwana (dog)', 'Vanara (monkey)',
  'Nakula (mongoose)', 'Vanara (monkey)', 'Simha (lion)', 'Ashwa (horse)', 'Simha (lion)',
  'Gau (cow)', 'Gaja (elephant)',
];

// Gana per nakshatra: D = Deva, M = Manushya, R = Rakshasa.
const GANAS = 'DMRMDMDDRRMMDRDRDRRMMDRRMMD'.split('').map(
  c => ({ D: 'Deva', M: 'Manushya', R: 'Rakshasa' }[c])
);

// Nadi runs forward then back, so it repeats every 6 nakshatras.
const NADI_PATTERN = ['Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi'];

export function avakahada(moonLon) {
  const rasi = rasiOf(moonLon);
  const nak = nakshatraOf(moonLon);
  return {
    varna: VARNAS[rasi % 4],
    vashya: VASHYA_NAMES[vashyaClass(moonLon)],
    yoni: YONIS[nak],
    gana: GANAS[nak],
    nadi: NADI_PATTERN[nak % 6],
    tatva: TATVAS[rasi % 4],
  };
}

// Paya by the Moon's whole-sign house from the lagna: 1/6/11 gold, 2/5/9 silver,
// 3/7/10 copper, 4/8/12 iron.
export function payaOf(moonLon, asc) {
  const house = houseOf(moonLon, asc);
  if ([1, 6, 11].includes(house)) return 'Swarna (gold)';
  if ([2, 5, 9].includes(house)) return 'Rajat (silver)';
  if ([3, 7, 10].includes(house)) return 'Tamra (copper)';
  return 'Loha (iron)';
}

// ---------- Panchanga ----------

const TITHIS = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi',
  'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi',
  'Trayodashi', 'Chaturdashi',
];
const YOGAS = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti',
];
const KARANAS_MOVABLE = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];
const VARAS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// localDate: any time on the Vedic day of birth (the previous day before sunrise).
export function panchanga(sunLon, moonLon, localDate) {
  const phase = ((moonLon - sunLon) % 360 + 360) % 360;

  const tithiNum = Math.floor(phase / 12); // 0..29
  let tithi;
  if (tithiNum === 14) tithi = 'Purnima';
  else if (tithiNum === 29) tithi = 'Amavasya';
  else tithi = (tithiNum < 15 ? 'Shukla ' : 'Krishna ') + TITHIS[tithiNum % 15];

  const yoga = YOGAS[Math.floor((((sunLon + moonLon) % 360) / (360 / 27))) % 27];

  const kNum = Math.floor(phase / 6); // 0..59
  let karana;
  if (kNum === 0) karana = 'Kimstughna';
  else if (kNum === 57) karana = 'Shakuni';
  else if (kNum === 58) karana = 'Chatushpada';
  else if (kNum === 59) karana = 'Naga';
  else karana = KARANAS_MOVABLE[(kNum - 1) % 7];

  const vara = VARAS[localDate.getDay()];

  return { tithi, yoga, karana, vara };
}
