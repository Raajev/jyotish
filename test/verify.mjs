// Node verification of ephemeris + jyotish math. Run: node test/verify.mjs
import SwissEph from '../vendor/src/swisseph.js';
import {
  SIGNS, NAKSHATRAS, rasiOf, nakshatraOf, padaOf, navamsaRasiOf, vimshottari, panchanga,
  avakahada,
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

swe.close();
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
