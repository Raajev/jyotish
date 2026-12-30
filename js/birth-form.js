// Birth date, time and place fields, shared by the kundli and matching pages.
// Element ids are `${prefix}-date`, `-time`, `-sec`, `-place`, `-results`, `-chosen`,
// `-lat`, `-lon`, `-tz` and `-hint`.
import { searchPlace, localToUtc, isValidTimezone } from './geocode.js';

export function birthFieldsHtml(prefix) {
  return `
    <div class="field-row">
      <label>Date of birth <span id="${prefix}-hint"></span>
        <input type="date" id="${prefix}-date" required>
      </label>
      <label>Time of birth
        <input type="time" id="${prefix}-time" required step="60">
      </label>
      <label>Seconds (optional)
        <input type="number" id="${prefix}-sec" min="0" max="59" step="1" placeholder="0" inputmode="numeric">
      </label>
    </div>
    <label>Place of birth
      <input type="text" id="${prefix}-place" placeholder="City name, e.g. Jaipur" spellcheck="false">
    </label>
    <div id="${prefix}-results" class="place-results" hidden></div>
    <p id="${prefix}-chosen" class="place-chosen"></p>
    <details>
      <summary>Enter coordinates manually</summary>
      <div class="field-row">
        <label>Latitude
          <input type="number" id="${prefix}-lat" step="any" min="-90" max="90" placeholder="26.9124">
        </label>
        <label>Longitude
          <input type="number" id="${prefix}-lon" step="any" min="-180" max="180" placeholder="75.7873">
        </label>
      </div>
      <label>Timezone (IANA)
        <input type="text" id="${prefix}-tz" placeholder="Asia/Kolkata" list="tz-list">
      </label>
    </details>`;
}

// Fill the page's shared timezone <datalist id="tz-list">.
export function fillTimezones() {
  if (typeof Intl.supportedValuesOf !== 'function') return;
  const dl = document.getElementById('tz-list');
  for (const tz of Intl.supportedValuesOf('timeZone')) {
    const opt = document.createElement('option');
    opt.value = tz;
    dl.appendChild(opt);
  }
}

// Wires up the fields and returns read(), which gives
// {y, m, d, hh, mm, ss, lat, lon, tz, utc} or throws an Error with a user message.
export function bindBirthFields(prefix) {
  const $ = name => document.getElementById(`${prefix}-${name}`);
  let chosen = null; // {label, lat, lon, tz}
  let timer = null;
  let latest = 0;

  // Show the date order this browser's locale uses in the native date field.
  const order = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' })
    .formatToParts(new Date(2000, 0, 2))
    .filter(p => ['day', 'month', 'year'].includes(p.type))
    .map(p => ({ day: 'dd', month: 'mm', year: 'yyyy' }[p.type]))
    .join('-');
  $('hint').textContent = '(' + order + ')';

  $('place').addEventListener('input', () => {
    clearTimeout(timer);
    // Edited text no longer matches the place picked earlier.
    chosen = null;
    $('chosen').textContent = '';
    const id = ++latest;
    const q = $('place').value.trim();
    if (q.length < 2) { $('results').hidden = true; return; }
    timer = setTimeout(async () => {
      try {
        const results = await searchPlace(q);
        if (id !== latest) return; // a newer search has started
        showResults(results);
      } catch {
        $('results').hidden = true;
      }
    }, 350);
  });

  function showResults(results) {
    const box = $('results');
    box.textContent = '';
    for (const r of results) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = r.label;
      b.addEventListener('click', () => {
        chosen = r;
        $('place').value = r.label;
        $('chosen').textContent = `${r.label}  (${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}, ${r.tz})`;
        box.hidden = true;
      });
      box.appendChild(b);
    }
    box.hidden = results.length === 0;
  }

  return function read() {
    const [y, m, d] = $('date').value.split('-').map(Number);
    const [hh, mm] = $('time').value.split(':').map(Number);
    const ss = $('sec').value === '' ? 0 : Number($('sec').value);

    // Manual coordinates override the searched place.
    let lat = parseFloat($('lat').value);
    let lon = parseFloat($('lon').value);
    let tz = $('tz').value.trim();
    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      if (!chosen) throw new Error('Pick a place from the search results or enter coordinates manually.');
      ({ lat, lon, tz } = chosen);
    }
    if (!tz) throw new Error('Timezone is required with manual coordinates (e.g. Asia/Kolkata).');
    if (!isValidTimezone(tz)) throw new Error('Unknown timezone: ' + tz);
    return { y, m, d, hh, mm, ss, lat, lon, tz, utc: localToUtc(y, m, d, hh, mm, tz, ss) };
  };
}
