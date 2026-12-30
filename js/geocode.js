// Place lookup via Open-Meteo geocoding (free, no key) and
// local-time -> UTC conversion using the browser's IANA tz database.

export async function searchPlace(query) {
  const url = 'https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name='
    + encodeURIComponent(query);
  const res = await fetch(url);
  if (!res.ok) throw new Error('Geocoding request failed (' + res.status + ')');
  const data = await res.json();
  return (data.results || []).map(r => ({
    label: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
    tz: r.timezone,
  }));
}

// Minutes that `tz` is ahead of UTC at the instant `utcDate`.
function tzOffsetMinutes(tz, utcDate) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const p = Object.fromEntries(dtf.formatToParts(utcDate).map(x => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, p.month - 1, +p.day, p.hour % 24, +p.minute, +p.second);
  return (asUtc - utcDate.getTime()) / 60000;
}

// Convert a wall-clock birth time in `tz` to a UTC instant.
export function localToUtc(y, m, d, hh, mm, tz, ss = 0) {
  const wall = Date.UTC(y, m - 1, d, hh, mm, ss);
  let ts = wall;
  // Two passes handle DST transitions.
  for (let i = 0; i < 2; i++) {
    ts = wall - tzOffsetMinutes(tz, new Date(ts)) * 60000;
  }
  return new Date(ts);
}

export function isValidTimezone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
