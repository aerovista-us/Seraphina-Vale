import { voicePanel } from './voice-panel.mjs';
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
  const voice = voicePanel(panel);
  const knowledge = knowledgePanel(panel);
  let registry, preview, generation = 0;

  async function show(reload) {
    const current = ++generation;
    preview = null;
    voice.reset('Loading voice profile…');
    knowledge.reset('Loading knowledge…');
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
      if (generation === current) {
        voice.reset('Select an available persona to preview its voice.');
        knowledge.reset('Select an available persona to view its library.');
        message.textContent = 'Preview unavailable. Refresh to retry. Editor unchanged.';
      }
      return;
    }
    registry.loadVoice(preview.id).then(profile => {
      if (generation === current) voice.show(profile);
    }).catch(() => {
      if (generation === current) voice.reset('Voice profile unavailable. Refresh registry to retry.');
    });
    try {
      const library = await registry.loadKnowledge(preview.id);
      if (generation === current) knowledge.show(library);
    } catch {
      if (generation === current) knowledge.reset('Knowledge unavailable. Refresh registry to retry.');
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

function knowledgePanel(panel) {
  const box = document.createElement('details');
  box.style.cssText = 'margin:1em 0;overflow-wrap:anywhere';
  box.innerHTML = `
    <summary style="cursor:pointer;color:#d6b77b">Knowledge library</summary>
    <p>Read-only notes for the registered persona. These stay separate from editor drafts and JSON exports.</p>
    <label>Search knowledge <input type="search" maxlength="120" autocomplete="off"></label>
    <label>Knowledge category <select>
      <option value="">All categories</option>
      <option value="lore">Lore</option>
      <option value="behavior">Behavior</option>
      <option value="reference">Reference</option>
    </select></label>
    <p role="status"></p><div></div>`;
  panel.append(box);
  const search = box.querySelector('input');
  const category = box.querySelector('select');
  const status = box.querySelector('[role=status]');
  const results = box.querySelector('div');
  let library;

  function reset(message) {
    library = null;
    results.replaceChildren();
    search.value = category.value = '';
    search.disabled = category.disabled = true;
    status.textContent = message;
  }
  function render() {
    if (!library) return;
    const query = search.value.trim().toLowerCase();
    const matches = library.entries.filter(item =>
      (!category.value || item.kind === category.value) &&
      [item.title, item.text, item.source].some(s => s.toLowerCase().includes(query)));
    status.textContent = library.personaId + ' · Revision ' + library.revision +
      ' · ' + matches.length + ' of ' + library.entries.length + ' entries';
    results.replaceChildren();
    for (const item of matches) {
      const article = document.createElement('article');
      const title = document.createElement('h3');
      const body = document.createElement('p');
      const source = document.createElement('small');
      title.textContent = item.title;
      body.textContent = item.text;
      source.textContent = item.kind + ' · ' + item.source;
      article.append(title, body, source);
      results.append(article);
    }
  }
  search.oninput = category.onchange = render;
  return {
    reset,
    show(data) {
      library = data;
      search.disabled = category.disabled = false;
      render();
    }
  };
}
