// Saved people: birth details kept in this browser (localStorage), with a JSON backup file.
// Nothing is uploaded. A person is {name, date, time, sec, label, lat, lon, tz};
// label is the place name, or '' when coordinates were typed by hand.
import { isValidTimezone } from './geocode.js';

const KEY = 'jyotish.people';

// Returns a clean copy, or throws an Error with a user message.
export function checkPerson(p) {
  const name = typeof p?.name === 'string' ? p.name.trim() : '';
  if (!name) throw new Error('Enter a name to save.');
  if (name.length > 80) throw new Error('The name is too long (80 characters at most).');
  const bad = what => new Error(`${name}: ${what} is missing or not valid.`);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? new Date(p.date + 'T00:00:00Z') : null;
  if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== p.date) throw bad('date');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)) throw bad('time');
  const sec = p.sec ?? 0;
  if (!Number.isInteger(sec) || sec < 0 || sec > 59) throw bad('seconds');
  if (!Number.isFinite(p.lat) || Math.abs(p.lat) > 90) throw bad('latitude');
  if (!Number.isFinite(p.lon) || Math.abs(p.lon) > 180) throw bad('longitude');
  if (typeof p.tz !== 'string' || !p.tz || !isValidTimezone(p.tz)) throw bad('timezone');
  const label = typeof p.label === 'string' ? p.label.slice(0, 200) : '';
  return { name, date: p.date, time: p.time, sec, label, lat: p.lat, lon: p.lon, tz: p.tz };
}

export function loadPeople() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw).map(checkPerson);
  } catch {
    // Stop here, so that a later save cannot overwrite a list that may be repairable.
    throw new Error('The saved list in this browser could not be read.');
  }
}

export function storePeople(people) {
  const sorted = [...people].sort((a, b) => a.name.localeCompare(b.name));
  localStorage.setItem(KEY, JSON.stringify(sorted));
}

export function toBackup(people) {
  return JSON.stringify({ app: 'jyotish', version: 1, people }, null, 2);
}

export function parseBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a valid JSON file.'); }
  if (data?.app !== 'jyotish' || data.version !== 1 || !Array.isArray(data.people)) {
    throw new Error('This is not a saved-people file from this app.');
  }
  return data.people.map(checkPerson);
}

// Adds incoming people without replacing anyone: exact copies are skipped, and a
// different person with a name already in use gets a number, such as "Asha (2)".
export function mergePeople(existing, incoming) {
  const people = [...existing];
  const details = p => JSON.stringify({ ...p, name: p.name.replace(/ \(\d+\)$/, '') });
  let added = 0;
  for (const p of incoming) {
    if (people.some(q => details(q) === details(p))) continue;
    let name = p.name;
    for (let n = 2; people.some(q => q.name === name); n++) name = `${p.name} (${n})`;
    people.push({ ...p, name });
    added++;
  }
  return { people, added, skipped: incoming.length - added };
}
