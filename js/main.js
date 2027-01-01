import {
  initEphemeris, setAyanamsa, AYANAMSA_NAMES, computeChart, sunriseAfter, saturnSignSpans,
} from './ephemeris.js';
import {
  SIGNS, NAKSHATRAS, rasiOf, nakshatraOf, padaOf, navamsaRasiOf,
  fmtDegree, nearestPadaBoundary, vimshottari, dashaBalance, panchanga, avakahada, payaOf,
  pratyantardashas, sadeSati, vargaRasiOf, VARGAS, signLordOf, nakshatraLordOf, houseOf, dignityOf, isCombust,
} from './jyotish.js';
import { renderNorthIndian } from './chart.js';
import { localToUtc } from './geocode.js';
import { bindBirthFields, fillTimezones } from './birth-form.js';
import { bindPeoplePicker, bindPeopleBackup } from './people-ui.js';

const $ = id => document.getElementById(id);
let lastDasha = null; // {moonLon, birth} of the chart on screen
let lastBodies = null; // lagna and planets of the chart on screen
let ephemerisReady = initEphemeris(); // start loading WASM immediately

const birthForm = bindBirthFields('in');
bindPeoplePicker($('in-people'), birthForm);
bindPeopleBackup($('people-backup'));
fillTimezones();

for (const { n, name } of VARGAS) {
  const opt = document.createElement('option');
  opt.value = n;
  opt.textContent = `D${n} ${name}`;
  opt.selected = n === 10;
  $('varga-select').appendChild(opt);
}
$('varga-select').addEventListener('change', renderVarga);

// ---------- Calculate ----------

$('birth-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const status = $('status');
  status.className = 'status';
  status.textContent = 'Calculating...';
  $('btn-calc').disabled = true;

  try {
    const birth = birthForm.read();
    const { y, m, d, lat, lon, tz, utc } = birth;
    await ephemerisReady;
    setAyanamsa($('ayanamsa').value);
    const chart = computeChart(utc, lat, lon);
    const nextMinute = computeChart(new Date(utc.getTime() + 60000), lat, lon);
    const sunrise = sunriseAfter(localToUtc(y, m, d, 0, 0, tz), lat, lon);
    render(chart, { ...birth, sunrise, beforeSunrise: sunrise !== null && utc < sunrise });
    renderBoundaryNotes(chart, nextMinute);
    renderTransits(chart, birth);
    renderSadeSati(chart, birth);
    status.textContent = '';
  } catch (err) {
    status.textContent = err.message;
    status.className = 'status error';
  } finally {
    $('btn-calc').disabled = false;
  }
});

$('dasha-mode').addEventListener('change', renderDasha);
$('ayanamsa').addEventListener('change', () => {
  if (!$('results').hidden) $('birth-form').requestSubmit();
});

// ---------- Render ----------

// Other software can differ by about this much, enough to change a pada.
const BOUNDARY_ARCSEC = 90;
// The Lagna moves fast, so it is judged by birth-time error instead.
const LAGNA_SECONDS = 60;

function renderBoundaryNotes(chart, nextMinute) {
  const box = $('boundary-notes');
  const list = box.querySelector('ul');
  list.textContent = '';
  const bodies = [{ key: 'La', name: 'Lagna', lon: chart.asc }, ...chart.planets];
  const later = { La: nextMinute.asc };
  for (const p of nextMinute.planets) later[p.key] = p.lon;

  for (const b of bodies) {
    const { arcsec, past, otherLon } = nearestPadaBoundary(b.lon);
    const timed = b.key === 'La' || b.key === 'Mo';
    // Arcseconds moved per second of birth time.
    const rate = ((later[b.key] - b.lon + 360) % 360) * 60;
    const secs = arcsec / rate;
    if (b.key === 'La' ? secs > LAGNA_SECONDS : arcsec > BOUNDARY_ARCSEC) continue;

    const place = lon => `${NAKSHATRAS[nakshatraOf(lon)]} pada ${padaOf(lon)}`;
    let text = `${b.name} is ${fmtGap(arcsec)} ${past ? 'past the start' : 'before the end'} of ${place(b.lon)}. `;
    text += timed
      ? `A birth time about ${Math.max(1, Math.round(secs))} s ${past ? 'earlier' : 'later'} would give `
      : 'Other software may show ';
    text += `${place(otherLon)}, navamsa ${SIGNS[navamsaRasiOf(otherLon)]} instead of ${SIGNS[navamsaRasiOf(b.lon)]}`;
    if (rasiOf(otherLon) !== rasiOf(b.lon)) {
      text += `, and sign ${SIGNS[rasiOf(otherLon)]} instead of ${SIGNS[rasiOf(b.lon)]}`;
    }
    text += '.';
    if (b.key === 'Mo' && nakshatraOf(otherLon) !== nakshatraOf(b.lon)) {
      text += ' The birth mahadasha would change too.';
    }
    const li = document.createElement('li');
    li.textContent = text;
    list.appendChild(li);
  }
  box.hidden = list.children.length === 0;
}

function fmtGap(arcsec) {
  const s = Math.round(arcsec);
  return s < 60 ? `${s}"` : `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`;
}

function render(chart, birth) {
  const { planets, asc, ayanamsa } = chart;
  const bodies = [{ key: 'La', name: 'Lagna', lon: asc, retro: false }, ...planets];

  // Panchanga strip
  const sun = planets.find(p => p.key === 'Su');
  const moon = planets.find(p => p.key === 'Mo');
  // The Vedic day runs from sunrise to sunrise.
  const wallDate = new Date(birth.y, birth.m - 1, birth.d - (birth.beforeSunrise ? 1 : 0));
  const sunriseText = birth.sunrise
    ? birth.sunrise.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: birth.tz })
    : 'none this day';
  const pan = panchanga(sun.lon, moon.lon, wallDate);
  $('panchanga').innerHTML = [
    ['Vara', pan.vara + (birth.beforeSunrise ? ' (before sunrise)' : '')],
    ['Sunrise', sunriseText],
    ['Tithi', pan.tithi],
    ['Nakshatra', NAKSHATRAS[nakshatraOf(moon.lon)]],
    ['Yoga', pan.yoga],
    ['Karana', pan.karana],
    ['Ayanamsa', `${fmtDegree(ayanamsa)} (${AYANAMSA_NAMES[$('ayanamsa').value]})`],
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
    ['Paya', payaOf(moon.lon, asc)],
  ].map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join('');

  // Charts
  lastBodies = bodies;
  drawChart($('chart-d1'), 1);
  drawChart($('chart-d9'), 9);
  renderVarga();

  // Planet table
  const tbody = $('planet-table').querySelector('tbody');
  tbody.textContent = '';
  for (const b of bodies) {
    const tr = document.createElement('tr');
    const flags = (isShownRetro(b) ? ' (R)' : '')
      + (isCombust(b.name, b.lon, sun.lon, b.retro) ? ' (C)' : '');
    tr.innerHTML =
      `<td>${b.name}${flags}</td>` +
      `<td>${SIGNS[rasiOf(b.lon)]}</td>` +
      `<td>${fmtDegree(b.lon)}</td>` +
      `<td>${houseOf(b.lon, asc)}</td>` +
      `<td>${NAKSHATRAS[nakshatraOf(b.lon)]}</td>` +
      `<td>${padaOf(b.lon)}</td>` +
      `<td>${SIGNS[navamsaRasiOf(b.lon)]}</td>` +
      `<td>${signLordOf(b.lon)}</td>` +
      `<td>${nakshatraLordOf(b.lon)}</td>` +
      `<td>${dignityOf(b.name, b.lon) || '-'}</td>`;
    tbody.appendChild(tr);
  }

  // Vimshottari dasha. Birth wall-clock time is held in UTC fields so that
  // dates are those of the birth place, whatever the viewer's timezone.
  lastDasha = {
    moonLon: moon.lon,
    birth: new Date(Date.UTC(birth.y, birth.m - 1, birth.d, birth.hh, birth.mm, birth.ss)),
  };
  renderDasha();

  $('results').hidden = false;
  $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function isShownRetro(b) { return b.retro && b.key !== 'Ra' && b.key !== 'Ke'; }

function drawChart(container, n) {
  const occupants = Array.from({ length: 12 }, () => []);
  for (const b of lastBodies) occupants[vargaRasiOf(b.lon, n)].push(b.key + (isShownRetro(b) ? '(R)' : ''));
  renderNorthIndian(container, vargaRasiOf(lastBodies[0].lon, n), occupants);
}

function renderVarga() {
  if (lastBodies) drawChart($('chart-varga'), Number($('varga-select').value));
}

function renderTransits(chart, birth) {
  const now = new Date();
  const moon = chart.planets.find(p => p.key === 'Mo');
  const { planets } = computeChart(now, birth.lat, birth.lon);
  $('transit-time').textContent = 'Positions at ' + now.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: birth.tz,
  }) + ` (${birth.tz}). The last two columns are houses counted from the birth lagna and Moon.`;
  $('transit-table').querySelector('tbody').innerHTML = planets.map(p =>
    `<tr><td>${p.name}${isShownRetro(p) ? ' (R)' : ''}</td><td>${SIGNS[rasiOf(p.lon)]}</td>`
    + `<td>${fmtDegree(p.lon)}</td><td>${NAKSHATRAS[nakshatraOf(p.lon)]}</td>`
    + `<td>${houseOf(p.lon, chart.asc)}</td><td>${houseOf(p.lon, moon.lon)}</td></tr>`).join('');
}

function renderSadeSati(chart, birth) {
  const YEAR = 365.25 * 86400000;
  const born = birth.utc.getTime();
  const now = Date.now();
  const moonRasi = rasiOf(chart.planets.find(p => p.key === 'Mo').lon);
  const fmt = dt => dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: birth.tz });
  // Scan wider than shown, so that periods at either end are complete.
  const spans = saturnSignSpans(new Date(born - 9 * YEAR), new Date(born + 109 * YEAR));
  const periods = sadeSati(spans, moonRasi).filter(p => p.end > born && p.start < born + 100 * YEAR);

  const current = periods.find(p => now >= p.start && now < p.end);
  const next = periods.find(p => p.start > now);
  let text = next ? `No, next starts ${fmt(next.start)}` : 'No';
  if (current) {
    const phase = current.phases.find(p => now >= p.start && now < p.end);
    text = `Yes, ${phase ? phase.name + ', ' : ''}period ends ${fmt(current.end)}`;
  }
  $('sade-sati-now').innerHTML = `<span>Running now: <b>${text}</b></span>`;

  const body = $('sade-sati-table').querySelector('tbody');
  body.textContent = '';
  periods.forEach((p, i) => {
    const tr = periodRow('maha', String(i + 1) + (p.start < born ? ' (running at birth)' : ''), p, fmt, now);
    const rows = p.phases.map(ph => periodRow('antar', `${ph.name}, ${SIGNS[ph.rasi]}`, ph, fmt, now));
    rows.forEach(r => { r.hidden = true; });
    tr.addEventListener('click', () => {
      const open = tr.classList.toggle('open');
      rows.forEach(r => { r.hidden = !open; });
    });
    body.append(tr, ...rows);
  });
}

// One table row for a dated period, marked when it is running now.
function periodRow(cls, label, period, fmt, now) {
  const tr = document.createElement('tr');
  tr.className = cls + (now >= period.start && now < period.end ? ' current' : '');
  tr.innerHTML = `<td>${label}</td><td>${fmt(period.start)}</td><td>${fmt(period.end)}</td>`;
  return tr;
}

function renderDasha() {
  if (!lastDasha) return;
  const mahas = vimshottari(lastDasha.moonLon, lastDasha.birth, $('dasha-mode').value);
  const dashaBody = $('dasha-table').querySelector('tbody');
  dashaBody.textContent = '';
  const now = new Date();
  const fmt = dt => dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const bal = dashaBalance(lastDasha.moonLon);
  const summary = [['Balance at birth', `${bal.lord} ${bal.y}y ${bal.m}m ${bal.d}d`]];
  const md0 = mahas.find(p => now >= p.start && now < p.end);
  const ad0 = md0 && md0.antardashas.find(p => now >= p.start && now < p.end);
  if (ad0 && now >= lastDasha.birth) {
    const pd0 = pratyantardashas(ad0).find(p => now >= p.start && now < p.end) || ad0;
    summary.unshift(['Running now', `${md0.lord} / ${ad0.lord} / ${pd0.lord} until ${fmt(pd0.end)}`],
      ['Antardasha ends', fmt(ad0.end)]);
  }
  $('dasha-summary').innerHTML = summary.map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join('');

  for (const md of mahas) {
    const tr = periodRow('maha', `${md.lord} (${md.years}y)`, md, fmt, now);

    // Each antardasha row is followed by its (hidden) pratyantardasha rows.
    const antars = md.antardashas.map(ad => {
      const row = periodRow('antar', `${md.lord} - ${ad.lord}`, ad, fmt, now);
      const subRows = pratyantardashas(ad).map(pd =>
        periodRow('pratyantar', pd.lord, pd, fmt, now));
      row.hidden = true;
      subRows.forEach(r => { r.hidden = true; });
      row.addEventListener('click', () => {
        const open = row.classList.toggle('open');
        subRows.forEach(r => { r.hidden = !open; });
      });
      return { row, subRows };
    });

    tr.addEventListener('click', () => {
      const open = tr.classList.toggle('open');
      for (const { row, subRows } of antars) {
        row.hidden = !open;
        row.classList.remove('open');
        subRows.forEach(r => { r.hidden = true; });
      }
    });

    dashaBody.appendChild(tr);
    for (const { row, subRows } of antars) dashaBody.append(row, ...subRows);
  }
}
