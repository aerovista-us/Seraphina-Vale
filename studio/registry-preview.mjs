import { loadRegistry, validatePersona } from '../personas/registry.mjs';

const editor = document.getElementById('personaId')?.closest('section');
if (editor) setup(editor);

function setup(section) {
  const panel = document.createElement('div');
  panel.innerHTML = `
    <label>Registered persona <select disabled></select></label>
    <div class="actions">
      <button type="button" disabled>Copy preview to editor</button>
      <button type="button">Refresh registry</button>
    </div>
    <small>One draft per registered persona on this browser. Drafts are unencrypted. Save before switching or reloading.</small>
    <div class="actions">
      <button type="button" disabled>Save local draft</button>
      <button type="button" disabled>Restore local draft</button>
      <button type="button" disabled>Delete local draft</button>
    </div>
    <p role="status" style="overflow-wrap:anywhere"></p>`;
  section.querySelector('h2').after(panel);
  const select = panel.querySelector('select');
  const [copy, refresh, save, restore, discard] = panel.querySelectorAll('button');
  const message = panel.querySelector('p');
  const fields = {id:'personaId',name:'personaName',title:'personaTitle',
    voice:'personaVoice',description:'personaBio',accent:'personaColor'};
  let registry, preview, generation = 0;

  async function show(reload) {
    const current = ++generation;
    preview = null;
    copy.disabled = save.disabled = restore.disabled = discard.disabled = true;
    message.textContent = 'Loading preview…';
    try {
      if (reload) {
        select.disabled = true;
        const next = await loadRegistry();
        if (generation !== current) return;
        registry = next;
        const previous = select.value;
        const entries = registry.list();
        select.replaceChildren(...entries.map(({id}) => new Option(id, id)));
        select.value = entries.some(e => e.id === previous) ? previous : registry.defaultPersona;
        select.disabled = false;
      }
      const person = await registry.load(select.value);
      if (generation !== current) return;
      preview = person;
      message.textContent = [person.name, person.title, person.voice, person.description].filter(Boolean).join(' • ');
      copy.disabled = save.disabled = restore.disabled = discard.disabled = false;
    } catch {
      if (generation === current) message.textContent = 'Preview unavailable. Refresh to retry. Editor unchanged.';
    }
  }

  select.onchange = () => show(false);
  refresh.onclick = () => show(true);
  const status = document.getElementById('personaStatus');
  function apply(person) {
    if (!confirm('Replace the editor contents with ' + person.id + '? Unsaved edits will be lost.')) return;
    for (const [key,id] of Object.entries(fields)) document.getElementById(id).value = person[key];
    status.textContent = 'Copied to editor. Active Oracle unchanged.';
  }
  copy.onclick = () => { if (preview) apply(preview); };

  function draftAction(action) {
    if (!preview || preview.id !== select.value) return;
    const id = preview.id;
    const key = 'violet-studio-draft-v1:' + id;
    try {
      const raw = localStorage.getItem(key);
      if (action === 'save') {
        const values = Object.fromEntries(Object.entries(fields).map(([k,field]) =>
          [k, document.getElementById(field).value]));
        if (values.id !== id) {
          status.textContent = 'Select the registered persona matching the editor ID before saving.';
          return;
        }
        const draft = validatePersona({schema:'aerovista.persona.v1', ...values});
        if (raw !== null && !confirm('Replace the saved draft for ' + id + '?')) return;
        localStorage.setItem(key, JSON.stringify(draft));
        status.textContent = 'Saved local draft for ' + id + '.';
      } else if (raw === null) {
        status.textContent = 'No saved draft for ' + id + '.';
      } else if (action === 'restore') {
        const draft = validatePersona(JSON.parse(raw));
        if (draft.id !== id) throw Error('Draft ID mismatch');
        apply(draft);
      } else if (action === 'delete' && confirm('Delete the local draft for ' + id + '?')) {
        localStorage.removeItem(key);
        status.textContent = 'Deleted local draft for ' + id + '. Editor unchanged.';
      }
    } catch {
      status.textContent = 'Draft operation failed. Check the metadata and browser storage. Editor unchanged.';
    }
  }
  save.onclick = () => draftAction('save');
  restore.onclick = () => draftAction('restore');
  discard.onclick = () => draftAction('delete');
  show(true);
}
