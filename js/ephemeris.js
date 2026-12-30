// Thin wrapper over the vendored Swiss Ephemeris WASM build.
// All positions returned are sidereal ecliptic longitudes in degrees, in the ayanamsa
// chosen with setAyanamsa().
import SwissEph from '../vendor/src/swisseph.js';

let swe = null;

export async function initEphemeris() {
  if (!swe) {
    swe = new SwissEph();
    await swe.initSwissEph();
    setAyanamsa('lahiri');
  }
  return swe;
}

// Two versions of Lahiri. 'drik' reproduces DrikPanchang's planets to about 2 arcsec:
// Swiss Ephemeris mode 44 (Lahiri VP285), with nutation left in the positions.
const LAHIRI_VP285 = 44;
export const AYANAMSA_NAMES = { lahiri: 'Lahiri', drik: 'Lahiri, DrikPanchang style' };
let ayanamsaKind = 'lahiri';

export function setAyanamsa(kind) {
  if (!(kind in AYANAMSA_NAMES)) throw new Error('Unknown ayanamsa: ' + kind);
  ayanamsaKind = kind;
  swe.set_sid_mode(kind === 'drik' ? LAHIRI_VP285 : swe.SE_SIDM_LAHIRI, 0, 0);
}

// Degrees to add to Swiss Ephemeris sidereal positions, which leave nutation out.
function nutationShift(jd) {
  if (ayanamsaKind !== 'drik') return 0;
  const SE_ECL_NUT = -1; // returns [true obliquity, mean obliquity, nutation in longitude, ...]
  return swe.calc_ut(jd, SE_ECL_NUT, swe.SEFLG_SWIEPH)[2];
}

export const GRAHAS = [
  { key: 'Su', name: 'Sun' },
  { key: 'Mo', name: 'Moon' },
  { key: 'Ma', name: 'Mars' },
  { key: 'Me', name: 'Mercury' },
  { key: 'Ju', name: 'Jupiter' },
  { key: 'Ve', name: 'Venus' },
  { key: 'Sa', name: 'Saturn' },
  { key: 'Ra', name: 'Rahu' },
  { key: 'Ke', name: 'Ketu' },
];

// First sunrise (upper limb, with refraction) in the 24 h after dayStart, a JS Date.
// Returns null when the Sun does not rise, as in polar regions.
export function sunriseAfter(dayStart, lat, lon) {
  const jd = dayStart.getTime() / 86400000 + 2440587.5;
  const t = swe.rise_trans(jd, swe.SE_SUN, '', swe.SEFLG_SWIEPH, swe.SE_CALC_RISE, [lon, lat, 0], 0, 0);
  if (!t || !(t[0] >= jd && t[0] < jd + 1)) return null;
  return new Date((t[0] - 2440587.5) * 86400000);
}

// Saturn's sidereal sign over time: [{rasi, start, end}] from one JS Date to another,
// with sign changes found to about a minute.
export function saturnSignSpans(from, to) {
  const DAY = 86400000;
  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL;
  const signAt = ms => {
    const jd = ms / DAY + 2440587.5;
    const pos = swe.calc_ut(jd, swe.SE_SATURN, flags);
    if (!pos || !Number.isFinite(pos[0])) throw new Error('Ephemeris failed for Saturn');
    return Math.floor(((pos[0] + nutationShift(jd)) % 360 + 360) % 360 / 30);
  };
  const spans = [];
  let start = from.getTime();
  let t = start;
  let rasi = signAt(t);
  while (t < to.getTime()) {
    const next = Math.min(t + 3 * DAY, to.getTime());
    const nextRasi = signAt(next);
    if (nextRasi !== rasi) {
      let lo = t, hi = next;
      while (hi - lo > 60000) {
        const mid = (lo + hi) / 2;
        if (signAt(mid) === rasi) lo = mid; else hi = mid;
      }
      spans.push({ rasi, start: new Date(start), end: new Date(hi) });
      start = hi;
      rasi = nextRasi;
    }
    t = next;
  }
  spans.push({ rasi, start: new Date(start), end: new Date(t) });
  return spans;
}

// utcDate: JS Date (an instant). lat/lon in degrees, east/north positive.
export function computeChart(utcDate, lat, lon) {
  const jd = swe.julday(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate(),
    utcDate.getUTCHours() + utcDate.getUTCMinutes() / 60 + utcDate.getUTCSeconds() / 3600
  );

  const flags = swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL | swe.SEFLG_SPEED;

  const ids = {
    Su: swe.SE_SUN, Mo: swe.SE_MOON, Ma: swe.SE_MARS, Me: swe.SE_MERCURY,
    Ju: swe.SE_JUPITER, Ve: swe.SE_VENUS, Sa: swe.SE_SATURN, Ra: swe.SE_MEAN_NODE,
  };

  const shift = nutationShift(jd);
  const planets = [];
  for (const g of GRAHAS) {
    if (g.key === 'Ke') {
      const rahu = planets.find(p => p.key === 'Ra');
      planets.push({ ...g, lon: (rahu.lon + 180) % 360, retro: true });
      continue;
    }
    // calc_ut returns a Float64Array: [lon, lat, dist, lonSpeed, latSpeed, distSpeed]
    const pos = swe.calc_ut(jd, ids[g.key], flags);
    if (!pos || !Number.isFinite(pos[0])) {
      throw new Error('Ephemeris failed for ' + g.name + ': ' + (swe.getLastError ? swe.getLastError() : 'unknown'));
    }
    // The mean node has no nutation in either version.
    const lonDeg = ((pos[0] + (g.key === 'Ra' ? 0 : shift)) % 360 + 360) % 360;
    const speed = pos[3];
    // Nodes are always retrograde by convention; Sun/Moon never are.
    const retro = g.key === 'Ra' ? true : (g.key === 'Su' || g.key === 'Mo' ? false : speed < 0);
    planets.push({ ...g, lon: lonDeg, retro });
  }

  const houses = swe.houses_ex(jd, swe.SEFLG_SIDEREAL | swe.SEFLG_SWIEPH, lat, lon, 'W');
  const asc = ((houses.ascmc[0] + shift) % 360 + 360) % 360;
  const ayanamsa = swe.get_ayanamsa_ut(jd);

  return { jd, planets, asc, ayanamsa };
}
