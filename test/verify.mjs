// Node verification of ephemeris + jyotish math. Run: node test/verify.mjs
import { readFileSync } from 'node:fs';
import SwissEph from '../vendor/src/swisseph.js';
import { initEphemeris, setAyanamsa, computeChart, saturnSignSpans } from '../js/ephemeris.js';
import { localToUtc } from '../js/geocode.js';
import { matchKundli, manglik } from '../js/matching.js';
import { checkPerson, toBackup, parseBackup, mergePeople } from '../js/people.js';
import {
  SIGNS, NAKSHATRAS, rasiOf, nakshatraOf, padaOf, navamsaRasiOf, vimshottari, panchanga,
  avakahada, payaOf, vargaRasiOf, pratyantardashas, sadeSati,
} from '../js/jyotish.js';

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail ? '  [' + detail + ']' : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  [' + detail + ']' : '')); }
}

const swe = new SwissEph();
await swe.initSwissEph();
swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
const FLAGS = swe.SEFLG_SWIEPH | swe.SEFLG_SIDEREAL | swe.SEFLG_SPEED;

// 1. Tropical Sun at March 2000 equinox (2000-03-20 07:35 UT) should be ~0 deg.
{
  const jd = swe.julday(2000, 3, 20, 7 + 35 / 60);
  const pos = swe.calc_ut(jd, swe.SE_SUN, swe.SEFLG_SWIEPH);
  const lon = pos[0] > 180 ? pos[0] - 360 : pos[0];
  check('tropical Sun ~0 deg at 2000 equinox', Math.abs(lon) < 0.02, lon.toFixed(4) + ' deg');
}

// 2. Lahiri ayanamsa at J2000 is 23 deg 51' 11" = 23.8532 deg.
{
  const ay = swe.get_ayanamsa_ut(2451545.0);
  check('Lahiri ayanamsa at J2000 ~23.853', Math.abs(ay - 23.8532) < 0.01, ay.toFixed(4));
}

// 3. Sidereal Sun near 0 deg Aries on Mesha Sankranti (2025-04-14 ~03:30 UT).
{
  const jd = swe.julday(2025, 4, 14, 3.5);
  const pos = swe.calc_ut(jd, swe.SE_SUN, FLAGS);
  const lon = pos[0] > 180 ? pos[0] - 360 : pos[0];
  check('sidereal Sun ~0 deg Aries on Mesha Sankranti 2025', Math.abs(lon) < 0.5, lon.toFixed(4) + ' deg');
}

// 4. Reference chart: India independence, 1947-08-15 00:00 IST (14 Aug 18:30 UT),
//    Delhi 28.6667 N, 77.2167 E. Published values (Lahiri, mean node):
//    Taurus lagna, Moon in Cancer (Pushya), Rahu in Taurus, Saturn dasha at birth.
{
  const jd = swe.julday(1947, 8, 14, 18.5);
  const sun = swe.calc_ut(jd, swe.SE_SUN, FLAGS);
  const moon = swe.calc_ut(jd, swe.SE_MOON, FLAGS);
  const rahu = swe.calc_ut(jd, swe.SE_MEAN_NODE, FLAGS);
  const houses = swe.houses_ex(jd, swe.SEFLG_SIDEREAL | swe.SEFLG_SWIEPH, 28.6667, 77.2167, 'W');
  const asc = houses.ascmc[0];

  console.log('  India chart: Asc ' + asc.toFixed(2) + ' (' + SIGNS[rasiOf(asc)] + '), Sun '
    + sun[0].toFixed(2) + ' (' + SIGNS[rasiOf(sun[0])] + '), Moon ' + moon[0].toFixed(2)
    + ' (' + SIGNS[rasiOf(moon[0])] + ' / ' + NAKSHATRAS[nakshatraOf(moon[0])] + '), Rahu '
    + rahu[0].toFixed(2) + ' (' + SIGNS[rasiOf(rahu[0])] + ')');

  // Widely published: Taurus lagna, Moon in Cancer in Pushya nakshatra, Rahu in Taurus.
  check('India 1947: Taurus lagna', rasiOf(asc) === 1, SIGNS[rasiOf(asc)]);
  check('India 1947: Moon in Cancer', rasiOf(moon[0]) === 3, SIGNS[rasiOf(moon[0])]);
  check('India 1947: Moon in Pushya', nakshatraOf(moon[0]) === 7, NAKSHATRAS[nakshatraOf(moon[0])]);
  check('India 1947: Rahu in Taurus', rasiOf(rahu[0]) === 1, SIGNS[rasiOf(rahu[0])]);

  // Vimshottari: Moon in Pushya -> Saturn mahadasha running at birth.
  const mahas = vimshottari(moon[0], new Date(Date.UTC(1947, 7, 14, 18, 30)));
  check('India 1947: birth mahadasha is Saturn', mahas[0].lord === 'Saturn', mahas[0].lord);
  check('dasha spans 120 years', Math.abs((mahas[8].end - mahas[0].start) / 86400000 / 365.25 - 120) < 0.01);
  const antSum = mahas[0].antardashas.reduce((s, a) => s + (a.end - a.start), 0);
  check('antardashas fill mahadasha exactly', Math.abs(antSum - (mahas[0].end - mahas[0].start)) < 1000);
}

// 5. Navamsa mapping unit checks (classical rule).
check('navamsa: 2 deg Aries -> Aries', navamsaRasiOf(2) === 0, SIGNS[navamsaRasiOf(2)]);
check('navamsa: 5 deg Taurus (35) -> Aquarius', navamsaRasiOf(35) === 10, SIGNS[navamsaRasiOf(35)]);
check('navamsa: 10 deg Gemini (70) -> Capricorn', navamsaRasiOf(70) === 9, SIGNS[navamsaRasiOf(70)]);
check('navamsa: 29 deg Pisces (359) -> Pisces (vargottama)', navamsaRasiOf(359) === 11, SIGNS[navamsaRasiOf(359)]);

// 6. Pada/nakshatra boundaries.
check('nakshatra: 0 deg -> Ashwini', nakshatraOf(0) === 0);
check('nakshatra: 13.34 deg -> Bharani', nakshatraOf(13.34) === 1);
check('pada: 3.4 deg -> pada 2', padaOf(3.4) === 2);

// 7. Panchanga sanity: full moon phase -> Purnima.
{
  const p = panchanga(10, 10 + 174, new Date(2025, 0, 13)); // phase 174 deg -> tithi 14
  check('panchanga: phase 174 deg -> Purnima', p.tithi === 'Purnima', p.tithi);
  const p2 = panchanga(10, 10 + 355, new Date(2025, 0, 28)); // phase 355 -> Amavasya
  check('panchanga: phase 355 deg -> Amavasya', p2.tithi === 'Amavasya', p2.tithi);
}

// 8. Avakahada: Moon in Pushya (Cancer), as in the India 1947 chart.
{
  const av = avakahada(93.98); // 3.98 deg Cancer, Pushya
  check('avakahada: Cancer Moon -> Brahmin varna', av.varna === 'Brahmin', av.varna);
  check('avakahada: Cancer Moon -> Jalachara vashya', av.vashya === 'Jalachara', av.vashya);
  check('avakahada: Pushya -> Mesha yoni', av.yoni === 'Mesha (sheep)', av.yoni);
  check('avakahada: Pushya -> Deva gana', av.gana === 'Deva', av.gana);
  check('avakahada: Pushya -> Madhya nadi', av.nadi === 'Madhya', av.nadi);
  check('avakahada: Cancer Moon -> Jala tatva', av.tatva === 'Jala (water)', av.tatva);
  const av2 = avakahada(5); // Ashwini, Aries
  check('avakahada: Aries Moon -> Kshatriya / Chatushpada / Adi',
    av2.varna === 'Kshatriya' && av2.vashya === 'Chatushpada' && av2.nadi === 'Adi',
    `${av2.varna}/${av2.vashya}/${av2.nadi}`);
}

// 9. Nadi for all 27 nakshatras, against the published grouping
//    (saravali.github.io/astrology/koota_nadi.html).
{
  const groups = {
    Adi: ['Ashwini', 'Ardra', 'Punarvasu', 'Uttara Phalguni', 'Hasta', 'Jyeshtha', 'Mula',
      'Shatabhisha', 'Purva Bhadrapada'],
    Madhya: ['Bharani', 'Mrigashira', 'Pushya', 'Purva Phalguni', 'Chitra', 'Anuradha',
      'Purva Ashadha', 'Dhanishta', 'Uttara Bhadrapada'],
    Antya: ['Krittika', 'Rohini', 'Ashlesha', 'Magha', 'Swati', 'Vishakha', 'Uttara Ashadha',
      'Shravana', 'Revati'],
  };
  const wrong = NAKSHATRAS.filter((n, i) => !groups[avakahada((i + 0.5) * 360 / 27).nadi].includes(n));
  check('nadi: all 27 nakshatras match the published table', wrong.length === 0, wrong.join(', ') || '27 of 27');
}

// 10. Published charts of well-known people (test/reference-charts.json). These test the
//     calculation, not whether the birth time is true: both sides use the same input.
await initEphemeris();
const arcsec = (a, b) => Math.abs((a - b + 540) % 360 - 180) * 3600;
{
  const ref = JSON.parse(readFileSync(new URL('./reference-charts.json', import.meta.url)));
  // Planets and navamsa against DrikPanchang. Its lagna runs 10-16 arcmin higher than both
  // AstroSage and the textbook formula, so the lagna is tested against AstroSage instead.
  for (const r of ref.drikpanchang) {
    const [y, m, d, hh, mm, ss] = r.local;
    const chart = computeChart(localToUtc(y, m, d, hh, mm, r.tz, ss), r.lat, r.lon);
    let worst = 0;
    const wrongD9 = [];
    for (const p of chart.planets) {
      if (!(p.name in r.planets)) continue;
      worst = Math.max(worst, arcsec(p.lon, r.planets[p.name]));
      if (navamsaRasiOf(p.lon) !== r.navamsa[p.name]) wrongD9.push(p.name);
    }
    check(r.name + ': planets within 60" of DrikPanchang', worst < 60, 'worst ' + worst.toFixed(0) + '"');
    check(r.name + ': D9 signs match DrikPanchang', wrongD9.length === 0, wrongD9.join(', ') || '8 of 8');
  }
  // The DrikPanchang option should match much more closely.
  setAyanamsa('drik');
  for (const r of ref.drikpanchang) {
    const [y, m, d, hh, mm, ss] = r.local;
    const { planets } = computeChart(localToUtc(y, m, d, hh, mm, r.tz, ss), r.lat, r.lon);
    const worst = Math.max(...planets.filter(p => p.name in r.planets).map(p => arcsec(p.lon, r.planets[p.name])));
    check(r.name + ': DrikPanchang ayanamsa within 6"', worst < 6, 'worst ' + worst.toFixed(1) + '"');
  }
  setAyanamsa('lahiri');
  // Uses the UTC offset AstroSage printed, which is not always the historical one.
  for (const r of ref.astrosage) {
    const [y, m, d, hh, mm, ss] = r.local;
    const utc = new Date(Date.UTC(y, m - 1, d, hh, mm, ss) - r.utcOffset * 3600000);
    const gap = arcsec(computeChart(utc, r.lat, r.lon).asc, r.lagna);
    check(r.name + ': lagna within 60" of AstroSage', gap < 60, gap.toFixed(0) + '"');
  }
}

// Paya for the Moon in houses 1 to 12 from an Aquarius lagna.
{
  const got = Array.from({ length: 12 }, (_, i) => payaOf((10 + i) % 12 * 30 + 5, 313)[0]).join('');
  check('paya: houses 1-12', got === 'SRTLRSTLRTSL', got);
}

// 11. Historical time zones.
{
  const offset = (tz, ...a) => (Date.UTC(a[0], a[1] - 1, ...a.slice(2)) - localToUtc(...a, tz)) / 60000;
  check('time zone: India 1942 war time is +6:30', offset('Asia/Kolkata', 1942, 10, 11, 16, 0) === 390);
  check('time zone: India 1982 is +5:30', offset('Asia/Kolkata', 1982, 1, 1, 12, 0) === 330);
  check('time zone: London April 1926 is summer time', offset('Europe/London', 1926, 4, 21, 2, 40) === 60);
}

// 12. Divisional charts: one case per counting rule.
{
  const cases = [
    [2, 5, 'Leo'], [2, 35, 'Cancer'], [3, 15, 'Leo'], [4, 10, 'Cancer'], [7, 30, 'Scorpio'],
    [10, 0, 'Aries'], [10, 30, 'Capricorn'], [12, 3, 'Taurus'], [16, 30, 'Leo'], [20, 30, 'Sagittarius'],
    [24, 0, 'Leo'], [24, 30, 'Cancer'], [27, 30, 'Cancer'], [30, 7, 'Aquarius'], [30, 32, 'Taurus'],
    [40, 30, 'Libra'], [45, 60, 'Sagittarius'], [60, 1.2, 'Gemini'],
  ];
  const wrong = cases.filter(([n, lon, sign]) => SIGNS[vargaRasiOf(lon, n)] !== sign);
  check('divisional charts follow the Parashari rules', wrong.length === 0,
    wrong.map(([n, lon]) => `D${n} at ${lon}: ${SIGNS[vargaRasiOf(lon, n)]}`).join(', ') || cases.length + ' cases');
}

// 13. Pratyantardashas start with the antardasha lord and fill it without gaps.
for (const mode of ['solar', 'calendar']) {
  const antars = vimshottari(100, new Date(Date.UTC(2000, 0, 31, 6)), mode).flatMap(m => m.antardashas);
  const bad = antars.filter(a => {
    const p = pratyantardashas(a);
    return p.length !== 9 || p[0].lord !== a.lord || +p[0].start !== +a.start || +p[8].end !== +a.end
      || p.some((x, i) => x.end <= x.start || (i && +x.start !== +p[i - 1].end));
  });
  check('pratyantardashas fill all 81 antardashas (' + mode + ')', antars.length === 81 && bad.length === 0);
}

// 14. Saturn's sign changes and Sade Sati for an Aquarius Moon. Dates in IST.
{
  const spans = saturnSignSpans(new Date(Date.UTC(2019, 0, 1)), new Date(Date.UTC(2027, 7, 1)));
  const ist = d => new Date(+d + 19800000).toISOString().slice(0, 10);
  const got = spans.slice(1).map(s => ist(s.start)).join(' ');
  check('Saturn sign changes 2020-2027',
    got === '2020-01-24 2022-04-29 2022-07-12 2023-01-17 2025-03-29 2027-06-03', got);
  const periods = sadeSati(spans, 10);
  check('Sade Sati for Aquarius Moon: Jan 2020 to Jun 2027', periods.length === 1
    && ist(periods[0].start) === '2020-01-24' && ist(periods[0].end) === '2027-06-03');
}

// 15. Guna matching, worked out by hand from the tables named in js/matching.js.
{
  const m = matchKundli(5, 100); // bride Ashwini, groom Pushya
  const got = m.kootas.map(k => k.points).join(' ');
  check('matching: Ashwini bride, Pushya groom = 29.5', got === '1 0 1.5 2 4 6 7 8' && m.total === 29.5, got);
  check('matching: same Moon = 28, losing only Nadi', matchKundli(100, 100).total === 28);
  const bad = [];
  for (let b = 0; b < 12; b++) for (let g = 0; g < 12; g++) {
    const zero = [1, 11, 4, 8, 5, 7].includes((g - b + 12) % 12); // 2/12, 5/9, 6/8
    const pts = matchKundli(b * 30 + 1, g * 30 + 1).kootas.find(k => k.name === 'Bhakoot').points;
    if (pts !== (zero ? 0 : 7)) bad.push(b + '-' + g);
  }
  check('matching: Bhakoot for all 144 sign pairs', bad.length === 0, bad.join(' '));
}

// 16. Attributes and exceptions against Muhurta Chintamani chapter 6 (Kedar Datt Joshi edition).
//     Nakshatras are numbered from 0 = Ashwini.
{
  const mid = n => (n + 0.5) * 360 / 27;
  const av = n => avakahada(mid(n));
  const all = [...Array(27).keys()];

  // 6.25-26. Mongoose is Uttara Ashadha here; the text adds Abhijit, which is outside the 27.
  const yonis = {
    horse: [0, 23], buffalo: [14, 12], lion: [22, 24], elephant: [1, 26], sheep: [7, 2], monkey: [21, 19],
    mongoose: [20], serpent: [4, 3], deer: [17, 16], dog: [18, 5], cat: [6, 8], rat: [9, 10],
    tiger: [15, 13], cow: [11, 25],
  };
  const wrongYoni = Object.entries(yonis).flatMap(([y, ns]) => ns.filter(n => !av(n).yoni.includes(y)));
  check('yoni: 27 nakshatras match MC 6.25-26', wrongYoni.length === 0 && Object.values(yonis).flat().length === 27);
  const enemies = [['horse', 'buffalo'], ['lion', 'elephant'], ['sheep', 'monkey'], ['mongoose', 'serpent'],
    ['deer', 'dog'], ['cat', 'rat'], ['tiger', 'cow']];
  const yoniPts = (a, b) => matchKundli(mid(yonis[a][0]), mid(yonis[b][0])).kootas.find(k => k.name === 'Yoni').points;
  check('yoni: the 7 enemy pairs score 0', enemies.every(([a, b]) => yoniPts(a, b) === 0 && yoniPts(b, a) === 0));

  const rakshasa = [9, 8, 22, 17, 18, 23, 2, 13, 15], manushya = [10, 19, 24, 11, 20, 25, 3, 1, 5]; // 6.29
  check('gana: 27 nakshatras match MC 6.29', all.every(n =>
    av(n).gana === (rakshasa.includes(n) ? 'Rakshasa' : manushya.includes(n) ? 'Manushya' : 'Deva')));
  const rasiVarna = ['Kshatriya', 'Vaishya', 'Shudra', 'Brahmin']; // 6.22
  check('varna: 12 signs match MC 6.22', all.slice(0, 12).every(r => avakahada(r * 30 + 10).varna === rasiVarna[r % 4]));

  const ganaPts = (b, g) => matchKundli(mid(b), mid(g)).kootas.find(k => k.name === 'Gana').points;
  const D = 0, M = 1, R = 2;
  const got = [D, M, R].map(b => [D, M, R].map(g => ganaPts(b, g)).join(' ')).join(' / ');
  check('gana: points match the table on p. 340', got === '6 5 1 / 6 6 0 / 0 0 6', got);

  // Commentary on 6.32: the friendly 6/8 pairs (signs 0 = Aries). Tested where the Nadi differs.
  const friendly68 = ['0-7', '1-6', '3-8', '4-11', '2-9', '5-10'];
  const wrong = [];
  let seen68 = 0, weak59 = new Set();
  for (let b = 0; b < 108; b++) for (let g = 0; g < 108; g++) {
    const bm = (b + 0.5) * 10 / 3, gm = (g + 0.5) * 10 / 3;
    const br = rasiOf(bm), gr = rasiOf(gm), apart = (gr - br + 12) % 12;
    if (avakahada(bm).nadi === avakahada(gm).nadi) continue;
    const key = [br, gr].sort((x, y) => x - y).join('-');
    const note = matchKundli(bm, gm).notes.find(n => n.includes('Bhakoot'));
    const applies = !!note && note.includes('Exception applies');
    if (apart === 5 || apart === 7) {
      seen68++;
      if (applies !== friendly68.includes(key)) wrong.push(key);
    }
    if ((apart === 4 || apart === 8) && !applies) weak59.add(key);
  }
  check('bhakoot: friendly 6/8 pairs match the commentary', seen68 > 0 && wrong.length === 0, [...new Set(wrong)].join(' '));
  // It names four bad 5/9 pairs; every other trine has one lord or mutual friends.
  check('bhakoot: 5/9 pairs without exception are the four named', [...weak59].sort().join(' ') === '2-10 3-11 3-7 5-9',
    [...weak59].sort().join(' '));

  const nadiNote = (b, g) => matchKundli(b, g).notes.find(n => n.includes('Nadi dosha')) || '';
  check('nadi: Krittika and Rohini in Taurus are an exception', nadiNote(35, 45).includes('Exception applies'));
  check('nadi: Krittika in Aries and Taurus is an exception', nadiNote(28, 35).includes('Exception applies'));
  check('nadi: same pada is not an exception', nadiNote(100, 100).includes('No exception'));
  check('nadi: Ashwini and Ardra are not an exception', nadiNote(5, 70).includes('No exception'));

  const chart = { asc: 5, planets: [{ key: 'Mo', lon: 65 }, { key: 'Ve', lon: 185 }, { key: 'Ma', lon: 190 }] };
  const mars = manglik(chart).map(r => r.house + (r.manglik ? 'Y' : 'N')).join(' ');
  check('manglik: Mars in 7th from lagna, 5th from Moon, 1st from Venus', mars === '7Y 5N 1Y', mars);
}

// 17. Saved people: validation, backup round trip and merge.
{
  const a = { name: 'Test A', date: '1947-08-15', time: '00:00', sec: 0, label: 'Delhi, India', lat: 28.6667, lon: 77.2167, tz: 'Asia/Kolkata' };
  const other = { ...a, time: '01:00' };
  const fails = p => { try { checkPerson(p); return false; } catch { return true; } };
  check('people: backup round trip', JSON.stringify(parseBackup(toBackup([a]))) === JSON.stringify([a]));
  check('people: bad entries are refused', [{ ...a, name: ' ' }, { ...a, date: '1947-02-30' }, { ...a, time: '24:00' },
    { ...a, lat: 91 }, { ...a, lon: null }, { ...a, tz: 'Nowhere/X' }, { ...a, sec: 60 }, null].every(fails));
  const m = mergePeople([a], [a, other]);
  check('people: merge keeps both and skips copies', m.added === 1 && m.skipped === 1
    && m.people.map(p => p.name).join() === 'Test A,Test A (2)' && m.people[0].time === '00:00');
  check('people: importing the same file again adds no one', mergePeople(m.people, [a, other]).added === 0);
}

swe.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
