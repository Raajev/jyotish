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

// moonLon: sidereal Moon longitude; birth: JS Date.
// mode 'solar': 365.25-day years. mode 'calendar': balance and periods are added
// as calendar years/months/days, so pass birth with local time in its UTC fields.
// Returns [{lord, start, end, antardashas: [{lord, start, end}]}] covering 120y.
export function vimshottari(moonLon, birth, mode = 'solar') {
  const nak = nakshatraOf(moonLon);
  const startIdx = nak % 9; // Ashwini -> Ketu
  const elapsedFrac = (moonLon % NAK_SPAN) / NAK_SPAN;

  // Virtual start of the running mahadasha (before birth).
  const firstYears = DASHA_ORDER[startIdx].years;
  const calendar = mode === 'calendar';
  const add = (ms, years) => calendar ? addMonths(ms, years * 12) : ms + years * YEAR_MS;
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
      antardashas.push({ lord: sub.lord, start: new Date(ta), end: new Date(aEnd) });
      ta = aEnd;
    }

    mahas.push({ lord, years, start: new Date(start), end: new Date(end), antardashas });
    t = end;
  }
  return mahas;
}

// ---------- Avakahada attributes (fixed lookups from Moon's rasi/nakshatra) ----------

const VARNAS = ['Kshatriya', 'Vaishya', 'Shudra', 'Brahmin']; // fire, earth, air, water
const TATVAS = ['Agni (fire)', 'Prithvi (earth)', 'Vayu (air)', 'Jala (water)'];

const VASHYAS = [
  'Chatushpada', 'Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Manava',
  'Manava', 'Keeta', 'Chatushpada', 'Jalachara', 'Manava', 'Jalachara',
];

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

// Nadi repeats in a fixed 9-nakshatra pattern.
const NADI_PATTERN = ['Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya'];

export function avakahada(moonLon) {
  const rasi = rasiOf(moonLon);
  const nak = nakshatraOf(moonLon);
  return {
    varna: VARNAS[rasi % 4],
    vashya: VASHYAS[rasi],
    yoni: YONIS[nak],
    gana: GANAS[nak],
    nadi: NADI_PATTERN[nak % 9],
    tatva: TATVAS[rasi % 4],
  };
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
