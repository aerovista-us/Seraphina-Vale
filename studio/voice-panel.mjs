// Only curated sample text is spoken here. Changes never write to the profile.
export function voicePanel(parent) {
  const panel = document.createElement('details');
  panel.style.cssText = 'margin:1em 0;overflow-wrap:anywhere';
  panel.innerHTML = `
    <summary style="cursor:pointer;color:#d6b77b">Voice preview</summary>
    <p>Preview changes last until you switch presets or personas. Your browser may use an online voice.</p>
    <label>Delivery style <select name="mode">
      <option value="reflection">Reflection</option>
      <option value="conversation">Conversation</option>
      <option value="story">Story</option>
    </select></label>
    <label>Browser voice <select name="voice"></select></label>
    <p data-direction></p><blockquote style="margin:1em 0" data-sample></blockquote>
    <label>Speech rate <span></span><input name="rate" type="range" min="0.5" max="1.5" step="0.01"></label>
    <label>Pitch <span></span><input name="pitch" type="range" min="0.5" max="1.5" step="0.01"></label>
    <div class="actions">
      <button type="button">Play sample</button>
      <button type="button">Stop sample</button>
      <button type="button">Reset delivery</button>
    </div>
    <p role="status"></p>`;
  parent.append(panel);
  const [mode, voice] = panel.querySelectorAll('select');
  const sliders = [...panel.querySelectorAll('input')];
  const [play, stop, resetButton] = panel.querySelectorAll('button');
  const status = panel.querySelector('[role=status]');
  const sample = panel.querySelector('[data-sample]');
  const direction = panel.querySelector('[data-direction]');
  let engine, current, profile, timer, voices = [];
  try { engine = window.speechSynthesis; } catch {}
  const supported = !!engine && typeof window.SpeechSynthesisUtterance === 'function' &&
    typeof engine.speak === 'function' && typeof engine.cancel === 'function';

  function finish(message, cancel=false) {
    if (!current) return;
    current = null;
    clearTimeout(timer);
    if (cancel) { try { engine.cancel(); } catch {} }
    play.disabled = !profile || !supported;
    stop.disabled = true;
    status.textContent = message;
  }

  function listVoices() {
    const previous = voice.value;
    voices = [];
    if (profile && supported) {
      try {
        const language = profile.language.split('-')[0];
        voices = engine.getVoices().filter(v => v.lang.toLowerCase().split('-')[0] === language);
      } catch {}
    }
    voice.replaceChildren(new Option('Browser default',''),
      ...voices.map(v => new Option(v.name + ' (' + v.lang + ')', v.voiceURI)));
    if (voices.some(v => v.voiceURI === previous)) voice.value = previous;
    voice.disabled = !voices.length;
  }
  engine?.addEventListener?.('voiceschanged',listVoices);
  const cancel = () => finish('Preview stopped.',true);
  window.addEventListener('pagehide',cancel);
  panel.ontoggle = () => { if (!panel.open) cancel(); };
  voice.onchange = stop.onclick = cancel;
  for (const input of sliders) {
    input.oninput = () => {
      cancel();
      input.previousElementSibling.textContent = Number(input.value).toFixed(2);
    };
  }
  function render() {
    cancel();
    const preset = profile?.delivery[mode.value];
    direction.textContent = preset?.direction ?? '';
    sample.textContent = preset?.sample ?? '';
    for (const input of sliders) {
      input.disabled = !preset;
      input.value = preset?.[input.name] ?? 1;
      input.oninput();
    }
    mode.disabled = resetButton.disabled = !preset;
    play.disabled = !preset || !supported;
    stop.disabled = true;
    if (preset) status.textContent = supported ? 'Ready to preview.' : 'Speech unavailable. Read the sample above.';
  }
  mode.onchange = resetButton.onclick = render;
  play.onclick = () => {
    if (!supported || !profile || current) return;
    try {
      const utterance = new SpeechSynthesisUtterance(sample.textContent);
      utterance.lang = profile.language;
      for (const input of sliders) utterance[input.name] = Number(input.value);
      const selected = voices.find(v => v.voiceURI === voice.value);
      if (selected) {
        utterance.voice = selected;
        utterance.lang = selected.lang;
      }
      current = utterance;
      play.disabled = true;
      stop.disabled = false;
      status.textContent = 'Starting preview…';
      utterance.onstart = () => { if (current === utterance) status.textContent = 'Playing sample…'; };
      utterance.onend = () => { if (current === utterance) finish('Preview complete.'); };
      utterance.onerror = () => { if (current === utterance) finish('Playback failed. Try another voice.'); };
      timer = setTimeout(() => finish('Playback timed out. Try another voice.',true), 60000);
      engine.speak(utterance);
    } catch {
      finish('',true);
      status.textContent = 'Playback unavailable. Read the sample above.';
    }
  };
  function show(data) {
    profile = data;
    mode.value = 'reflection';
    voice.value = '';
    listVoices();
    render();
  }
  return {show, reset(message) { show(null); status.textContent = message; }};
}
