// V8.1: same-origin, explicit allowlist persona registry.
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function exact(value, fields) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).length === fields.length
    && fields.every(key => Object.hasOwn(value, key));
}

export function validatePersona(p) {
  const limits = {id:80,name:100,title:160,voice:300,description:2000};
  if (!exact(p, ["schema", ...Object.keys(limits), "accent"]) || p.schema !== "aerovista.persona.v1") throw Error("Invalid persona schema");
  for (const [key,max] of Object.entries(limits)) {
    if (typeof p[key] !== "string" || [...p[key]].length > max) throw Error("Invalid "+key);
  }
  if (!slug.test(p.id) || !/\S/.test(p.name) || typeof p.accent !== "string" || !/^#[0-9a-fA-F]{6}$/.test(p.accent)) throw Error("Invalid persona identity");
  return Object.freeze({...p});
}
export function validateRegistry(r) {
  if (!exact(r, ["schema","defaultPersona","personas"]) || r.schema !== "aerovista.persona.registry.v1" || !Array.isArray(r.personas)) throw Error("Invalid registry");
  const ids = new Set();
  for (const p of r.personas) {
    if (!exact(p, ["id","package","status"]) || typeof p.id !== "string" || !slug.test(p.id) || p.id.length > 80 || ids.has(p.id) || p.package !== p.id+".json" || !["active","draft","disabled"].includes(p.status)) throw Error("Invalid registry entry");
    ids.add(p.id);
  }
  if (!r.personas.some(p=>p.id===r.defaultPersona && p.status==="active")) throw Error("Invalid default persona");
  return Object.freeze({schema:r.schema,defaultPersona:r.defaultPersona,personas:Object.freeze(r.personas.map(p=>Object.freeze({...p})))});
}
// Plain editorial content only. Source labels are never fetched.
export function validateKnowledge(data, id) {
  if (!exact(data, ["schema","personaId","revision","entries"]) ||
      data.schema !== "aerovista.knowledge.v1" ||
      typeof id !== "string" || id.length > 80 || !slug.test(id) || data.personaId !== id ||
      !Number.isSafeInteger(data.revision) || data.revision < 1 ||
      !Array.isArray(data.entries) || data.entries.length > 100) {
    throw Error("Invalid knowledge library");
  }
  const ids = new Set();
  const entries = data.entries.map(item => {
    if (!exact(item, ["id","kind","title","text","source"]) ||
        typeof item.id !== "string" || item.id.length > 80 || !slug.test(item.id) ||
        ids.has(item.id) || !["lore","behavior","reference"].includes(item.kind)) {
      throw Error("Invalid knowledge entry");
    }
    for (const [field, limit] of [["title",120],["text",2000],["source",240]]) {
      const value = item[field];
      if (typeof value !== "string" || !value.trim() || [...value].length > limit) {
        throw Error("Invalid knowledge " + field);
      }
    }
    ids.add(item.id);
    return Object.freeze({...item});
  });
  return Object.freeze({...data, entries:Object.freeze(entries)});
}

export function validateVoice(data, id) {
  const modes = ["reflection","conversation","story"];
  if (!exact(data, ["schema","personaId","revision","language","delivery"]) ||
      data.schema !== "aerovista.voice.v1" || data.personaId !== id ||
      typeof id !== "string" || id.length > 80 || !slug.test(id) ||
      !Number.isSafeInteger(data.revision) || data.revision < 1 ||
      typeof data.language !== "string" || !/^[a-z]{2}-[A-Z]{2}$/.test(data.language) ||
      !exact(data.delivery, modes)) throw Error("Invalid voice profile");
  const delivery = {};
  for (const mode of modes) {
    const preset = data.delivery[mode];
    if (!exact(preset, ["rate","pitch","direction","sample"])) throw Error("Invalid delivery");
    for (const key of ["rate","pitch"]) {
      const value = preset[key];
      if (!Number.isFinite(value) || value < 0.5 || value > 1.5 ||
          Number(value.toFixed(2)) !== value) throw Error("Invalid voice " + key);
    }
    for (const key of ["sample","direction"]) {
      const value = preset[key];
      if (typeof value !== "string" || !value.trim() || [...value].length > 300)
        throw Error("Invalid voice " + key);
    }
    delivery[mode] = Object.freeze({...preset});
  }
  return Object.freeze({...data, delivery:Object.freeze(delivery)});
}

export async function loadRegistry(fetcher=globalThis.fetch, {timeoutMs=8000}={}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) {
    throw new RangeError("Invalid registry timeout");
  }
  const read = async name => {
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error("Persona request timed out"));
        controller.abort();
      }, timeoutMs);
    });
    const request = async () => {
      const response = await fetcher(new URL(name, import.meta.url), {
        credentials: "same-origin", redirect: "error", signal: controller.signal
      });
      if (!response.ok) throw Error("Persona resource unavailable");
      return response.json();
    };
    try {
      return await Promise.race([request(), deadline]);
    } finally {
      clearTimeout(timer);
    }
  };
  const registry = validateRegistry(await read("registry.json"));
  function active(id) {
    const entry = registry.personas.find(p => p.id === id && p.status === "active");
    if (!entry) throw Error("Persona not active");
    return entry;
  }
  return Object.freeze({
    defaultPersona:registry.defaultPersona,
    list:()=>registry.personas.filter(p=>p.status==="active"),
    // Bundle data is checked against the sibling contracts by loadRegisteredBundle.
    async readBundle(id=registry.defaultPersona) {
      const entry = active(id);
      return read(entry.id + ".bundle.json");
    },
    async loadVoice(id=registry.defaultPersona) {
      const entry = active(id);
      return validateVoice(await read(entry.id + ".voice.json"), entry.id);
    },
    async loadKnowledge(id=registry.defaultPersona) {
      const entry = active(id);
      return validateKnowledge(await read(entry.id + ".knowledge.json"), entry.id);
    },
    async load(id=registry.defaultPersona) {
      const entry = active(id);
      const persona=validatePersona(await read(entry.package));
      if (persona.id!==entry.id) throw Error("Persona identity mismatch");
      return persona;
    }
  });
}
