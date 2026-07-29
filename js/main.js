import { initEphemeris, computeChart, GRAHAS } from './ephemeris.js';
import {
  SIGNS, NAKSHATRAS, rasiOf, nakshatraOf, padaOf, navamsaRasiOf,
  fmtDegree, vimshottari, panchanga, avakahada,
} from './jyotish.js';
import { renderNorthIndian } from './chart.js';
import { searchPlace, localToUtc, isValidTimezone } from './geocode.js';

const $ = id => document.getElementById(id);
let chosenPlace = null; // {label, lat, lon, tz}
let ephemerisReady = initEphemeris(); // start loading WASM immediately

// Show the date order this browser's locale uses in the native date field.
{
  const parts = new Intl.DateTimeFormat(undefined, {
    day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(new Date(2000, 0, 2));
  const order = parts
    .filter(p => ['day', 'month', 'year'].includes(p.type))
    .map(p => ({ day: 'dd', month: 'mm', year: 'yyyy' }[p.type]))
    .join('-');
  $('date-format-hint').textContent = '(' + order + ')';
}

// Populate timezone datalist for manual entry.
if (typeof Intl.supportedValuesOf === 'function') {
  const dl = $('tz-list');
  for (const tz of Intl.supportedValuesOf('timeZone')) {
    const opt = document.createElement('option');
    opt.value = tz;
    dl.appendChild(opt);
  }
}

// ---------- Place search ----------

let searchTimer = null;
$('in-place').addEventListener('input', () => {
  clearTimeout(searchTimer);
  const q = $('in-place').value.trim();
  if (q.length < 2) { $('place-results').hidden = true; return; }
  searchTimer = setTimeout(async () => {
    try {
      const results = await searchPlace(q);
      const box = $('place-results');
      box.textContent = '';
      for (const r of results) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = r.label;
        b.addEventListener('click', () => {
          chosenPlace = r;
          $('in-place').value = r.label;
          $('place-chosen').textContent =
            `${r.label}  (${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}, ${r.tz})`;
          box.hidden = true;
        });
        box.appendChild(b);
      }
      box.hidden = results.length === 0;
    } catch {
      $('place-results').hidden = true;
    }
  }, 350);
});

// ---------- Calculate ----------

$('birth-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const status = $('status');
  status.className = 'status';
  status.textContent = 'Calculating...';
  $('btn-calc').disabled = true;

  try {
    const [y, m, d] = $('in-date').value.split('-').map(Number);
    const [hh, mm] = $('in-time').value.split(':').map(Number);

    // Manual coordinates override the searched place.
    let lat = parseFloat($('in-lat').value);
    let lon = parseFloat($('in-lon').value);
    let tz = $('in-tz').value.trim();
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      if (!chosenPlace) throw new Error('Pick a place from the search results or enter coordinates manually.');
      ({ lat, lon, tz } = chosenPlace);
    }
    if (!tz) throw new Error('Timezone is required with manual coordinates (e.g. Asia/Kolkata).');
    if (!isValidTimezone(tz)) throw new Error('Unknown timezone: ' + tz);

    await ephemerisReady;
    const utc = localToUtc(y, m, d, hh, mm, tz);
    const chart = computeChart(utc, lat, lon);
    render(chart, { y, m, d, hh, mm, tz });
    status.textContent = '';
  } catch (err) {
    status.textContent = err.message;
    status.className = 'status error';
  } finally {
    $('btn-calc').disabled = false;
  }
});

// ---------- Render ----------

function render(chart, birth) {
  const { planets, asc, ayanamsa } = chart;
  const ascRasi = rasiOf(asc);
  const bodies = [{ key: 'La', name: 'Lagna', lon: asc, retro: false }, ...planets];

  // Panchanga strip
  const sun = planets.find(p => p.key === 'Su');
  const moon = planets.find(p => p.key === 'Mo');
  const wallDate = new Date(birth.y, birth.m - 1, birth.d);
  const pan = panchanga(sun.lon, moon.lon, wallDate);
  $('panchanga').innerHTML = [
    ['Vara', pan.vara],
    ['Tithi', pan.tithi],
    ['Nakshatra', NAKSHATRAS[nakshatraOf(moon.lon)]],
    ['Yoga', pan.yoga],
    ['Karana', pan.karana],
    ['Ayanamsa', fmtDegree(ayanamsa) + ' (Lahiri)'],
  ].map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join('');

  // Avakahada strip (Moon-derived attributes)
  const av = avakahada(moon.lon);
  $('avakahada').innerHTML = [
    ['Varna', av.varna],
    ['Vashya', av.vashya],
    ['Yoni', av.yoni],
    ['Gana', av.gana],
    ['Nadi', av.nadi],
    ['Tatva', av.tatva],
  ].map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join('');

  // Charts
  const d1 = Array.from({ length: 12 }, () => []);
  const d9 = Array.from({ length: 12 }, () => []);
  for (const b of bodies) {
    const label = b.key + (b.retro && b.key !== 'Ra' && b.key !== 'Ke' ? '(R)' : '');
    d1[rasiOf(b.lon)].push(label);
    d9[navamsaRasiOf(b.lon)].push(label);
  }
  renderNorthIndian($('chart-d1'), ascRasi, d1);
  renderNorthIndian($('chart-d9'), navamsaRasiOf(asc), d9);

  // Planet table
  const tbody = $('planet-table').querySelector('tbody');
  tbody.textContent = '';
  for (const b of bodies) {
    const tr = document.createElement('tr');
    tr.innerHTML =
      `<td>${b.name}${b.retro && b.key !== 'Ra' && b.key !== 'Ke' ? ' (R)' : ''}</td>` +
      `<td>${SIGNS[rasiOf(b.lon)]}</td>` +
      `<td>${fmtDegree(b.lon)}</td>` +
      `<td>${NAKSHATRAS[nakshatraOf(b.lon)]}</td>` +
      `<td>${padaOf(b.lon)}</td>` +
      `<td>${SIGNS[navamsaRasiOf(b.lon)]}</td>`;
    tbody.appendChild(tr);
  }

  // Vimshottari dasha
  const birthInstant = localToUtc(birth.y, birth.m, birth.d, birth.hh, birth.mm, birth.tz);
  const mahas = vimshottari(moon.lon, birthInstant);
  const dashaBody = $('dasha-table').querySelector('tbody');
  dashaBody.textContent = '';
  const now = new Date();
  const fmt = dt => dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  for (const md of mahas) {
    const tr = document.createElement('tr');
    tr.className = 'maha';
    if (now >= md.start && now < md.end) tr.classList.add('current');
    tr.innerHTML = `<td>${md.lord} (${md.years}y)</td><td>${fmt(md.start)}</td><td>${fmt(md.end)}</td>`;

    const antarRows = md.antardashas.map(ad => {
      const atr = document.createElement('tr');
      atr.className = 'antar';
      atr.hidden = true;
      if (now >= ad.start && now < ad.end) atr.classList.add('current');
      atr.innerHTML = `<td>${md.lord} - ${ad.lord}</td><td>${fmt(ad.start)}</td><td>${fmt(ad.end)}</td>`;
      return atr;
    });

    tr.addEventListener('click', () => {
      const open = tr.classList.toggle('open');
      antarRows.forEach(r => { r.hidden = !open; });
    });

    dashaBody.appendChild(tr);
    antarRows.forEach(r => dashaBody.appendChild(r));
  }

  $('results').hidden = false;
  $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
