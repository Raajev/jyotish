// Saved-people controls: a picker for each birth form, and one backup box per page.
import { loadPeople, storePeople, checkPerson, toBackup, parseBackup, mergePeople } from './people.js';

const CHANGED = 'people-changed';
const announce = () => document.dispatchEvent(new Event(CHANGED));

// form is what bindBirthFields() returns.
export function bindPeoplePicker(container, form) {
  container.innerHTML = `
    <label>Saved people
      <select class="people-pick"></select>
    </label>
    <div class="people-row">
      <label>Name
        <input type="text" class="people-name" maxlength="80" placeholder="Needed only to save">
      </label>
      <button type="button" class="people-save">Save</button>
      <button type="button" class="people-delete" disabled>Delete</button>
    </div>
    <p class="people-msg status" role="status"></p>`;
  const $ = cls => container.querySelector('.people-' + cls);
  const say = (text, isError = false) => {
    $('msg').textContent = text;
    $('msg').classList.toggle('error', isError);
  };
  const attempt = fn => { try { fn(); } catch (err) { say(err.message, true); } };

  function refresh(selected = $('pick').value) {
    const people = loadPeople();
    $('pick').textContent = '';
    $('pick').add(new Option(people.length ? 'Choose a person' : 'No one saved yet', ''));
    for (const p of people) $('pick').add(new Option(`${p.name} (${p.date})`, p.name));
    $('pick').value = people.some(p => p.name === selected) ? selected : '';
    $('delete').disabled = !$('pick').value;
  }

  $('pick').addEventListener('change', () => attempt(() => {
    say('');
    const person = loadPeople().find(p => p.name === $('pick').value);
    $('delete').disabled = !person;
    if (!person) return;
    $('name').value = person.name;
    form.fill(person);
  }));

  $('save').addEventListener('click', () => attempt(() => {
    const person = checkPerson({ ...form.details(), name: $('name').value });
    const others = loadPeople();
    const at = others.findIndex(p => p.name === person.name);
    if (at >= 0) {
      if (!confirm(`Replace the saved details of ${person.name}?`)) return;
      others.splice(at, 1);
    }
    storePeople([...others, person]);
    announce();
    refresh(person.name);
    say(`Saved ${person.name} in this browser.`);
  }));

  $('delete').addEventListener('click', () => attempt(() => {
    const name = $('pick').value;
    if (!name || !confirm(`Delete ${name} from the saved people?`)) return;
    storePeople(loadPeople().filter(p => p.name !== name));
    announce();
    say(`Deleted ${name}.`);
  }));

  document.addEventListener(CHANGED, () => attempt(() => refresh()));
  window.addEventListener('storage', () => attempt(() => refresh())); // changed in another tab
  attempt(() => refresh());
}

export function bindPeopleBackup(container) {
  container.innerHTML = `
    <summary>Back up or move saved people</summary>
    <p class="hint">Saved people stay in this browser and are not uploaded. Clearing browser data removes them, so keep an exported file. The file holds birth details: store it somewhere private.</p>
    <div class="people-row">
      <button type="button" class="people-export">Export file</button>
      <button type="button" class="people-import">Import file</button>
      <input type="file" class="people-file" accept=".json,application/json" hidden>
    </div>
    <p class="people-msg status" role="status"></p>`;
  const $ = cls => container.querySelector('.people-' + cls);
  const say = (text, isError = false) => {
    $('msg').textContent = text;
    $('msg').classList.toggle('error', isError);
  };

  $('export').addEventListener('click', () => {
    try {
      const people = loadPeople();
      if (!people.length) { say('There is no one to export yet.'); return; }
      const url = URL.createObjectURL(new Blob([toBackup(people)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `jyotish-people-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      say(`Exported ${people.length}.`);
    } catch (err) { say(err.message, true); }
  });

  $('import').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    $('file').value = ''; // so the same file can be chosen again
    if (!file) return;
    try {
      const { people, added, skipped } = mergePeople(loadPeople(), parseBackup(await file.text()));
      storePeople(people);
      announce();
      say(`Added ${added}, skipped ${skipped} already saved.`);
    } catch (err) { say(err.message, true); }
  });
}
