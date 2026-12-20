import { loadRegistry } from '../personas/registry.mjs';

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
    <p role="status" style="overflow-wrap:anywhere"></p>`;
  section.querySelector('h2').after(panel);
  const select = panel.querySelector('select');
  const [copy, refresh] = panel.querySelectorAll('button');
  const message = panel.querySelector('p');
  const fields = {id:'personaId',name:'personaName',title:'personaTitle',
    voice:'personaVoice',description:'personaBio',accent:'personaColor'};
  let registry, preview, generation = 0;

  async function show(reload) {
    const current = ++generation;
    preview = null;
    copy.disabled = true;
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
      copy.disabled = false;
    } catch {
      if (generation === current) message.textContent = 'Preview unavailable. Refresh to retry. Editor unchanged.';
    }
  }

  select.onchange = () => show(false);
  refresh.onclick = () => show(true);
  copy.onclick = () => {
    if (!preview || !confirm('Replace the editor contents with this preview? Unsaved edits will be lost.')) return;
    for (const [key,id] of Object.entries(fields)) document.getElementById(id).value = preview[key];
    document.getElementById('personaStatus').textContent = 'Copied to editor. Active Oracle unchanged.';
  };
  show(true);
}
