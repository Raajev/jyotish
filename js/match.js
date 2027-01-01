import { initEphemeris, setAyanamsa, computeChart } from './ephemeris.js';
import { SIGNS, NAKSHATRAS, rasiOf, nakshatraOf, padaOf, fmtDegree, nearestPadaBoundary } from './jyotish.js';
import { birthFieldsHtml, bindBirthFields, fillTimezones } from './birth-form.js';
import { matchKundli, manglik } from './matching.js';
import { bindPeoplePicker, bindPeopleBackup } from './people-ui.js';

const $ = id => document.getElementById(id);
const ephemerisReady = initEphemeris();
const forms = {};
for (const who of ['bride', 'groom']) {
  $(who + '-fields').innerHTML = birthFieldsHtml(who);
  forms[who] = bindBirthFields(who);
  bindPeoplePicker($(who + '-people'), forms[who]);
}
bindPeopleBackup($('people-backup'));
fillTimezones();

const NAMES = { bride: 'Bride', groom: 'Groom' };

$('match-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const status = $('status');
  status.className = 'status';
  status.textContent = 'Calculating...';
  $('btn-match').disabled = true;
  try {
    await ephemerisReady;
    setAyanamsa($('ayanamsa').value);
    const moon = {}, mars = {};
    for (const who of ['bride', 'groom']) {
      let birth;
      try {
        birth = forms[who].read();
      } catch (err) {
        throw new Error(`${NAMES[who]}: ${err.message}`);
      }
      const chart = computeChart(birth.utc, birth.lat, birth.lon);
      moon[who] = chart.planets.find(p => p.key === 'Mo').lon;
      mars[who] = manglik(chart);
    }
    render(moon, mars);
    status.textContent = '';
  } catch (err) {
    status.textContent = err.message;
    status.className = 'status error';
  } finally {
    $('btn-match').disabled = false;
  }
});

$('ayanamsa').addEventListener('change', () => {
  if (!$('results').hidden) $('match-form').requestSubmit();
});

function render(moon, mars) {
  const result = matchKundli(moon.bride, moon.groom);
  $('score').textContent = `${result.total} / ${result.max}`;

  $('moons').innerHTML = ['bride', 'groom'].map(who => {
    const lon = moon[who];
    return `<span>${NAMES[who]}'s Moon: <b>${SIGNS[rasiOf(lon)]} ${fmtDegree(lon)}, `
      + `${NAKSHATRAS[nakshatraOf(lon)]} pada ${padaOf(lon)}</b></span>`;
  }).join('');

  $('koota-table').querySelector('tbody').innerHTML = result.kootas.map(k =>
    `<tr><td>${k.name}</td><td>${k.bride}</td><td>${k.groom}</td><td>${k.points} / ${k.max}</td></tr>`).join('');

  $('manglik-table').querySelector('tbody').innerHTML = mars.bride.map((row, i) => {
    const cell = r => `<td>${r.manglik ? '<b>Yes</b>' : 'No'} (house ${r.house})</td>`;
    return `<tr><td>${row.from}</td>${cell(row)}${cell(mars.groom[i])}</tr>`;
  }).join('');

  const notes = [...result.notes];
  for (const who of ['bride', 'groom']) {
    const { arcsec, otherLon } = nearestPadaBoundary(moon[who]);
    const changes = nakshatraOf(otherLon) !== nakshatraOf(moon[who]) || rasiOf(otherLon) !== rasiOf(moon[who]);
    if (arcsec <= 90 && changes) {
      const other = matchKundli(who === 'bride' ? otherLon : moon.bride, who === 'groom' ? otherLon : moon.groom);
      notes.push(`${NAMES[who]}'s Moon is ${Math.round(arcsec)}" from ${NAKSHATRAS[nakshatraOf(otherLon)]} in `
        + `${SIGNS[rasiOf(otherLon)]}. On that side the total would be ${other.total} / ${other.max}.`);
    }
  }
  $('match-notes').hidden = notes.length === 0;
  const list = $('match-notes').querySelector('ul');
  list.textContent = '';
  for (const n of notes) {
    const li = document.createElement('li');
    li.textContent = n;
    list.appendChild(li);
  }

  $('results').hidden = false;
  $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
