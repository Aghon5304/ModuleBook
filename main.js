var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod2) => __copyProps(__defProp({}, "__esModule", { value: true }), mod2);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => CharacterSheetPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian22 = require("obsidian");

// src/blocks.ts
var import_obsidian6 = require("obsidian");

// src/view-config.ts
var SECTION_LABELS = {
  header: "Header",
  combat: "Combat",
  hp: "Hit points",
  ac: "AC",
  passive: "Passive Perception",
  conditions: "Conditions",
  abilities: "Abilities",
  saves: "Saving throws",
  skills: "Skills",
  attacks: "Attacks",
  spellcasting: "Spellcasting",
  spells: "Spells",
  inventory: "Inventory",
  coins: "Coins",
  features: "Features",
  feats: "Feats",
  proficiencies: "Proficiencies",
  personality: "Personality",
  notes: "Notes",
  custom: "Custom fields"
};
var SECTION_IDS = Object.keys(SECTION_LABELS);
var LEGACY_PRESETS = { walka: "fight", statystyki: "stats", czary: "magic", "dru\u017Cyna": "party" };
function migratePresets(saved, defaults) {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(saved)) {
    const renamed = LEGACY_PRESETS[k.toLowerCase()];
    if (renamed) out[renamed] = v;
    else out[k] = v;
  }
  return out;
}
var isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function toList(v) {
  if (Array.isArray(v)) return v.flatMap((x) => toList(x));
  if (typeof v === "string") return v.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}
function expand(tokens, presets, errors, depth = 0) {
  const out = [];
  for (const raw of tokens) {
    const t = raw.trim();
    const wanted = LEGACY_PRESETS[t.toLowerCase()] && !presets[t] ? LEGACY_PRESETS[t.toLowerCase()] : t;
    const presetKey = Object.keys(presets).find((k) => k.toLowerCase() === wanted.toLowerCase());
    if (presetKey && depth < 3) out.push(...expand(presets[presetKey], presets, errors, depth + 1));
    else if (SECTION_LABELS[t.toLowerCase()]) out.push(t.toLowerCase());
    else if (/^custom\.[\w-]+$/i.test(t)) out.push(`custom.${t.slice(7)}`);
    else errors.push(`Unknown section or preset "${t}".`);
  }
  return out;
}
function resolveView(cfg, defaults, presets, defaultLayout = "full") {
  const c = isObj(cfg) ? cfg : {};
  const errors = [];
  const show = c.show === void 0 ? defaults : toList(c.show);
  const ids = expand(show, presets, errors);
  const hidden = new Set(expand(toList(c.hide), presets, errors));
  const unique = [...new Set(ids)].filter((id) => !hidden.has(id));
  const layout = c.layout === "compact" || c.layout === "full" ? c.layout : defaultLayout;
  if (c.layout !== void 0 && c.layout !== "compact" && c.layout !== "full") errors.push(`Unknown layout "${String(c.layout)}" \u2014 available: full, compact.`);
  const filters = {};
  if (c.skills !== void 0) filters.skills = toList(c.skills).map((s) => s.toLowerCase());
  if (isObj(c.spells))
    filters.spells = {
      prepared_only: c.spells.prepared_only === true,
      levels: Array.isArray(c.spells.levels) ? c.spells.levels.filter((x) => typeof x === "number") : void 0
    };
  if (isObj(c.inventory)) filters.inventory = { equipped_only: c.inventory.equipped_only === true };
  if (errors.length) errors.push(`Available sections: ${SECTION_IDS.join(", ")}${Object.keys(presets).length ? `; presets: ${Object.keys(presets).join(", ")}` : ""}; custom fields: custom.<id>.`);
  return { ids: unique, layout, filters, errors };
}
function parsePresets(text2) {
  const out = {};
  for (const line2 of text2.split(/\r?\n/)) {
    const m = line2.match(/^\s*([^:#]+?)\s*:\s*(.+)$/);
    if (m) out[m[1]] = toList(m[2]);
  }
  return out;
}
var formatPresets = (p) => Object.entries(p).map(([k, v]) => `${k}: ${v.join(", ")}`).join("\n");

// src/sections/context.ts
var import_obsidian3 = require("obsidian");

// src/compendium/pick-modal.ts
var import_obsidian2 = require("obsidian");

// src/compendium/editor-suggest.ts
var import_obsidian = require("obsidian");

// src/compendium/completion.ts
var KEY_KINDS = { spells: "spell", inventory: "item", attacks: "item" };
function findCompletion(lines2, line2, ch) {
  var _a2, _b2, _c;
  const current = (_a2 = lines2[line2]) != null ? _a2 : "";
  if (/^\s*(```|~~~)/.test(current)) return null;
  let inside = false;
  let key = null;
  for (let i = line2 - 1; i >= 0 && i >= line2 - 500; i--) {
    const l = lines2[i];
    if (/^\s*(```|~~~)/.test(l)) {
      inside = /^\s*(```|~~~)\s*character\b/.test(l);
      break;
    }
    const top = l.match(/^([A-Za-z_]+):/);
    if (!key && top) key = top[1];
  }
  if (!inside) return null;
  const before = current.slice(0, ch);
  const inline = before.match(/^([A-Za-z_]+):\s*\[([^\]]*)$/);
  if (inline) {
    const kind2 = KEY_KINDS[inline[1]];
    if (!kind2) return null;
    const token = (_b2 = inline[2].split(",").pop()) != null ? _b2 : "";
    return make(kind2, token, ch);
  }
  if (/^[A-Za-z_]+:/.test(current)) return null;
  const kind = key ? KEY_KINDS[key] : void 0;
  if (!kind) return null;
  const item = (_c = before.match(/^\s*-\s+(?:name:\s*)?(.*)$/)) != null ? _c : before.match(/^\s+name:\s*(.*)$/);
  if (!item) return null;
  if (/^\s*-\s+[A-Za-z_]+:/.test(before) && !/^\s*-\s+name:/.test(before)) return null;
  return make(kind, item[1], ch);
}
function make(kind, raw, ch) {
  var _a2, _b2;
  const lead = (_b2 = (_a2 = raw.match(/^\s*["']?(?:\[\[)?/)) == null ? void 0 : _a2[0]) != null ? _b2 : "";
  const query = raw.slice(lead.length);
  if (!query.length || query.length > 60 || /[\]:{}]/.test(query)) return null;
  return { kind, query, startCh: ch - query.length };
}
function yamlName(name) {
  return /[:#,[\]{}&*!|>'"%@`]|^[-?\s]|\s$/.test(name) ? `"${name.replace(/"/g, '\\"')}"` : name;
}

// src/compendium/editor-suggest.ts
function renderHit(hit, el) {
  var _a2;
  const fm = hit.fm;
  el.addClass("cs-suggest");
  el.createDiv({ text: typeof fm.name === "string" ? fm.name : hit.file.basename, cls: "cs-strong" });
  const meta = hit.kind === "spell" ? [typeof fm.level === "number" ? fm.level === 0 ? "cantrip" : `level ${fm.level}` : void 0, fm.school, fm.concentration ? "C" : void 0] : [fm.category, fm.rarity, fm.attunement ? "attunement" : void 0];
  const src = [fm.homebrew === true ? "homebrew" : void 0, (_a2 = fm.source_name) != null ? _a2 : fm.source];
  el.createDiv({ text: [...meta, ...src].filter((x) => typeof x === "string" && x).join(" \xB7 "), cls: "cs-label" });
}
var CompendiumEditorSuggest = class extends import_obsidian.EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
    this.kind = "spell";
    this.limit = 30;
  }
  onTrigger(cursor, editor, _file) {
    if (!this.plugin.settings.compendium.autoLink) return null;
    const from = Math.max(0, cursor.line - 500);
    const lines2 = [];
    for (let i = from; i <= cursor.line; i++) lines2.push(editor.getLine(i));
    const c = findCompletion(lines2, cursor.line - from, cursor.ch);
    if (!c || !this.plugin.compendium.count(c.kind)) return null;
    this.kind = c.kind;
    return { start: { line: cursor.line, ch: c.startCh }, end: cursor, query: c.query };
  }
  getSuggestions(context) {
    return this.plugin.compendium.search(this.kind, context.query);
  }
  renderSuggestion(hit, el) {
    renderHit(hit, el);
  }
  selectSuggestion(hit, _evt) {
    var _a2, _b2;
    const ctx = this.context;
    if (!ctx) return;
    const { name, ref, ambiguous } = this.plugin.compendium.entryRef(hit, (_b2 = (_a2 = ctx.file) == null ? void 0 : _a2.path) != null ? _b2 : "");
    const text2 = ambiguous ? `"${ref}"` : yamlName(name);
    const line2 = ctx.editor.getLine(ctx.start.line);
    const quoted = /["']$/.test(line2.slice(0, ctx.start.ch)) && text2.startsWith('"');
    ctx.editor.replaceRange(quoted ? text2.slice(1, -1) : text2, ctx.start, ctx.end);
    ctx.editor.setCursor({ line: ctx.start.line, ch: ctx.start.ch + (quoted ? text2.length - 2 : text2.length) });
  }
};

// src/compendium/pick-modal.ts
var CompendiumPickModal = class extends import_obsidian2.SuggestModal {
  constructor(plugin, kind, sourcePath, onPick) {
    super(plugin.app);
    this.plugin = plugin;
    this.kind = kind;
    this.sourcePath = sourcePath;
    this.onPick = onPick;
    this.limit = 50;
    this.setPlaceholder(kind === "spell" ? "Search spells\u2026" : "Search items\u2026");
    this.setInstructions([
      { command: "\u2191\u2193", purpose: "navigate" },
      { command: "\u21B5", purpose: "add" },
      { command: "esc", purpose: "close" }
    ]);
    this.emptyStateText = plugin.compendium.count(kind) ? "Nothing matches." : "The compendium is empty \u2014 import content (Settings \u2192 Import content) or type your own name.";
  }
  getSuggestions(query) {
    const hits = this.plugin.compendium.search(this.kind, query).map((hit) => ({ hit }));
    const q = query.trim();
    const exact = hits.some((c) => {
      var _a2;
      return "hit" in c && String((_a2 = c.hit.fm.name) != null ? _a2 : "").toLowerCase() === q.toLowerCase();
    });
    if (q && !exact) hits.push({ custom: q });
    return hits;
  }
  renderSuggestion(choice, el) {
    if ("hit" in choice) return renderHit(choice.hit, el);
    el.addClass("cs-suggest");
    el.createDiv({ text: `Add "${choice.custom}"`, cls: "cs-strong" });
    el.createDiv({ text: "without a compendium note", cls: "cs-label" });
  }
  onChooseSuggestion(choice) {
    if ("custom" in choice) return this.onPick(choice.custom, choice.custom);
    const { ref, name } = this.plugin.compendium.entryRef(choice.hit, this.sourcePath);
    this.onPick(ref, name);
  }
};

// src/rules.ts
var ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
var ABILITY_LABELS = {
  str: "STR",
  dex: "DEX",
  con: "CON",
  int: "INT",
  wis: "WIS",
  cha: "CHA"
};
var SKILLS = {
  acrobatics: { label: "Acrobatics", ability: "dex" },
  animal_handling: { label: "Animal Handling", ability: "wis" },
  arcana: { label: "Arcana", ability: "int" },
  athletics: { label: "Athletics", ability: "str" },
  deception: { label: "Deception", ability: "cha" },
  history: { label: "History", ability: "int" },
  insight: { label: "Insight", ability: "wis" },
  intimidation: { label: "Intimidation", ability: "cha" },
  investigation: { label: "Investigation", ability: "int" },
  medicine: { label: "Medicine", ability: "wis" },
  nature: { label: "Nature", ability: "int" },
  perception: { label: "Perception", ability: "wis" },
  performance: { label: "Performance", ability: "cha" },
  persuasion: { label: "Persuasion", ability: "cha" },
  religion: { label: "Religion", ability: "int" },
  sleight_of_hand: { label: "Sleight of Hand", ability: "dex" },
  stealth: { label: "Stealth", ability: "dex" },
  survival: { label: "Survival", ability: "wis" }
};
var modifier = (score) => Math.floor((score - 10) / 2);
var fmt = (n) => n >= 0 ? `+${n}` : `${n}`;
var proficiencyBonus = (level) => Math.ceil(Math.max(1, level) / 4) + 1;
function normalizeStats(raw) {
  const out = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
  if (Array.isArray(raw)) {
    ABILITIES.forEach((a, i) => {
      if (typeof raw[i] === "number") out[a] = raw[i];
    });
  } else if (raw) {
    for (const a of ABILITIES) {
      const v = raw[a];
      if (typeof v === "number") out[a] = v;
    }
  }
  return out;
}
function abilityMods(data) {
  const stats = normalizeStats(data.stats);
  return Object.fromEntries(ABILITIES.map((a) => [a, modifier(stats[a])]));
}
function initiativeBonus(data) {
  var _a2;
  return abilityMods(data).dex + ((_a2 = data.initiative_bonus) != null ? _a2 : 0);
}
function maxHp(data, state) {
  var _a2, _b2, _c;
  const base = (_b2 = (_a2 = data.hp_max) != null ? _a2 : data.hp) != null ? _b2 : 0;
  return Math.max(0, base + ((_c = state == null ? void 0 : state.temp_max_hp) != null ? _c : 0));
}
function currentHp(data, state) {
  var _a2, _b2;
  const max2 = maxHp(data, state);
  const hp2 = (_b2 = (_a2 = state.hp) != null ? _a2 : data.hp) != null ? _b2 : max2;
  return max2 > 0 ? Math.min(hp2, max2) : hp2;
}
function applyHpChange(s, delta, current, max2) {
  let d = delta;
  if (d < 0 && s.temp_hp) {
    const absorbed = Math.min(s.temp_hp, -d);
    const left = s.temp_hp - absorbed;
    if (left) s.temp_hp = left;
    else delete s.temp_hp;
    d += absorbed;
  }
  s.hp = Math.max(0, Math.min(max2, current + d));
}
function hitDiceTotal(data) {
  var _a2, _b2;
  const m = (_a2 = data.hit_dice) == null ? void 0 : _a2.match(/^\s*(\d+)/);
  return m ? parseInt(m[1], 10) : (_b2 = data.level) != null ? _b2 : 1;
}
function hitDieType(data) {
  var _a2;
  const m = (_a2 = data.hit_dice) == null ? void 0 : _a2.match(/[dk](\d+)/i);
  return m ? parseInt(m[1], 10) : void 0;
}
var recharges = (recharge, rest) => recharge === "short" || rest === "long" && recharge === "long";
var featureObjects = (data) => {
  var _a2, _b2;
  return [...(_a2 = data.features) != null ? _a2 : [], ...(_b2 = data.feats) != null ? _b2 : []].filter((f) => typeof f === "object" && !!f);
};
function resetByRecharge(s, data, rest) {
  var _a2;
  if (s.uses) {
    for (const f of featureObjects(data)) if (recharges(f.recharge, rest)) delete s.uses[f.name];
    if (!Object.keys(s.uses).length) delete s.uses;
  }
  if (s.custom) {
    for (const f of (_a2 = data.custom) != null ? _a2 : []) if (f.type === "counter" && recharges(f.recharge, rest)) delete s.custom[f.id];
    if (!Object.keys(s.custom).length) delete s.custom;
  }
}
function applyShortRest(s, data, input) {
  var _a2, _b2;
  const used = (_a2 = s.hit_dice_used) != null ? _a2 : 0;
  const spent = Math.max(0, Math.min(Math.floor(input.hitDice) || 0, hitDiceTotal(data) - used));
  if (spent) s.hit_dice_used = used + spent;
  if (input.healed > 0) s.hp = Math.min(maxHp(data, s), currentHp(data, s) + Math.floor(input.healed));
  resetByRecharge(s, data, "short");
  if (((_b2 = data.spellcasting) == null ? void 0 : _b2.recharge) === "short") delete s.slots_used;
  return spent;
}
function applyLongRest(s, data) {
  delete s.temp_max_hp;
  s.hp = maxHp(data);
  delete s.slots_used;
  delete s.temp_hp;
  delete s.death;
  delete s.uses;
  resetByRecharge(s, data, "long");
  if (s.hit_dice_used) {
    const back = Math.max(1, Math.floor(hitDiceTotal(data) / 2));
    const left = Math.max(0, s.hit_dice_used - back);
    if (left) s.hit_dice_used = left;
    else delete s.hit_dice_used;
  }
}
function rollFormula(formula) {
  const m = formula.replace(/\s+/g, "").match(/^(\d*)[dk](\d+)([+-]\d+)?$/i);
  if (!m) {
    const flat2 = formula.trim().match(/^\d+$/);
    return flat2 ? { total: parseInt(flat2[0], 10), detail: "" } : null;
  }
  const count = Math.min(parseInt(m[1] || "1", 10), 100);
  const sides = parseInt(m[2], 10);
  const flat = parseInt(m[3] || "0", 10);
  if (sides < 1) return null;
  const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
  const total = rolls.reduce((s, r) => s + r, 0) + flat;
  return { total, detail: `[${rolls.join(", ")}]${flat ? ` ${fmt(flat)}` : ""}` };
}
function d20(mode) {
  const a = 1 + Math.floor(Math.random() * 20);
  if (mode === "normal") return { value: a, detail: `k20=${a}` };
  const b = 1 + Math.floor(Math.random() * 20);
  const value = mode === "adv" ? Math.max(a, b) : Math.min(a, b);
  return { value, detail: `${mode === "adv" ? "advantage" : "disadvantage"} [${a}, ${b}]` };
}
var ROLL_MODE_LABELS = {
  normal: "Normal roll",
  adv: "Advantage",
  dis: "Disadvantage"
};
var nextRollMode = (m) => m === "normal" ? "adv" : m === "adv" ? "dis" : "normal";
function cycleSkill(data, key) {
  var _a2, _b2;
  const skills2 = new Set((_a2 = data.skills) != null ? _a2 : []);
  const expertise = new Set((_b2 = data.expertise) != null ? _b2 : []);
  if (expertise.has(key)) {
    expertise.delete(key);
    skills2.delete(key);
  } else if (skills2.has(key)) {
    expertise.add(key);
  } else {
    skills2.add(key);
  }
  return { ...data, skills: [...skills2], expertise: [...expertise] };
}
function toggleSave(data, a) {
  var _a2;
  const saves2 = new Set((_a2 = data.saves) != null ? _a2 : []);
  if (saves2.has(a)) saves2.delete(a);
  else saves2.add(a);
  return { ...data, saves: ABILITIES.filter((x) => saves2.has(x)) };
}
function spellKey(name) {
  const m = name.match(/^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/);
  return (m ? m[1] : name).trim();
}
function sortCombatants(list2) {
  return [...list2].sort(
    (a, b) => {
      var _a2, _b2;
      return ((_a2 = b.initiative) != null ? _a2 : -Infinity) - ((_b2 = a.initiative) != null ? _b2 : -Infinity) || b.initBonus - a.initBonus || a.name.localeCompare(b.name, "en");
    }
  );
}
var normalizeSpell = (s) => typeof s === "string" ? { name: s } : s;
var normalizeItem = (i) => typeof i === "string" ? { name: i } : i;
var sameName = (a, b) => spellKey(a).toLowerCase() === spellKey(b).toLowerCase();
function addSpell(data, name) {
  var _a2;
  const list2 = (_a2 = data.spells) != null ? _a2 : [];
  if (list2.some((s) => sameName(normalizeSpell(s).name, name))) return { data, added: false };
  return { data: { ...data, spells: [...list2, name] }, added: true };
}
function addItem(data, name) {
  var _a2, _b2;
  const list2 = (_a2 = data.inventory) != null ? _a2 : [];
  const i = list2.findIndex((it) => sameName(normalizeItem(it).name, name));
  if (i === -1) return { data: { ...data, inventory: [...list2, name] }, qty: 1 };
  const item = { ...normalizeItem(list2[i]) };
  item.qty = ((_b2 = item.qty) != null ? _b2 : 1) + 1;
  return { data: { ...data, inventory: list2.map((it, j) => j === i ? item : it) }, qty: item.qty };
}
function cleanCharacter(data) {
  var _a2;
  const d = JSON.parse(JSON.stringify(data));
  const named2 = (list2, name) => list2 == null ? void 0 : list2.filter((x) => {
    var _a3;
    return ((_a3 = name(x)) != null ? _a3 : "").trim() !== "";
  });
  d.attacks = named2(d.attacks, (a) => a.name);
  d.features = named2(d.features, (f) => typeof f === "string" ? f : f.name);
  d.feats = named2(d.feats, (f) => typeof f === "string" ? f : f.name);
  d.spells = named2(d.spells, (s) => normalizeSpell(s).name);
  d.inventory = named2(d.inventory, (i) => normalizeItem(i).name);
  d.custom = (_a2 = named2(d.custom, (f) => f.name)) == null ? void 0 : _a2.map((f) => ({ ...f, id: f.id || slugId(f.name) }));
  const rec = d;
  for (const [k, v] of Object.entries(rec)) {
    if (v === void 0) delete rec[k];
    else if (typeof v === "string" && !v.trim() && k !== "name") delete rec[k];
  }
  for (const key of ["proficiencies", "personality"]) {
    const o = d[key];
    if (!o) continue;
    for (const [k, v] of Object.entries(o)) if (v === void 0 || v === "" || Array.isArray(v) && !v.length) delete o[k];
    if (!Object.keys(o).length) delete d[key];
  }
  return d;
}
var slugId = (name) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "field";
function weaponAttack(name, fm, mods) {
  var _a2, _b2;
  const damage = typeof (fm == null ? void 0 : fm.damage) === "string" ? fm.damage : "";
  const m = damage.match(/^(\d+d\d+)\s*(.*)$/i);
  const props = String((_a2 = fm == null ? void 0 : fm.properties) != null ? _a2 : "");
  const ranged = /ranged/i.test(String((_b2 = fm == null ? void 0 : fm.category) != null ? _b2 : ""));
  const ability = /finesse/i.test(props) ? mods.dex > mods.str ? "dex" : "str" : ranged ? "dex" : "str";
  const attack = { name, ability };
  if (m) attack.damage = `${m[1]}{{+mod.${ability}}}${m[2] ? ` ${m[2]}` : ""}`;
  else if (damage) attack.damage = damage;
  const notes3 = [props, typeof (fm == null ? void 0 : fm.range) === "string" ? fm.range : ""].filter(Boolean).join(" \xB7 ");
  if (notes3) attack.notes = notes3;
  return attack;
}
function toggleInventoryFlag(data, index, flag) {
  var _a2;
  const inventory3 = ((_a2 = data.inventory) != null ? _a2 : []).map((it, i) => {
    if (i !== index) return it;
    const item = { ...normalizeItem(it) };
    if (item[flag]) delete item[flag];
    else item[flag] = true;
    return item;
  });
  return { ...data, inventory: inventory3 };
}

// src/template.ts
var TemplateError = class extends Error {
};
var LITERAL_OPEN = "{\u2060{";
var ABILITY_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
var VARIABLES = [
  { name: "level", desc: "character level" },
  { name: "prof", desc: "proficiency bonus" },
  ...ABILITIES.map((a) => ({ name: `mod.${a}`, desc: `modifier: ${ABILITY_NAMES[a]}` })),
  ...ABILITIES.map((a) => ({ name: a, desc: `ability score: ${ABILITY_NAMES[a]}` })),
  ...ABILITIES.map((a) => ({ name: `save.${a}`, desc: `saving throw: ${ABILITY_NAMES[a]}` })),
  { name: "mod.spell", desc: "spellcasting ability modifier (spellcasting.ability)" },
  { name: "spell_dc", desc: "spell save DC" },
  { name: "spell_attack", desc: "spell attack bonus" },
  { name: "passive", desc: "passive Perception" },
  { name: "ac", desc: "AC" },
  { name: "hp_max", desc: "max HP (including a temporary change)" },
  { name: "hit_dice", desc: "number of Hit Dice" },
  ...Object.entries(SKILLS).map(([k, s]) => ({ name: `skill.${k}`, desc: `skill: ${s.label}` }))
];
var FUNCTIONS = [
  { name: "max", desc: "max(a, b, \u2026) \u2014 the largest value, e.g. max(1, mod.cha)" },
  { name: "min", desc: "min(a, b, \u2026) \u2014 the smallest value" },
  { name: "scale", desc: "scale(level, 1:1, 5:2, 11:3, 17:4) \u2014 value by thresholds" }
];
var KNOWN = new Set(VARIABLES.map((v) => v.name));
var SPELL_VARS = /* @__PURE__ */ new Set(["mod.spell", "spell_dc", "spell_attack"]);
function templateVars(data, state = {}) {
  var _a2, _b2, _c, _d, _e, _f, _g, _h, _i;
  const mods = abilityMods(data);
  const stats = normalizeStats(data.stats);
  const level = (_a2 = data.level) != null ? _a2 : 1;
  const prof = proficiencyBonus(level);
  const saves2 = new Set((_b2 = data.saves) != null ? _b2 : []);
  const v = { level, prof, ac: (_c = data.ac) != null ? _c : 10, hp_max: maxHp(data, state), hit_dice: hitDiceTotal(data) };
  for (const a of ABILITIES) {
    v[a] = stats[a];
    v[`mod.${a}`] = mods[a];
    v[`save.${a}`] = mods[a] + (saves2.has(a) ? prof : 0);
  }
  for (const [k, s] of Object.entries(SKILLS)) {
    const tier = ((_d = data.expertise) != null ? _d : []).includes(k) ? 2 : ((_e = data.skills) != null ? _e : []).includes(k) ? 1 : 0;
    v[`skill.${k}`] = mods[s.ability] + prof * tier;
  }
  v.passive = 10 + v["skill.perception"];
  const sa = (_f = data.spellcasting) == null ? void 0 : _f.ability;
  if (sa && ABILITIES.includes(sa)) {
    v["mod.spell"] = mods[sa];
    v.spell_dc = 8 + prof + mods[sa];
    v.spell_attack = prof + mods[sa];
  }
  for (const f of (_g = data.custom) != null ? _g : []) {
    const val = (_i = (_h = state.custom) == null ? void 0 : _h[f.id]) != null ? _i : f.default;
    if (typeof val === "number") v[`custom.${f.id.toLowerCase()}`] = val;
  }
  return v;
}
var tokText = (t) => String(t.v);
function tokenize(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const num2 = /^\d+(?:[.,]\d+)?/.exec(rest);
    if (num2) {
      out.push({ t: "num", v: parseFloat(num2[0].replace(",", ".")) });
      i += num2[0].length;
      continue;
    }
    const id = /^[a-z_][a-z0-9_]*(?:\.[a-z0-9_]+)*/i.exec(rest);
    if (id) {
      out.push({ t: "id", v: id[0].toLowerCase() });
      i += id[0].length;
      continue;
    }
    if ("+-*/(),:".includes(ch)) {
      out.push({ t: "op", v: ch });
      i++;
      continue;
    }
    throw new TemplateError(`Unexpected character "${ch}".`);
  }
  return out;
}
var Parser = class {
  constructor(toks, lookup) {
    this.toks = toks;
    this.lookup = lookup;
    this.i = 0;
  }
  peek() {
    return this.toks[this.i];
  }
  isOp(v) {
    const t = this.peek();
    return !!t && t.t === "op" && t.v === v;
  }
  expect(v) {
    if (!this.isOp(v)) throw new TemplateError(`Missing "${v}".`);
    this.i++;
  }
  parse() {
    if (!this.toks.length) throw new TemplateError("Empty formula.");
    const v = this.expr();
    const t = this.peek();
    if (t) throw new TemplateError(`Unexpected extra "${tokText(t)}".`);
    return v;
  }
  expr() {
    let v = this.term();
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.toks[this.i++].v;
      const r = this.term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  term() {
    let v = this.unary();
    while (this.isOp("*") || this.isOp("/")) {
      const op = this.toks[this.i++].v;
      const r = this.unary();
      if (op === "*") v *= r;
      else {
        if (r === 0) throw new TemplateError("Division by zero.");
        v = Math.floor(v / r);
      }
    }
    return v;
  }
  unary() {
    if (this.isOp("+")) {
      this.i++;
      return this.unary();
    }
    if (this.isOp("-")) {
      this.i++;
      return -this.unary();
    }
    return this.primary();
  }
  primary() {
    const t = this.peek();
    if (!t) throw new TemplateError("Unfinished formula.");
    this.i++;
    if (t.t === "num") return t.v;
    if (t.t === "op" && t.v === "(") {
      const v = this.expr();
      this.expect(")");
      return v;
    }
    if (t.t === "id") return this.isOp("(") ? this.call(t.v) : this.lookup(t.v);
    throw new TemplateError(`Unexpected "${tokText(t)}".`);
  }
  call(name) {
    this.expect("(");
    const args = [];
    if (!this.isOp(")")) {
      for (; ; ) {
        const a = this.expr();
        if (this.isOp(":")) {
          this.i++;
          args.push({ at: a, v: this.expr() });
        } else args.push({ v: a });
        if (!this.isOp(",")) break;
        this.i++;
      }
    }
    this.expect(")");
    const plain = () => {
      if (!args.length) throw new TemplateError(`${name}() needs at least one value.`);
      if (args.some((a) => a.at !== void 0)) throw new TemplateError(`${name}() does not accept "a:b" thresholds.`);
      return args.map((a) => a.v);
    };
    switch (name) {
      case "max":
        return Math.max(...plain());
      case "min":
        return Math.min(...plain());
      case "scale": {
        const [x, ...steps] = args;
        if (!x || x.at !== void 0 || !steps.length || steps.some((s) => s.at === void 0))
          throw new TemplateError("scale(value, threshold:result, \u2026), e.g. scale(level, 1:1, 5:2, 11:3).");
        let out = 0;
        let best = -Infinity;
        for (const s of steps) if (s.at <= x.v && s.at >= best) [best, out] = [s.at, s.v];
        return out;
      }
      default:
        throw new TemplateError(`Unknown function "${name}" \u2014 available: max, min, scale.`);
    }
  }
};
function lookupIn(vars) {
  return (name) => {
    if (name in vars) return vars[name];
    if (SPELL_VARS.has(name)) throw new TemplateError(`"${name}" needs spellcasting.ability in the character block.`);
    if (name.startsWith("custom.")) throw new TemplateError(`This character has no numeric custom field "${name.slice(7)}".`);
    throw new TemplateError(`Unknown variable "${name}".`);
  };
}
function evaluate(expr, vars) {
  return Math.floor(new Parser(tokenize(expr), lookupIn(vars)).parse());
}
function checkFormula(expr) {
  try {
    new Parser(tokenize(expr), (name) => {
      if (KNOWN.has(name) || /^custom\.[a-z0-9_]+$/.test(name)) return 1;
      throw new TemplateError(`Unknown variable "${name}".`);
    }).parse();
    return null;
  } catch (e) {
    return e instanceof TemplateError ? e.message : String(e);
  }
}
var TPL_RE = /(\\)?\{\{([^{}\n]*)\}\}/g;
function splitTemplate(text2) {
  var _a2;
  const out = [];
  let last = 0;
  for (const m of text2.matchAll(TPL_RE)) {
    const idx = (_a2 = m.index) != null ? _a2 : 0;
    if (idx > last) out.push(text2.slice(last, idx));
    last = idx + m[0].length;
    if (m[1]) {
      out.push(`${LITERAL_OPEN}${m[2]}}}`);
      continue;
    }
    let inner = m[2].trim();
    const signed3 = inner.startsWith("+");
    if (signed3) inner = inner.slice(1).trim();
    let at;
    const a = inner.indexOf("@");
    if (a >= 0) {
      at = inner.slice(a + 1).trim().replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0].trim();
      inner = inner.slice(0, a).trim();
    }
    out.push({ raw: m[0], expr: inner, signed: signed3, at });
  }
  if (last < text2.length) out.push(text2.slice(last));
  return out.reduce((acc, p) => {
    if (typeof p === "string" && typeof acc[acc.length - 1] === "string") acc[acc.length - 1] += p;
    else acc.push(p);
    return acc;
  }, []);
}
var formatValue = (n, signed3) => signed3 ? fmt(n) : String(n);
function renderTemplate(text2, vars, opts = {}) {
  if (!text2.includes("{{")) return { text: text2, errors: [] };
  const errors = [];
  const out = splitTemplate(text2).map((p) => {
    if (typeof p === "string") return p;
    if (p.at !== void 0) return p.raw;
    try {
      const value = formatValue(evaluate(p.expr, vars), p.signed);
      return opts.wrap ? opts.wrap(value, p) : value;
    } catch (e) {
      const msg = e instanceof TemplateError ? e.message : String(e);
      errors.push(msg);
      return opts.wrapError ? opts.wrapError(p, msg) : `${LITERAL_OPEN}?${p.expr}}}`;
    }
  }).join("");
  return { text: out, errors };
}
function templateNumber(raw, vars) {
  if (raw === void 0 || raw === null || raw === "") return {};
  if (typeof raw === "number") return Number.isFinite(raw) ? { value: raw } : { error: "Niepoprawna liczba." };
  if (typeof raw !== "string") return { error: "Expected a number or a formula." };
  const m = /^\s*\{\{\s*\+?([^{}]*)\}\}\s*$/.exec(raw);
  try {
    return { value: evaluate(m ? m[1] : raw, vars) };
  } catch (e) {
    return { error: e instanceof TemplateError ? e.message : String(e) };
  }
}

// src/sections/context.ts
var HOVER_SOURCE = "dnd-character-sheet";
var escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var SheetCtx = class {
  constructor(o) {
    this.o = o;
    this.hoverParent = { hoverPopover: null };
    this.varsCache = null;
    var _a2;
    this.prof = proficiencyBonus((_a2 = o.data.level) != null ? _a2 : 1);
    this.mods = abilityMods(o.data);
  }
  get plugin() {
    return this.o.plugin;
  }
  get app() {
    return this.o.plugin.app;
  }
  get data() {
    return this.o.data;
  }
  get state() {
    return this.o.state;
  }
  get file() {
    return this.o.file;
  }
  get compact() {
    return this.o.layout === "compact";
  }
  get rolls() {
    return this.o.plugin.settings.sheet.rolls;
  }
  get name() {
    var _a2;
    return (_a2 = this.o.data.name) != null ? _a2 : this.o.file.basename;
  }
  /* ---------- szablony {{ }} ---------- */
  /** Zmienne szablonów tej postaci (liczone raz na rysowanie karty). */
  get vars() {
    var _a2;
    return (_a2 = this.varsCache) != null ? _a2 : this.varsCache = templateVars(this.o.data, this.o.state);
  }
  /** Zwykły tekst z policzonymi formułami (do setText, title, kości). */
  t(text2) {
    return renderTemplate(text2, this.vars).text;
  }
  /** Markdown z policzonymi formułami: wynik podkreślony, w podpowiedzi formuła; błąd na czerwono. */
  md(text2) {
    return renderTemplate(text2, this.vars, {
      wrap: (value, hit) => `<span class="cs-tpl" title="${escapeHtml(`${this.name}: ${hit.expr}`)}">${value}</span>`,
      wrapError: (hit, msg) => `<span class="cs-tpl-error" title="${escapeHtml(msg)}">${escapeHtml(`${LITERAL_OPEN}?${hit.expr}}}`)}</span>`
    }).text;
  }
  /** Pole liczbowe, które może być formułą (`uses`, `max`, `bonus`). */
  num(raw) {
    return templateNumber(raw, this.vars);
  }
  /** Pokazuje błąd formuły pola liczbowego obok kontrolki. */
  numError(parent, raw, error) {
    parent.createSpan({ text: ` ${LITERAL_OPEN}?${String(raw).replace(/^\s*\{\{|\}\}\s*$/g, "")}}}`, cls: "cs-tpl-error", attr: { title: error } });
  }
  on(el, type, cb) {
    this.o.component.registerDomEvent(el, type, cb);
  }
  /** Zapis stanu (frontmatter `cs`) i danych (blok character). */
  updateState(fn) {
    return this.plugin.store.updateState(this.file, fn);
  }
  /** Przycisk „+ Dodaj czar / przedmiot”: wybór z kompendium i dopisanie do bloku postaci. */
  addButton(el, kind) {
    const btn = el.createEl("button", { text: kind === "spell" ? "+ Add spell" : "+ Add item", cls: "cs-btn cs-add" });
    this.on(
      btn,
      "click",
      () => new CompendiumPickModal(this.plugin, kind, this.file.path, (ref, name) => {
        void this.updateData((d) => {
          if (kind === "spell") {
            const r2 = addSpell(d, ref);
            new import_obsidian3.Notice(r2.added ? `Spell added: ${name}` : `${name} is already on your spell list.`);
            return r2.data;
          }
          const r = addItem(d, ref);
          new import_obsidian3.Notice(r.qty > 1 ? `${name}: now \xD7${r.qty}` : `Added to inventory: ${name}`);
          return r.data;
        });
      }).open()
    );
    return btn;
  }
  /**
   * Zmiana danych postaci (blok character). W trybie edycji trafia do szkicu i przerysowuje kartę,
   * poza nim — od razu do pliku (bez psucia formatowania bloku).
   */
  updateData(fn) {
    if (this.editing) return Promise.resolve(this.plugin.editDraft(this.file, fn));
    return this.plugin.store.updateData(this.file, fn);
  }
  get editing() {
    return !!this.o.editing;
  }
  /** Wejście w tryb edycji (np. z przycisku „+ Add attack” przy pustej sekcji) i opcjonalna zmiana szkicu. */
  edit(fn) {
    if (!this.editing) this.plugin.startEdit(this.file, this.data);
    if (fn) this.plugin.editDraft(this.file, fn);
  }
  /**
   * Zmiana z komunikatem „Undo” (np. usunięcie przedmiotu). W trybie edycji wystarczy „Cancel”,
   * więc komunikatu nie ma.
   */
  async changeWithUndo(message, fn) {
    if (this.editing) return void this.plugin.editDraft(this.file, fn);
    let before = null;
    await this.plugin.store.updateData(this.file, (d) => {
      before = JSON.parse(JSON.stringify(d));
      return fn(d);
    });
    const notice = new import_obsidian3.Notice(
      createFragment((f) => {
        f.appendText(`${message} `);
        const btn = f.createEl("button", { text: "Undo", cls: "cs-btn cs-btn-small" });
        btn.addEventListener("click", () => {
          if (before) void this.plugin.store.updateData(this.file, () => before);
          notice.hide();
        });
      }),
      8e3
    );
  }
  /** Przycisk „⋯” z menu akcji (także pod prawym przyciskiem myszy na całym wierszu). */
  rowMenu(parent, actions, row) {
    const btn = parent.createEl("button", { cls: "clickable-icon cs-row-menu", attr: { "aria-label": "More actions" } });
    (0, import_obsidian3.setIcon)(btn, "more-horizontal");
    const show = (evt) => {
      evt.preventDefault();
      evt.stopPropagation();
      const menu = new import_obsidian3.Menu();
      for (const a of actions)
        menu.addItem((i) => {
          i.setTitle(a.title).setIcon(a.icon).onClick(() => void a.run());
          if (a.warning) i.setWarning(true);
        });
      menu.showAtMouseEvent(evt);
    };
    this.on(btn, "click", show);
    if (row) this.on(row, "contextmenu", show);
    return btn;
  }
  /** Kliknięcie rzuca k20 — tylko gdy rzuty są włączone w ustawieniach. */
  rollable(el, label, bonus) {
    if (!this.rolls) return;
    el.addClass("cs-clickable");
    el.setAttr("title", "Click to roll");
    this.on(el, "click", () => this.plugin.roll(label, bonus));
  }
  /** Markdown na karcie — formuły {{ }} liczą się dla tej postaci. */
  markdown(text2, el) {
    import_obsidian3.MarkdownRenderer.render(this.app, this.md(text2), el, this.file.path, this.o.component);
  }
  /** Moduł karty: tytuł + zawartość. W układzie kompaktowym tytuł jest w linii. */
  module(parent, title, id) {
    const el = parent.createDiv({ cls: `cs-module cs-section-${id.replace(/\./g, "-")}` });
    if (this.compact) el.addClass("is-compact");
    if (title) el.createDiv({ text: title, cls: "cs-module-title" });
    return el.createDiv({ cls: "cs-module-body" });
  }
  box(parent, label, value) {
    const el = parent.createDiv({ cls: "cs-box" });
    el.createDiv({ text: value, cls: "cs-box-value" });
    el.createDiv({ text: label, cls: "cs-label" });
    return el;
  }
  chip(parent, label, value) {
    const el = parent.createSpan({ cls: "cs-chip" });
    el.createSpan({ text: label, cls: "cs-label" });
    el.createSpan({ text: value, cls: "cs-strong" });
    return el;
  }
  /** Pole liczbowe zapisywane do stanu (np. PW, monety). */
  numberInput(parent, value, onSave, opts = {}) {
    var _a2;
    const input = parent.createEl("input", { cls: "cs-num" });
    input.type = "number";
    if (opts.min !== void 0) input.min = String(opts.min);
    if (opts.max !== void 0) input.max = String(opts.max);
    input.placeholder = (_a2 = opts.placeholder) != null ? _a2 : "";
    input.value = value === void 0 ? "" : String(value);
    if (opts.width) input.style.width = opts.width;
    this.on(input, "change", () => {
      var _a3;
      const n = parseInt(input.value, 10);
      onSave(Number.isNaN(n) ? void 0 : opts.max !== void 0 ? Math.min(opts.max, Math.max((_a3 = opts.min) != null ? _a3 : n, n)) : n);
    });
    return input;
  }
  /** Rząd checkboxów (sloty, użycia, rzuty przeciw śmierci…): zaznaczone = `used`. */
  checkboxes(parent, max2, used, onSave, title = "") {
    const wrap = parent.createSpan({ cls: "cs-checks" });
    for (let i = 0; i < max2; i++) {
      const cb = wrap.createEl("input", { cls: "cs-check" });
      cb.type = "checkbox";
      cb.checked = i < used;
      if (title) cb.setAttr("aria-label", `${title} ${i + 1}`);
      this.on(cb, "change", () => onSave(i < used ? i : i + 1));
    }
    return wrap;
  }
  /** Wiersz z kropką biegłości: kropka zmienia biegłość, a przy włączonych rzutach wiersz rzuca k20. */
  profRow(parent, label, bonus, level, onToggle, rollLabel) {
    const el = parent.createDiv({ cls: "cs-row" });
    const dot = el.createSpan({ text: level === 2 ? "\u25C6" : level === 1 ? "\u25CF" : "\u25CB", cls: "cs-dot" });
    dot.setAttr("title", "Click to change proficiency");
    el.createSpan({ text: fmt(bonus), cls: "cs-row-bonus" });
    el.createSpan({ text: label });
    this.on(dot, "click", (evt) => {
      evt.stopPropagation();
      onToggle();
    });
    this.rollable(el, rollLabel, bonus);
    return el;
  }
  /** Formuła kości: przy włączonych rzutach — Dice Roller albo wbudowany rzut; inaczej zwykły tekst. */
  dice(cell2, formula, label) {
    if (!this.rolls) {
      cell2.createSpan({ text: formula, cls: "cs-formula-plain" });
      return;
    }
    if (this.plugin.diceRollerEnabled()) {
      import_obsidian3.MarkdownRenderer.render(this.app, `\`dice: ${formula}\``, cell2, this.file.path, this.o.component);
      cell2.addClass("cs-dice");
      return;
    }
    const span = cell2.createSpan({ text: formula, cls: "cs-clickable cs-formula" });
    this.on(span, "click", () => {
      const r = rollFormula(formula);
      new import_obsidian3.Notice(r ? `${label}: ${r.total}  ${r.detail}` : `Cannot parse the formula: ${formula}`);
    });
  }
  /* ---------- kompendium ---------- */
  /** Nazwa jako link do notatki kompendium (gdy nie jest już linkiem). */
  linkName(name, kind) {
    if (!this.plugin.settings.compendium.autoLink) return { text: name };
    const hit = this.plugin.compendium.find(spellKey(name), kind);
    if (!hit) return { text: name };
    if (/^\[\[/.test(name.trim())) return { text: name, fm: hit.fm };
    return { text: `[[${this.plugin.compendium.linkText(hit, this.file.path)}|${name}]]`, fm: hit.fm };
  }
  /**
   * Uzupełnia brakujące pola czaru danymi z kompendium. Pola wpisane w karcie mają pierwszeństwo.
   * Formuły {{ }} w polach tekstowych (np. `damage: 1k8{{+mod.spell}}` w czarze homebrew) liczą się dla tej postaci.
   */
  enrichSpell(raw) {
    var _a2, _b2, _c, _d, _e, _f, _g;
    const { text: text2, fm } = this.linkName(raw.name, "spell");
    const s = (k) => fm && typeof fm[k] === "string" ? fm[k] : void 0;
    const n = (k) => fm && typeof fm[k] === "number" ? fm[k] : void 0;
    const sp = fm ? {
      ...raw,
      name: text2,
      level: (_a2 = raw.level) != null ? _a2 : n("level"),
      school: (_b2 = raw.school) != null ? _b2 : s("school"),
      time: (_c = raw.time) != null ? _c : s("casting_time"),
      range: (_d = raw.range) != null ? _d : s("range"),
      concentration: (_e = raw.concentration) != null ? _e : fm.concentration === true,
      ritual: (_f = raw.ritual) != null ? _f : fm.ritual === true,
      damage: (_g = raw.damage) != null ? _g : s("damage")
    } : raw;
    const tt = (v) => v === void 0 ? v : this.t(v);
    return { ...sp, time: tt(sp.time), range: tt(sp.range), damage: tt(sp.damage), notes: tt(sp.notes) };
  }
  /**
   * Linki [[...]]: kliknięcie otwiera notatkę, w panelu dochodzi podgląd po najechaniu.
   * Najechanie zapamiętuje też, z której karty pochodzi podgląd — formuły w podglądzie
   * notatki (np. opisu czaru homebrew) liczą się wtedy dla tej postaci.
   */
  linkHandling(root) {
    const linkOf = (evt) => {
      var _a2, _b2;
      return (_b2 = (_a2 = evt.target) == null ? void 0 : _a2.closest("a.internal-link")) != null ? _b2 : null;
    };
    const hrefOf = (a) => {
      var _a2, _b2;
      return (_b2 = (_a2 = a.getAttribute("data-href")) != null ? _a2 : a.getAttribute("href")) != null ? _b2 : "";
    };
    this.on(root, "click", (evt) => {
      const a = linkOf(evt);
      if (!a) return;
      evt.preventDefault();
      evt.stopPropagation();
      this.plugin.templates.clearHover();
      this.app.workspace.openLinkText(hrefOf(a), this.file.path, import_obsidian3.Keymap.isModEvent(evt));
    });
    this.on(root, "mouseover", (evt) => {
      const a = linkOf(evt);
      if (!a) return;
      const target = this.app.metadataCache.getFirstLinkpathDest(hrefOf(a).split("#")[0], this.file.path);
      if (target) this.plugin.templates.noteHover(target.path, this.file.path);
      if (!this.o.inView) return;
      this.app.workspace.trigger("hover-link", {
        event: evt,
        source: HOVER_SOURCE,
        hoverParent: this.hoverParent,
        targetEl: a,
        linktext: hrefOf(a),
        sourcePath: this.file.path
      });
    });
  }
};

// src/sections/core.ts
var EVENT_ROLL_MODE = "dnd-cs:roll-mode";
var skillBonus = (c, key) => {
  var _a2, _b2;
  const s = SKILLS[key];
  const level = ((_a2 = c.data.expertise) != null ? _a2 : []).includes(key) ? 2 : ((_b2 = c.data.skills) != null ? _b2 : []).includes(key) ? 1 : 0;
  return { level, bonus: c.mods[s.ability] + c.prof * level };
};
var passivePerception = (c) => 10 + skillBonus(c, "perception").bonus;
var line = (el, parts) => el.createSpan({ text: parts.filter(Boolean).join(" \xB7 "), cls: "cs-line" });
var subtitle = (c) => {
  var _a2;
  return [c.data.race, c.data.class && `${c.data.class} ${(_a2 = c.data.level) != null ? _a2 : 1}`, c.data.background, c.data.alignment, c.data.xp !== void 0 ? `${c.data.xp} XP` : void 0].filter(Boolean).join(" \xB7 ");
};
var header = {
  id: "header",
  label: "Header",
  bare: true,
  render(el, c) {
    const head = el.createDiv({ cls: "cs-header" });
    const titles = head.createDiv({ cls: "cs-titles" });
    if (c.o.showTitle) titles.createDiv({ text: c.name, cls: "cs-name" });
    const sub = subtitle(c);
    if (sub) titles.createDiv({ text: sub, cls: "cs-subtitle" });
    const actions = head.createDiv({ cls: "cs-actions" });
    if (c.rolls) {
      const modeBtn = actions.createEl("button", { cls: "cs-btn" });
      const update = () => {
        const mode = c.plugin.settings.rollMode;
        modeBtn.setText(ROLL_MODE_LABELS[mode]);
        modeBtn.toggleClass("mod-cta", mode !== "normal");
      };
      update();
      c.on(modeBtn, "click", () => c.plugin.cycleRollMode());
      c.o.component.registerEvent(c.app.workspace.on(EVENT_ROLL_MODE, update));
    }
    const short = actions.createEl("button", { text: "Short rest", cls: "cs-btn" });
    short.setAttr("title", "Spend Hit Dice, recharge features with recharge: short");
    c.on(short, "click", () => c.plugin.shortRest(c.file));
    const long = actions.createEl("button", { text: "Long rest", cls: "cs-btn" });
    long.setAttr("title", "Full HP, spell slots, feature uses, half of your Hit Dice");
    c.on(long, "click", () => c.plugin.longRest(c.file));
    const editBtn = actions.createEl("button", { text: "Edit", cls: "cs-btn" });
    editBtn.setAttr("title", "Edit the character without touching YAML");
    c.on(editBtn, "click", () => c.edit());
    const fight = actions.createEl("button", { text: "To combat", cls: "cs-btn" });
    fight.setAttr("title", "Add this character to the initiative tracker");
    c.on(fight, "click", () => c.plugin.encounter.addCharacter(c.file));
  },
  compact(el, c) {
    if (c.o.showTitle) el.createSpan({ text: c.name, cls: "cs-strong" });
    const sub = subtitle(c);
    if (sub) el.createSpan({ text: `${c.o.showTitle ? " \u2014 " : ""}${sub}`, cls: "cs-subtitle" });
  },
  cell(el, c) {
    var _a2;
    el.setText([c.data.class && `${c.data.class} ${(_a2 = c.data.level) != null ? _a2 : 1}`, c.data.race].filter(Boolean).join(", ") || "\u2014");
  }
};
function maxLabel(parent, c) {
  const base = maxHp(c.data);
  const max2 = maxHp(c.data, c.state);
  const el = parent.createSpan({ text: `/ ${max2}`, cls: "cs-label" });
  if (max2 !== base) {
    el.addClass("cs-hp-mod");
    el.setAttr("title", `Maximum ${base} ${fmt(max2 - base)} temporarily \u2014 resets on a long rest`);
  }
  return el;
}
function hpEditor(el, c, withBar) {
  const max2 = maxHp(c.data, c.state);
  const cur = currentHp(c.data, c.state);
  const wrap = el.createDiv({ cls: "cs-hp-edit" });
  c.numberInput(wrap, cur, (n) => c.updateState((s) => void (s.hp = n === void 0 ? void 0 : Math.max(0, Math.min(maxHp(c.data, s), n)))), { min: 0, max: max2, width: "4em" });
  maxLabel(wrap, c);
  wrap.createSpan({ text: "temp", cls: "cs-label cs-gap" });
  c.numberInput(wrap, c.state.temp_hp, (n) => c.updateState((s) => n ? s.temp_hp = n : delete s.temp_hp), { min: 0, width: "3.5em", placeholder: "0" });
  if (withBar) {
    const fill = el.createDiv({ cls: "cs-hp-bar" }).createDiv({ cls: "cs-hp-fill" });
    fill.style.width = `${max2 ? Math.round(cur / max2 * 100) : 0}%`;
  }
}
function maxModField(parent, c) {
  const f = parent.createDiv({ cls: "cs-inline-field" });
  f.createSpan({ text: "Temp. max HP", cls: "cs-label" });
  const input = c.numberInput(
    f,
    c.state.temp_max_hp,
    (n) => c.updateState((s) => {
      if (n) s.temp_max_hp = n;
      else delete s.temp_max_hp;
      const m = maxHp(c.data, s);
      if (s.hp !== void 0 && s.hp > m) s.hp = m;
    }),
    { width: "4em", placeholder: "\xB10" }
  );
  input.setAttr("aria-label", "Temporary change to max HP");
  input.setAttr("title", "e.g. 5 from Aid or -7 from life drain; resets on a long rest");
}
var hpText = (c) => `${currentHp(c.data, c.state)}/${maxHp(c.data, c.state)}${c.state.temp_hp ? ` (+${c.state.temp_hp})` : ""}`;
var hp = {
  id: "hp",
  label: "Hit points",
  render(el, c) {
    hpEditor(el, c, true);
    maxModField(el.createDiv({ cls: "cs-combat-extra" }), c);
  },
  compact(el, c) {
    el.createSpan({ text: "HP ", cls: "cs-label" });
    hpEditor(el, c, false);
    if (c.state.temp_max_hp) maxModField(el, c);
  },
  cell(el, c) {
    el.setText(hpText(c));
  }
};
var combat = {
  id: "combat",
  label: "Combat",
  render(el, c) {
    var _a2, _b2, _c, _d, _e, _f, _g;
    const d = c.data;
    const grid2 = el.createDiv({ cls: "cs-combat" });
    c.box(grid2, "AC", String((_a2 = d.ac) != null ? _a2 : 10));
    const hpBox = grid2.createDiv({ cls: "cs-box cs-hp" });
    hpEditor(hpBox, c, true);
    hpBox.createDiv({ text: "HP", cls: "cs-label" });
    c.box(grid2, "Speed", String((_b2 = d.speed) != null ? _b2 : "30 ft."));
    const init = initiativeBonus(d);
    c.rollable(c.box(grid2, "Initiative", fmt(init)), "Initiative", init);
    c.box(grid2, "Proficiency", fmt(c.prof));
    c.box(grid2, "Passive Perception", String(passivePerception(c)));
    const extra = el.createDiv({ cls: "cs-combat-extra" });
    maxModField(extra, c);
    const total = hitDiceTotal(d);
    const die = hitDieType(d);
    const hd = extra.createDiv({ cls: "cs-inline-field" });
    hd.createSpan({ text: `Hit Dice${die ? ` (d${die})` : ""}`, cls: "cs-label" });
    c.checkboxes(hd, Math.min(total, 20), (_c = c.state.hit_dice_used) != null ? _c : 0, (n) => c.updateState((s) => void (s.hit_dice_used = n)), "Spent die");
    const death = extra.createDiv({ cls: "cs-inline-field" });
    death.createSpan({ text: "Death saves \u2014 successes", cls: "cs-label" });
    c.checkboxes(death, 3, (_e = (_d = c.state.death) == null ? void 0 : _d.success) != null ? _e : 0, (n) => c.updateState((s) => void (s.death = { ...s.death, success: n })), "Success");
    death.createSpan({ text: "failures", cls: "cs-label" });
    c.checkboxes(death, 3, (_g = (_f = c.state.death) == null ? void 0 : _f.fail) != null ? _g : 0, (n) => c.updateState((s) => void (s.death = { ...s.death, fail: n })), "Failure");
    const insp = extra.createEl("label", { cls: "cs-inline-field" });
    const cb = insp.createEl("input", { cls: "cs-check" });
    cb.type = "checkbox";
    cb.checked = !!c.state.inspiration;
    c.on(cb, "change", () => c.updateState((s) => cb.checked ? s.inspiration = true : delete s.inspiration));
    insp.createSpan({ text: "Inspiration", cls: "cs-label" });
  },
  compact(el, c) {
    var _a2, _b2;
    const d = c.data;
    line(el, [`AC ${(_a2 = d.ac) != null ? _a2 : 10}`, `HP ${hpText(c)}`, `Speed ${(_b2 = d.speed) != null ? _b2 : "30 ft."}`, `Initiative ${fmt(initiativeBonus(d))}`, `Proficiency ${fmt(c.prof)}`, `PP ${passivePerception(c)}`, c.state.inspiration && "Inspiration"]);
  }
};
var ac = {
  id: "ac",
  label: "AC",
  render(el, c) {
    var _a2;
    c.box(el, "AC", String((_a2 = c.data.ac) != null ? _a2 : 10));
  },
  compact(el, c) {
    var _a2;
    el.setText(`AC ${(_a2 = c.data.ac) != null ? _a2 : 10}`);
  },
  cell(el, c) {
    var _a2;
    el.setText(String((_a2 = c.data.ac) != null ? _a2 : 10));
  }
};
var passive = {
  id: "passive",
  label: "Passive Perception",
  render(el, c) {
    c.box(el, "Passive Perception", String(passivePerception(c)));
  },
  compact(el, c) {
    el.setText(`Passive Perception ${passivePerception(c)}`);
  },
  cell(el, c) {
    el.setText(String(passivePerception(c)));
  }
};
var conditions = {
  id: "conditions",
  label: "Conditions",
  render(el, c) {
    var _a2;
    const input = el.createEl("input", { cls: "cs-text", attr: { type: "text", placeholder: "e.g. poisoned, prone" } });
    input.value = ((_a2 = c.state.conditions) != null ? _a2 : []).join(", ");
    c.on(
      input,
      "change",
      () => c.updateState((s) => {
        const list2 = input.value.split(",").map((x) => x.trim()).filter(Boolean);
        if (list2.length) s.conditions = list2;
        else delete s.conditions;
      })
    );
  },
  compact(el, c) {
    var _a2;
    el.setText(`Conditions: ${((_a2 = c.state.conditions) != null ? _a2 : []).join(", ") || "\u2014"}`);
  },
  cell(el, c) {
    var _a2;
    el.setText(((_a2 = c.state.conditions) != null ? _a2 : []).join(", ") || "\u2014");
  }
};
var abilities = {
  id: "abilities",
  label: "Abilities",
  render(el, c) {
    var _a2;
    const grid2 = el.createDiv({ cls: "cs-abilities" });
    const saves2 = new Set((_a2 = c.data.saves) != null ? _a2 : []);
    const scores = c.data.stats;
    for (const a of ABILITIES) {
      const cell2 = grid2.createDiv({ cls: "cs-ability" });
      cell2.createDiv({ text: ABILITY_LABELS[a], cls: "cs-label" });
      const modEl = cell2.createDiv({ text: fmt(c.mods[a]), cls: "cs-mod" });
      c.rollable(modEl, `${ABILITY_LABELS[a]} check`, c.mods[a]);
      const score = Array.isArray(scores) ? scores[ABILITIES.indexOf(a)] : scores == null ? void 0 : scores[a];
      cell2.createDiv({ text: String(score != null ? score : 10), cls: "cs-score" });
      const save = c.mods[a] + (saves2.has(a) ? c.prof : 0);
      const saveEl = cell2.createDiv({ cls: "cs-save" });
      const dot = saveEl.createSpan({ text: saves2.has(a) ? "\u25CF" : "\u25CB", cls: "cs-dot" });
      dot.setAttr("title", "Saving throw proficiency \u2014 click to change");
      c.on(dot, "click", () => c.updateData((d) => toggleSave(d, a)));
      const sv = saveEl.createSpan({ text: ` save ${fmt(save)}` });
      c.rollable(sv, `${ABILITY_LABELS[a]} save`, save);
    }
  },
  compact(el, c) {
    line(el, ABILITIES.map((a) => `${ABILITY_LABELS[a]} ${fmt(c.mods[a])}`));
  },
  cell(el, c) {
    el.setText(ABILITIES.map((a) => `${ABILITY_LABELS[a][0]}${fmt(c.mods[a])}`).join(" "));
  }
};
var saves = {
  id: "saves",
  label: "Saving throws",
  render(el, c) {
    var _a2;
    const saves2 = new Set((_a2 = c.data.saves) != null ? _a2 : []);
    for (const a of ABILITIES) {
      const bonus = c.mods[a] + (saves2.has(a) ? c.prof : 0);
      c.profRow(el, ABILITY_LABELS[a], bonus, saves2.has(a) ? 1 : 0, () => c.updateData((d) => toggleSave(d, a)), `${ABILITY_LABELS[a]} save`);
    }
  },
  compact(el, c) {
    var _a2;
    const saves2 = new Set((_a2 = c.data.saves) != null ? _a2 : []);
    ABILITIES.forEach((a, i) => {
      if (i) el.appendText(", ");
      el.createSpan({ text: `${ABILITY_LABELS[a]} ${fmt(c.mods[a] + (saves2.has(a) ? c.prof : 0))}`, cls: saves2.has(a) ? "cs-strong" : "" });
    });
  }
};
var skillList = (c, compactDefault) => {
  const filter = c.o.filters.skills;
  const all = Object.entries(SKILLS).sort((x, y) => x[1].label.localeCompare(y[1].label, "en"));
  if (filter == null ? void 0 : filter.length) return all.filter(([k, s]) => filter.includes(k) || filter.includes(s.label.toLowerCase()));
  return compactDefault ? all.filter(([k]) => skillBonus(c, k).level > 0) : all;
};
var skills = {
  id: "skills",
  label: "Skills",
  render(el, c) {
    const list2 = el.createDiv({ cls: "cs-skill-list" });
    for (const [key, s] of skillList(c, false)) {
      const { level, bonus } = skillBonus(c, key);
      c.profRow(list2, `${s.label} (${ABILITY_LABELS[s.ability]})`, bonus, level, () => c.updateData((d) => cycleSkill(d, key)), s.label);
    }
  },
  compact(el, c) {
    const list2 = skillList(c, true);
    if (!list2.length) return void el.setText("\u2014");
    list2.forEach(([key, s], i) => {
      if (i) el.appendText(", ");
      const { level, bonus } = skillBonus(c, key);
      el.createSpan({ text: `${s.label} ${fmt(bonus)}${level === 2 ? "\u25C6" : ""}`, cls: level ? "cs-strong" : "" });
    });
  }
};

// src/sections/gear.ts
var import_obsidian4 = require("obsidian");
var toHit = (c, a) => {
  var _a2, _b2;
  const bonus = c.num(a.bonus);
  return { hit: c.mods[(_a2 = a.ability) != null ? _a2 : "str"] + (a.proficient === false ? 0 : c.prof) + ((_b2 = bonus.value) != null ? _b2 : 0), error: bonus.error };
};
var attacks = {
  id: "attacks",
  label: "Attacks",
  empty: (c) => {
    var _a2;
    return !((_a2 = c.data.attacks) == null ? void 0 : _a2.length);
  },
  render(el, c) {
    var _a2;
    const list2 = (_a2 = c.data.attacks) != null ? _a2 : [];
    if (!list2.length) {
      el.createDiv({ text: "No attacks.", cls: "cs-empty" });
      const add = el.createEl("button", { text: "+ Add attack", cls: "cs-btn cs-add" });
      return void c.on(add, "click", () => c.edit((d) => {
        var _a3;
        return { ...d, attacks: [...(_a3 = d.attacks) != null ? _a3 : [], { name: "" }] };
      }));
    }
    const table = el.createEl("table", { cls: "cs-table" });
    const head = table.createEl("tr");
    ["Weapon", "To hit", "Damage", ""].forEach((h) => head.createEl("th", { text: h }));
    for (const [index, a] of list2.entries()) {
      const tr = table.createEl("tr");
      const name = tr.createEl("td");
      c.markdown(c.linkName(a.name, "item").text, name.createSpan({ cls: "cs-inline-md" }));
      if (a.notes) name.setAttr("title", c.t(a.notes));
      const { hit, error } = toHit(c, a);
      const hitCell = tr.createEl("td", { text: fmt(hit), cls: "cs-strong" });
      if (error) c.numError(hitCell, a.bonus, error);
      c.rollable(hitCell, `${a.name} \u2014 to hit`, hit);
      const dmg = tr.createEl("td");
      if (a.damage) c.dice(dmg, c.t(a.damage), `${a.name} \u2014 damage`);
      c.rowMenu(tr.createEl("td", { cls: "cs-row-menu-cell" }), [
        { title: "Edit attacks", icon: "pencil", run: () => c.edit() },
        { title: `Remove ${a.name}`, icon: "trash-2", warning: true, run: () => c.changeWithUndo(`Removed attack: ${a.name}.`, (d) => {
          var _a3;
          return { ...d, attacks: ((_a3 = d.attacks) != null ? _a3 : []).filter((_, i) => i !== index) };
        }) }
      ], tr);
    }
  },
  compact(el, c) {
    var _a2;
    const list2 = (_a2 = c.data.attacks) != null ? _a2 : [];
    el.setText(list2.length ? list2.map((a) => `${a.name} ${fmt(toHit(c, a).hit)}${a.damage ? ` (${c.t(a.damage)})` : ""}`).join(", ") : "\u2014");
  }
};
function itemRows(c) {
  var _a2, _b2;
  const equippedOnly = (_a2 = c.o.filters.inventory) == null ? void 0 : _a2.equipped_only;
  return ((_b2 = c.data.inventory) != null ? _b2 : []).map((raw, index) => ({ index, it: normalizeItem(raw) })).filter((r) => !equippedOnly || r.it.equipped);
}
var inventory = {
  id: "inventory",
  label: "Inventory",
  // Ekwipunek pokazujemy zawsze — przy pustym jest przycisk „Dodaj przedmiot”
  render(el, c) {
    var _a2, _b2, _c, _d;
    const rows = itemRows(c);
    if (!rows.length) {
      el.createDiv({ text: ((_a2 = c.data.inventory) != null ? _a2 : []).length ? "No equipped items." : "No items.", cls: "cs-empty" });
      return void c.addButton(el, "item");
    }
    const table = el.createEl("table", { cls: "cs-table cs-inventory" });
    const head = table.createEl("tr");
    ["Equipped", "Item", "Qty", "Weight", "Attuned", ""].forEach((h) => head.createEl("th", { text: h }));
    let totalWeight = 0;
    let attuned = 0;
    for (const { index, it } of ((_b2 = c.data.inventory) != null ? _b2 : []).map((raw, index2) => ({ index: index2, it: normalizeItem(raw) }))) {
      const { fm } = c.linkName(it.name, "item");
      const unit = (_c = it.weight) != null ? _c : typeof (fm == null ? void 0 : fm.weight) === "number" ? fm.weight : void 0;
      if (unit) totalWeight += unit * ((_d = it.qty) != null ? _d : 1);
      if (it.attuned) attuned++;
      if (!rows.some((r) => r.index === index)) continue;
      itemRow(table, c, index, it);
    }
    const foot = el.createDiv({ cls: "cs-inv-foot" });
    foot.createSpan({ text: `Total weight: ${+totalWeight.toFixed(2)} lb` });
    const att = foot.createSpan({ text: `Attuned: ${attuned}/3` });
    if (attuned > 3) att.addClass("cs-error-text");
    c.addButton(foot, "item");
  },
  compact(el, c) {
    var _a2;
    const all = ((_a2 = c.data.inventory) != null ? _a2 : []).map(normalizeItem);
    const shown = all.some((i) => i.equipped) ? all.filter((i) => i.equipped) : all;
    if (!shown.length) return void el.setText("\u2014");
    shown.forEach((it, i) => {
      var _a3;
      if (i) el.appendText(", ");
      const s = el.createSpan({ cls: "cs-inline-md" });
      c.markdown(`${c.linkName(it.name, "item").text}${((_a3 = it.qty) != null ? _a3 : 1) > 1 ? ` \xD7${it.qty}` : ""}`, s);
    });
  }
};
function itemRow(table, c, index, it) {
  var _a2, _b2;
  const { text: text2, fm } = c.linkName(it.name, "item");
  const qty = (_a2 = it.qty) != null ? _a2 : 1;
  const unit = (_b2 = it.weight) != null ? _b2 : typeof (fm == null ? void 0 : fm.weight) === "number" ? fm.weight : void 0;
  const needsAttune = (fm == null ? void 0 : fm.attunement) === true || !!it.attuned;
  const tr = table.createEl("tr");
  if (it.equipped) tr.addClass("is-equipped");
  const flag = (cell2, key, checked) => {
    const cb = cell2.createEl("input", { cls: "cs-check" });
    cb.type = "checkbox";
    cb.checked = checked;
    c.on(cb, "change", () => c.updateData((d) => toggleInventoryFlag(d, index, key)));
  };
  flag(tr.createEl("td"), "equipped", !!it.equipped);
  const nameCell = tr.createEl("td");
  c.markdown(text2, nameCell.createSpan({ cls: "cs-inline-md" }));
  const sub = [typeof (fm == null ? void 0 : fm.rarity) === "string" ? fm.rarity : void 0, typeof (fm == null ? void 0 : fm.damage) === "string" ? c.t(fm.damage) : void 0, it.notes && c.t(it.notes)].filter(Boolean).join(" \xB7 ");
  if (sub) nameCell.createDiv({ text: sub, cls: "cs-spell-meta" });
  tr.createEl("td", { text: String(qty) });
  tr.createEl("td", { text: unit !== void 0 ? `${+(unit * qty).toFixed(2)} lb` : "\u2014" });
  const att = tr.createEl("td");
  if (needsAttune) flag(att, "attuned", !!it.attuned);
  const label = spellKey(it.name);
  const actions = [
    { title: "Quantity +1", icon: "plus", run: () => c.updateData((d) => setQty(d, index, qty + 1)) }
  ];
  if (qty > 1) actions.push({ title: "Quantity \u22121", icon: "minus", run: () => c.updateData((d) => setQty(d, index, qty - 1)) });
  if (typeof (fm == null ? void 0 : fm.damage) === "string")
    actions.push({
      title: "Add as attack",
      icon: "swords",
      run: () => c.updateData((d) => {
        var _a3;
        new import_obsidian4.Notice(`Attack added: ${label}`);
        return { ...d, attacks: [...(_a3 = d.attacks) != null ? _a3 : [], weaponAttack(label, fm, c.mods)] };
      })
    });
  actions.push({ title: "Edit inventory", icon: "pencil", run: () => c.edit() });
  actions.push({
    title: `Remove ${label}`,
    icon: "trash-2",
    warning: true,
    run: () => c.changeWithUndo(`Removed from inventory: ${label}.`, (d) => {
      var _a3;
      return { ...d, inventory: ((_a3 = d.inventory) != null ? _a3 : []).filter((_, i) => i !== index) };
    })
  });
  c.rowMenu(tr.createEl("td", { cls: "cs-row-menu-cell" }), actions, tr);
}
function setQty(d, index, qty) {
  var _a2;
  const inventory3 = ((_a2 = d.inventory) != null ? _a2 : []).map((raw, i) => {
    if (i !== index) return raw;
    const item = { ...normalizeItem(raw) };
    if (qty <= 1) delete item.qty;
    else item.qty = qty;
    return Object.keys(item).length === 1 && typeof raw === "string" ? item.name : item;
  });
  return { ...d, inventory: inventory3 };
}
var COINS = [["cp", "CP"], ["sp", "SP"], ["ep", "EP"], ["gp", "GP"], ["pp", "PP"]];
var coins = (c) => {
  var _a2, _b2;
  return { ...(_a2 = c.data.coins) != null ? _a2 : {}, ...(_b2 = c.state.coins) != null ? _b2 : {} };
};
var coinsSection = {
  id: "coins",
  label: "Coins",
  empty: (c) => !c.data.coins && !c.state.coins,
  render(el, c) {
    const wrap = el.createDiv({ cls: "cs-coins" });
    const now = coins(c);
    for (const [key, label] of COINS) {
      const f = wrap.createEl("label", { cls: "cs-coin" });
      f.createSpan({ text: label, cls: "cs-label" });
      c.numberInput(f, now[key], (n) => c.updateState((s) => {
        var _a2;
        return void (s.coins = { ...coins(c), ...(_a2 = s.coins) != null ? _a2 : {}, [key]: n != null ? n : 0 });
      }), { min: 0, width: "5em", placeholder: "0" });
    }
  },
  compact(el, c) {
    const now = coins(c);
    el.setText(COINS.filter(([k]) => now[k]).map(([k, l]) => `${now[k]} ${l}`).join(" \xB7 ") || "\u2014");
  }
};

// src/sections/magic.ts
var import_obsidian5 = require("obsidian");
function slotLevels(c) {
  var _a2, _b2;
  const slots = (_b2 = (_a2 = c.data.spellcasting) == null ? void 0 : _a2.slots) != null ? _b2 : {};
  return Object.keys(slots).map(Number).filter((l) => {
    var _a3;
    return l >= 1 && l <= 9 && ((_a3 = slots[String(l)]) != null ? _a3 : 0) > 0;
  }).sort((a, b) => a - b);
}
var slotMax = (c, lvl) => {
  var _a2, _b2, _c;
  return (_c = (_b2 = (_a2 = c.data.spellcasting) == null ? void 0 : _a2.slots) == null ? void 0 : _b2[String(lvl)]) != null ? _c : 0;
};
var slotUsed = (c, lvl) => {
  var _a2, _b2;
  return Math.min(slotMax(c, lvl), (_b2 = (_a2 = c.state.slots_used) == null ? void 0 : _a2[String(lvl)]) != null ? _b2 : 0);
};
function preparedSet(c) {
  var _a2;
  if (c.state.prepared) return new Set(c.state.prepared);
  return new Set(((_a2 = c.data.spells) != null ? _a2 : []).map(normalizeSpell).filter((s) => s.prepared).map((s) => spellKey(s.name)));
}
function spellRows(c, ignoreFilters = false) {
  var _a2;
  const prepared = preparedSet(c);
  const f = ignoreFilters ? void 0 : c.o.filters.spells;
  return ((_a2 = c.data.spells) != null ? _a2 : []).map(normalizeSpell).map((raw) => {
    var _a3;
    const key = spellKey(raw.name);
    const sp = c.enrichSpell(raw);
    const lvl = Math.max(0, Math.min(9, (_a3 = sp.level) != null ? _a3 : 0));
    return { key, sp, lvl, prepared: lvl === 0 || !!sp.always || prepared.has(key) };
  }).filter((r) => {
    var _a3;
    return (!(f == null ? void 0 : f.prepared_only) || r.prepared) && (!((_a3 = f == null ? void 0 : f.levels) == null ? void 0 : _a3.length) || f.levels.includes(r.lvl));
  });
}
var byLevel = (rows) => {
  var _a2;
  const m = /* @__PURE__ */ new Map();
  for (const r of rows) m.set(r.lvl, [...(_a2 = m.get(r.lvl)) != null ? _a2 : [], r]);
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
};
var levelLabel = (lvl) => lvl === 0 ? "Cantrips" : `Level ${lvl}`;
var spellcasting = {
  id: "spellcasting",
  label: "Spellcasting",
  empty: (c) => !c.data.spellcasting,
  render(el, c) {
    const sc = c.data.spellcasting;
    if (!sc) return void el.createDiv({ text: "None \u2014 add `spellcasting` to the character block.", cls: "cs-empty" });
    if (sc.ability) {
      const mod2 = c.mods[sc.ability];
      const chips = el.createDiv({ cls: "cs-chips" });
      c.chip(chips, "Ability", ABILITY_LABELS[sc.ability]);
      c.chip(chips, "Save DC", String(8 + c.prof + mod2));
      const atk = c.prof + mod2;
      c.rollable(c.chip(chips, "Spell attack", fmt(atk)), "Spell attack", atk);
      const prep = spellRows(c, true).filter((r) => r.lvl > 0 && r.prepared).length;
      c.chip(chips, "Prepared", String(prep));
    }
    const levels = slotLevels(c);
    if (!levels.length) return;
    const slots = el.createDiv({ cls: "cs-slots" });
    for (const lvl of levels) {
      const row = slots.createDiv({ cls: "cs-slot-row" });
      row.createSpan({ text: `Lvl ${lvl}`, cls: "cs-slot-label" });
      const max2 = slotMax(c, lvl);
      const used = slotUsed(c, lvl);
      c.checkboxes(row, max2, used, (n) => c.updateState((s) => {
        var _a2;
        return void (s.slots_used = { ...(_a2 = s.slots_used) != null ? _a2 : {}, [String(lvl)]: n });
      }), `Used level ${lvl} slot`);
      row.createSpan({ text: `${max2 - used}/${max2}`, cls: "cs-slot-count" });
    }
  },
  compact(el, c) {
    const sc = c.data.spellcasting;
    if (!sc) return void el.setText("\u2014");
    const parts = [];
    if (sc.ability) {
      const mod2 = c.mods[sc.ability];
      parts.push(ABILITY_LABELS[sc.ability], `DC ${8 + c.prof + mod2}`, `attack ${fmt(c.prof + mod2)}`);
    }
    const lv = slotLevels(c);
    if (lv.length) parts.push(`slots ${lv.map((l) => `${l}: ${slotMax(c, l) - slotUsed(c, l)}/${slotMax(c, l)}`).join(", ")}`);
    el.setText(parts.join(" \xB7 "));
  },
  cell(el, c) {
    const sc = c.data.spellcasting;
    el.setText((sc == null ? void 0 : sc.ability) ? `DC ${8 + c.prof + c.mods[sc.ability]}` : "\u2014");
  }
};
async function togglePrepared(c, key) {
  const defaults = preparedSet(c);
  await c.updateState((s) => {
    var _a2;
    const set2 = new Set((_a2 = s.prepared) != null ? _a2 : defaults);
    if (set2.has(key)) set2.delete(key);
    else set2.add(key);
    s.prepared = [...set2];
  });
}
async function castSpell(c, r) {
  if (!r.prepared) return void new import_obsidian5.Notice(`${r.key} is not prepared.`);
  let lvl = 0;
  for (let l = r.lvl; l <= 9; l++)
    if (slotMax(c, l) - slotUsed(c, l) > 0) {
      lvl = l;
      break;
    }
  if (!lvl) return void new import_obsidian5.Notice(`No free spell slots of level ${r.lvl} or higher.`);
  await c.updateState((s) => {
    var _a2, _b2, _c;
    return void (s.slots_used = { ...(_a2 = s.slots_used) != null ? _a2 : {}, [String(lvl)]: ((_c = (_b2 = s.slots_used) == null ? void 0 : _b2[String(lvl)]) != null ? _c : 0) + 1 });
  });
  new import_obsidian5.Notice(`Cast: ${r.key}${lvl > r.lvl ? ` (upcast to level ${lvl})` : ` (level ${lvl} slot)`}${r.sp.concentration ? " \u2014 remember concentration" : ""}`);
}
function spellActions(c, r) {
  var _a2;
  const index = ((_a2 = c.data.spells) != null ? _a2 : []).findIndex((s) => spellKey(normalizeSpell(s).name) === r.key);
  const setAlways = (on) => c.updateData((d) => {
    var _a3;
    return {
      ...d,
      spells: ((_a3 = d.spells) != null ? _a3 : []).map((s, i) => {
        if (i !== index) return s;
        const sp = { ...normalizeSpell(s) };
        if (on) sp.always = true;
        else delete sp.always;
        return Object.keys(sp).length === 1 ? sp.name : sp;
      })
    };
  });
  const actions = [];
  if (r.lvl > 0) actions.push(r.sp.always ? { title: "Not always prepared", icon: "circle", run: () => setAlways(false) } : { title: "Always prepared", icon: "check-circle", run: () => setAlways(true) });
  actions.push({ title: "Edit spells", icon: "pencil", run: () => c.edit() });
  actions.push({
    title: `Remove ${r.key}`,
    icon: "trash-2",
    warning: true,
    run: () => c.changeWithUndo(`Removed spell: ${r.key}.`, (d) => {
      var _a3;
      return { ...d, spells: ((_a3 = d.spells) != null ? _a3 : []).filter((_, i) => i !== index) };
    })
  });
  return actions;
}
var spells = {
  id: "spells",
  label: "Spells",
  // Postać czarująca (ze `spellcasting`) widzi sekcję także bez czarów — z przyciskiem „Dodaj czar”
  empty: (c) => {
    var _a2;
    return !((_a2 = c.data.spells) != null ? _a2 : []).length && !c.data.spellcasting;
  },
  render(el, c) {
    var _a2, _b2;
    const rows = spellRows(c);
    if (!rows.length) {
      el.createDiv({ text: ((_a2 = c.data.spells) != null ? _a2 : []).length ? "No spells match the filter." : "No spells.", cls: "cs-empty" });
      return void c.addButton(el, "spell");
    }
    const list2 = el.createDiv({ cls: "cs-spell-list" });
    if (!((_b2 = c.o.filters.spells) == null ? void 0 : _b2.prepared_only) && rows.some((r) => !r.prepared)) {
      const btn = el.createEl("button", { text: "Prepared only", cls: "cs-btn cs-filter" });
      el.insertBefore(btn, list2);
      c.on(btn, "click", () => {
        const on = !list2.hasClass("cs-only-prepared");
        list2.toggleClass("cs-only-prepared", on);
        btn.toggleClass("mod-cta", on);
      });
    }
    for (const [lvl, group] of byLevel(rows)) {
      const g = list2.createDiv({ cls: "cs-spell-group" });
      if (!group.some((r) => r.prepared)) g.addClass("is-all-unprepared");
      g.createDiv({ text: levelLabel(lvl), cls: "cs-spell-level" });
      for (const r of group) {
        const row = g.createDiv({ cls: "cs-spell" });
        if (!r.prepared) row.addClass("is-unprepared");
        if (r.sp.notes) row.setAttr("title", r.sp.notes);
        if (r.lvl > 0) {
          const cb = row.createEl("input", { cls: "cs-prep" });
          cb.type = "checkbox";
          cb.checked = r.prepared;
          cb.disabled = !!r.sp.always;
          cb.setAttr("title", r.sp.always ? "Always prepared" : "Prepared");
          c.on(cb, "change", () => togglePrepared(c, r.key));
        } else row.createSpan({ cls: "cs-prep-spacer" });
        const main = row.createDiv({ cls: "cs-spell-main" });
        c.markdown(r.sp.name, main.createSpan({ cls: "cs-inline-md" }));
        if (r.sp.concentration) main.createSpan({ text: "C", cls: "cs-tag", attr: { title: "Concentration" } });
        if (r.sp.ritual) main.createSpan({ text: "R", cls: "cs-tag", attr: { title: "Ritual" } });
        const meta = [r.sp.school, r.sp.time, r.sp.range].filter(Boolean).join(" \xB7 ");
        if (meta) main.createDiv({ text: meta, cls: "cs-spell-meta" });
        const right = row.createDiv({ cls: "cs-spell-actions" });
        if (r.sp.damage) c.dice(right.createSpan(), r.sp.damage, `${r.key} \u2014 roll`);
        if (c.rolls && r.lvl > 0) {
          const cast = right.createEl("button", { text: "Cast", cls: "cs-btn cs-btn-small" });
          c.on(cast, "click", () => castSpell(c, r));
        }
        c.rowMenu(right, spellActions(c, r), row);
      }
    }
    c.addButton(el.createDiv({ cls: "cs-add-row" }), "spell");
  },
  compact(el, c) {
    const groups = byLevel(spellRows(c));
    if (!groups.length) return void el.setText("\u2014");
    for (const [lvl, group] of groups) {
      const p = el.createDiv({ cls: "cs-compact-line" });
      p.createSpan({ text: `${levelLabel(lvl)}: `, cls: "cs-label" });
      group.forEach((r, i) => {
        if (i) p.appendText(", ");
        const s = p.createSpan({ cls: `cs-inline-md${r.prepared ? "" : " is-unprepared"}` });
        c.markdown(r.sp.name, s);
      });
    }
  }
};

// src/sections/text.ts
function rechargeNote(parent, recharge) {
  if (recharge) parent.createSpan({ text: recharge === "short" ? " (short rest)" : " (long rest)", cls: "cs-label" });
}
var featName = (f) => typeof f === "string" ? f : f.name;
function featureList(el, c, key, compact) {
  var _a2, _b2, _c;
  const list2 = (_a2 = c.data[key]) != null ? _a2 : [];
  const noun = key === "features" ? "feature" : "feat";
  if (!list2.length) {
    if (compact) return void el.setText("\u2014");
    el.createDiv({ text: key === "features" ? "No features." : "No feats.", cls: "cs-empty" });
    const add = el.createEl("button", { text: `+ Add ${noun}`, cls: "cs-btn cs-add" });
    return void c.on(add, "click", () => c.edit((d) => {
      var _a3;
      return { ...d, [key]: [...(_a3 = d[key]) != null ? _a3 : [], { name: "" }] };
    }));
  }
  if (compact) return void el.setText(list2.map(featName).join(", "));
  const ul = el.createEl("ul", { cls: "cs-features" });
  for (const [index, f] of list2.entries()) {
    const li = ul.createEl("li");
    const menu = () => c.rowMenu(li, [
      { title: `Edit ${key}`, icon: "pencil", run: () => c.edit() },
      { title: `Remove ${featName(f)}`, icon: "trash-2", warning: true, run: () => c.changeWithUndo(`Removed ${noun}: ${featName(f)}.`, (d) => {
        var _a3;
        return { ...d, [key]: ((_a3 = d[key]) != null ? _a3 : []).filter((_, i) => i !== index) };
      }) }
    ], li);
    if (typeof f === "string") {
      c.markdown(f, li.createSpan({ cls: "cs-inline-md" }));
      menu();
      continue;
    }
    li.createEl("strong", { text: f.name });
    const uses = c.num(f.uses);
    if (uses.error) c.numError(li, f.uses, uses.error);
    else if (uses.value && uses.value > 0) {
      const max2 = Math.min(uses.value, 20);
      const used = Math.min(max2, (_c = (_b2 = c.state.uses) == null ? void 0 : _b2[f.name]) != null ? _c : 0);
      li.appendText(" ");
      c.checkboxes(li, max2, used, (n) => c.updateState((s) => {
        var _a3;
        return void (s.uses = { ...(_a3 = s.uses) != null ? _a3 : {}, [f.name]: n });
      }), `${f.name} \u2014 use`);
      rechargeNote(li, f.recharge);
    }
    if (f.desc) {
      li.appendText(" \u2014 ");
      c.markdown(f.desc, li.createSpan({ cls: "cs-inline-md" }));
    }
    menu();
  }
}
var features = {
  id: "features",
  label: "Features",
  empty: (c) => {
    var _a2;
    return !((_a2 = c.data.features) == null ? void 0 : _a2.length);
  },
  render: (el, c) => featureList(el, c, "features", false),
  compact: (el, c) => featureList(el, c, "features", true)
};
var feats = {
  id: "feats",
  label: "Feats",
  empty: (c) => {
    var _a2;
    return !((_a2 = c.data.feats) == null ? void 0 : _a2.length);
  },
  render: (el, c) => featureList(el, c, "feats", false),
  compact: (el, c) => featureList(el, c, "feats", true)
};
var asText = (v) => Array.isArray(v) ? v.join(", ") : v != null ? v : "";
var PROFS = [["armor", "Armor"], ["weapons", "Weapons"], ["tools", "Tools"], ["languages", "Languages"]];
var proficiencies = {
  id: "proficiencies",
  label: "Proficiencies",
  empty: (c) => !c.data.proficiencies,
  render(el, c) {
    var _a2;
    const p = (_a2 = c.data.proficiencies) != null ? _a2 : {};
    const dl = el.createDiv({ cls: "cs-deflist" });
    for (const [k, label] of PROFS) {
      const v = asText(p[k]);
      if (!v) continue;
      const row = dl.createDiv();
      row.createSpan({ text: `${label}: `, cls: "cs-label" });
      row.appendText(v);
    }
    if (!dl.childElementCount) dl.setText("\u2014");
  },
  compact(el, c) {
    var _a2;
    const p = (_a2 = c.data.proficiencies) != null ? _a2 : {};
    el.setText(PROFS.map(([k, l]) => asText(p[k]) ? `${l}: ${asText(p[k])}` : "").filter(Boolean).join(" \xB7 ") || "\u2014");
  }
};
var PERSONALITY = [["traits", "Personality traits"], ["ideals", "Ideals"], ["bonds", "Bonds"], ["flaws", "Flaws"]];
var personality = {
  id: "personality",
  label: "Personality",
  empty: (c) => !c.data.personality,
  render(el, c) {
    var _a2;
    const p = (_a2 = c.data.personality) != null ? _a2 : {};
    for (const [k, label] of PERSONALITY) {
      if (!p[k]) continue;
      const row = el.createDiv({ cls: "cs-deflist" });
      row.createDiv({ text: label, cls: "cs-label" });
      c.markdown(p[k], row.createDiv());
    }
  }
};
var notes = {
  id: "notes",
  label: "Notes",
  empty: (c) => !c.data.notes,
  render(el, c) {
    if (c.data.notes) c.markdown(c.data.notes, el.createDiv({ cls: "cs-notes" }));
  }
};
function customValue(c, f) {
  var _a2, _b2;
  return (_b2 = (_a2 = c.state.custom) == null ? void 0 : _a2[f.id]) != null ? _b2 : f.default;
}
function saveCustom(c, id, value) {
  return c.updateState((s) => {
    var _a2;
    const custom2 = { ...(_a2 = s.custom) != null ? _a2 : {} };
    if (value === void 0 || value === "" || Array.isArray(value) && !value.length) delete custom2[id];
    else custom2[id] = value;
    if (Object.keys(custom2).length) s.custom = custom2;
    else delete s.custom;
  });
}
function renderCustomField(el, c, f, compact, withLabel = true) {
  var _a2;
  const row = el.createDiv({ cls: compact ? "cs-inline-field" : "cs-custom-row" });
  if (withLabel) row.createSpan({ text: f.name, cls: "cs-label" });
  const v = customValue(c, f);
  switch (f.type) {
    case "counter": {
      const m = c.num(f.max);
      if (m.error) c.numError(row, f.max, m.error);
      const max2 = Math.max(1, Math.min((_a2 = m.value) != null ? _a2 : 1, 30));
      const used = typeof v === "number" ? Math.min(max2, v) : 0;
      c.checkboxes(row, max2, used, (n) => saveCustom(c, f.id, n), f.name);
      rechargeNote(row, f.recharge);
      break;
    }
    case "check": {
      const cb = row.createEl("input", { cls: "cs-check" });
      cb.type = "checkbox";
      cb.checked = v === true;
      cb.setAttr("aria-label", f.name);
      c.on(cb, "change", () => saveCustom(c, f.id, cb.checked || void 0));
      break;
    }
    case "number": {
      const input = c.numberInput(row, typeof v === "number" ? v : void 0, (n) => saveCustom(c, f.id, n), { width: "5em", max: c.num(f.max).value });
      input.setAttr("aria-label", f.name);
      break;
    }
    case "list":
    case "text":
    default: {
      const input = row.createEl("input", { cls: "cs-text", attr: { type: "text", "aria-label": f.name } });
      input.value = Array.isArray(v) ? v.join(", ") : typeof v === "string" ? v : "";
      if (f.type === "list") input.placeholder = "comma-separated";
      c.on(
        input,
        "change",
        () => saveCustom(c, f.id, f.type === "list" ? input.value.split(",").map((x) => x.trim()).filter(Boolean) : input.value.trim())
      );
    }
  }
}
var customAll = {
  id: "custom",
  label: "Custom fields",
  empty: (c) => {
    var _a2;
    return !((_a2 = c.data.custom) == null ? void 0 : _a2.length);
  },
  render(el, c) {
    var _a2;
    for (const f of (_a2 = c.data.custom) != null ? _a2 : []) renderCustomField(el, c, f, false);
  },
  compact(el, c) {
    var _a2;
    for (const f of (_a2 = c.data.custom) != null ? _a2 : []) renderCustomField(el, c, f, true);
  }
};
function customOne(id) {
  const find = (c) => {
    var _a2;
    return ((_a2 = c.data.custom) != null ? _a2 : []).find((f) => f.id === id);
  };
  return {
    id: `custom.${id}`,
    label: id,
    empty: (c) => !find(c),
    render(el, c) {
      const f = find(c);
      if (f) renderCustomField(el, c, f, false, false);
      else el.createDiv({ text: `This character has no field "${id}" (add it under custom in the character block).`, cls: "cs-empty" });
    },
    compact(el, c) {
      const f = find(c);
      if (f) renderCustomField(el, c, f, true, false);
    },
    cell(el, c) {
      var _a2;
      const f = find(c);
      if (!f) return void el.setText("\u2014");
      const v = customValue(c, f);
      el.setText(f.type === "counter" ? `${typeof v === "number" ? v : 0}/${(_a2 = c.num(f.max).value) != null ? _a2 : 1}` : f.type === "check" ? v === true ? "\u2713" : "\u2014" : Array.isArray(v) ? v.join(", ") : v === void 0 ? "\u2014" : String(v));
    }
  };
}

// src/sections/edit.ts
function field(parent, label, cls = "") {
  const f = parent.createEl("label", { cls: `cs-edit-field ${cls}`.trim() });
  f.createSpan({ text: label, cls: "cs-label" });
  return f;
}
function text(parent, c, label, value, set2, opts = {}) {
  var _a2;
  const input = field(parent, label, opts.cls).createEl("input", { cls: "cs-text", attr: { type: "text", placeholder: (_a2 = opts.placeholder) != null ? _a2 : "" } });
  input.value = value != null ? value : "";
  c.on(input, "input", () => set2(input.value.trim() === "" ? void 0 : input.value));
  return input;
}
function area(parent, c, label, value, set2, rows = 3) {
  const ta = field(parent, label, "is-wide").createEl("textarea", { cls: "cs-edit-area" });
  ta.rows = rows;
  ta.value = value != null ? value : "";
  c.on(ta, "input", () => set2(ta.value.trim() === "" ? void 0 : ta.value));
  return ta;
}
function numOrFormula(v) {
  const t = v.trim();
  if (!t) return void 0;
  return /^-?\d+$/.test(t) ? parseInt(t, 10) : t;
}
function number(parent, c, label, value, set2, opts = {}) {
  const f = field(parent, label, "is-number");
  const wrap = f.createSpan({ cls: "cs-stepper" });
  const input = wrap.createEl("input", { cls: "cs-num", attr: { type: "number" } });
  if (opts.min !== void 0) input.min = String(opts.min);
  if (opts.max !== void 0) input.max = String(opts.max);
  if (opts.width) input.style.width = opts.width;
  input.value = value === void 0 ? "" : String(value);
  const commit = () => {
    const n = parseInt(input.value, 10);
    set2(Number.isNaN(n) ? void 0 : n);
  };
  c.on(input, "input", commit);
  if (opts.stepper) {
    const step = (d) => {
      var _a2, _b2;
      const n = (parseInt(input.value, 10) || 0) + d;
      input.value = String(Math.max((_a2 = opts.min) != null ? _a2 : -Infinity, Math.min((_b2 = opts.max) != null ? _b2 : Infinity, n)));
      commit();
      input.dispatchEvent(new Event("cs-step"));
    };
    const minus = wrap.createEl("button", { text: "\u2212", cls: "cs-step", attr: { "aria-label": `${label} \u22121` } });
    const plus = wrap.createEl("button", { text: "+", cls: "cs-step", attr: { "aria-label": `${label} +1` } });
    wrap.prepend(minus);
    c.on(minus, "click", (e) => (e.preventDefault(), step(-1)));
    c.on(plus, "click", (e) => (e.preventDefault(), step(1)));
  }
  return input;
}
function select(parent, c, label, value, options, set2) {
  const sel = field(parent, label).createEl("select", { cls: "dropdown" });
  for (const [v, l] of options) sel.createEl("option", { value: v, text: l });
  sel.value = value != null ? value : "";
  c.on(sel, "change", () => set2(sel.value || void 0));
  return sel;
}
function check(parent, c, label, value, set2) {
  const f = parent.createEl("label", { cls: "cs-edit-check" });
  const cb = f.createEl("input", { attr: { type: "checkbox" } });
  cb.checked = value;
  f.createSpan({ text: label });
  c.on(cb, "change", () => set2(cb.checked));
  return cb;
}
function put(c, key, value) {
  if (value === void 0) delete c.data[key];
  else c.data[key] = value;
}
var grid = (el) => el.createDiv({ cls: "cs-edit-grid" });
function addRow(el, c, label, fn) {
  const btn = el.createEl("button", { text: label, cls: "cs-btn cs-add" });
  c.on(btn, "click", () => c.updateData(fn));
  return btn;
}
function removeBtn(parent, c, title, fn) {
  const b = parent.createEl("button", { text: "\xD7", cls: "cs-btn cs-btn-small cs-edit-remove", attr: { "aria-label": title, title } });
  c.on(b, "click", () => c.updateData(fn));
}
var without = (list2, i) => (list2 != null ? list2 : []).filter((_, k) => k !== i);
var RECHARGE = [["", "\u2014"], ["short", "Short rest"], ["long", "Long rest"]];
var ABILITY_OPTIONS = ABILITIES.map((a) => [a, ABILITY_LABELS[a]]);
var header2 = (el, c) => {
  const g = grid(el.createDiv({ cls: "cs-module cs-edit-header" }).createDiv({ cls: "cs-module-body" }));
  text(g, c, "Name", c.data.name, (v) => put(c, "name", v), { cls: "is-wide" });
  text(g, c, "Species", c.data.race, (v) => put(c, "race", v), { placeholder: "e.g. Half-Elf" });
  text(g, c, "Class", c.data.class, (v) => put(c, "class", v), { placeholder: "e.g. Cleric" });
  number(g, c, "Level", c.data.level, (v) => put(c, "level", v), { min: 1, max: 20, width: "3.5em", stepper: true });
  text(g, c, "Background", c.data.background, (v) => put(c, "background", v));
  text(g, c, "Alignment", c.data.alignment, (v) => put(c, "alignment", v));
  number(g, c, "XP", c.data.xp, (v) => put(c, "xp", v), { min: 0, width: "6em" });
  check(g, c, "Party member", c.data.party === true, (v) => put(c, "party", v || void 0));
};
var combatFields = (el, c) => {
  var _a2;
  const g = grid(el);
  number(g, c, "AC", c.data.ac, (v) => put(c, "ac", v), { min: 0, width: "3.5em", stepper: true });
  number(g, c, "Max HP", (_a2 = c.data.hp_max) != null ? _a2 : c.data.hp, (v) => put(c, "hp_max", v), { min: 0, width: "4.5em" });
  text(g, c, "Speed", c.data.speed === void 0 ? void 0 : String(c.data.speed), (v) => put(c, "speed", v), { placeholder: "30 ft." });
  text(g, c, "Hit Dice", c.data.hit_dice, (v) => put(c, "hit_dice", v), { placeholder: "3d8" });
  number(g, c, "Initiative bonus", c.data.initiative_bonus, (v) => put(c, "initiative_bonus", v), { width: "3.5em" });
};
var abilities2 = (el, c) => {
  var _a2, _b2, _c;
  const g = el.createDiv({ cls: "cs-abilities cs-edit-abilities" });
  const raw = c.data.stats;
  const stats = Array.isArray(raw) ? Object.fromEntries(ABILITIES.map((a, i) => {
    var _a3;
    return [a, (_a3 = raw[i]) != null ? _a3 : 10];
  })) : { ...raw != null ? raw : {} };
  for (const a of ABILITIES) {
    const cell2 = g.createDiv({ cls: "cs-ability" });
    const modEl = createDiv();
    const input = number(cell2, c, ABILITY_LABELS[a], (_a2 = stats[a]) != null ? _a2 : 10, (v) => {
      stats[a] = v != null ? v : 10;
      c.data.stats = { ...stats };
      modEl.setText(fmt(modifier(v != null ? v : 10)));
    }, { min: 1, max: 30, width: "3em", stepper: true });
    modEl.addClass("cs-mod");
    modEl.setText(fmt(modifier((_b2 = stats[a]) != null ? _b2 : 10)));
    cell2.appendChild(modEl);
  }
  el.createDiv({ cls: "cs-label", text: "Saving throw proficiencies: click the dots in the Saving throws section, or below." });
  const saves2 = el.createDiv({ cls: "cs-edit-grid" });
  for (const a of ABILITIES)
    check(saves2, c, `${ABILITY_LABELS[a]} save`, ((_c = c.data.saves) != null ? _c : []).includes(a), (v) => {
      var _a3;
      const set2 = new Set((_a3 = c.data.saves) != null ? _a3 : []);
      if (v) set2.add(a);
      else set2.delete(a);
      put(c, "saves", ABILITIES.filter((x) => set2.has(x)));
    });
};
var attacks2 = (el, c) => {
  var _a2;
  const list2 = (_a2 = c.data.attacks) != null ? _a2 : [];
  list2.forEach((a, i) => {
    const row = el.createDiv({ cls: "cs-edit-row" });
    const set2 = (k, v) => {
      if (v === void 0) delete a[k];
      else a[k] = v;
    };
    text(row, c, "Name", a.name, (v) => a.name = v != null ? v : "", { placeholder: "Longsword" });
    select(row, c, "Ability", a.ability, ABILITY_OPTIONS, (v) => set2("ability", v));
    text(row, c, "Bonus", a.bonus === void 0 ? void 0 : String(a.bonus), (v) => set2("bonus", v === void 0 ? void 0 : numOrFormula(v)), { placeholder: "+1 or {{mod.cha}}" });
    text(row, c, "Damage", a.damage, (v) => set2("damage", v), { placeholder: "1d8{{+mod.str}} slashing" });
    text(row, c, "Notes", a.notes, (v) => set2("notes", v), { cls: "is-wide" });
    check(row, c, "Proficient", a.proficient !== false, (v) => set2("proficient", v ? void 0 : false));
    removeBtn(row, c, `Remove ${a.name || "attack"}`, (d) => ({ ...d, attacks: without(d.attacks, i) }));
  });
  addRow(el, c, "+ Add attack", (d) => {
    var _a3;
    return { ...d, attacks: [...(_a3 = d.attacks) != null ? _a3 : [], { name: "" }] };
  });
};
var spellcasting2 = (el, c) => {
  var _a2;
  const sc = c.data.spellcasting;
  if (!sc) {
    el.createDiv({ cls: "cs-empty", text: "This character doesn't cast spells." });
    return void addRow(el, c, "+ Add spellcasting", (d) => ({ ...d, spellcasting: { ability: "int", slots: {} } }));
  }
  const g = grid(el);
  select(g, c, "Spellcasting ability", sc.ability, ABILITY_OPTIONS, (v) => v ? sc.ability = v : delete sc.ability);
  check(g, c, "Slots recharge on a short rest (warlock)", sc.recharge === "short", (v) => v ? sc.recharge = "short" : delete sc.recharge);
  const slots = el.createDiv({ cls: "cs-edit-grid cs-edit-slots" });
  for (let lvl = 1; lvl <= 9; lvl++)
    number(slots, c, `Level ${lvl} slots`, (_a2 = sc.slots) == null ? void 0 : _a2[String(lvl)], (v) => {
      var _a3;
      const s = { ...(_a3 = sc.slots) != null ? _a3 : {} };
      if (v) s[String(lvl)] = v;
      else delete s[String(lvl)];
      sc.slots = s;
    }, { min: 0, max: 9, width: "3em" });
  removeBtn(el.createDiv({ cls: "cs-edit-row-end" }), c, "Remove spellcasting", (d) => {
    const next = { ...d };
    delete next.spellcasting;
    return next;
  });
};
function entry(list2, i) {
  const v = list2[i];
  if (typeof v === "string") list2[i] = { name: v };
  return list2[i];
}
function rename(list2, i, name) {
  if (typeof list2[i] === "string") list2[i] = name;
  else list2[i].name = name;
}
var spells2 = (el, c) => {
  var _a2;
  const list2 = (_a2 = c.data.spells) != null ? _a2 : [];
  list2.forEach((raw, i) => {
    const s = normalizeSpell(raw);
    const row = el.createDiv({ cls: "cs-edit-row" });
    const o = () => entry(list2, i);
    text(row, c, "Spell", s.name, (v) => rename(list2, i, v != null ? v : ""), { cls: "is-wide" });
    number(row, c, "Level", s.level, (v) => v === void 0 ? delete o().level : o().level = v, { min: 0, max: 9, width: "3em" });
    check(row, c, "Always prepared", !!s.always, (v) => v ? o().always = true : delete o().always);
    text(row, c, "Notes", s.notes, (v) => v === void 0 ? delete o().notes : o().notes = v);
    removeBtn(row, c, `Remove ${s.name}`, (d) => ({ ...d, spells: without(d.spells, i) }));
  });
  c.addButton(el.createDiv({ cls: "cs-add-row" }), "spell");
};
var inventory2 = (el, c) => {
  var _a2;
  const list2 = (_a2 = c.data.inventory) != null ? _a2 : [];
  list2.forEach((raw, i) => {
    var _a3;
    const it = normalizeItem(raw);
    const row = el.createDiv({ cls: "cs-edit-row" });
    const o = () => entry(list2, i);
    text(row, c, "Item", it.name, (v) => rename(list2, i, v != null ? v : ""), { cls: "is-wide" });
    number(row, c, "Qty", (_a3 = it.qty) != null ? _a3 : 1, (v) => v === void 0 || v === 1 ? delete o().qty : o().qty = v, { min: 0, width: "3.5em", stepper: true });
    number(row, c, "Weight (lb)", it.weight, (v) => v === void 0 ? delete o().weight : o().weight = v, { min: 0, width: "4em" });
    text(row, c, "Notes", it.notes, (v) => v === void 0 ? delete o().notes : o().notes = v);
    removeBtn(row, c, `Remove ${it.name}`, (d) => ({ ...d, inventory: without(d.inventory, i) }));
  });
  c.addButton(el.createDiv({ cls: "cs-add-row" }), "item");
};
function featureEditor(key, noun) {
  return (el, c) => {
    var _a2;
    const list2 = (_a2 = c.data[key]) != null ? _a2 : [];
    list2.forEach((raw, i) => {
      const f = typeof raw === "string" ? { name: raw } : raw;
      const o = () => entry(list2, i);
      const row = el.createDiv({ cls: "cs-edit-row" });
      text(row, c, "Name", f.name, (v) => rename(list2, i, v != null ? v : ""), { cls: "is-wide" });
      text(row, c, "Uses", f.uses === void 0 ? void 0 : String(f.uses), (v) => v === void 0 ? delete o().uses : o().uses = numOrFormula(v), { placeholder: "e.g. 3 or {{prof}}" });
      select(row, c, "Recharge", f.recharge, RECHARGE, (v) => v ? o().recharge = v : delete o().recharge);
      area(row, c, "Description", f.desc, (v) => v === void 0 ? delete o().desc : o().desc = v, 2);
      removeBtn(row, c, `Remove ${f.name || noun}`, (d) => ({ ...d, [key]: without(d[key], i) }));
    });
    addRow(el, c, `+ Add ${noun}`, (d) => {
      var _a3;
      return { ...d, [key]: [...(_a3 = d[key]) != null ? _a3 : [], { name: "" }] };
    });
  };
}
var PROFS2 = [
  ["armor", "Armor", "light, medium, shields"],
  ["weapons", "Weapons", "simple, martial"],
  ["tools", "Tools", "thieves' tools"],
  ["languages", "Languages", "Common, Elvish"]
];
var proficiencies2 = (el, c) => {
  var _a2, _b2;
  const p = (_b2 = (_a2 = c.data).proficiencies) != null ? _b2 : _a2.proficiencies = {};
  const g = grid(el);
  for (const [k, label, ph] of PROFS2) {
    const v = p[k];
    text(g, c, label, Array.isArray(v) ? v.join(", ") : v, (val) => {
      const list2 = (val != null ? val : "").split(",").map((x) => x.trim()).filter(Boolean);
      if (list2.length) p[k] = list2;
      else delete p[k];
    }, { placeholder: ph, cls: "is-wide" });
  }
};
var PERSONALITY2 = [["traits", "Personality traits"], ["ideals", "Ideals"], ["bonds", "Bonds"], ["flaws", "Flaws"]];
var personality2 = (el, c) => {
  var _a2, _b2;
  const p = (_b2 = (_a2 = c.data).personality) != null ? _b2 : _a2.personality = {};
  for (const [k, label] of PERSONALITY2) area(el, c, label, p[k], (v) => v === void 0 ? delete p[k] : p[k] = v, 2);
};
var notes2 = (el, c) => {
  area(el, c, "Notes", c.data.notes, (v) => put(c, "notes", v), 5);
};
var CUSTOM_TYPES = [["counter", "Counter (checkboxes)"], ["number", "Number"], ["text", "Text"], ["list", "List"], ["check", "Checkbox"]];
var custom = (el, c) => {
  var _a2;
  const list2 = (_a2 = c.data.custom) != null ? _a2 : [];
  list2.forEach((f, i) => {
    const row = el.createDiv({ cls: "cs-edit-row" });
    const isNew = !f.id;
    text(row, c, "Name", f.name, (v) => {
      f.name = v != null ? v : "";
      if (isNew) f.id = slugId(f.name);
    }, { cls: "is-wide" });
    select(row, c, "Type", f.type, CUSTOM_TYPES, (v) => f.type = v != null ? v : "text");
    text(row, c, "Max (counters)", f.max === void 0 ? void 0 : String(f.max), (v) => v === void 0 ? delete f.max : f.max = numOrFormula(v), { placeholder: "3" });
    select(row, c, "Recharge", f.recharge, RECHARGE, (v) => v ? f.recharge = v : delete f.recharge);
    removeBtn(row, c, `Remove ${f.name || "field"}`, (d) => ({ ...d, custom: without(d.custom, i) }));
  });
  addRow(el, c, "+ Add custom field", (d) => {
    var _a3;
    return { ...d, custom: [...(_a3 = d.custom) != null ? _a3 : [], { id: "", name: "", type: "counter", max: 1 }] };
  });
};
var EDITORS = {
  header: header2,
  combat: combatFields,
  hp: combatFields,
  ac: combatFields,
  abilities: abilities2,
  attacks: attacks2,
  spellcasting: spellcasting2,
  spells: spells2,
  inventory: inventory2,
  features: featureEditor("features", "feature"),
  feats: featureEditor("feats", "feat"),
  proficiencies: proficiencies2,
  personality: personality2,
  notes: notes2,
  custom
};

// src/sections/index.ts
var SECTIONS = Object.fromEntries(
  [header, combat, hp, ac, passive, conditions, abilities, saves, skills, attacks, spellcasting, spells, inventory, coinsSection, features, feats, proficiencies, personality, notes, customAll].map((s) => [s.id, s])
);
function getSection(id) {
  return id.startsWith("custom.") ? customOne(id.slice(7)) : SECTIONS[id];
}
var sectionTitle = (def, c) => {
  var _a2, _b2, _c, _d;
  if (def.id.startsWith("custom.")) return (_c = (_b2 = ((_a2 = c.data.custom) != null ? _a2 : []).find((f) => `custom.${f.id}` === def.id)) == null ? void 0 : _b2.name) != null ? _c : def.id;
  return (_d = SECTION_LABELS[def.id]) != null ? _d : def.label;
};
var characterLink = (c) => `[[${c.app.metadataCache.fileToLinktext(c.file, c.file.path, true)}|${c.name}]]`;
function renderSheet(container, opts, ids, skipEmpty) {
  var _a2, _b2;
  const draft = opts.plugin.drafts.get(opts.file.path);
  const o = draft ? { ...opts, data: draft, editing: true, layout: "full" } : opts;
  const c = new SheetCtx(o);
  const root = container.createDiv({ cls: "cs-sheet" });
  if (o.inView) root.addClass("cs-in-view");
  if (c.compact) root.addClass("is-compact");
  if (c.editing) root.addClass("is-editing");
  c.linkHandling(root);
  if (c.editing) editBar(root, c);
  else if (looksBlank(c) && !c.compact) blankHint(root, c);
  if (o.showTitle && !o.inView && !ids.includes("header")) c.markdown(characterLink(c), root.createDiv({ cls: "cs-caption cs-inline-md" }));
  for (const id of ids) {
    const def = getSection(id);
    if (!def || skipEmpty && !c.editing && ((_a2 = def.empty) == null ? void 0 : _a2.call(def, c))) continue;
    const editor = c.editing ? EDITORS[id] : void 0;
    const body = def.bare ? root.createDiv({ cls: `cs-section-${id}` }) : c.module(root, sectionTitle(def, c), id);
    (editor != null ? editor : c.compact ? (_b2 = def.compact) != null ? _b2 : def.render : def.render)(body, c);
  }
}
function editBar(root, c) {
  const bar = root.createDiv({ cls: "cs-edit-bar" });
  bar.createSpan({ text: `Editing ${c.name} \u2014 changes are saved when you click Save.`, cls: "cs-edit-bar-text" });
  const cancel = bar.createEl("button", { text: "Cancel", cls: "cs-btn" });
  const save = bar.createEl("button", { text: "Save", cls: "cs-btn mod-cta" });
  c.on(cancel, "click", () => c.plugin.cancelEdit(c.file));
  c.on(save, "click", () => c.plugin.saveEdit(c.file));
}
function looksBlank(c) {
  var _a2, _b2, _c, _d, _e;
  const d = c.data;
  const stats = Array.isArray(d.stats) ? d.stats : Object.values((_a2 = d.stats) != null ? _a2 : {});
  const allTen = !stats.length || stats.every((s) => s === 10);
  return allTen && !((_b2 = d.spells) == null ? void 0 : _b2.length) && !((_c = d.inventory) == null ? void 0 : _c.length) && !((_d = d.attacks) == null ? void 0 : _d.length) && !((_e = d.features) == null ? void 0 : _e.length);
}
function blankHint(root, c) {
  const hint = root.createDiv({ cls: "cs-blank-hint" });
  hint.createSpan({ text: "This sheet is still empty \u2014 fill in ability scores, AC, HP, attacks and features without touching YAML." });
  const btn = hint.createEl("button", { text: "Edit character", cls: "cs-btn mod-cta" });
  c.on(btn, "click", () => c.edit());
}
function renderParty(container, rows, ids) {
  var _a2, _b2, _c;
  const table = container.createDiv({ cls: "cs-sheet cs-party" }).createEl("table", { cls: "cs-table" });
  const head = table.createEl("tr");
  head.createEl("th", { text: "Character" });
  const defs = ids.map(getSection).filter((d) => !!d);
  for (const def of defs) head.createEl("th", { text: def.id === "header" ? "Class" : def.id.startsWith("custom.") ? def.id.slice(7) : (_a2 = SECTION_LABELS[def.id]) != null ? _a2 : def.label });
  for (const o of rows) {
    const c = new SheetCtx({ ...o, layout: "compact" });
    const tr = table.createEl("tr");
    c.linkHandling(tr);
    const name = tr.createEl("td", { cls: "cs-strong" });
    c.markdown(characterLink(c), name.createSpan({ cls: "cs-inline-md" }));
    for (const def of defs) {
      const td2 = tr.createEl("td");
      ((_c = (_b2 = def.cell) != null ? _b2 : def.compact) != null ? _c : def.render)(td2, c);
    }
  }
}

// src/blocks.ts
var PARTY_FALLBACK = ["header", "ac", "hp", "passive", "conditions"];
function showErrors(el, errors) {
  if (!errors.length) return;
  const box = el.createDiv({ cls: "cs-error" });
  for (const e of errors) box.createDiv({ text: e });
}
var nameDiffersFromNote = (data, file) => !!data.name && data.name.trim().toLowerCase() !== file.basename.trim().toLowerCase();
var CharacterBlock = class extends import_obsidian6.MarkdownRenderChild {
  constructor(el, plugin, data, sourcePath) {
    super(el);
    this.plugin = plugin;
    this.data = data;
    this.sourcePath = sourcePath;
    this.inner = null;
    this.stateJson = "";
  }
  onload() {
    this.render();
    this.registerEvent(
      this.plugin.app.metadataCache.on("changed", (f) => {
        if (f.path === this.sourcePath) this.render();
      })
    );
    this.registerEvent(this.plugin.compendium.on("changed", () => this.render(true)));
  }
  render(force = false) {
    var _a2, _b2, _c;
    const file = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    if (!(file instanceof import_obsidian6.TFile)) return;
    const state = this.plugin.store.getState(file);
    const json = JSON.stringify(state);
    if (!force && this.inner && json === this.stateJson) return;
    this.stateJson = json;
    if (this.inner) this.removeChild(this.inner);
    this.inner = this.addChild(new import_obsidian6.Component());
    const el = this.containerEl;
    el.empty();
    const s = this.plugin.settings.sheet;
    const view = resolveView(this.data.sheet, s.defaultSections, s.presets, s.layout);
    showErrors(el, view.errors);
    if (!view.ids.length) {
      el.createDiv({ cls: "cs-data-only", text: `Character data: ${(_a2 = this.data.name) != null ? _a2 : file.basename} \u2014 the sheet is shown in cs blocks.` });
      return;
    }
    const title = (_b2 = this.data.sheet) == null ? void 0 : _b2.title;
    const showTitle = typeof title === "boolean" ? title : nameDiffersFromNote(this.data, file);
    renderSheet(
      el,
      { plugin: this.plugin, component: this.inner, file, data: this.data, state, inView: false, layout: view.layout, filters: view.filters, showTitle },
      view.ids,
      ((_c = this.data.sheet) == null ? void 0 : _c.show) === void 0
    );
  }
};
var CsViewBlock = class extends import_obsidian6.MarkdownRenderChild {
  constructor(el, plugin, source, sourcePath) {
    super(el);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
    this.inner = null;
    this.token = 0;
    this.watched = /* @__PURE__ */ new Set();
    this.cfg = {};
    this.parseError = null;
    this.renderSoon = (0, import_obsidian6.debounce)(() => void this.render(), 150, true);
    try {
      const parsed = (0, import_obsidian6.parseYaml)(source);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) this.cfg = parsed;
      else if (parsed !== null && parsed !== void 0) this.parseError = "A cs block must contain key: value fields.";
    } catch (e) {
      this.parseError = `YAML error in cs block: ${e.message}`;
    }
  }
  onload() {
    void this.render();
    this.registerEvent(
      this.plugin.app.metadataCache.on("changed", (f, data) => {
        if (this.watched.has(f.path) || this.cfg.party === true && data.includes("```character")) this.renderSoon();
      })
    );
    this.registerEvent(this.plugin.compendium.on("changed", () => this.renderSoon()));
  }
  resolveLink(raw) {
    const link = raw.trim().replace(/^\[\[|\]\]$/g, "").split("|")[0].split("#")[0].trim();
    return link ? this.plugin.app.metadataCache.getFirstLinkpathDest(link, this.sourcePath) : null;
  }
  async targets() {
    const errors = [];
    const c = this.cfg;
    if (c.party === true) {
      const files = [];
      for (const f of await this.plugin.store.findCharacters()) {
        const l = await this.plugin.store.load(f).catch(() => null);
        if (l == null ? void 0 : l.data.party) files.push(f);
      }
      if (!files.length) errors.push("No character has `party: true` in its character block.");
      return { files, errors, multi: true };
    }
    if (c.characters !== void 0) {
      const files = [];
      for (const raw of toList(c.characters)) {
        const f = this.resolveLink(raw);
        if (f) files.push(f);
        else errors.push(`Note "${raw}" not found.`);
      }
      return { files, errors, multi: true };
    }
    if (typeof c.character === "string") {
      const f = this.resolveLink(c.character);
      if (!f) errors.push(`Note "${c.character}" not found.`);
      return { files: f ? [f] : [], errors, multi: false };
    }
    const self = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    return { files: self instanceof import_obsidian6.TFile ? [self] : [], errors, multi: false };
  }
  async render() {
    var _a2;
    const token = ++this.token;
    const { files, errors, multi } = await this.targets();
    const loaded = [];
    for (const f of files) {
      try {
        const l = await this.plugin.store.load(f);
        if (l) loaded.push(l);
        else errors.push(`"${f.basename}" has no character block.`);
      } catch (e) {
        errors.push(`Error in the sheet "${f.basename}": ${e.message}`);
      }
    }
    if (token !== this.token) return;
    this.watched = new Set(files.map((f) => f.path));
    if (this.inner) this.removeChild(this.inner);
    this.inner = this.addChild(new import_obsidian6.Component());
    const el = this.containerEl;
    el.empty();
    if (this.parseError) return void showErrors(el, [this.parseError]);
    const s = this.plugin.settings.sheet;
    const defaults = multi ? (_a2 = s.presets["party"]) != null ? _a2 : PARTY_FALLBACK : s.defaultSections;
    const view = resolveView(this.cfg, defaults, s.presets, s.layout);
    showErrors(el, [...errors, ...view.errors]);
    if (!loaded.length || !view.ids.length) return;
    const opts = (l) => ({
      plugin: this.plugin,
      component: this.inner,
      file: l.file,
      data: l.data,
      state: l.state,
      inView: false,
      layout: view.layout,
      filters: view.filters,
      // Inna postać → imię widoczne (nagłówek albo podpis); ta sama notatka → bez imienia, chyba że `title: true`
      showTitle: typeof this.cfg.title === "boolean" ? this.cfg.title : l.file.path !== this.sourcePath
    });
    if (multi) renderParty(el, loaded.map(opts), view.ids);
    else renderSheet(el, opts(loaded[0]), view.ids, this.cfg.show === void 0);
  }
};

// src/compendium/homebrew-modal.ts
var import_obsidian10 = require("obsidian");

// src/template-notes.ts
var import_obsidian7 = require("obsidian");
var HOVER_MS = 4e3;
var SKIP = "code, pre, .cs-sheet, .cs-tpl, .cs-tpl-formula, .cs-tpl-error, .math, .frontmatter";
function collect(root) {
  var _a2, _b2;
  const nodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (((_a2 = n.nodeValue) == null ? void 0 : _a2.includes("{{")) && parent && !parent.closest(SKIP)) nodes.push(n);
  }
  const spots = [];
  for (const node of nodes) {
    const parts = splitTemplate((_b2 = node.nodeValue) != null ? _b2 : "");
    const frag = document.createDocumentFragment();
    for (const p of parts) {
      if (typeof p === "string") {
        frag.appendChild(document.createTextNode(p));
        continue;
      }
      const el = createSpan({ text: p.raw, cls: "cs-tpl-pending" });
      frag.appendChild(el);
      spots.push({ el, expr: p.expr, signed: p.signed, at: p.at });
    }
    node.replaceWith(frag);
  }
  return spots;
}
var TemplateNotes = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.hover = null;
  }
  /** Karta zapamiętuje, z której postaci pochodzi podgląd linku (`target` = ścieżka notatki). */
  noteHover(target, character) {
    this.hover = { target, character, at: Date.now() };
  }
  /** Kliknięcie otwiera notatkę zwyczajnie — wtedy formuły nie mają liczyć się dla karty. */
  clearHover() {
    this.hover = null;
  }
  hoverCharacter(sourcePath) {
    const h = this.hover;
    return h && h.target === sourcePath && Date.now() - h.at < HOVER_MS ? h.character : null;
  }
  /** Post-processor Markdown: szuka {{ }} w wyrenderowanym tekście notatki. */
  process(el, ctx) {
    const spots = collect(el);
    if (!spots.length) return;
    ctx.addChild(new TemplateSpots(el, this.plugin, ctx.sourcePath, spots, this.hoverCharacter(ctx.sourcePath)));
  }
};
var TemplateSpots = class extends import_obsidian7.MarkdownRenderChild {
  constructor(el, plugin, sourcePath, spots, hoverChar) {
    super(el);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
    this.spots = spots;
    this.hoverChar = hoverChar;
    this.watched = /* @__PURE__ */ new Set();
  }
  onload() {
    void this.fill();
    this.registerEvent(
      this.plugin.app.metadataCache.on("changed", (f) => {
        if (this.watched.has(f.path)) void this.fill();
      })
    );
  }
  fileFor(s) {
    var _a2;
    const app = this.plugin.app;
    if (s.at !== void 0) return s.at ? app.metadataCache.getFirstLinkpathDest(s.at, this.sourcePath) : null;
    const f = app.vault.getAbstractFileByPath((_a2 = this.hoverChar) != null ? _a2 : this.sourcePath);
    return f instanceof import_obsidian7.TFile ? f : null;
  }
  async fill() {
    var _a2;
    const cache = /* @__PURE__ */ new Map();
    const load = async (file) => {
      var _a3;
      if (!cache.has(file.path)) cache.set(file.path, await this.plugin.store.load(file).catch(() => null));
      return (_a3 = cache.get(file.path)) != null ? _a3 : null;
    };
    this.watched.clear();
    for (const s of this.spots) {
      const file = this.fileFor(s);
      const ch = file ? await load(file) : null;
      if (file && (s.at !== void 0 || ch)) this.watched.add(file.path);
      if (s.at !== void 0 && !ch) {
        showError(s, file ? `"${s.at}" has no character block.` : `Character note "${s.at}" not found.`);
        continue;
      }
      if (!ch) {
        showFormula(s);
        continue;
      }
      try {
        const value = evaluate(s.expr, templateVars(ch.data, ch.state));
        s.el.className = "cs-tpl";
        s.el.setText(formatValue(value, s.signed));
        s.el.setAttr("title", `${(_a2 = ch.data.name) != null ? _a2 : ch.file.basename}: ${s.expr}`);
      } catch (e) {
        showError(s, e instanceof TemplateError ? e.message : String(e));
      }
    }
  }
};
var formulaText = (s) => `{{${s.signed ? "+" : ""}${s.expr}${s.at !== void 0 ? ` @${s.at}` : ""}}}`;
function showFormula(s) {
  const err2 = checkFormula(s.expr);
  if (err2) return showError(s, err2);
  s.el.className = "cs-tpl-formula";
  s.el.setText(formulaText(s));
  s.el.setAttr("title", "Formula \u2014 evaluated on a character sheet, in a preview from a sheet, or with @Character");
}
function showError(s, message) {
  s.el.className = "cs-tpl-error";
  s.el.setText(`{{?${s.expr}${s.at !== void 0 ? ` @${s.at}` : ""}}}`);
  s.el.setAttr("title", message);
}
var EXAMPLES = [
  ["DC {{spell_dc}}", "the character's spell save DC"],
  ["1d8{{+mod.spell}}", "die + spellcasting modifier, with sign (1d8+3, 1d8-1)"],
  ["{{scale(level, 1:1, 5:2, 11:3, 17:4)}}d10", "number of dice growing with level"],
  ["{{max(1, mod.cha)}}", "at least 1"],
  ["{{5 * prof}} feet", "operators: + \u2212 * / (division rounds down)"],
  ["{{passive @Mira}}", "a named character \u2014 works in any note"],
  ["\\{{text}}", "literally {{text}}, not evaluated"]
];
function renderCheatSheet(parent) {
  const d = parent.createEl("details", { cls: "cs-tpl-help" });
  d.createEl("summary", { text: "{{ }} formulas in the description \u2014 cheat sheet" });
  d.createDiv({
    cls: "cs-settings-info",
    text: "A formula is evaluated for the character whose sheet shows this entry (also in a hover preview from the sheet). A compendium note opened on its own shows the formula itself."
  });
  const table = d.createEl("table", { cls: "cs-table" });
  for (const [code2, desc] of EXAMPLES) {
    const tr = table.createEl("tr");
    tr.createEl("td").createEl("code", { text: code2 });
    tr.createEl("td", { text: desc });
  }
  const vars = VARIABLES.filter((v) => !v.name.startsWith("skill.") && !/^(mod|save)\.(dex|con|int|wis|cha)$/.test(v.name) && !/^(dex|con|int|wis|cha)$/.test(v.name));
  const list2 = d.createDiv({ cls: "cs-settings-info" });
  list2.createEl("strong", { text: "Zmienne: " });
  list2.appendText(
    [
      ...vars.map((v) => v.name === "mod.str" ? "mod.str \u2026 mod.cha" : v.name === "save.str" ? "save.str \u2026 save.cha" : v.name === "str" ? "str \u2026 cha" : v.name),
      "skill.<klucz> (np. skill.perception)",
      "custom.<id>"
    ].join(", ")
  );
  list2.createEl("br");
  list2.createEl("strong", { text: "Funkcje: " });
  list2.appendText(FUNCTIONS.map((f) => f.desc).join("; "));
}

// src/compendium/common.ts
var GEN_START = "%% compendium:start \u2014 this part is replaced on update %%";
var GEN_END = "%% compendium:end %%";
var MY_NOTES = "## My notes";
var GEN_START_RE = /%% (?:compendium|kompendium):start[^\n]*?%%/;
var GEN_END_RE = /%% (?:compendium|kompendium):end %%/;
var MY_NOTES_RE = /^\s*## (?:My notes|Moje notatki)\s*/;
var isLegacyTag = (t) => typeof t === "string" && t.startsWith("kompendium/");
function findGenerated(text2) {
  const s = GEN_START_RE.exec(text2);
  if (!s) return null;
  const bodyStart = s.index + s[0].length;
  const e = GEN_END_RE.exec(text2.slice(bodyStart));
  if (!e) return null;
  const bodyEnd = bodyStart + e.index;
  return { start: s.index, bodyStart, bodyEnd, end: bodyEnd + e[0].length };
}
var MATERIAL_LABELS = { spell: "Spells", item: "Items", monster: "Monsters" };
var MATERIAL_FOLDERS = { spell: "Spells", item: "Items", monster: "Monsters" };
var MATERIAL_TAGS = { spell: "compendium/spell", item: "compendium/item", monster: "compendium/monster" };
var isObj2 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var str = (v) => typeof v === "string" && v.trim() ? v.trim() : void 0;
var num = (v) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : void 0;
};
var arr = (v) => Array.isArray(v) ? v : [];
var nameOf = (v) => isObj2(v) ? str(v.name) : str(v);
var mod = (score) => Math.floor((score - 10) / 2);
var signed = (n) => n >= 0 ? `+${n}` : `${n}`;
var cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function firstDice(text2) {
  const m = text2 == null ? void 0 : text2.match(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/i);
  return m ? m[1].replace(/\s+/g, "") : void 0;
}
function crToString(cr) {
  if (cr === void 0) return void 0;
  if (typeof cr === "string") return cr;
  if (cr === 0.125) return "1/8";
  if (cr === 0.25) return "1/4";
  if (cr === 0.5) return "1/2";
  return String(cr);
}
var XP_BY_CR = {
  "0": 10,
  "1/8": 25,
  "1/4": 50,
  "1/2": 100,
  "1": 200,
  "2": 450,
  "3": 700,
  "4": 1100,
  "5": 1800,
  "6": 2300,
  "7": 2900,
  "8": 3900,
  "9": 5e3,
  "10": 5900,
  "11": 7200,
  "12": 8400,
  "13": 1e4,
  "14": 11500,
  "15": 13e3,
  "16": 15e3,
  "17": 18e3,
  "18": 2e4,
  "19": 22e3,
  "20": 25e3,
  "21": 33e3,
  "22": 41e3,
  "23": 5e4,
  "24": 62e3,
  "25": 75e3,
  "26": 9e4,
  "27": 105e3,
  "28": 12e4,
  "29": 135e3,
  "30": 155e3
};
var xpForCr = (cr) => cr !== void 0 ? XP_BY_CR[cr] : void 0;
async function pool(items, limit, fn, isCancelled) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length && !isCancelled()) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out.filter((x) => x !== void 0);
}
var removeEmpty = (o) => {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === void 0 || v === null || v === "" || Array.isArray(v) && !v.length) delete o[k];
  }
  return o;
};
var baseFm = (kind, name, source, sourceName) => ({
  compendium: kind,
  name,
  aliases: [name],
  tags: [MATERIAL_TAGS[kind]],
  source,
  source_name: sourceName
});
function spellEntry(s, source, sourceName) {
  var _a2, _b2;
  const fm = removeEmpty({
    ...baseFm("spell", s.name, source, sourceName),
    level: s.level,
    school: s.school,
    casting_time: s.castingTime,
    range: s.range,
    components: s.components,
    duration: s.duration,
    concentration: s.concentration,
    ritual: s.ritual,
    classes: s.classes,
    damage: s.damage
  });
  const head = `*${s.level === 0 ? "Cantrip" : `Level ${s.level}`}${s.school ? ` \xB7 ${s.school}` : ""}${s.ritual ? " \xB7 ritual" : ""}*`;
  const table = [
    "| Casting Time | Range | Components | Duration |",
    "|---|---|---|---|",
    `| ${cell(s.castingTime)} | ${cell(s.range)} | ${cell(s.components)} | ${cell(s.duration)}${s.concentration && !/concentration/i.test((_a2 = s.duration) != null ? _a2 : "") ? " (concentration)" : ""} |`
  ].join("\n");
  const parts = [`# ${s.name}`, head, table, s.desc];
  if (s.higherLevel) parts.push(`**At Higher Levels.** ${s.higherLevel}`);
  if ((_b2 = s.classes) == null ? void 0 : _b2.length) parts.push(`*Classes: ${s.classes.join(", ")}*`);
  if (s.lore) parts.push(`## Description

${s.lore}`);
  parts.push(`*Source: ${sourceName}*`);
  return { kind: "spell", name: s.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(s.images) };
}
function itemEntry(it, source, sourceName) {
  const fm = removeEmpty({
    ...baseFm("item", it.name, source, sourceName),
    category: it.category,
    rarity: it.rarity,
    attunement: it.attunement || void 0,
    weight: it.weight || void 0,
    cost: it.cost,
    damage: it.damage,
    ac: it.ac,
    properties: it.properties,
    magic: it.magic || void 0
  });
  const sub = [it.category, it.rarity, it.attunement ? `requires attunement${it.attunementNote ? ` (${it.attunementNote})` : ""}` : void 0].filter(Boolean).join(", ");
  const facts = [
    it.ac ? `**AC:** ${it.ac}` : void 0,
    it.damage ? `**Damage:** ${it.damage}` : void 0,
    it.range ? `**Range:** ${it.range}` : void 0,
    it.properties ? `**Properties:** ${it.properties}` : void 0,
    it.mastery ? `**Mastery:** ${it.mastery}` : void 0,
    it.requirements ? `**Requirements:** ${it.requirements}` : void 0,
    it.weight ? `**Weight:** ${it.weight} lb` : void 0,
    it.cost ? `**Cost:** ${it.cost}` : void 0
  ].filter(Boolean).join(" \xB7 ");
  const parts = [`# ${it.name}`, sub ? `*${cap(sub)}*` : "", facts, it.desc, it.lore ? `## Description

${it.lore}` : "", `*Source: ${sourceName}*`];
  return { kind: "item", name: it.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(it.images) };
}
var ABIL_SHORT = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];
function monsterEntry(m, source, sourceName, statblocks) {
  var _a2, _b2;
  const xp = (_a2 = m.xp) != null ? _a2 : xpForCr(m.cr);
  const initBonus = (_b2 = m.initBonus) != null ? _b2 : mod(m.stats[1]);
  const fm = removeEmpty({
    ...baseFm("monster", m.name, source, sourceName),
    size: m.size,
    type: m.type,
    alignment: m.alignment,
    ac: m.ac,
    hp: m.hp,
    hit_dice: m.hitDice,
    cr: m.cr,
    xp,
    init_bonus: initBonus,
    speed: m.speed,
    stats: m.stats,
    saves: m.saves && Object.keys(m.saves).length ? m.saves : void 0,
    skills: m.skills && Object.keys(m.skills).length ? m.skills : void 0,
    senses: m.senses,
    languages: m.languages
  });
  const fmtMap = (r) => r && Object.keys(r).length ? Object.entries(r).map(([k, v]) => `${cap(k.replace(/_/g, " "))} ${signed(v)}`).join(", ") : void 0;
  const section = (title, list2, intro) => list2.length ? `### ${title}

${intro ? `${intro}

` : ""}${list2.map((t) => `***${t.name}.*** ${t.desc}`).join("\n\n")}` : "";
  const lines2 = [
    `*${[m.size, m.type].filter(Boolean).join(" ")}${m.alignment ? `, ${m.alignment}` : ""}*`,
    [
      m.ac !== void 0 ? `**AC** ${m.ac}${m.acNote ? ` (${m.acNote})` : ""}` : "",
      m.hp !== void 0 ? `**HP** ${m.hp}${m.hitDice ? ` (${m.hitDice})` : ""}` : "",
      m.speed ? `**Speed** ${m.speed}` : "",
      `**Initiative** ${signed(initBonus)}`
    ].filter(Boolean).join(" \xB7 "),
    `| ${ABIL_SHORT.join(" | ")} |
|${" :-: |".repeat(6)}
| ${m.stats.map((s) => `${s} (${signed(mod(s))})`).join(" | ")} |`,
    [
      fmtMap(m.saves) && `**Saving Throws** ${fmtMap(m.saves)}`,
      fmtMap(m.skills) && `**Skills** ${fmtMap(m.skills)}`,
      m.vulnerabilities && `**Vulnerabilities** ${m.vulnerabilities}`,
      m.resistances && `**Resistances** ${m.resistances}`,
      m.immunities && `**Immunities** ${m.immunities}`,
      m.conditionImmunities && `**Condition Immunities** ${m.conditionImmunities}`,
      m.senses && `**Senses** ${m.senses}`,
      m.languages && `**Languages** ${m.languages}`,
      m.cr && `**Challenge** ${m.cr}${xp ? ` (${xp} XP)` : ""}`
    ].filter(Boolean).join("  \n"),
    section("Traits", m.traits),
    section("Actions", m.actions),
    section("Bonus Actions", m.bonusActions),
    section("Reactions", m.reactions),
    section("Legendary Actions", m.legendary, m.legendaryIntro),
    m.lairActions ? `### Lair Actions

${m.lairActions}` : "",
    m.regionalEffects ? `### Regional Effects

${m.regionalEffects}` : "",
    m.lore ? `## Description

${m.lore}` : "",
    `*Source: ${sourceName}*`
  ];
  let body = [`# ${m.name}`, ...lines2].filter(Boolean).join("\n\n");
  if (statblocks) body = `${statblockBlock(m, initBonus)}

${body}`;
  return { kind: "monster", name: m.name, source, sourceName, fm, body, images: uniq(m.images) };
}
var uniq = (list2) => [...new Set((list2 != null ? list2 : []).filter((x) => typeof x === "string" && x.trim()))];
function joinImage(base, path) {
  if (/^https?:\/\//i.test(path)) return path;
  if (!base) return void 0;
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
function statblockBlock(m, initBonus) {
  const kv = (r) => r && Object.keys(r).length ? Object.entries(r).map(([k, v]) => ({ [k]: v })) : void 0;
  const nt = (l) => l.length ? l.map((t) => ({ name: t.name, desc: t.desc })) : void 0;
  const sb = removeEmpty({
    layout: "Basic 5e Layout",
    name: m.name,
    size: m.size,
    type: m.type,
    alignment: m.alignment,
    ac: m.ac,
    hp: m.hp,
    hit_dice: m.hitDice,
    speed: m.speed,
    stats: m.stats,
    saves: kv(m.saves),
    skillsaves: kv(m.skills),
    damage_vulnerabilities: m.vulnerabilities,
    damage_resistances: m.resistances,
    damage_immunities: m.immunities,
    condition_immunities: m.conditionImmunities,
    senses: m.senses,
    languages: m.languages,
    cr: m.cr,
    initiative: initBonus,
    traits: nt(m.traits),
    actions: nt(m.actions),
    bonus_actions: nt(m.bonusActions),
    reactions: nt(m.reactions),
    legendary_actions: nt(m.legendary)
  });
  return "```statblock\n" + JSON.stringify(sb, null, 2) + "\n```";
}
function cell(v) {
  return (v != null ? v : "\u2014").replace(/\|/g, "\\|").replace(/\n/g, " ");
}
var IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg|avif|bmp)(?:$|[?#])/i;
var MIME_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
  "image/bmp": "bmp"
};
function imageExt(url, contentType) {
  const fromMime = contentType ? MIME_EXT[contentType.split(";")[0].trim().toLowerCase()] : void 0;
  if (fromMime) return fromMime;
  if (contentType && !contentType.toLowerCase().startsWith("image/") && !contentType.includes("octet-stream")) return void 0;
  const m = url.match(IMAGE_EXT);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : void 0;
}
function attachImages(e, vaultPaths, width = 300) {
  if (!vaultPaths.length) return e;
  const isUrl3 = (p) => /^https?:\/\//i.test(p);
  const ref = (p) => isUrl3(p) ? p : `[[${p}]]`;
  const embeds = vaultPaths.map((p) => isUrl3(p) ? `![|${width}](${p.replace(/ /g, "%20")})` : `![[${p}|${width}]]`).join(" ");
  const lines2 = e.body.split("\n");
  const h = lines2.findIndex((l) => l.startsWith("# "));
  if (h === -1) lines2.unshift(embeds, "");
  else lines2.splice(h + 1, 0, "", embeds);
  let body = lines2.join("\n");
  body = body.replace(/```statblock\n([\s\S]*?)\n```/, (all, json) => {
    try {
      const sb = JSON.parse(json);
      return "```statblock\n" + JSON.stringify({ image: ref(vaultPaths[0]), ...sb }, null, 2) + "\n```";
    } catch (e2) {
      return all;
    }
  });
  return { ...e, body, fm: { ...e.fm, image: ref(vaultPaths[0]) } };
}
function hasUserContent(text2) {
  const g = findGenerated(text2);
  if (!g) return true;
  return text2.slice(g.end).replace(MY_NOTES_RE, "").trim().length > 0;
}

// src/compendium/homebrew.ts
var HOMEBREW_TAG = "compendium/homebrew";
function emptyForm(kind, source) {
  return {
    kind,
    name: "",
    source,
    aliases: "",
    desc: "",
    lore: "",
    image: "",
    level: 1,
    school: "",
    castingTime: "1 action",
    range: "",
    verbal: true,
    somatic: true,
    material: false,
    materialText: "",
    duration: "Instantaneous",
    concentration: false,
    ritual: false,
    classes: "",
    damage: "",
    higherLevel: "",
    category: "",
    rarity: "",
    attunement: false,
    attunementNote: "",
    weight: "",
    cost: "",
    magic: false,
    size: "Medium",
    type: "",
    alignment: "",
    ac: "",
    acNote: "",
    hp: "",
    hitDice: "",
    speed: "30 ft.",
    stats: [10, 10, 10, 10, 10, 10],
    saves: "",
    skills: "",
    senses: "",
    languages: "",
    cr: "",
    traits: "",
    actions: "",
    bonusActions: "",
    reactions: "",
    legendary: ""
  };
}
var DEFAULT_SUGGESTIONS = {
  school: ["Abjuration", "Conjuration", "Divination", "Enchantment", "Evocation", "Illusion", "Necromancy", "Transmutation"],
  casting_time: ["1 action", "1 bonus action", "1 reaction", "1 minute", "10 minutes", "1 hour", "8 hours", "12 hours", "24 hours"],
  range: ["Self", "Touch", "5 feet", "10 feet", "30 feet", "60 feet", "90 feet", "120 feet", "150 feet", "300 feet", "1 mile", "Sight", "Unlimited", "Self (15-foot cone)", "Self (30-foot cone)", "Self (60-foot line)", "Self (10-foot radius)"],
  duration: ["Instantaneous", "1 round", "Concentration, up to 1 minute", "Concentration, up to 10 minutes", "Concentration, up to 1 hour", "1 minute", "10 minutes", "1 hour", "8 hours", "24 hours", "7 days", "Until dispelled", "Special"],
  classes: ["Artificer", "Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"],
  rarity: ["Common", "Uncommon", "Rare", "Very Rare", "Legendary", "Artifact", "Varies"],
  category: ["Weapon", "Armor", "Shield", "Adventuring Gear", "Ammunition", "Potion", "Ring", "Rod", "Scroll", "Staff", "Wand", "Wondrous Item", "Tools", "Spellcasting Focus", "Treasure"],
  size: ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"],
  type: ["Aberration", "Beast", "Celestial", "Construct", "Dragon", "Elemental", "Fey", "Fiend", "Giant", "Humanoid", "Monstrosity", "Ooze", "Plant", "Undead"],
  alignment: ["lawful good", "neutral good", "chaotic good", "lawful neutral", "neutral", "chaotic neutral", "lawful evil", "neutral evil", "chaotic evil", "unaligned", "any alignment"],
  cr: ["0", "1/8", "1/4", "1/2", ...Array.from({ length: 30 }, (_, i) => String(i + 1))],
  damage_type: ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"]
};
function suggestionsFor(key, fms) {
  var _a2;
  const seen = /* @__PURE__ */ new Map();
  const add = (v) => {
    if (typeof v !== "string" || !v.trim()) return;
    const k = v.trim().toLowerCase();
    if (!seen.has(k)) seen.set(k, v.trim());
  };
  for (const v of (_a2 = DEFAULT_SUGGESTIONS[key]) != null ? _a2 : []) add(v);
  for (const fm of fms) {
    const v = fm[key];
    if (Array.isArray(v)) v.forEach(add);
    else add(v);
  }
  return [...seen.values()];
}
function filterSuggestions(all, query, limit = 30) {
  const q = query.trim().toLowerCase();
  if (!q) return all.slice(0, limit);
  const starts = all.filter((v) => v.toLowerCase().startsWith(q));
  const words = all.filter((v) => !starts.includes(v) && v.toLowerCase().split(/[\s,(/-]+/).some((w) => w.startsWith(q)));
  const rest = all.filter((v) => !starts.includes(v) && !words.includes(v) && v.toLowerCase().includes(q));
  return [...starts, ...words, ...rest].slice(0, limit);
}
var list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
function parseNamedBlocks(text2) {
  return text2.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = p.match(/^\*{0,3}([^.\n]{1,80}?)\.\*{0,3}\s+([\s\S]+)$/);
    return m ? { name: m[1].trim(), desc: m[2].trim() } : { name: "", desc: p };
  });
}
var formatNamedBlocks = (items) => items.map((t) => t.name ? `${t.name}. ${t.desc}` : t.desc).join("\n\n");
function parseBonuses(text2) {
  const out = {};
  for (const m of text2.matchAll(/([A-Za-z][A-Za-z _]*?)\s*([+-]\s*\d+)/g)) out[m[1].trim().toLowerCase().replace(/\s+/g, "_")] = parseInt(m[2].replace(/\s+/g, ""), 10);
  return Object.keys(out).length ? out : void 0;
}
var formatBonuses = (r) => isObj2(r) ? Object.entries(r).filter(([, v]) => typeof v === "number").map(([k, v]) => `${k.replace(/_/g, " ")} ${v >= 0 ? "+" : ""}${v}`).join(", ") : "";
function validateForm(f) {
  const errors = [];
  if (!f.name.trim()) errors.push("Enter a name.");
  if (!f.source.trim()) errors.push("Enter a source (e.g. your campaign name).");
  if (f.kind === "spell" && (f.level < 0 || f.level > 9)) errors.push("Spell level must be between 0 and 9.");
  if (f.kind === "monster" && f.stats.some((s) => !Number.isFinite(s) || s < 1 || s > 30)) errors.push("Ability scores must be between 1 and 30.");
  return errors;
}
function formToEntry(f, statblocks) {
  const name = f.name.trim();
  const source = f.source.trim();
  const images = f.image.trim() ? [f.image.trim()] : [];
  const lore = f.lore.trim() || void 0;
  let entry2;
  if (f.kind === "spell") {
    const comps = [f.verbal && "V", f.somatic && "S", f.material && "M"].filter(Boolean).join(", ");
    entry2 = spellEntry(
      {
        name,
        level: f.level,
        school: f.school.trim() || void 0,
        castingTime: f.castingTime.trim() || void 0,
        range: f.range.trim() || void 0,
        components: comps ? `${comps}${f.material && f.materialText.trim() ? ` (${f.materialText.trim()})` : ""}` : void 0,
        duration: f.duration.trim() || void 0,
        concentration: f.concentration,
        ritual: f.ritual,
        classes: list(f.classes),
        damage: f.damage.trim() || void 0,
        desc: f.desc.trim(),
        higherLevel: f.higherLevel.trim() || void 0,
        lore,
        images
      },
      source,
      source
    );
  } else if (f.kind === "item") {
    const weight = num(f.weight.replace(",", "."));
    entry2 = itemEntry(
      {
        name,
        category: f.category.trim() || void 0,
        rarity: f.rarity.trim() || void 0,
        attunement: f.attunement,
        attunementNote: f.attunementNote.trim() || void 0,
        weight: weight && weight > 0 ? weight : void 0,
        cost: f.cost.trim() || void 0,
        damage: f.damage.trim() || void 0,
        magic: f.magic,
        desc: f.desc.trim(),
        lore,
        images
      },
      source,
      source
    );
  } else {
    const cr = f.cr.trim() || void 0;
    entry2 = monsterEntry(
      {
        name,
        size: f.size.trim() || void 0,
        type: f.type.trim() || void 0,
        alignment: f.alignment.trim() || void 0,
        ac: num(f.ac),
        acNote: f.acNote.trim() || void 0,
        hp: num(f.hp),
        hitDice: f.hitDice.trim() || void 0,
        speed: f.speed.trim() || void 0,
        stats: f.stats,
        saves: parseBonuses(f.saves),
        skills: parseBonuses(f.skills),
        senses: f.senses.trim() || void 0,
        languages: f.languages.trim() || void 0,
        cr: cr ? crToString(cr) : void 0,
        traits: parseNamedBlocks(f.traits),
        actions: parseNamedBlocks(f.actions),
        bonusActions: parseNamedBlocks(f.bonusActions),
        reactions: parseNamedBlocks(f.reactions),
        legendary: parseNamedBlocks(f.legendary),
        lore,
        images
      },
      source,
      source,
      statblocks
    );
    const desc = f.desc.trim();
    if (desc) {
      const at = [entry2.body.indexOf("\n\n### "), entry2.body.indexOf("\n\n## Description"), entry2.body.lastIndexOf("\n\n*Source: ")].filter((i) => i !== -1);
      const pos = Math.min(...at);
      entry2 = { ...entry2, body: `${entry2.body.slice(0, pos)}

${desc}${entry2.body.slice(pos)}` };
    }
  }
  const aliases = [.../* @__PURE__ */ new Set([...entry2.fm.aliases, ...list(f.aliases)])];
  const tags = [.../* @__PURE__ */ new Set([...entry2.fm.tags, HOMEBREW_TAG])];
  return { ...entry2, fm: { ...entry2.fm, aliases, tags, homebrew: true } };
}
function generatedPart(noteText) {
  const g = findGenerated(noteText);
  return g ? noteText.slice(g.bodyStart, g.bodyEnd).trim() : "";
}
var SECTION_FIELDS = {
  "### Traits": "traits",
  "### Actions": "actions",
  "### Bonus Actions": "bonusActions",
  "### Reactions": "reactions",
  "### Legendary Actions": "legendary",
  "## Description": "lore",
  "### Cechy": "traits",
  "### Akcje": "actions",
  "### Akcje dodatkowe": "bonusActions",
  "### Reakcje": "reactions",
  "### Akcje legendarne": "legendary",
  "## Opis": "lore"
};
function entryToForm(kind, fm, generated, defaultSource) {
  var _a2, _b2, _c, _d, _e;
  const f = emptyForm(kind, fm.homebrew === true ? (_a2 = str(fm.source)) != null ? _a2 : defaultSource : defaultSource);
  const s = (k) => {
    var _a3;
    return (_a3 = str(fm[k])) != null ? _a3 : "";
  };
  f.name = s("name");
  f.aliases = arr(fm.aliases).filter((a) => typeof a === "string" && a !== f.name).join(", ");
  const img = str(fm.image);
  f.image = img ? img.replace(/^\[\[|\]\]$/g, "") : "";
  if (kind === "spell") {
    f.level = (_b2 = num(fm.level)) != null ? _b2 : 0;
    f.school = s("school");
    f.castingTime = s("casting_time");
    f.range = s("range");
    f.duration = s("duration");
    f.concentration = fm.concentration === true;
    f.ritual = fm.ritual === true;
    f.classes = arr(fm.classes).filter((c) => typeof c === "string").join(", ");
    f.damage = s("damage");
    const comps = s("components");
    f.verbal = /\bV\b/.test(comps.split("(")[0]);
    f.somatic = /\bS\b/.test(comps.split("(")[0]);
    f.material = /\bM\b/.test(comps.split("(")[0]);
    f.materialText = (_d = (_c = comps.match(/\((.*)\)\s*$/)) == null ? void 0 : _c[1]) != null ? _d : "";
  } else if (kind === "item") {
    f.category = s("category");
    f.rarity = s("rarity");
    f.attunement = fm.attunement === true;
    f.weight = num(fm.weight) !== void 0 ? String(fm.weight) : "";
    f.cost = s("cost");
    f.damage = s("damage");
    f.magic = fm.magic === true;
  } else {
    f.size = s("size");
    f.type = s("type");
    f.alignment = s("alignment");
    f.ac = num(fm.ac) !== void 0 ? String(fm.ac) : "";
    f.hp = num(fm.hp) !== void 0 ? String(fm.hp) : "";
    f.hitDice = s("hit_dice");
    f.cr = fm.cr !== void 0 ? String(fm.cr) : "";
    f.speed = s("speed");
    const st = arr(fm.stats).map((x) => num(x));
    if (st.length === 6 && st.every((x) => x !== void 0)) f.stats = st;
    f.saves = formatBonuses(fm.saves);
    f.skills = formatBonuses(fm.skills);
    f.senses = s("senses");
    f.languages = s("languages");
  }
  const body = generated.replace(/```statblock\n[\s\S]*?\n```/, "");
  const chunks = body.split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean);
  const desc = [];
  let section = null;
  const sectionText = {};
  for (const c of chunks) {
    if (SECTION_FIELDS[c]) {
      section = SECTION_FIELDS[c];
      continue;
    }
    if (c.startsWith("# ") || c.startsWith("![[") || c.startsWith("![") || c.startsWith("|") || /^\*(Source|Źródło): .*\*$/.test(c) || /^\*(Classes|Klasy): .*\*$/.test(c)) continue;
    if (/^\*[^*].*\*$/.test(c) && !c.includes("\n")) continue;
    if (/^\*\*(AC|Damage|Range|Properties|Mastery|Requirements|Weight|Cost|KP|Waga|Cena|Obrażenia|Zasięg|Właściwości|Mistrzostwo|Wymagania):\*\*/.test(c)) {
      if (kind === "item") {
        const note = c.match(/\*\*(?:Cost|Cena):\*\* ([^·]+)/);
        if (note && !f.cost) f.cost = note[1].trim();
      }
      continue;
    }
    if (/^\*\*(AC|HP|Speed|Initiative|KP|Szybkość|Inicjatywa)\*\*/.test(c) || /^\*\*(Saving Throws|Skills|Vulnerabilities|Resistances|Immunities|Senses|Languages|Challenge|Rzuty obronne|Umiejętności|Podatności|Odporności|Niewrażliwość|Zmysły|Języki|Wyzwanie)\*\*/.test(c))
      continue;
    const higher = c.match(/^\*\*(?:At Higher Levels|Na wyższych poziomach)\.\*\* /);
    if (higher) {
      f.higherLevel = c.slice(higher[0].length);
      continue;
    }
    if (section) {
      ((_e = sectionText[section]) != null ? _e : sectionText[section] = []).push(c);
      continue;
    }
    desc.push(c);
  }
  f.desc = desc.join("\n\n");
  for (const [key, parts] of Object.entries(sectionText)) {
    const text2 = parts.join("\n\n");
    if (key === "lore") f.lore = text2;
    else f[key] = formatNamedBlocks(parseNamedBlocks(text2.replace(/\*{3}([^*]+?)\.\*{3}/g, "$1.")));
  }
  const attune = generated.match(/(?:requires attunement|wymaga dostrojenia) \(([^)]*)\)/i);
  if (attune) f.attunementNote = attune[1];
  return f;
}

// src/compendium/providers.ts
var import_obsidian8 = require("obsidian");

// src/compendium/dnd5eapi.ts
var SOURCE_KEY = "srd-2014";
var SOURCE_NAME = "SRD 5.1 (2014 rules)";
var ENDPOINTS = {
  spell: ["spells"],
  item: ["equipment", "magic-items"],
  monster: ["monsters"]
};
var trimBase = (url) => url.trim().replace(/\/+$/, "").replace(/\/api(\/2014)?$/, "");
var lines = (v) => arr(v).map((x) => str(x)).filter((x) => !!x).join("\n\n");
var named = (v) => arr(v).filter(isObj2).map((a) => {
  var _a2, _b2;
  return { name: (_a2 = str(a.name)) != null ? _a2 : "", desc: (_b2 = str(a.desc)) != null ? _b2 : lines(a.desc) };
});
function dndSpell(r) {
  var _a2, _b2, _c, _d, _e, _f;
  const level = (_a2 = num(r.level)) != null ? _a2 : 0;
  const comps = arr(r.components).map((c) => str(c)).filter(Boolean).join(", ");
  const material = str(r.material);
  const dmg = isObj2(r.damage) ? r.damage : {};
  const bySlot = isObj2(dmg.damage_at_slot_level) ? dmg.damage_at_slot_level : void 0;
  const byChar = isObj2(dmg.damage_at_character_level) ? dmg.damage_at_character_level : void 0;
  const heal = isObj2(r.heal_at_slot_level) ? r.heal_at_slot_level : void 0;
  const damage = (_e = (_d = (_b2 = str(bySlot == null ? void 0 : bySlot[String(level)])) != null ? _b2 : str(byChar == null ? void 0 : byChar["1"])) != null ? _d : (_c = str(heal == null ? void 0 : heal[String(level)])) == null ? void 0 : _c.replace(/\s*\+\s*MOD/i, "")) != null ? _e : bySlot ? str(Object.values(bySlot)[0]) : void 0;
  return {
    name: (_f = str(r.name)) != null ? _f : "?",
    level,
    school: nameOf(r.school),
    castingTime: str(r.casting_time),
    range: str(r.range),
    components: comps ? `${comps}${material ? ` (${material})` : ""}` : void 0,
    duration: str(r.duration),
    concentration: r.concentration === true,
    ritual: r.ritual === true,
    classes: arr(r.classes).map(nameOf).filter((x) => !!x),
    damage,
    desc: lines(r.desc),
    higherLevel: lines(r.higher_level) || void 0
  };
}
function dndItem(r) {
  var _a2, _b2, _c;
  const desc = arr(r.desc).map((x) => str(x)).filter((x) => !!x);
  const cost = isObj2(r.cost) ? `${r.cost.quantity} ${(_a2 = str(r.cost.unit)) != null ? _a2 : "gp"}` : void 0;
  const dmg = isObj2(r.damage) ? r.damage : void 0;
  const rarity = nameOf(r.rarity);
  const magic = !!rarity || /magic/i.test((_b2 = str(r.url)) != null ? _b2 : "");
  const attune = desc.length && /requires attunement/i.test(desc[0]);
  return {
    name: (_c = str(r.name)) != null ? _c : "?",
    category: nameOf(r.equipment_category),
    rarity,
    attunement: !!attune,
    weight: num(r.weight),
    cost,
    damage: dmg ? [str(dmg.damage_dice), nameOf(dmg.damage_type)].filter(Boolean).join(" ") : void 0,
    magic,
    desc: (magic && desc.length > 1 ? desc.slice(1) : desc).join("\n\n")
  };
}
function dndMonster(r) {
  var _a2, _b2, _c, _d;
  const s = (k) => {
    var _a3;
    return (_a3 = num(r[k])) != null ? _a3 : 10;
  };
  const ac2 = arr(r.armor_class).find(isObj2);
  const speed = isObj2(r.speed) ? Object.entries(r.speed).map(([k, v]) => k === "walk" ? String(v) : k === "hover" ? "" : `${k} ${v}`).filter(Boolean).join(", ") : void 0;
  const senses = isObj2(r.senses) ? Object.entries(r.senses).map(([k, v]) => `${k.replace(/_/g, " ").replace("passive perception", "passive Perception")} ${v}`).join(", ") : void 0;
  const saves2 = {};
  const skills2 = {};
  for (const p of arr(r.proficiencies)) {
    if (!isObj2(p) || !isObj2(p.proficiency)) continue;
    const idx = (_a2 = str(p.proficiency.index)) != null ? _a2 : "";
    const v = (_b2 = num(p.value)) != null ? _b2 : 0;
    if (idx.startsWith("saving-throw-")) saves2[idx.slice(13)] = v;
    else if (idx.startsWith("skill-")) skills2[idx.slice(6).replace(/-/g, "_")] = v;
  }
  const list2 = (v) => arr(v).map((x) => nameOf(x)).filter(Boolean).join(", ") || void 0;
  return {
    name: (_c = str(r.name)) != null ? _c : "?",
    size: str(r.size),
    type: [str(r.type), str(r.subtype) && `(${r.subtype})`].filter(Boolean).join(" ") || void 0,
    alignment: str(r.alignment),
    ac: ac2 ? num(ac2.value) : void 0,
    acNote: ac2 && str(ac2.type) !== "dex" ? str(ac2.type) : void 0,
    hp: num(r.hit_points),
    hitDice: (_d = str(r.hit_points_roll)) != null ? _d : str(r.hit_dice),
    speed,
    stats: [s("strength"), s("dexterity"), s("constitution"), s("intelligence"), s("wisdom"), s("charisma")],
    saves: Object.keys(saves2).length ? saves2 : void 0,
    skills: Object.keys(skills2).length ? skills2 : void 0,
    immunities: list2(r.damage_immunities),
    resistances: list2(r.damage_resistances),
    vulnerabilities: list2(r.damage_vulnerabilities),
    conditionImmunities: list2(r.condition_immunities),
    senses,
    languages: str(r.languages),
    cr: crToString(num(r.challenge_rating)),
    xp: num(r.xp),
    traits: named(r.special_abilities),
    actions: named(r.actions),
    bonusActions: named(r.bonus_actions),
    reactions: named(r.reactions),
    legendary: named(r.legendary_actions)
  };
}
function dndImage(r, base, endpoint) {
  const img = str(r.image);
  if (img) return /^https?:\/\//i.test(img) ? img : `${base}${img.startsWith("/") ? "" : "/"}${img}`;
  if (endpoint === "monsters" && str(r.index)) return `${base}/api/2014/monsters/${r.index}.png`;
  return void 0;
}
function createDnd5eApi(io) {
  return {
    id: "dnd5eapi",
    label: "D&D 5e API (dnd5eapi.co)",
    defaultUrl: "https://www.dnd5eapi.co",
    urlHint: "D&D 5e API address. Importing takes longer because each entry is a separate request.",
    multiline: false,
    materials: ["spell", "item", "monster"],
    licenseNote: "SRD 5.1 content (2014 rules) by Wizards of the Coast, released under Creative Commons (CC-BY-4.0).",
    async listSources() {
      return [{ key: SOURCE_KEY, name: SOURCE_NAME, detail: "Wizards of the Coast \xB7 CC-BY-4.0" }];
    },
    async fetch(url, opts) {
      const base = trimBase(url);
      const entries = [];
      const warnings = [];
      if (!opts.sources.includes(SOURCE_KEY)) return { entries, warnings };
      for (const kind of opts.kinds) {
        for (const ep of ENDPOINTS[kind]) {
          if (opts.isCancelled()) break;
          let index;
          try {
            index = await io.getJson(`${base}/api/2014/${ep}`);
          } catch (e) {
            warnings.push(`${ep}: ${e.message}`);
            continue;
          }
          const refs = arr(isObj2(index) ? index.results : void 0).filter(isObj2);
          let done = 0;
          const details = await pool(
            refs,
            6,
            async (ref) => {
              var _a2;
              try {
                const d = await io.getJson(`${base}${(_a2 = str(ref.url)) != null ? _a2 : `/api/2014/${ep}/${ref.index}`}`);
                return isObj2(d) ? { index: ref.index, ...d } : void 0;
              } catch (e) {
                warnings.push(`${str(ref.name)}: ${e.message}`);
                return void 0;
              } finally {
                opts.onProgress(`${ep}: ${++done} / ${refs.length}`);
              }
            },
            opts.isCancelled
          );
          for (const d of details) {
            if (!d) continue;
            const img = opts.images ? dndImage(d, base, ep) : void 0;
            const images = img ? [img] : [];
            if (kind === "spell") entries.push(spellEntry({ ...dndSpell(d), images }, SOURCE_KEY, SOURCE_NAME));
            else if (kind === "item") entries.push(itemEntry({ ...dndItem(d), images }, SOURCE_KEY, SOURCE_NAME));
            else entries.push(monsterEntry({ ...dndMonster(d), images }, SOURCE_KEY, SOURCE_NAME, opts.statblocks));
          }
        }
      }
      return { entries, warnings };
    }
  };
}

// src/compendium/fivetools-copy.ts
var NOT_COPIED = /* @__PURE__ */ new Set([
  "_copy",
  "_mod",
  "_versions",
  "_isCopy",
  "page",
  "otherSources",
  "additionalSources",
  "referenceSources",
  "srd",
  "srd52",
  "basicRules",
  "basicRules2024",
  "reprintedAs",
  "isReprinted",
  "hasFluff",
  "hasFluffImages",
  "hasToken",
  "legendaryGroup"
]);
var clone = (v) => v === void 0 ? v : JSON.parse(JSON.stringify(v));
function resolveCopy(o, lookup, warn2 = () => {
}, depth = 0) {
  var _a2, _b2;
  const c = o._copy;
  if (!isObj2(c)) return o;
  if (depth > 8) throw new Error("copy chain (_copy) is too long");
  const baseRaw = lookup((_a2 = str(c.name)) != null ? _a2 : "", (_b2 = str(c.source)) != null ? _b2 : "");
  if (!baseRaw) throw new Error(`base entry "${c.name}" (${c.source}) not found`);
  const base = resolveCopy(baseRaw, lookup, warn2, depth + 1);
  const preserve = isObj2(c._preserve) ? c._preserve : {};
  const out = {};
  for (const [k, v] of Object.entries(base)) if (!NOT_COPIED.has(k) || preserve[k]) out[k] = clone(v);
  for (const [k, v] of Object.entries(o)) {
    if (k === "_copy") continue;
    if (v === null) delete out[k];
    else out[k] = v;
  }
  if (isObj2(c._mod)) applyMods(out, c._mod, warn2);
  return out;
}
function applyMods(out, mods, warn2) {
  var _a2;
  for (const [prop, list2] of Object.entries(mods)) {
    const dot = prop.lastIndexOf(".");
    let target = out;
    let field2 = prop;
    if (dot > 0 && prop !== "*" && prop !== "_") {
      const parent = prop.slice(0, dot);
      if (!isObj2(getPath(out, parent))) setPath(out, parent, {});
      target = getPath(out, parent);
      field2 = prop.slice(dot + 1);
    }
    for (const m of Array.isArray(list2) ? list2 : [list2]) {
      if (m === "remove") {
        delete target[field2];
        continue;
      }
      if (!isObj2(m)) continue;
      const mode = (_a2 = str(m.mode)) != null ? _a2 : "";
      const root = prop === "*" || prop === "_";
      try {
        if (root ? !applyRootMod(out, mode, m) : !applyPropMod(target, field2, mode, m)) warn2(`unsupported change "${mode}" in copy "${out.name}"`);
      } catch (e) {
        warn2(`"${out.name}": ${e.message}`);
      }
    }
  }
}
function applyRootMod(out, mode, m) {
  var _a2;
  switch (mode) {
    case "replaceTxt":
      for (const k of Object.keys(out)) if (k !== "name" && k !== "source" && k !== "_copy") out[k] = replaceText(out[k], m);
      return true;
    case "setProp":
      if (str(m.prop)) setPath(out, m.prop, clone(m.value));
      return true;
    case "addSkills":
      addProficiencies(out, "skill", m.skills);
      return true;
    case "addSaves":
      addProficiencies(out, "save", m.saves);
      return true;
    case "addSenses":
      for (const s of arr(m.senses)) if (isObj2(s) && str(s.type)) out.senses = [...arr(out.senses), `${s.type} ${(_a2 = num(s.range)) != null ? _a2 : ""} ft.`.replace("  ", " ")];
      return true;
    case "addSpells":
    case "removeSpells":
    case "replaceSpells":
      editSpells(out, mode, m);
      return true;
    case "scalarAddProp":
    case "scalarMultProp":
      if (str(m.prop) && num(m.scalar) !== void 0) {
        const cur = num(getPath(out, m.prop));
        if (cur !== void 0) setPath(out, m.prop, mode === "scalarAddProp" ? cur + num(m.scalar) : Math.floor(cur * num(m.scalar)));
      }
      return true;
    default:
      return false;
  }
}
var sameItem = (a, name) => isObj2(a) ? a.name === name : a === name;
function applyPropMod(out, prop, mode, m) {
  var _a2;
  const items = m.items === void 0 ? [] : Array.isArray(m.items) ? m.items : [m.items];
  const list2 = () => Array.isArray(out[prop]) ? out[prop] : out[prop] = [];
  const findIndex = (target) => {
    var _a3;
    const l = list2();
    if (isObj2(target) && num(target.index) !== void 0) return num(target.index);
    if (isObj2(target) && str(target.regex)) {
      const re = new RegExp(target.regex, (_a3 = str(target.flags)) != null ? _a3 : "");
      return l.findIndex((x) => {
        var _a4;
        return re.test(isObj2(x) ? String((_a4 = x.name) != null ? _a4 : "") : String(x));
      });
    }
    return l.findIndex((x) => sameItem(x, String(target)));
  };
  switch (mode) {
    case "appendArr":
      list2().push(...clone(items));
      return true;
    case "prependArr":
      list2().unshift(...clone(items));
      return true;
    case "insertArr":
      list2().splice((_a2 = num(m.index)) != null ? _a2 : 0, 0, ...clone(items));
      return true;
    case "appendIfNotExistsArr": {
      const l = list2();
      for (const it of items) if (!l.some((x) => JSON.stringify(x) === JSON.stringify(it))) l.push(clone(it));
      return true;
    }
    case "replaceArr":
    case "replaceOrAppendArr": {
      const i = findIndex(m.replace);
      if (i >= 0) list2().splice(i, 1, ...clone(items));
      else if (mode === "replaceOrAppendArr") list2().push(...clone(items));
      return true;
    }
    case "removeArr": {
      const names = m.names !== void 0 ? Array.isArray(m.names) ? m.names : [m.names] : items;
      out[prop] = list2().filter((x) => !names.some((n) => typeof n === "string" ? sameItem(x, n) : JSON.stringify(n) === JSON.stringify(x)));
      return true;
    }
    case "replaceTxt":
      out[prop] = replaceText(out[prop], m);
      return true;
    case "setProp":
      setPath(out, str(m.prop) ? `${prop}.${m.prop}` : prop, clone(m.value));
      return true;
    default:
      return false;
  }
}
function replaceText(v, m) {
  var _a2;
  const pattern = str(m.replace);
  if (!pattern) return v;
  const re = new RegExp(pattern, `${((_a2 = str(m.flags)) != null ? _a2 : "").replace("g", "")}g`);
  const withText = typeof m.with === "string" ? m.with : "";
  const walk = (x, key) => {
    if (typeof x === "string") return x.split(/(\{@[^}]+\})/g).map((part) => part.startsWith("{@") ? part : part.replace(re, withText)).join("");
    if (Array.isArray(x)) return x.map((y) => walk(y));
    if (isObj2(x)) {
      const o = {};
      for (const [k, y] of Object.entries(x)) o[k] = k === "type" || k === "source" || key === "href" ? y : walk(y, k);
      return o;
    }
    return x;
  };
  return walk(v);
}
function getPath(o, path) {
  return path.split(".").reduce((cur, k) => isObj2(cur) ? cur[k] : void 0, o);
}
function setPath(o, path, value) {
  const keys = path.split(".");
  let cur = o;
  for (const k of keys.slice(0, -1)) {
    if (!isObj2(cur[k])) cur[k] = {};
    cur = cur[k];
  }
  const last = keys[keys.length - 1];
  if (value === null || value === void 0) delete cur[last];
  else cur[last] = value;
}
var SKILL_ABILITY = {
  acrobatics: "dex",
  "animal handling": "wis",
  arcana: "int",
  athletics: "str",
  deception: "cha",
  history: "int",
  insight: "wis",
  intimidation: "cha",
  investigation: "int",
  medicine: "wis",
  nature: "int",
  perception: "wis",
  performance: "cha",
  persuasion: "cha",
  religion: "int",
  "sleight of hand": "dex",
  stealth: "dex",
  survival: "wis"
};
function crNumber(cr) {
  const s = isObj2(cr) ? str(cr.cr) : typeof cr === "number" ? String(cr) : str(cr);
  if (!s) return 0;
  const [a, b] = s.split("/");
  return b ? Number(a) / Number(b) : Number(a) || 0;
}
var monsterProficiency = (cr) => Math.max(2, Math.floor((Math.max(crNumber(cr), 1) - 1) / 4) + 2);
function addProficiencies(out, field2, add) {
  var _a2, _b2;
  if (!isObj2(add)) return;
  const pb = monsterProficiency(out.cr);
  const target = isObj2(out[field2]) ? out[field2] : {};
  for (const [name, mult] of Object.entries(add)) {
    const ability = field2 === "save" ? name : SKILL_ABILITY[name];
    const score = (_a2 = num(ability ? out[ability] : void 0)) != null ? _a2 : 10;
    const bonus = Math.floor((score - 10) / 2) + pb * ((_b2 = num(mult)) != null ? _b2 : 1);
    target[name] = `${bonus >= 0 ? "+" : ""}${bonus}`;
  }
  out[field2] = target;
}
function editSpells(out, mode, m) {
  const blocks = arr(out.spellcasting).filter(isObj2);
  if (!blocks.length) {
    if (mode !== "addSpells") return;
    const fresh = { name: "Spellcasting", type: "spellcasting", headerEntries: [] };
    out.spellcasting = [fresh];
    blocks.push(fresh);
  }
  const sc = blocks[0];
  const groups = [
    ["spells", isObj2(m.spells) ? m.spells : void 0],
    ["will", Array.isArray(m.will) ? m.will : void 0],
    ["daily", isObj2(m.daily) ? m.daily : void 0],
    ["rest", isObj2(m.rest) ? m.rest : void 0],
    ["weekly", isObj2(m.weekly) ? m.weekly : void 0]
  ];
  for (const [field2, change] of groups) {
    if (!change) continue;
    if (Array.isArray(change)) {
      sc[field2] = editList(arr(sc[field2]), change, mode);
      continue;
    }
    const target = isObj2(sc[field2]) ? sc[field2] : sc[field2] = {};
    for (const [key, val] of Object.entries(change)) {
      if (field2 === "spells") {
        const lvl = isObj2(target[key]) ? target[key] : target[key] = { spells: [] };
        const add = isObj2(val) ? arr(val.spells) : arr(val);
        lvl.spells = editList(arr(lvl.spells), add, mode);
        if (isObj2(val) && num(val.slots) !== void 0) lvl.slots = val.slots;
      } else target[key] = editList(arr(target[key]), arr(val), mode);
    }
  }
}
function editList(list2, change, mode) {
  if (mode === "addSpells") return [...list2, ...change];
  if (mode === "removeSpells") return list2.filter((x) => !change.includes(x));
  let out = [...list2];
  for (const r of change) {
    if (!isObj2(r)) continue;
    const i = out.indexOf(r.replace);
    const repl = Array.isArray(r.with) ? r.with : [r.with];
    if (i >= 0) out.splice(i, 1, ...repl);
    else out = [...out, ...repl];
  }
  return out;
}

// src/compendium/open5e.ts
var ENDPOINTS2 = { spell: "spells", item: "items", monster: "creatures" };
var trimBase2 = (url) => url.trim().replace(/\/+$/, "").replace(/\/v2$/, "");
async function allPages(io, first, opts, label) {
  var _a2;
  const out = [];
  let url = first;
  while (url && !(opts == null ? void 0 : opts.isCancelled())) {
    const page = await io.getJson(url);
    if (!isObj2(page)) throw new Error(`Unexpected response from ${url}`);
    for (const r of arr(page.results)) if (isObj2(r)) out.push(r);
    if (label && opts) opts.onProgress(`${label}: ${out.length}${num(page.count) ? ` / ${page.count}` : ""}`);
    url = (_a2 = str(page.next)) != null ? _a2 : null;
  }
  return out;
}
function docInfo(raw) {
  var _a2, _b2, _c;
  const d = isObj2(raw.document) ? raw.document : {};
  const key = (_a2 = str(d.key)) != null ? _a2 : "open5e";
  return { key, name: (_c = (_b2 = str(d.display_name)) != null ? _b2 : str(d.name)) != null ? _c : key };
}
function open5eSpell(r) {
  var _a2, _b2, _c, _d, _e, _f;
  const comps = [r.verbal && "V", r.somatic && "S", r.material && "M"].filter(Boolean).join(", ");
  const material = str(r.material_specified);
  const desc = (_a2 = str(r.desc)) != null ? _a2 : "";
  return {
    name: (_b2 = str(r.name)) != null ? _b2 : "?",
    level: (_c = num(r.level)) != null ? _c : 0,
    school: nameOf(r.school),
    castingTime: str(r.casting_time),
    range: (_e = str(r.range_text)) != null ? _e : num(r.range) !== void 0 ? `${r.range} ${(_d = str(r.range_unit)) != null ? _d : "feet"}` : void 0,
    components: comps ? `${comps}${material ? ` (${material})` : ""}` : void 0,
    duration: str(r.duration),
    concentration: r.concentration === true,
    ritual: r.ritual === true,
    classes: arr(r.classes).map(nameOf).filter((x) => !!x),
    damage: (_f = str(r.damage_roll)) != null ? _f : firstDice(desc),
    desc,
    higherLevel: str(r.higher_level)
  };
}
function open5eItem(r) {
  var _a2, _b2;
  const weight = num(r.weight);
  const cost = num(r.cost);
  const weapon = isObj2(r.weapon) ? r.weapon : void 0;
  return {
    name: (_a2 = str(r.name)) != null ? _a2 : "?",
    category: nameOf(r.category),
    rarity: nameOf(r.rarity),
    attunement: r.requires_attunement === true,
    attunementNote: str(r.attunement_detail),
    weight: weight && weight > 0 ? weight : void 0,
    cost: cost && cost > 0 ? `${cost} gp` : void 0,
    damage: weapon ? str(weapon.damage_dice) : void 0,
    magic: r.is_magic_item === true,
    desc: (_b2 = str(r.desc)) != null ? _b2 : ""
  };
}
var SPEED_ORDER = ["walk", "burrow", "climb", "fly", "swim"];
function open5eImage(r, base) {
  var _a2, _b2, _c;
  const ill = (_a2 = r.illustration) != null ? _a2 : r.img_main;
  const url = typeof ill === "string" ? ill : isObj2(ill) ? (_c = (_b2 = str(ill.file_url)) != null ? _b2 : str(ill.url)) != null ? _c : str(ill.image) : void 0;
  if (!url) return void 0;
  return /^https?:\/\//i.test(url) ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}
function open5eMonster(r) {
  var _a2, _b2, _c, _d, _e, _f, _g;
  const abil = isObj2(r.ability_scores) ? r.ability_scores : {};
  const s = (k) => {
    var _a3;
    return (_a3 = num(abil[k])) != null ? _a3 : 10;
  };
  const speedObj = isObj2(r.speed_all) ? r.speed_all : isObj2(r.speed) ? r.speed : {};
  const unit = (_a2 = str(speedObj.unit)) != null ? _a2 : "feet";
  const u = unit.startsWith("f") ? "ft." : unit;
  const speed = SPEED_ORDER.filter((k) => {
    var _a3;
    return ((_a3 = num(speedObj[k])) != null ? _a3 : 0) > 0;
  }).map((k) => k === "walk" ? `${speedObj[k]} ${u}` : `${k} ${speedObj[k]} ${u}${k === "fly" && speedObj.hover ? " (hover)" : ""}`).join(", ");
  const senses = [
    ["darkvision_range", "darkvision"],
    ["blindsight_range", "blindsight"],
    ["tremorsense_range", "tremorsense"],
    ["truesight_range", "truesight"]
  ].filter(([k]) => num(r[k])).map(([k, label]) => `${label} ${r[k]} ft.`);
  if (num(r.passive_perception)) senses.push(`passive Perception ${r.passive_perception}`);
  const ri = isObj2(r.resistances_and_immunities) ? r.resistances_and_immunities : {};
  const nums = (v) => isObj2(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "number")) : void 0;
  const byType = { ACTION: [], BONUS_ACTION: [], REACTION: [], LEGENDARY_ACTION: [] };
  for (const a of arr(r.actions)) {
    if (!isObj2(a)) continue;
    const t = (_b2 = str(a.action_type)) != null ? _b2 : "ACTION";
    ((_c = byType[t]) != null ? _c : byType.ACTION).push({ name: (_d = str(a.name)) != null ? _d : "", desc: (_e = str(a.desc)) != null ? _e : "" });
  }
  return {
    name: (_f = str(r.name)) != null ? _f : "?",
    size: nameOf(r.size),
    type: nameOf(r.type),
    alignment: str(r.alignment),
    ac: num(r.armor_class),
    acNote: str(r.armor_detail),
    hp: num(r.hit_points),
    hitDice: str(r.hit_dice),
    speed: speed || void 0,
    stats: [s("strength"), s("dexterity"), s("constitution"), s("intelligence"), s("wisdom"), s("charisma")],
    saves: nums(r.saving_throws),
    skills: nums(r.skill_bonuses),
    immunities: str(ri.damage_immunities_display),
    resistances: str(ri.damage_resistances_display),
    vulnerabilities: str(ri.damage_vulnerabilities_display),
    conditionImmunities: str(ri.condition_immunities_display),
    senses: senses.join(", ") || void 0,
    languages: isObj2(r.languages) ? str(r.languages.as_string) : str(r.languages),
    cr: crToString((_g = num(r.challenge_rating)) != null ? _g : str(r.challenge_rating_text)),
    xp: num(r.experience_points),
    initBonus: num(r.initiative_bonus),
    traits: arr(r.traits).filter(isObj2).map((t) => {
      var _a3, _b3;
      return { name: (_a3 = str(t.name)) != null ? _a3 : "", desc: (_b3 = str(t.desc)) != null ? _b3 : "" };
    }),
    actions: byType.ACTION,
    bonusActions: byType.BONUS_ACTION,
    reactions: byType.REACTION,
    legendary: byType.LEGENDARY_ACTION
  };
}
function createOpen5e(io) {
  return {
    id: "open5e",
    label: "Open5e (API)",
    defaultUrl: "https://api.open5e.com",
    urlHint: "Open5e API address. The default works out of the box.",
    multiline: false,
    materials: ["spell", "item", "monster"],
    licenseNote: "Open content: SRD 5.1/5.2 by Wizards of the Coast and content from other publishers under OGL, ORC or Creative Commons licenses. Each source shows its license next to its name.",
    async listSources(url) {
      const docs = await allPages(io, `${trimBase2(url)}/v2/documents/?format=json&limit=100`);
      return docs.map((d) => {
        var _a2, _b2, _c;
        const licenses = arr(d.licenses).map(nameOf).filter(Boolean).join(", ");
        return {
          key: (_a2 = str(d.key)) != null ? _a2 : "?",
          name: (_c = (_b2 = str(d.display_name)) != null ? _b2 : str(d.name)) != null ? _c : "?",
          detail: [nameOf(d.publisher), nameOf(d.gamesystem), licenses].filter(Boolean).join(" \xB7 ")
        };
      }).sort((a, b) => a.name.localeCompare(b.name));
    },
    async fetch(url, opts) {
      const base = trimBase2(url);
      const entries = [];
      const warnings = [];
      for (const kind of opts.kinds) {
        for (const doc of opts.sources) {
          if (opts.isCancelled()) break;
          const label = `${kind === "spell" ? "Spells" : kind === "item" ? "Items" : "Monsters"} (${doc})`;
          let rows;
          try {
            rows = await allPages(io, `${base}/v2/${ENDPOINTS2[kind]}/?document__key=${encodeURIComponent(doc)}&format=json&limit=100`, opts, label);
          } catch (e) {
            warnings.push(`${label}: ${e.message}`);
            continue;
          }
          for (const r of rows) {
            const d = docInfo(r);
            const img = opts.images ? open5eImage(r, base) : void 0;
            const images = img ? [img] : [];
            if (kind === "spell") entries.push(spellEntry({ ...open5eSpell(r), images }, d.key, d.name));
            else if (kind === "item") entries.push(itemEntry({ ...open5eItem(r), images }, d.key, d.name));
            else entries.push(monsterEntry({ ...open5eMonster(r), images }, d.key, d.name, opts.statblocks));
          }
        }
      }
      return { entries, warnings };
    }
  };
}

// src/compendium/fivetools.ts
var ARRAY_KINDS = {
  spell: "spell",
  spells: "spell",
  item: "item",
  baseitem: "item",
  items: "item",
  equipment: "item",
  "magic-items": "item",
  magicitems: "item",
  magicvariant: "item",
  monster: "monster",
  monsters: "monster",
  creatures: "monster"
};
var FLUFF_KEYS = { spellFluff: "spell", itemFluff: "item", monsterFluff: "monster" };
var imageSink = null;
function imagePath(base, path) {
  return joinImage(base, base && /^https?:\/\//i.test(base) ? path.split("/").map(encodeURIComponent).join("/") : path);
}
function hrefToUrl(href, base) {
  if (!isObj2(href)) return void 0;
  if (href.type === "external") return str(href.url);
  if (href.type === "internal" && str(href.path)) return imagePath(base, href.path);
  return str(href.url);
}
var cap2 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
var uniq2 = (l) => [...new Set(l)];
var LINK_TAGS = /* @__PURE__ */ new Set(["spell", "item", "creature"]);
var ABILITY_NAMES2 = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma"
};
function attackLabel(codes, roll) {
  const parts = codes.split(",").map((c) => c.trim()).filter(Boolean);
  const ranges = uniq2(parts.map((p) => p.startsWith("r") ? "Ranged" : "Melee")).join(" or ") || "Melee";
  if (roll) return `*${ranges} Attack Roll:*`;
  const types = uniq2(parts.map((p) => p[1] === "s" ? "Spell" : p[1] === "w" ? "Weapon" : "").filter(Boolean)).join(" or ");
  return `*${ranges}${types ? ` ${types}` : ""} Attack:*`;
}
function convertTags(text2) {
  let out = text2;
  for (let guard = 0; guard < 10 && out.includes("{@"); guard++) {
    out = out.replace(/\{@(\w+)\s*([^{}]*)\}/g, (_m, tag, content) => {
      var _a2, _b2, _c, _d, _e;
      const parts = content.split("|");
      const first = parts[0].trim();
      const display = ((_a2 = parts[2]) != null ? _a2 : "").trim() || first.replace(/\s*\[[^\]]*\]$/, "");
      switch (tag) {
        case "b":
        case "bold":
          return `**${first}**`;
        case "i":
        case "italic":
        case "note":
          return `*${first}*`;
        case "s":
        case "strike":
          return `~~${first}~~`;
        case "code":
          return `\`${first}\``;
        case "damage":
        case "dice":
          return `\`dice: ${first.split(";")[0].replace(/\s+/g, "")}\``;
        case "d20":
          return ((_b2 = parts[1]) != null ? _b2 : "").trim() || (first.startsWith("-") ? first : `+${first}`);
        case "hit":
          return `${first.startsWith("-") || first.startsWith("+") ? "" : "+"}${first}`;
        case "chance":
          return ((_c = parts[1]) != null ? _c : "").trim() || `${first} percent`;
        case "dc":
          return `DC ${first}`;
        case "dcYourSpellSave":
          return first || "your spell save DC";
        case "hitYourSpellAttack":
          return first || "your spell attack modifier";
        case "h":
          return "*Hit:* ";
        case "m":
          return "*Miss:* ";
        case "hom":
          return "*Hit or Miss:* ";
        case "atk":
          return attackLabel(first, false);
        case "atkr":
          return attackLabel(first, true);
        case "actSave":
          return `*${(_d = ABILITY_NAMES2[first.toLowerCase()]) != null ? _d : cap2(first)} Saving Throw:*`;
        case "actSaveFail":
          return first ? `*Failure by ${first} or More:*` : "*Failure:*";
        case "actSaveFailBy":
          return `*Failure by ${first} or More:*`;
        case "actSaveSuccess":
          return "*Success:*";
        case "actSaveSuccessOrFail":
          return "*Failure or Success:*";
        case "actTrigger":
          return "*Trigger:*";
        case "actResponse":
          return first === "d" ? "*Response\u2014*" : "*Response:*";
        case "recharge":
          return first && first !== "6" ? `(Recharge ${first}\u20136)` : "(Recharge 6)";
        case "filter":
        case "5etools":
          return first;
        case "quickref":
          return ((_e = parts[4]) != null ? _e : "").trim() || first;
        default:
          if (LINK_TAGS.has(tag) && first) return display !== first ? `[[${first}|${display}]]` : `[[${first}]]`;
          return display;
      }
    });
  }
  return out;
}
function renderEntries(entries, depth = 0) {
  return arr(entries).map((e) => renderEntry(e, depth)).filter(Boolean).join("\n\n");
}
function renderEntry(e, depth) {
  var _a2, _b2, _c, _d;
  if (typeof e === "string") return convertTags(e);
  if (!isObj2(e)) return "";
  const name = str(e.name);
  switch (e.type) {
    case "list":
      return arr(e.items).map((it) => {
        var _a3;
        if (isObj2(it) && (it.type === "item" || it.type === "itemSub")) {
          const inner = str(it.entry) ? convertTags(it.entry) : renderEntries(it.entries, depth + 1).replace(/\n\n/g, " ");
          return `- **${convertTags((_a3 = str(it.name)) != null ? _a3 : "")}** ${inner}`;
        }
        return `- ${renderEntry(it, depth + 1).replace(/\n\n/g, " ")}`;
      }).join("\n");
    case "table": {
      const labels = arr(e.colLabels).map((c) => convertTags(String(c)));
      const rows = arr(e.rows).map((row) => arr(isObj2(row) ? row.row : row).map((c) => renderEntry(c, depth + 1).replace(/\n+/g, " ").replace(/\|/g, "\\|")));
      const width = Math.max(labels.length, ...rows.map((r) => r.length), 1);
      const head = labels.length ? labels : Array(width).fill(" ");
      const table = [`| ${head.join(" | ")} |`, `|${" --- |".repeat(width)}`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
      return name || str(e.caption) ? `**${name != null ? name : e.caption}**

${table}` : table;
    }
    case "quote":
      return renderEntries(e.entries, depth).split("\n").map((l) => `> ${l}`).join("\n");
    case "inset":
    case "insetReadaloud": {
      const body = renderEntries(e.entries, depth + 1);
      return `${name ? `**${convertTags(name)}**

` : ""}${body}`.split("\n").map((l) => `> ${l}`).join("\n");
    }
    case "inline":
    case "inlineBlock":
      return arr(e.entries).map((x) => renderEntry(x, depth + 1)).join("");
    case "link":
      return (_a2 = str(e.text)) != null ? _a2 : "";
    case "abilityGeneric":
      return convertTags((_b2 = str(e.text)) != null ? _b2 : "");
    case "hr":
      return "---";
    case "cell":
      return isObj2(e.roll) ? `${(_c = e.roll.exact) != null ? _c : `${e.roll.min}\u2013${e.roll.max}`}` : renderEntries(e.entry ? [e.entry] : e.entries, depth);
    case "image": {
      const url = hrefToUrl(e.href, imageSink == null ? void 0 : imageSink.base);
      if (url && imageSink) imageSink.images.push(url);
      return "";
    }
    case "gallery":
      for (const img of arr(e.images)) renderEntry(img, depth);
      return "";
    case "spellcasting":
      return `***${convertTags(name != null ? name : "Spellcasting")}.*** ${spellcastingText(e)}`;
    case "abilityDc":
      return `**Spell save DC** = 8 + your proficiency bonus + your ${arr(e.attributes).map((a) => {
        var _a3;
        return (_a3 = ABILITY_NAMES2[String(a)]) != null ? _a3 : a;
      }).join("/")} modifier`;
    case "abilityAttackMod":
      return `**Spell attack modifier** = your proficiency bonus + your ${arr(e.attributes).map((a) => {
        var _a3;
        return (_a3 = ABILITY_NAMES2[String(a)]) != null ? _a3 : a;
      }).join("/")} modifier`;
    default: {
      const body = renderEntries((_d = e.entries) != null ? _d : e.entry ? [e.entry] : [], depth + 1);
      if (!name) return body;
      return depth === 0 && e.type === "section" ? `### ${convertTags(name)}

${body}` : `***${convertTags(name)}.*** ${body}`;
    }
  }
}
function firstDamageTag(entries) {
  const m = JSON.stringify(entries != null ? entries : "").match(/\{@(?:damage|dice) ([^}|;]+)/);
  return m ? m[1].replace(/\s+/g, "") : void 0;
}
var SCHOOLS = {
  A: "Abjuration",
  C: "Conjuration",
  D: "Divination",
  E: "Enchantment",
  V: "Evocation",
  I: "Illusion",
  N: "Necromancy",
  T: "Transmutation",
  P: "Psionic"
};
var plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
var TIME_UNITS = { bonus: "bonus action" };
function spellTime(v) {
  return arr(v).filter(isObj2).map((t) => {
    var _a2, _b2, _c;
    const unit = (_a2 = str(t.unit)) != null ? _a2 : "action";
    return `${plural((_b2 = num(t.number)) != null ? _b2 : 1, (_c = TIME_UNITS[unit]) != null ? _c : unit)}${str(t.condition) ? `, ${convertTags(t.condition)}` : ""}`;
  }).join(" or ") || void 0;
}
function spellRange(v) {
  if (!isObj2(v)) return void 0;
  const d = isObj2(v.distance) ? v.distance : {};
  const dt = str(d.type);
  const amount = num(d.amount);
  const dist = dt === "self" ? "Self" : dt === "touch" ? "Touch" : dt === "sight" ? "Sight" : dt === "unlimited" ? "Unlimited" : amount !== void 0 ? `${amount} ${dt}` : dt;
  if (v.type === "point" || !v.type) return dist;
  if (v.type === "special") return "Special";
  const singular = dt === "feet" || !dt ? "foot" : dt === "miles" ? "mile" : dt.replace(/s$/, "");
  return amount !== void 0 ? `Self (${amount}-${singular} ${v.type})` : dist;
}
function spellComponents(v) {
  if (!isObj2(v)) return void 0;
  const list2 = [v.v && "V", v.s && "S", v.m && "M", v.r && "R"].filter(Boolean).join(", ");
  const m = typeof v.m === "string" ? v.m : isObj2(v.m) ? str(v.m.text) : void 0;
  return list2 ? `${list2}${m ? ` (${m})` : ""}` : void 0;
}
var ENDS = { dispel: "dispelled", trigger: "triggered", discharge: "discharged" };
function spellDuration(v) {
  let concentration = false;
  const text2 = arr(v).filter(isObj2).map((d) => {
    var _a2, _b2, _c;
    if (d.concentration) concentration = true;
    if (d.type === "instant") return "Instantaneous";
    if (d.type === "permanent") {
      const ends = arr(d.ends).map((x) => {
        var _a3;
        return (_a3 = ENDS[String(x)]) != null ? _a3 : String(x);
      });
      return ends.length ? `Until ${ends.join(" or ")}` : "Permanent";
    }
    if (d.type === "special") return "Special";
    if (d.type === "timed" && isObj2(d.duration)) {
      const amt = (_a2 = num(d.duration.amount)) != null ? _a2 : 1;
      const t = plural(amt, (_b2 = str(d.duration.type)) != null ? _b2 : "round");
      if (d.concentration) return `Concentration, up to ${t}`;
      return d.duration.upTo ? `Up to ${t}` : t;
    }
    return (_c = str(d.type)) != null ? _c : "";
  }).filter(Boolean).join(" or ");
  return { text: text2 || void 0, concentration };
}
function fivetoolsSpell(r, classes) {
  var _a2, _b2, _c, _d;
  const dur = spellDuration(r.duration);
  const higher = arr(r.entriesHigherLevel).map((e) => isObj2(e) ? renderEntries(e.entries) : renderEntry(e, 1)).join("\n\n");
  const inline = isObj2(r.classes) ? arr(r.classes.fromClassList).map((c) => isObj2(c) ? str(c.name) : void 0) : [];
  return {
    name: (_a2 = str(r.name)) != null ? _a2 : "?",
    level: (_b2 = num(r.level)) != null ? _b2 : 0,
    school: (_d = SCHOOLS[(_c = str(r.school)) != null ? _c : ""]) != null ? _d : str(r.school),
    castingTime: spellTime(r.time),
    range: spellRange(r.range),
    components: spellComponents(r.components),
    duration: dur.text,
    concentration: dur.concentration,
    ritual: isObj2(r.meta) && r.meta.ritual === true,
    classes: uniq2([...classes != null ? classes : [], ...inline.filter((x) => !!x)]),
    damage: firstDamageTag(r.entries),
    desc: renderEntries(r.entries),
    higherLevel: higher || void 0
  };
}
var ITEM_TYPES = {
  A: "Ammunition",
  AF: "Ammunition",
  AT: "Artisan's Tools",
  EXP: "Explosive",
  FD: "Food and Drink",
  G: "Adventuring Gear",
  GS: "Gaming Set",
  HA: "Heavy Armor",
  INS: "Instrument",
  LA: "Light Armor",
  M: "Melee Weapon",
  MA: "Medium Armor",
  MNT: "Mount",
  P: "Potion",
  R: "Ranged Weapon",
  RD: "Rod",
  RG: "Ring",
  S: "Shield",
  SC: "Scroll",
  SCF: "Spellcasting Focus",
  T: "Tools",
  TAH: "Tack and Harness",
  TG: "Trade Good",
  VEH: "Vehicle",
  SHP: "Vehicle",
  AIR: "Vehicle",
  SPC: "Vehicle",
  WD: "Wand",
  $C: "Treasure",
  $A: "Treasure",
  $G: "Treasure",
  GV: "Generic Variant",
  OTH: "Other",
  IDG: "Illegal Drug"
};
var DAMAGE_TYPES = {
  A: "acid",
  B: "bludgeoning",
  C: "cold",
  F: "fire",
  O: "force",
  L: "lightning",
  N: "necrotic",
  P: "piercing",
  I: "poison",
  Y: "psychic",
  R: "radiant",
  S: "slashing",
  T: "thunder"
};
var PROPERTIES = {
  "2H": "Two-Handed",
  A: "Ammunition",
  AF: "Ammunition",
  BF: "Burst Fire",
  F: "Finesse",
  H: "Heavy",
  L: "Light",
  LD: "Loading",
  R: "Reach",
  RLD: "Reload",
  S: "Special",
  T: "Thrown",
  V: "Versatile"
};
var code = (v) => {
  var _a2;
  return ((_a2 = str(v)) != null ? _a2 : "").split("|")[0];
};
function money(copper) {
  if (!copper) return void 0;
  if (copper >= 100) return `${+(copper / 100).toFixed(2)} gp`;
  if (copper >= 10) return `${+(copper / 10).toFixed(1)} sp`;
  return `${copper} cp`;
}
function variantCategory(requires) {
  const ARMOR_TYPES = { HA: "heavy", MA: "medium", LA: "light", S: "shield" };
  let kind = "Weapon";
  const alts = arr(requires).filter(isObj2).map((req) => {
    var _a2, _b2, _c;
    const bits2 = [];
    for (const [k, v] of Object.entries(req)) {
      if (k === "armor") kind = "Armor";
      if (k === "type") {
        const t = code(v);
        if (ARMOR_TYPES[t]) kind = "Armor";
        if (t === "A" || t === "AF") kind = "Ammunition";
        bits2.push((_c = (_b2 = ARMOR_TYPES[t]) != null ? _b2 : (_a2 = ITEM_TYPES[t]) == null ? void 0 : _a2.toLowerCase()) != null ? _c : t);
      } else if (k === "name") bits2.push(String(v).toLowerCase());
      else if (k === "weaponCategory") bits2.push(`${v}`);
      else if (k !== "weapon" && k !== "armor" && v === true) bits2.push(k);
    }
    return bits2.length ? `any ${bits2.join(" ")}` : "any";
  });
  return `${kind} (${uniq2(alts).join(" or ") || "any"})`;
}
function fivetoolsItem(r) {
  var _a2, _b2, _c, _d;
  const typeCode = code(r.type);
  const rarity = str(r.rarity);
  const attune = r.reqAttune;
  const dmgType = (_b2 = DAMAGE_TYPES[(_a2 = str(r.dmgType)) != null ? _a2 : ""]) != null ? _b2 : str(r.dmgType);
  const dmg = [str(r.dmg1), dmgType].filter(Boolean).join(" ");
  const props = arr(r.property).map((p) => {
    var _a3;
    const c = code(isObj2(p) ? p.uid : p);
    const label = (_a3 = PROPERTIES[c]) != null ? _a3 : c;
    return c === "V" && str(r.dmg2) ? `${label} (${r.dmg2})` : label;
  });
  let category = r.wondrous ? "Wondrous Item" : (_c = ITEM_TYPES[typeCode]) != null ? _c : typeCode || void 0;
  if (typeCode === "GV") category = variantCategory(r.requires);
  else if (str(r.weaponCategory) && category) category = `${cap2(r.weaponCategory)} ${category}`;
  const acVal = num(r.ac);
  const ac2 = acVal === void 0 ? void 0 : typeCode === "S" ? `+${acVal}` : typeCode === "LA" ? `${acVal} + Dex` : typeCode === "MA" ? `${acVal} + Dex (max 2)` : String(acVal);
  const reqs = [str(r.strength) || num(r.strength) ? `Strength ${r.strength}` : void 0, r.stealth ? "Stealth Disadvantage" : void 0].filter(Boolean);
  return {
    name: (_d = str(r.name)) != null ? _d : "?",
    category,
    rarity: rarity && rarity !== "none" && rarity !== "unknown" ? rarity : void 0,
    attunement: attune === true || typeof attune === "string",
    attunementNote: typeof attune === "string" ? convertTags(attune) : void 0,
    weight: num(r.weight),
    cost: money(num(r.value)),
    damage: dmg || void 0,
    ac: ac2,
    properties: props.length ? props.join(", ") : void 0,
    range: str(r.range) ? `${r.range} ft.` : void 0,
    mastery: arr(r.mastery).map((m) => code(isObj2(m) ? m.uid : m)).filter(Boolean).join(", ") || void 0,
    requirements: reqs.length ? reqs.join(", ") : void 0,
    magic: !!(rarity && rarity !== "none"),
    desc: renderEntries(r.entries)
  };
}
function variantNoun(requires) {
  const words = arr(requires).filter(isObj2).map((req) => {
    var _a2;
    if (str(req.name)) return req.name.toLowerCase();
    if (str(req.type)) return ((_a2 = ITEM_TYPES[code(req.type)]) != null ? _a2 : "item").toLowerCase();
    const key = Object.keys(req).find((k) => req[k] === true && k !== "weapon" && k !== "armor");
    return key != null ? key : req.armor ? "armor" : req.weapon ? "weapon" : "item";
  });
  return uniq2(words).join(" or ") || "item";
}
function magicVariantToItem(v) {
  var _a2, _b2;
  const inh = isObj2(v.inherits) ? v.inherits : {};
  const noun = variantNoun(v.requires);
  const article = /^[aeiou]/i.test(noun) ? "an" : "a";
  const fill = (text2) => text2.replace(/\{=baseName(?:\/(\w+))?\}/g, (_m, f) => f === "l" ? noun : f === "a" ? article : f === "at" ? cap2(article) : cap2(noun)).replace(/\{=(\w+)(?:\/\w+)?\}/g, (_m, k) => typeof inh[k] === "string" || typeof inh[k] === "number" ? String(inh[k]) : "").replace(/ {2,}/g, " ");
  const entries = JSON.parse(fill(JSON.stringify((_a2 = inh.entries) != null ? _a2 : [])));
  return {
    ...inh,
    entries,
    name: v.name,
    source: (_b2 = str(v.source)) != null ? _b2 : str(inh.source),
    // kopia ma własne źródło, baza — w inherits
    type: "GV",
    requires: v.requires,
    excludes: v.excludes,
    hasFluffImages: v.hasFluffImages
  };
}
var SIZES = { T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" };
var ALIGN = { L: "lawful", N: "neutral", NX: "neutral", NY: "neutral", C: "chaotic", G: "good", E: "evil", U: "unaligned", A: "any alignment" };
function alignmentText(v) {
  const list2 = arr(v);
  if (list2.some(isObj2))
    return list2.filter(isObj2).map((a) => {
      var _a2, _b2;
      return (_b2 = str(a.special)) != null ? _b2 : `${(_a2 = alignmentText(a.alignment)) != null ? _a2 : ""}${num(a.chance) !== void 0 ? ` (${a.chance}%)` : ""}`;
    }).join(" or ") || void 0;
  const codes = list2.map(String);
  if (!codes.length) return void 0;
  if (codes.length <= 2) return codes.map((c) => {
    var _a2;
    return (_a2 = ALIGN[c]) != null ? _a2 : c;
  }).join(" ").replace(/^neutral neutral$/, "neutral");
  const law = ["L", "NX", "C"].filter((c) => codes.includes(c));
  const good = ["G", "NY", "E"].filter((c) => codes.includes(c));
  if (law.length === 3 && good.length === 2) return `any non-${ALIGN[["G", "NY", "E"].find((c) => !codes.includes(c))]} alignment`;
  if (good.length === 3 && law.length === 2) return `any non-${ALIGN[["L", "NX", "C"].find((c) => !codes.includes(c))]} alignment`;
  if (law.length === 1 && good.length === 3) return `any ${ALIGN[law[0]]} alignment`;
  if (good.length === 1 && law.length === 3) return `any ${ALIGN[good[0]]} alignment`;
  if (law.length === 3 && good.length === 3) return "any alignment";
  return codes.map((c) => {
    var _a2;
    return (_a2 = ALIGN[c]) != null ? _a2 : c;
  }).join(" ");
}
function monsterType(v) {
  var _a2;
  if (typeof v === "string") return v;
  if (!isObj2(v)) return void 0;
  const base = typeof v.type === "string" ? v.type : isObj2(v.type) ? arr(v.type.choose).join(" or ") : void 0;
  const tags = arr(v.tags).map((t) => typeof t === "string" ? t : isObj2(t) ? [str(t.prefix), str(t.tag)].filter(Boolean).join(" ") : void 0).filter(Boolean);
  if (!base) return void 0;
  const head = str(v.swarmSize) ? `swarm of ${(_a2 = SIZES[v.swarmSize]) != null ? _a2 : v.swarmSize} ${base}s` : base;
  return `${head}${tags.length ? ` (${tags.join(", ")})` : ""}`;
}
function monsterSpeed(v) {
  if (typeof v === "number") return `${v} ft.`;
  if (!isObj2(v)) return void 0;
  return ["walk", "burrow", "climb", "fly", "swim"].filter((k) => v[k] !== void 0 && v[k] !== true).map((k) => {
    const s = v[k];
    const cond = isObj2(s) ? str(s.condition) : void 0;
    const n = isObj2(s) ? `${s.number} ft.${cond ? ` ${convertTags(cond)}` : ""}` : `${s} ft.`;
    const hover = k === "fly" && v.canHover && !/hover/i.test(cond != null ? cond : "") ? " (hover)" : "";
    return k === "walk" ? n : `${k} ${n}${hover}`;
  }).join(", ") || void 0;
}
function monsterAc(v) {
  var _a2;
  const list2 = arr(v);
  const first = list2[0];
  const ac2 = isObj2(first) ? num(first.ac) : num(first);
  const notes3 = [];
  if (isObj2(first)) {
    const from = arr(first.from).map((f) => convertTags(String(f))).join(", ");
    if (from) notes3.push(from);
    if (str(first.condition)) notes3.push(convertTags(first.condition));
  }
  for (const alt of list2.slice(1)) {
    if (isObj2(alt)) notes3.push([num(alt.ac), convertTags((_a2 = str(alt.condition)) != null ? _a2 : arr(alt.from).map(String).join(", "))].filter((x) => x !== void 0 && x !== "").join(" "));
    else if (num(alt) !== void 0) notes3.push(String(alt));
  }
  if (isObj2(first) && str(first.special)) return { ac: num(first.ac), note: convertTags(first.special) };
  return { ac: ac2, note: notes3.filter(Boolean).join("; ") || void 0 };
}
function bonusMap(v) {
  if (!isObj2(v)) return void 0;
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    const n = num(typeof x === "string" ? x.replace(/^\+/, "") : x);
    if (n !== void 0) out[k.replace(/\s+/g, "_")] = n;
  }
  return Object.keys(out).length ? out : void 0;
}
var namedEntries = (v) => arr(v).filter(isObj2).map((t) => {
  var _a2;
  return { name: convertTags((_a2 = str(t.name)) != null ? _a2 : ""), desc: renderEntries(t.entries).replace(/\n\n/g, " ") };
});
function textList(v) {
  var _a2, _b2, _c, _d;
  let out = "";
  for (const x of arr(v)) {
    let part = "";
    let group = false;
    if (typeof x === "string") part = x;
    else if (isObj2(x)) {
      group = true;
      const inner = (_c = (_b2 = (_a2 = x.immune) != null ? _a2 : x.resist) != null ? _b2 : x.vulnerable) != null ? _c : x.conditionImmune;
      part = (_d = str(x.special)) != null ? _d : [str(x.preNote), textList(inner), str(x.note)].filter(Boolean).join(" ");
    }
    if (!part) continue;
    out += out ? `${group ? "; " : ", "}${part}` : part;
  }
  return out ? convertTags(out) : void 0;
}
var ORD = ["Cantrips", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];
function spellcastingText(sc) {
  var _a2;
  const lines2 = [renderEntries(sc.headerEntries).replace(/\n\n/g, " ")];
  const hidden = new Set(arr(sc.hidden).map(String));
  const spellList = (l) => arr(l).map((s) => {
    var _a3;
    return convertTags(typeof s === "string" ? s : isObj2(s) ? (_a3 = str(s.entry)) != null ? _a3 : "" : "");
  }).join(", ");
  if (!hidden.has("will") && arr(sc.will).length) lines2.push(`At will: ${spellList(sc.will)}`);
  const perPeriod = (field2, period) => {
    if (hidden.has(field2) || !isObj2(sc[field2])) return;
    for (const [key, list2] of Object.entries(sc[field2]).sort((a, b) => b[0].localeCompare(a[0]))) {
      const each = key.endsWith("e");
      lines2.push(`${key.replace(/e$/, "")}/${period}${each ? " each" : ""}: ${spellList(list2)}`);
    }
  };
  perPeriod("daily", "day");
  perPeriod("rest", "rest");
  perPeriod("weekly", "week");
  if (!hidden.has("spells") && isObj2(sc.spells)) {
    for (const [lvl, data] of Object.entries(sc.spells).sort((a, b) => Number(a[0]) - Number(b[0]))) {
      if (!isObj2(data)) continue;
      const n = Number(lvl);
      const slots = num(data.slots);
      const label = n === 0 ? "Cantrips (at will)" : num(data.lower) !== void 0 && num(data.lower) !== n ? `${ORD[num(data.lower)]}\u2013${ORD[n]} level (${slots} ${ORD[n]}-level slots)` : `${(_a2 = ORD[n]) != null ? _a2 : `${n}th`} level${slots !== void 0 ? ` (${slots} slot${slots === 1 ? "" : "s"})` : data.atWill ? " (at will)" : ""}`;
      lines2.push(`${label}: ${spellList(data.spells)}`);
    }
  }
  const footer = renderEntries(sc.footerEntries).replace(/\n\n/g, " ");
  if (footer) lines2.push(footer);
  return lines2.filter(Boolean).join("\n");
}
function fivetoolsMonster(r, extras = {}) {
  var _a2, _b2, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l;
  const s = (k) => {
    var _a3;
    return (_a3 = num(r[k])) != null ? _a3 : 10;
  };
  const ac2 = monsterAc(r.ac);
  const hp2 = isObj2(r.hp) ? r.hp : {};
  const cr = isObj2(r.cr) ? str(r.cr.cr) : str(r.cr);
  const senses = [arr(r.senses).map((x) => convertTags(String(x))).join(", "), num(r.passive) !== void 0 ? `passive Perception ${r.passive}` : ""].filter(Boolean).join(", ");
  const traits = namedEntries(r.trait);
  const actions = namedEntries(r.action);
  const bonusActions = namedEntries(r.bonus);
  const reactions = namedEntries(r.reaction);
  const legendary = namedEntries(r.legendary);
  for (const sc of arr(r.spellcasting).filter(isObj2)) {
    const entry2 = { name: convertTags((_a2 = str(sc.name)) != null ? _a2 : "Spellcasting"), desc: spellcastingText(sc) };
    const target = (_c = { action: actions, bonus: bonusActions, reaction: reactions, legendary }[(_b2 = str(sc.displayAs)) != null ? _b2 : ""]) != null ? _c : traits;
    target.push(entry2);
  }
  const dexMod = mod(s("dex"));
  const init = r.initiative;
  const initBonus = typeof init === "number" ? init : isObj2(init) ? (_e = num(init.initiative)) != null ? _e : dexMod + monsterProficiency(r.cr) * ((_d = num(init.proficiency)) != null ? _d : 0) : void 0;
  const short = r.isNamedCreature ? (_g = str(r.shortName)) != null ? _g : ((_f = str(r.name)) != null ? _f : "").split(/[ ,]/)[0] : `the ${(typeof r.shortName === "string" ? r.shortName : (_h = str(r.name)) != null ? _h : "creature").toLowerCase()}`;
  const uses = (_i = num(r.legendaryActions)) != null ? _i : 3;
  const lairUses = num(r.legendaryActionsLair);
  const legendaryIntro = legendary.length ? renderEntries(r.legendaryHeader).replace(/\n\n/g, " ") || (lairUses !== void 0 || /^X(MM|PHB|DMG)$/.test((_j = str(r.source)) != null ? _j : "") ? `*Legendary Action Uses: ${uses}${lairUses !== void 0 ? ` (${lairUses} in Lair)` : ""}.* Immediately after another creature's turn, ${short} can expend a use to take one of the following actions. ${cap2(short)} regains all expended uses at the start of each of its turns.` : `${cap2(short)} can take ${uses} legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature's turn. ${cap2(short)} regains spent legendary actions at the start of its turn.`) : void 0;
  const lg = extras.legendaryGroup;
  return {
    name: (_k = str(r.name)) != null ? _k : "?",
    size: arr(r.size).map((x) => {
      var _a3;
      return (_a3 = SIZES[String(x)]) != null ? _a3 : x;
    }).join(" or ") || void 0,
    type: monsterType(r.type),
    alignment: alignmentText(r.alignment),
    ac: ac2.ac,
    acNote: ac2.note,
    hp: num(hp2.average),
    hitDice: (_l = str(hp2.formula)) != null ? _l : str(hp2.special) ? convertTags(hp2.special) : void 0,
    speed: monsterSpeed(r.speed),
    stats: [s("str"), s("dex"), s("con"), s("int"), s("wis"), s("cha")],
    saves: bonusMap(r.save),
    skills: bonusMap(r.skill),
    immunities: textList(r.immune),
    resistances: textList(r.resist),
    vulnerabilities: textList(r.vulnerable),
    conditionImmunities: textList(r.conditionImmune),
    senses: senses || void 0,
    languages: arr(r.languages).map((x) => convertTags(String(x))).join(", ") || void 0,
    cr: crToString(cr),
    initBonus,
    traits,
    actions,
    bonusActions,
    reactions,
    legendary,
    legendaryIntro,
    lairActions: lg ? renderEntries(lg.lairActions) || void 0 : void 0,
    regionalEffects: lg ? renderEntries(lg.regionalEffects) || void 0 : void 0
  };
}
var fluffKey = (kind, name, source) => `${kind}|${name}|${source}`.toLowerCase();
function buildFluff(f, imageBase) {
  imageSink = { images: [], base: imageBase };
  try {
    const lore = renderEntries(f.entries);
    for (const img of arr(f.images)) renderEntry(img, 0);
    return { lore: lore || void 0, images: imageSink.images };
  } finally {
    imageSink = null;
  }
}
function convertFiveTools(kind, o, source, sourceName, ctx) {
  var _a2, _b2, _c, _d, _e, _f;
  imageSink = { images: [], base: ctx.imageBase };
  try {
    const name = (_a2 = str(o.name)) != null ? _a2 : "?";
    const f = ctx.fluff.get(fluffKey(kind, name, source));
    const images = ctx.fluffImages ? [...(_b2 = f == null ? void 0 : f.images) != null ? _b2 : []] : [];
    if (kind === "monster" && ctx.tokens && ctx.imageBase && (o.hasToken || isObj2(o.token))) {
      const t = isObj2(o.token) ? o.token : o;
      images.unshift(imagePath(ctx.imageBase, `bestiary/tokens/${t.source}/${t.name}.webp`));
    }
    const lore = f == null ? void 0 : f.lore;
    const inline = () => ctx.fluffImages ? imageSink.images : [];
    if (kind === "spell") {
      const info2 = fivetoolsSpell(o, (_c = ctx.spellClasses) == null ? void 0 : _c.call(ctx, name, source));
      return spellEntry({ ...info2, lore, images: [...images, ...inline()] }, source, sourceName);
    }
    if (kind === "item") {
      const info2 = fivetoolsItem(o);
      return itemEntry({ ...info2, lore, images: [...images, ...inline()] }, source, sourceName);
    }
    const lgRef = isObj2(o.legendaryGroup) ? o.legendaryGroup : void 0;
    const lg = lgRef ? (_f = ctx.legendaryGroup) == null ? void 0 : _f.call(ctx, (_d = str(lgRef.name)) != null ? _d : "", (_e = str(lgRef.source)) != null ? _e : "") : void 0;
    const info = fivetoolsMonster(o, { legendaryGroup: lg });
    return monsterEntry({ ...info, lore, images: [...images, ...inline()] }, source, sourceName, ctx.statblocks);
  } finally {
    imageSink = null;
  }
}
function detect(o, hint, fileLabel = "plik") {
  var _a2, _b2, _c, _d, _e;
  if (!str(o.name)) return null;
  const url = str(o.url);
  const dndShape = (url == null ? void 0 : url.startsWith("/api/")) || Array.isArray(o.desc) || o.hit_points !== void 0 && Array.isArray(o.armor_class);
  if (dndShape && !str(o.source) && !isObj2(o.document)) {
    if (o.desc === void 0 && o.hit_points === void 0 && o.equipment_category === void 0) return null;
    const kind = url && /\/spells\//.test(url) ? "spell" : url && /\/monsters\//.test(url) ? "monster" : url && /\/(equipment|magic-items)\//.test(url) ? "item" : hint != null ? hint : o.hit_points !== void 0 ? "monster" : o.casting_time !== void 0 ? "spell" : o.equipment_category !== void 0 ? "item" : void 0;
    return kind ? { format: "dnd5eapi", kind, obj: o, source: "srd-2014", sourceName: "SRD 5.1 (2014 rules)" } : null;
  }
  if (isObj2(o.document)) {
    const d = o.document;
    const kind = hint != null ? hint : o.casting_time !== void 0 || o.level !== void 0 && o.school !== void 0 ? "spell" : o.hit_points !== void 0 || o.ability_scores !== void 0 ? "monster" : "item";
    const key = (_b2 = (_a2 = str(d.key)) != null ? _a2 : str(d.slug)) != null ? _b2 : "open5e";
    return { format: "open5e", kind, obj: o, source: key, sourceName: (_e = (_d = (_c = str(d.display_name)) != null ? _c : str(d.name)) != null ? _d : str(d.title)) != null ? _e : key };
  }
  if (str(o.source)) {
    const kind = hint != null ? hint : typeof o.level === "number" && typeof o.school === "string" ? "spell" : o.cr !== void 0 || isObj2(o.hp) || o.str !== void 0 ? "monster" : o.rarity !== void 0 || o.type !== void 0 || o.weight !== void 0 || o.value !== void 0 ? "item" : void 0;
    return kind ? { format: "5etools", kind, obj: o, source: o.source, sourceName: o.source } : null;
  }
  if (hint) return { format: "5etools", kind: hint, obj: o, source: fileLabel, sourceName: fileLabel };
  return null;
}
var isIndex = (j) => isObj2(j) && Object.keys(j).length > 0 && Object.values(j).every((v) => typeof v === "string" && v.endsWith(".json"));
function resolveRelative(base, file) {
  if (/^https?:\/\//i.test(file)) return file;
  return base.replace(/[^/]*$/, "") + file;
}
function collect2(json, label, out) {
  var _a2;
  const push = (o, hint) => {
    if (!isObj2(o)) return;
    const obj = hint === "item" && o.inherits ? magicVariantToItem(o) : o;
    const raw = detect(obj, hint, label);
    if (raw) out.raws.push(raw);
  };
  if (Array.isArray(json)) return json.forEach((o) => push(o));
  if (!isObj2(json)) return;
  if (detect(json)) return push(json);
  if (isObj2(json._meta)) {
    for (const src of arr(json._meta.sources)) if (isObj2(src) && str(src.json) && str(src.full)) out.names.set(src.json, src.full);
  }
  for (const [key, val] of Object.entries(json)) {
    if (key === "_meta") continue;
    const fluffKind = FLUFF_KEYS[key];
    if (fluffKind) {
      for (const f of arr(val)) if (isObj2(f) && str(f.name)) out.fluffRaw.push({ kind: fluffKind, obj: f, source: (_a2 = str(f.source)) != null ? _a2 : label });
      continue;
    }
    if (key === "legendaryGroup") {
      out.legendaryGroups.push(...arr(val).filter(isObj2));
      continue;
    }
    const hint = ARRAY_KINDS[key];
    if (key === "results" || hint) for (const o of arr(val)) push(o, hint);
  }
}
function lookupBy(items, key) {
  const map2 = /* @__PURE__ */ new Map();
  for (const it of items) map2.set(key(it).toLowerCase(), it);
  return (k) => map2.get(k.toLowerCase());
}
function createFiveTools(io) {
  const cache = /* @__PURE__ */ new Map();
  const load = async (pathOrUrl) => {
    if (!cache.has(pathOrUrl)) cache.set(pathOrUrl, JSON.parse(await io.readText(pathOrUrl)));
    return cache.get(pathOrUrl);
  };
  const inputs = (url) => url.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  async function loadAll(url, wanted, onProgress) {
    var _a2, _b2, _c;
    const out = { raws: [], fluffRaw: [], index: /* @__PURE__ */ new Map(), names: /* @__PURE__ */ new Map(), legendaryGroups: [], warnings: [] };
    const files = [];
    for (const input of inputs(url)) {
      try {
        files.push(...await io.expand(input));
      } catch (e) {
        out.warnings.push(`${input}: ${e.message}`);
      }
    }
    const queue = [...files];
    const seenFiles = /* @__PURE__ */ new Set();
    while (queue.length) {
      const file = queue.shift();
      if (seenFiles.has(file)) continue;
      seenFiles.add(file);
      let json;
      try {
        onProgress == null ? void 0 : onProgress(`Reading ${file.split("/").pop()}\u2026`);
        json = await load(file);
      } catch (e) {
        out.warnings.push(`${file.split("/").pop()}: ${e.message}`);
        continue;
      }
      if (isIndex(json)) {
        for (const [src, f] of Object.entries(json)) {
          const resolved = resolveRelative(file, f);
          out.index.set(src, [...(_a2 = out.index.get(src)) != null ? _a2 : [], resolved]);
          if (wanted == null ? void 0 : wanted.has(src)) queue.push(resolved);
        }
        continue;
      }
      collect2(json, (_c = (_b2 = file.split("/").pop()) == null ? void 0 : _b2.replace(/\.json$/i, "")) != null ? _c : "plik", out);
    }
    for (const r of out.raws) if (r.format === "5etools" && out.names.has(r.source)) r.sourceName = out.names.get(r.source);
    return out;
  }
  return {
    id: "5etools",
    label: "JSON files (5etools and other formats)",
    defaultUrl: "",
    urlHint: "URLs, files or vault folders, one per line. The format is detected automatically: 5etools data (including homebrew, fluff files with images and index.json), Open5e and D&D 5e API exports. Each spell, item and monster becomes its own note. Full 5etools data (the whole data/ folder or a ZIP) is easier to import with the 5etools Library.",
    multiline: true,
    materials: ["spell", "item", "monster"],
    licenseNote: "5etools data contains content from paid Wizards of the Coast books. Only point to your own files and only pick books you own. The plugin never downloads anything from 5etools on its own.",
    async listSources(url) {
      var _a2;
      const loaded = await loadAll(url);
      const counts = /* @__PURE__ */ new Map();
      for (const r of loaded.raws) {
        const c = (_a2 = counts.get(r.source)) != null ? _a2 : { name: r.sourceName, n: 0, formats: /* @__PURE__ */ new Set() };
        c.n++;
        c.formats.add(r.format);
        counts.set(r.source, c);
      }
      const out = [...counts].map(([key, c]) => ({
        key,
        name: c.name,
        // Pliki z indeksu wczytujemy dopiero przy pobieraniu, więc licznik ich nie obejmuje
        detail: `${c.n} entries \xB7 ${[...c.formats].join(", ")}${loaded.index.has(key) ? " + files from index" : ""}`
      }));
      for (const key of loaded.index.keys()) if (!counts.has(key)) out.push({ key, name: key, detail: "from index file" });
      if (!out.length && loaded.warnings.length) throw new Error(loaded.warnings.join("; "));
      return out.sort((a, b) => a.key.localeCompare(b.key));
    },
    async fetch(url, opts) {
      var _a2;
      const wanted = new Set(opts.sources);
      const base = opts.images ? ((_a2 = opts.imageBase) == null ? void 0 : _a2.trim()) || void 0 : void 0;
      const loaded = await loadAll(url, wanted, opts.onProgress);
      const warnings = [...loaded.warnings];
      const warn2 = (m) => warnings.push(m);
      const entries = [];
      const seen = /* @__PURE__ */ new Set();
      const rawBy = lookupBy(loaded.raws.filter((r) => r.format === "5etools"), (r) => `${r.kind}|${r.obj.name}|${r.source}`);
      const fluffBy = lookupBy(loaded.fluffRaw, (f) => `${f.kind}|${f.obj.name}|${f.source}`);
      const fluff = /* @__PURE__ */ new Map();
      for (const f of loaded.fluffRaw) {
        if (!wanted.has(f.source)) continue;
        try {
          const obj = resolveCopy(f.obj, (n, s) => {
            var _a3;
            return (_a3 = fluffBy(`${f.kind}|${n}|${s}`)) == null ? void 0 : _a3.obj;
          }, warn2);
          fluff.set(fluffKey(f.kind, f.obj.name, f.source), buildFluff(obj, base));
        } catch (e) {
        }
      }
      const groups = lookupBy(loaded.legendaryGroups, (g) => `${g.name}|${g.source}`);
      const ctx = {
        statblocks: opts.statblocks,
        fluffImages: opts.images,
        tokens: opts.images,
        imageBase: base,
        fluff,
        legendaryGroup: (n, s) => groups(`${n}|${s}`)
      };
      for (const r of loaded.raws) {
        if (opts.isCancelled()) break;
        if (!opts.kinds.includes(r.kind) || !wanted.has(r.source)) continue;
        const id = `${r.kind}|${r.obj.name}|${r.source}`.toLowerCase();
        if (seen.has(id)) continue;
        seen.add(id);
        try {
          entries.push(convert(r, opts.statblocks, opts.images, base, ctx, (n, s) => {
            var _a3;
            return (_a3 = rawBy(`${r.kind}|${n}|${s}`)) == null ? void 0 : _a3.obj;
          }, warn2));
        } catch (e) {
          warnings.push(`${r.obj.name}: ${e.message}`);
        }
      }
      opts.onProgress(`Prepared ${entries.length} entries`);
      return { entries, warnings };
    }
  };
}
function convert(r, statblocks, withImages, imageBase, ctx, lookup, warn2) {
  const o = r.obj;
  if (r.format === "open5e") {
    const img = withImages ? open5eImage(o, "https://api.open5e.com") : void 0;
    const images = img ? [img] : [];
    if (r.kind === "spell") return spellEntry({ ...open5eSpell(o), images }, r.source, r.sourceName);
    if (r.kind === "item") return itemEntry({ ...open5eItem(o), images }, r.source, r.sourceName);
    return monsterEntry({ ...open5eMonster(o), images }, r.source, r.sourceName, statblocks);
  }
  if (r.format === "dnd5eapi") {
    const ep = r.kind === "spell" ? "spells" : r.kind === "monster" ? "monsters" : "equipment";
    const img = withImages ? dndImage(o, "https://www.dnd5eapi.co", ep) : void 0;
    const images = img ? [img] : [];
    if (r.kind === "spell") return spellEntry({ ...dndSpell(o), images }, r.source, r.sourceName);
    if (r.kind === "item") return itemEntry({ ...dndItem(o), images }, r.source, r.sourceName);
    return monsterEntry({ ...dndMonster(o), images }, r.source, r.sourceName, statblocks);
  }
  const full = resolveCopy(o, lookup, warn2);
  return convertFiveTools(r.kind, full, r.source, r.sourceName, { ...ctx, imageBase });
}

// src/compendium/providers.ts
var isUrl = (s) => /^https?:\/\//i.test(s);
async function get(url) {
  try {
    return await (0, import_obsidian8.requestUrl)({ url, method: "GET", headers: { Accept: "application/json" } });
  } catch (e) {
    const status = e.status;
    throw new Error(status ? `HTTP ${status} \u2014 ${url}` : `cannot connect to ${new URL(url).host}`);
  }
}
function createIo(app) {
  const adapter = app.vault.adapter;
  return {
    async getJson(url) {
      return (await get(url)).json;
    },
    async readText(pathOrUrl) {
      if (isUrl(pathOrUrl)) return (await get(pathOrUrl)).text;
      const path = (0, import_obsidian8.normalizePath)(pathOrUrl);
      if (!await adapter.exists(path)) throw new Error(`File "${path}" is not in the vault`);
      return adapter.read(path);
    },
    async expand(input) {
      if (isUrl(input)) return [input];
      const path = (0, import_obsidian8.normalizePath)(input);
      const stat = await adapter.stat(path);
      if (!stat) throw new Error(`"${path}" is not in the vault`);
      if (stat.type === "file") return [path];
      const files = [];
      const walk = async (dir) => {
        const list2 = await adapter.list(dir);
        files.push(...list2.files.filter((f) => f.toLowerCase().endsWith(".json")));
        for (const sub of list2.folders) await walk(sub);
      };
      await walk(path);
      if (!files.length) throw new Error(`The folder "${path}" has no .json files`);
      return files.sort();
    }
  };
}
async function fetchImage(url) {
  var _a2;
  const res = await (0, import_obsidian8.requestUrl)({ url, method: "GET" });
  return { data: res.arrayBuffer, contentType: (_a2 = res.headers["content-type"]) != null ? _a2 : res.headers["Content-Type"] };
}
function createProviders(io) {
  return {
    open5e: createOpen5e(io),
    dnd5eapi: createDnd5eApi(io),
    "5etools": createFiveTools(io)
  };
}

// src/compendium/writer.ts
var import_obsidian9 = require("obsidian");
var MAX_IMAGE_BYTES = 15 * 1024 * 1024;
var MAX_IMAGES_PER_ENTRY = 4;
var FORBIDDEN = /[\\/:*?"<>|#^[\]]/g;
var safeName = (name) => name.replace(FORBIDDEN, "").replace(/\s+/g, " ").trim() || "Untitled";
var CompendiumWriter = class {
  /**
   * `fetchImage` — pobieranie obrazów do vaulta; bez niego, przy `linkImages`, notatki osadzają obrazy
   * prosto z adresu URL (tryb „tylko linki”: nic nie jest pobierane, obraz wyświetla się z internetu).
   */
  constructor(app, folder, mode, fetchImage2, linkImages = false) {
    this.app = app;
    this.folder = folder;
    this.mode = mode;
    this.fetchImage = fetchImage2;
    this.linkImages = linkImages;
  }
  /** Ścieżka notatki wpisu: <Nazwa>.md, a przy kolizji z innym źródłem <Nazwa> (<źródło>).md */
  resolvePath(e, usedPaths) {
    var _a2, _b2;
    const dir = (0, import_obsidian9.normalizePath)(`${this.folder}/${MATERIAL_FOLDERS[e.kind]}`);
    const base = safeName(e.name);
    let path = (0, import_obsidian9.normalizePath)(`${dir}/${base}.md`);
    const existing = this.app.vault.getAbstractFileByPath(path);
    const existingSource = existing instanceof import_obsidian9.TFile ? (_b2 = (_a2 = this.app.metadataCache.getFileCache(existing)) == null ? void 0 : _a2.frontmatter) == null ? void 0 : _b2.source : void 0;
    const clash = usedPaths.has(path) || existing instanceof import_obsidian9.TFile && existingSource !== e.source;
    if (clash) path = (0, import_obsidian9.normalizePath)(`${dir}/${base} (${safeName(e.source)}).md`);
    usedPaths.add(path);
    return path;
  }
  /** Podgląd bez zapisu: ile notatek powstanie, ile zostanie zaktualizowanych lub pominiętych. */
  preview(entries) {
    const used = /* @__PURE__ */ new Set();
    const out = { create: 0, update: 0, skip: 0 };
    for (const e of entries) {
      const exists = !!this.app.vault.getAbstractFileByPath(this.resolvePath(e, used));
      if (!exists) out.create++;
      else if (this.mode === "skip") out.skip++;
      else out.update++;
    }
    return out;
  }
  async ensureFolder(path) {
    const parts = (0, import_obsidian9.normalizePath)(path).split("/");
    let cur = "";
    for (const p of parts) {
      cur = cur ? `${cur}/${p}` : p;
      const existing = this.app.vault.getAbstractFileByPath(cur);
      if (!existing) await this.app.vault.createFolder(cur);
      else if (!(existing instanceof import_obsidian9.TFolder)) throw new Error(`${cur} exists and is not a folder`);
    }
  }
  noteText(e) {
    return `---
${(0, import_obsidian9.stringifyYaml)(e.fm)}---
${GEN_START}
${e.body}
${GEN_END}

${MY_NOTES}

`;
  }
  async write(entries, onProgress, isCancelled) {
    const summary = { created: 0, updated: 0, skipped: 0, failed: [], paths: [], images: 0, imagesMissing: 0 };
    const usedPaths = /* @__PURE__ */ new Set();
    for (const kind of new Set(entries.map((e) => e.kind))) await this.ensureFolder(`${this.folder}/${MATERIAL_FOLDERS[kind]}`);
    for (let i = 0; i < entries.length; i++) {
      if (isCancelled()) break;
      const e = entries[i];
      try {
        const path = this.resolvePath(e, usedPaths);
        const file = this.app.vault.getAbstractFileByPath(path);
        if (file && this.mode === "skip") {
          summary.skipped++;
        } else {
          const noteName = path.split("/").pop().replace(/\.md$/, "");
          const images = await this.saveImages(e, noteName, summary);
          const full = attachImages(e, images);
          if (!file) {
            await this.app.vault.create(path, this.noteText(full));
            summary.created++;
            summary.paths.push(path);
          } else if (file instanceof import_obsidian9.TFile) {
            if (await this.update(file, full)) {
              summary.updated++;
              summary.paths.push(path);
            } else summary.skipped++;
          }
        }
      } catch (err2) {
        summary.failed.push(`${e.name}: ${err2.message}`);
      }
      if (i % 25 === 0) {
        onProgress(i + 1, entries.length);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    onProgress(entries.length, entries.length);
    return summary;
  }
  /** Zapisuje obrazy wpisu w <folder>/Images/<Rodzaj>/ i zwraca ich ścieżki w vaulcie. */
  async saveImages(e, noteName, summary) {
    const out = [];
    const dir = (0, import_obsidian9.normalizePath)(`${this.folder}/Images/${MATERIAL_FOLDERS[e.kind]}`);
    for (const [i, src] of e.images.slice(0, MAX_IMAGES_PER_ENTRY).entries()) {
      const base = `${dir}/${noteName}${i ? `-${i + 1}` : ""}`;
      if (!/^https?:\/\//i.test(src)) {
        const local = this.app.vault.getAbstractFileByPath((0, import_obsidian9.normalizePath)(src));
        if (local instanceof import_obsidian9.TFile) out.push(local.path);
        else summary.imagesMissing++;
        continue;
      }
      if (this.linkImages) {
        out.push(src);
        continue;
      }
      const guess = imageExt(src);
      const existing = guess ? this.app.vault.getAbstractFileByPath(`${base}.${guess}`) : null;
      if (existing instanceof import_obsidian9.TFile) {
        out.push(existing.path);
        continue;
      }
      if (!this.fetchImage) continue;
      try {
        const img = await this.fetchImage(src);
        const ext = imageExt(src, img.contentType);
        if (!ext || !img.data.byteLength || img.data.byteLength > MAX_IMAGE_BYTES) {
          summary.imagesMissing++;
          continue;
        }
        await this.ensureFolder(dir);
        const target = `${base}.${ext}`;
        const prev = this.app.vault.getAbstractFileByPath(target);
        if (prev instanceof import_obsidian9.TFile) await this.app.vault.modifyBinary(prev, img.data);
        else await this.app.vault.createBinary(target, img.data);
        out.push(target);
        summary.images++;
      } catch (e2) {
        summary.imagesMissing++;
      }
    }
    return out;
  }
  /** Podmienia tylko część między znacznikami i pola z importu we frontmatterze. */
  async update(file, e) {
    let replaced = false;
    await this.app.vault.process(file, (text2) => {
      const g = findGenerated(text2);
      if (!g) return text2;
      replaced = true;
      return text2.slice(0, g.start) + `${GEN_START}
${e.body}
${GEN_END}` + text2.slice(g.end);
    });
    if (!replaced) return false;
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      for (const [k, v] of Object.entries(e.fm)) {
        if (k === "aliases" || k === "tags") {
          const own = (Array.isArray(fm[k]) ? fm[k] : []).filter((t) => !(k === "tags" && isLegacyTag(t)));
          const merged = /* @__PURE__ */ new Set([...own, ...v]);
          fm[k] = [...merged];
        } else fm[k] = v;
      }
    });
    return true;
  }
};

// src/compendium/homebrew-modal.ts
var IMAGE_EXTS = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif", "bmp"]);
var KIND_SINGULAR = { spell: "spell", item: "item", monster: "monster" };
var ValueSuggest = class extends import_obsidian10.AbstractInputSuggest {
  constructor(app, input, values, multi, onPick) {
    super(app, input);
    this.input = input;
    this.values = values;
    this.multi = multi;
    this.onPick = onPick;
  }
  getSuggestions(query) {
    var _a2;
    const token = this.multi ? (_a2 = query.split(",").pop()) != null ? _a2 : "" : query;
    const taken = this.multi ? new Set(query.split(",").slice(0, -1).map((s) => s.trim().toLowerCase())) : /* @__PURE__ */ new Set();
    return filterSuggestions(this.values().filter((v) => !taken.has(v.toLowerCase())), token);
  }
  renderSuggestion(value, el) {
    el.setText(value);
  }
  selectSuggestion(value) {
    let text2 = value;
    if (this.multi) {
      const parts = this.input.value.split(",").slice(0, -1).map((s) => s.trim()).filter(Boolean);
      text2 = [...parts, value].join(", ") + ", ";
    }
    this.setValue(text2);
    this.onPick(this.multi ? text2.replace(/,\s*$/, "") : text2);
    this.close();
  }
};
var EntrySuggest = class extends import_obsidian10.AbstractInputSuggest {
  constructor(app, input, hits, onPick) {
    super(app, input);
    this.hits = hits;
    this.onPick = onPick;
  }
  getSuggestions(query) {
    const q = query.trim().toLowerCase();
    const all = this.hits();
    const name = (h) => (typeof h.fm.name === "string" ? h.fm.name : h.file.basename).toLowerCase();
    return (q ? [...all.filter((h) => name(h).startsWith(q)), ...all.filter((h) => !name(h).startsWith(q) && name(h).includes(q))] : all).slice(0, 40);
  }
  renderSuggestion(hit, el) {
    el.createDiv({ text: typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename });
    const meta = [hit.fm.homebrew === true ? "homebrew" : void 0, typeof hit.fm.source_name === "string" ? hit.fm.source_name : void 0].filter(Boolean).join(" \xB7 ");
    if (meta) el.createDiv({ text: meta, cls: "cs-label" });
  }
  selectSuggestion(hit) {
    this.setValue(typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename);
    this.onPick(hit);
    this.close();
  }
};
var HomebrewModal = class extends import_obsidian10.Modal {
  constructor(plugin, kind = "spell") {
    super(plugin.app);
    this.plugin = plugin;
    this.basedOn = null;
    this.sourceValues = () => {
      const all = [this.defaultSource];
      for (const kind of ["spell", "item", "monster"])
        for (const fm of this.fms(kind)) if (fm.homebrew === true && typeof fm.source === "string") all.push(fm.source);
      return [...new Set(all)];
    };
    this.imageValues = () => this.app.vault.getFiles().filter((f) => IMAGE_EXTS.has(f.extension.toLowerCase())).map((f) => f.path);
    this.form = emptyForm(kind, this.defaultSource);
  }
  get settings() {
    return this.plugin.settings.compendium;
  }
  get defaultSource() {
    return this.plugin.settings.compendium.homebrewSource || "Homebrew";
  }
  onOpen() {
    this.setTitle("Homebrew creator");
    this.modalEl.addClass("cs-homebrew");
    this.render();
  }
  onClose() {
    this.contentEl.empty();
  }
  /* ---------- podpowiedzi ---------- */
  /** Frontmattery wpisów danego rodzaju (z importu i homebrew) — źródło podpowiedzi. */
  fms(kind = this.form.kind) {
    return this.plugin.compendium.list(kind).map((h) => h.fm);
  }
  /* ---------- klocki formularza ---------- */
  text(el, name, key, opts = {}) {
    var _a2;
    new import_obsidian10.Setting(el).setName(name).setDesc((_a2 = opts.desc) != null ? _a2 : "").addText((t) => {
      var _a3, _b2;
      t.setPlaceholder((_a3 = opts.placeholder) != null ? _a3 : "").setValue(String((_b2 = this.form[key]) != null ? _b2 : "")).onChange((v) => this.set(key, v));
      if (opts.suggest) {
        const values = typeof opts.suggest === "function" ? opts.suggest : () => suggestionsFor(opts.suggest, this.fms());
        new ValueSuggest(this.app, t.inputEl, values, !!opts.multi, (v) => this.set(key, v));
      }
    });
  }
  area(el, name, key, desc = "", rows = 4) {
    const s = new import_obsidian10.Setting(el).setName(name).setDesc(desc);
    s.settingEl.addClass("cs-homebrew-area");
    s.addTextArea((t) => {
      var _a2;
      t.setValue(String((_a2 = this.form[key]) != null ? _a2 : "")).onChange((v) => this.set(key, v));
      t.inputEl.rows = rows;
    });
  }
  toggle(el, name, key, rerender = false) {
    new import_obsidian10.Setting(el).setName(name).addToggle(
      (t) => t.setValue(!!this.form[key]).onChange((v) => {
        this.set(key, v);
        if (rerender) this.render();
      })
    );
  }
  set(key, value) {
    this.form[key] = value;
  }
  /* ---------- widok ---------- */
  render() {
    const el = this.contentEl;
    el.empty();
    const f = this.form;
    el.createDiv({
      cls: "cs-import-note",
      text: "The entry is saved to the compendium in the same format as imported content, so it works with the character sheet (links, spell details, inventory) and the initiative tracker. Fields suggest values from the SRD and your compendium."
    });
    new import_obsidian10.Setting(el).setName("Type").addDropdown((d) => {
      d.addOption("spell", "Spell").addOption("item", "Item").addOption("monster", "Monster");
      d.setValue(f.kind).onChange((v) => {
        this.form = { ...this.form, kind: v };
        this.basedOn = null;
        this.render();
      });
    });
    new import_obsidian10.Setting(el).setName("Based on (optional)").setDesc(
      this.basedOn ? this.basedOn.fm.homebrew === true ? 'You are editing your own entry \u2014 saving updates its note (your "My notes" stay).' : "Loaded an imported entry \u2014 saving creates a homebrew version of it." : "Start from an existing compendium entry, or edit your own homebrew."
    ).addText((t) => {
      t.setPlaceholder(`Search ${KIND_SINGULAR[f.kind]}s\u2026`);
      if (this.basedOn) t.setValue(typeof this.basedOn.fm.name === "string" ? this.basedOn.fm.name : this.basedOn.file.basename);
      new EntrySuggest(this.app, t.inputEl, () => this.plugin.compendium.list(this.form.kind), (hit) => this.loadFrom(hit));
    });
    new import_obsidian10.Setting(el).setName("Basics").setHeading();
    this.text(el, "Name", "name", { placeholder: f.kind === "spell" ? "Fire Whip" : f.kind === "item" ? "Dragon Amulet" : "Bog Troll" });
    this.text(el, "Source", "source", { desc: 'E.g. your campaign name. A note with the same name from another source gets a "(source)" suffix.', suggest: this.sourceValues });
    this.text(el, "Other names (aliases)", "aliases", { desc: "Comma-separated \u2014 the character sheet also finds the entry by these (e.g. a translated name).", placeholder: "Ognisty Bicz" });
    if (f.kind === "spell") this.spellFields(el);
    else if (f.kind === "item") this.itemFields(el);
    else this.monsterFields(el);
    new import_obsidian10.Setting(el).setName("Description").setHeading();
    this.area(
      el,
      f.kind === "monster" ? "Additional description" : "Description and rules",
      "desc",
      f.kind === "monster" ? "Markdown and [[\u2026]] links work." : 'Markdown, [[\u2026]] links and {{ }} formulas work, e.g. "DC {{spell_dc}}".',
      6
    );
    if (f.kind !== "monster") renderCheatSheet(el);
    this.area(el, "Lore (optional)", "lore", 'Goes into the "Description" section.', 3);
    this.text(el, "Image (optional)", "image", { desc: "A URL (downloaded into the compendium) or a file from the vault.", placeholder: "https://\u2026 or Images/whip.png", suggest: this.imageValues });
    new import_obsidian10.Setting(el).addButton((b) => b.setButtonText("Cancel").onClick(() => this.close())).addButton((b) => b.setButtonText("Save").onClick(() => this.save(false))).addButton((b) => b.setButtonText("Save and open").setCta().onClick(() => this.save(true)));
  }
  spellFields(el) {
    new import_obsidian10.Setting(el).setName("Spell").setHeading();
    new import_obsidian10.Setting(el).setName("Level").addDropdown((d) => {
      d.addOption("0", "Cantrip (0)");
      for (let i = 1; i <= 9; i++) d.addOption(String(i), `${i}`);
      d.setValue(String(this.form.level)).onChange((v) => this.set("level", parseInt(v, 10)));
    });
    this.text(el, "School", "school", { suggest: "school" });
    this.text(el, "Casting time", "castingTime", { suggest: "casting_time" });
    this.text(el, "Range", "range", { desc: "Can contain a formula, e.g. {{5 * prof}} feet.", suggest: "range" });
    const comps = new import_obsidian10.Setting(el).setName("Components");
    for (const [key, label] of [["verbal", "V"], ["somatic", "S"], ["material", "M"]])
      comps.addToggle((t) => {
        t.setValue(!!this.form[key]).setTooltip(label).onChange((v) => {
          this.set(key, v);
          if (key === "material") this.render();
        });
        t.toggleEl.insertAdjacentText("beforebegin", label);
      });
    comps.controlEl.addClass("cs-import-kinds");
    if (this.form.material) this.text(el, "Material", "materialText", { placeholder: "a pinch of sulfur" });
    this.text(el, "Duration", "duration", { suggest: "duration" });
    this.toggle(el, "Concentration", "concentration");
    this.toggle(el, "Ritual", "ritual");
    this.text(el, "Classes", "classes", { desc: "Comma-separated.", suggest: "classes", multi: true });
    this.text(el, "Damage / healing", "damage", {
      desc: "A formula, e.g. 2d8 or 1d8{{+mod.spell}} \u2014 the character sheet shows it next to the spell, evaluated for that character.",
      placeholder: "2d8"
    });
    this.area(el, "At higher levels", "higherLevel", "", 2);
  }
  itemFields(el) {
    new import_obsidian10.Setting(el).setName("Item").setHeading();
    this.text(el, "Category", "category", { suggest: "category" });
    this.text(el, "Rarity", "rarity", { suggest: "rarity" });
    this.toggle(el, "Magic", "magic");
    this.toggle(el, "Requires attunement", "attunement", true);
    if (this.form.attunement) this.text(el, "Attunement \u2014 condition", "attunementNote", { placeholder: "by a sorcerer" });
    this.text(el, "Weight (lb)", "weight", { desc: "The character sheet uses it for total inventory weight.", placeholder: "3" });
    this.text(el, "Cost", "cost", { placeholder: "50 gp" });
    this.text(el, "Damage", "damage", {
      desc: "Can contain a formula, e.g. 1d6{{+mod.cha}} \u2014 evaluated for the character who has the item.",
      placeholder: "1d8 slashing",
      suggest: () => suggestionsFor("damage", this.fms())
    });
  }
  monsterFields(el) {
    new import_obsidian10.Setting(el).setName("Monster").setHeading();
    this.text(el, "Size", "size", { suggest: "size" });
    this.text(el, "Type", "type", { suggest: "type" });
    this.text(el, "Alignment", "alignment", { suggest: "alignment" });
    this.text(el, "AC", "ac", { placeholder: "15" });
    this.text(el, "AC \u2014 source", "acNote", { placeholder: "natural armor" });
    this.text(el, "HP", "hp", { placeholder: "84" });
    this.text(el, "Hit Dice", "hitDice", { desc: "The initiative tracker rolls HP for each monster with these.", placeholder: "8d10+40" });
    this.text(el, "Speed", "speed", { placeholder: "30 ft., swim 30 ft." });
    const stats = new import_obsidian10.Setting(el).setName("Ability scores").setDesc("STR, DEX, CON, INT, WIS, CHA");
    stats.controlEl.addClass("cs-homebrew-stats");
    ["STR", "DEX", "CON", "INT", "WIS", "CHA"].forEach(
      (label, i) => stats.addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = "1";
        t.inputEl.max = "30";
        t.setPlaceholder(label).setValue(String(this.form.stats[i])).onChange((v) => {
          const n = parseInt(v, 10);
          this.form.stats[i] = Number.isNaN(n) ? 10 : n;
        });
        t.inputEl.setAttr("aria-label", label);
      })
    );
    this.text(el, "Saving throws", "saves", { placeholder: "con +8, wis +3" });
    this.text(el, "Skills", "skills", { placeholder: "perception +2, stealth +4" });
    this.text(el, "Senses", "senses", { placeholder: "darkvision 60 ft., passive Perception 12", suggest: "senses" });
    this.text(el, "Languages", "languages", { placeholder: "Common, Giant", suggest: "languages" });
    this.text(el, "Challenge (CR)", "cr", { desc: "XP is calculated automatically.", suggest: "cr" });
    const hint = 'Paragraphs "Name. Description", separated by a blank line.';
    this.area(el, "Traits", "traits", hint);
    this.area(el, "Actions", "actions", hint);
    this.area(el, "Bonus actions", "bonusActions", hint, 2);
    this.area(el, "Reactions", "reactions", hint, 2);
    this.area(el, "Legendary actions", "legendary", hint, 2);
  }
  /* ---------- akcje ---------- */
  async loadFrom(hit) {
    try {
      const text2 = await this.app.vault.cachedRead(hit.file);
      this.form = entryToForm(hit.kind, hit.fm, generatedPart(text2), this.defaultSource);
      this.basedOn = hit;
      this.render();
    } catch (e) {
      new import_obsidian10.Notice(`Could not load the entry: ${e.message}`);
    }
  }
  async save(open) {
    const errors = validateForm(this.form);
    if (errors.length) {
      new import_obsidian10.Notice(errors.join(" "));
      return;
    }
    const entry2 = formToEntry(this.form, this.settings.statblocks);
    const writer = new CompendiumWriter(this.app, this.settings.folder, "update", this.settings.images ? fetchImage : void 0);
    const s = await writer.write([entry2], () => {
    }, () => false);
    if (s.failed.length) {
      new import_obsidian10.Notice(`Not saved: ${s.failed.join("; ")}`);
      return;
    }
    const path = s.paths[0];
    if (!path) {
      new import_obsidian10.Notice("The note exists but has no generated-part markers \u2014 it will not be overwritten. Rename the entry or restore the markers.");
      return;
    }
    this.plugin.compendium.rebuildSoon();
    new import_obsidian10.Notice(`${s.created ? "Created" : "Updated"} ${KIND_SINGULAR[this.form.kind]}: ${this.form.name}${s.imagesMissing ? " (could not download the image)" : ""}`);
    this.close();
    if (open) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file instanceof import_obsidian10.TFile) await this.app.workspace.getLeaf("tab").openFile(file);
    }
  }
};

// src/compendium/index.ts
var import_obsidian11 = require("obsidian");
var CompendiumIndex = class extends import_obsidian11.Events {
  constructor(app, getFolder) {
    super();
    this.app = app;
    this.getFolder = getFolder;
    this.byKey = /* @__PURE__ */ new Map();
    this.files = [];
    this.rebuildSoon = (0, import_obsidian11.debounce)(() => this.rebuild(), 500, true);
  }
  inFolder(file) {
    const folder = this.getFolder().replace(/\/+$/, "");
    return file.extension === "md" && (folder === "" || file.path.startsWith(`${folder}/`));
  }
  isCompendiumFile(file) {
    return this.inFolder(file);
  }
  rebuild() {
    var _a2, _b2;
    this.byKey.clear();
    this.files = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!this.inFolder(file)) continue;
      const fm = (_a2 = this.app.metadataCache.getFileCache(file)) == null ? void 0 : _a2.frontmatter;
      const kind = fm == null ? void 0 : fm.compendium;
      if (kind !== "spell" && kind !== "item" && kind !== "monster") continue;
      const hit = { file, kind, fm };
      this.files.push(hit);
      const keys = /* @__PURE__ */ new Set([file.basename.toLowerCase()]);
      if (typeof fm.name === "string") keys.add(fm.name.toLowerCase());
      for (const a of Array.isArray(fm.aliases) ? fm.aliases : []) if (typeof a === "string") keys.add(a.toLowerCase());
      for (const k of keys) this.byKey.set(k, [...(_b2 = this.byKey.get(k)) != null ? _b2 : [], hit]);
    }
    this.trigger("changed");
  }
  find(name, kind) {
    var _a2;
    const hits = (_a2 = this.byKey.get(name.trim().toLowerCase())) != null ? _a2 : [];
    return kind ? hits.find((h) => h.kind === kind) : hits[0];
  }
  list(kind) {
    return this.files.filter((h) => h.kind === kind).sort((a, b) => a.file.basename.localeCompare(b.file.basename));
  }
  /** Wyszukiwanie po nazwie, aliasach i nazwie pliku: najpierw początek nazwy, potem początek słowa, potem fragment. */
  search(kind, query) {
    const q = query.trim().toLowerCase();
    const names = (h) => [h.fm.name, ...Array.isArray(h.fm.aliases) ? h.fm.aliases : [], h.file.basename].filter((x) => typeof x === "string").map((x) => x.toLowerCase());
    const scored = [];
    for (const h of this.list(kind)) {
      const n = names(h);
      const score = !q || n.some((x) => x.startsWith(q)) ? 0 : n.some((x) => x.split(/\s+/).some((w) => w.startsWith(q))) ? 1 : n.some((x) => x.includes(q)) ? 2 : -1;
      if (score >= 0) scored.push({ h, score });
    }
    return scored.sort((a, b) => a.score - b.score || a.h.file.basename.localeCompare(b.h.file.basename)).map((x) => x.h);
  }
  /**
   * Tekst do wpisania w bloku postaci: sama nazwa, a gdy ta sama nazwa jest w kilku źródłach —
   * link do konkretnej notatki, żeby karta trafiła we właściwą.
   */
  entryRef(hit, sourcePath) {
    const name = typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename;
    const ambiguous = this.list(hit.kind).filter((h) => h.fm.name === name).length > 1;
    return { name, ambiguous, ref: ambiguous ? `[[${this.linkText(hit, sourcePath)}|${name}]]` : name };
  }
  count(kind) {
    return this.files.filter((h) => h.kind === kind).length;
  }
  /** Link do notatki, najkrótszy jednoznaczny z perspektywy `sourcePath`. */
  linkText(hit, sourcePath) {
    return this.app.metadataCache.fileToLinktext(hit.file, sourcePath, true);
  }
};

// src/compendium/import-modal.ts
var import_obsidian14 = require("obsidian");

// src/compendium/library-modal.ts
var import_obsidian13 = require("obsidian");

// src/compendium/fivetools-library.ts
var GROUP_LABELS = {
  core: "Core rulebooks",
  supplement: "Supplements",
  setting: "Campaign settings",
  adventure: "Adventures",
  other: "Other"
};
var GROUP_ORDER = ["core", "supplement", "setting", "adventure", "other"];
var QUICK_PICKS = [
  { label: "Core 2024", books: ["XPHB", "XDMG", "XMM"] },
  { label: "Core 2014", books: ["PHB", "DMG", "MM"] }
];
var DATA_MARKERS = ["spells/index.json", "bestiary/index.json", "items.json"];
function findDataPrefix(paths) {
  const candidates = paths.map((p) => p.replace(/\\/g, "/")).filter((p) => p.endsWith("/spells/index.json") || p === "spells/index.json").map((p) => p.slice(0, -"spells/index.json".length)).filter((pre) => paths.some((p) => p.replace(/\\/g, "/") === `${pre}bestiary/index.json`)).sort((a, b) => a.length - b.length);
  return candidates[0];
}
var GROUPS = {
  core: "core",
  supplement: "supplement",
  "supplement-alt": "supplement",
  setting: "setting",
  "setting-alt": "setting"
};
var editionOf = (published) => published && published >= "2024-09-01" ? "2024" : "2014";
var FiveToolsLibrary = class {
  constructor(source) {
    this.source = source;
    this.cache = /* @__PURE__ */ new Map();
  }
  async json(rel) {
    if (!this.cache.has(rel)) this.cache.set(rel, JSON.parse(await this.source.read(rel)));
    return this.cache.get(rel);
  }
  async optional(rel) {
    try {
      return await this.json(rel);
    } catch (e) {
      return void 0;
    }
  }
  async index(rel) {
    const j = await this.optional(rel);
    const out = {};
    if (isObj2(j)) {
      for (const [k, v] of Object.entries(j)) if (typeof v === "string") out[k] = v;
    }
    return out;
  }
  /** Lista książek z liczbą przedmiotów i rodzajami materiałów. Wymaga tylko kilku plików. */
  async catalog() {
    var _a2, _b2, _c, _d, _e, _f, _g, _h, _i;
    const [books, adventures, spellIdx, monsterIdx, changelog] = await Promise.all([
      this.optional("books.json"),
      this.optional("adventures.json"),
      this.index("spells/index.json"),
      this.index("bestiary/index.json"),
      this.optional("changelog.json")
    ]);
    if (!Object.keys(spellIdx).length && !Object.keys(monsterIdx).length) throw new Error("this does not look like a 5etools data/ folder (no spells/index.json or bestiary/index.json)");
    const itemCounts = /* @__PURE__ */ new Map();
    for (const [file, key] of [["items.json", "item"], ["items-base.json", "baseitem"], ["magicvariants.json", "magicvariant"]]) {
      const j = await this.optional(file);
      for (const it of arr(isObj2(j) ? j[key] : void 0)) {
        if (!isObj2(it)) continue;
        const src = (_a2 = str(it.source)) != null ? _a2 : key === "magicvariant" ? str(isObj2(it.inherits) ? it.inherits.source : void 0) : void 0;
        if (src) itemCounts.set(src, ((_b2 = itemCounts.get(src)) != null ? _b2 : 0) + 1);
      }
    }
    const meta = /* @__PURE__ */ new Map();
    for (const b of arr(isObj2(books) ? books.book : [])) {
      if (isObj2(b) && str(b.id)) meta.set(b.id, { name: (_c = str(b.name)) != null ? _c : b.id, group: (_e = GROUPS[(_d = str(b.group)) != null ? _d : ""]) != null ? _e : "other", published: str(b.published) });
    }
    for (const a of arr(isObj2(adventures) ? adventures.adventure : [])) {
      if (isObj2(a) && str(a.id) && !meta.has(a.id)) meta.set(a.id, { name: (_f = str(a.name)) != null ? _f : a.id, group: "adventure", published: str(a.published) });
    }
    const ids = /* @__PURE__ */ new Set([...Object.keys(spellIdx), ...Object.keys(monsterIdx), ...itemCounts.keys()]);
    const out = [];
    for (const id of ids) {
      const m = meta.get(id);
      const kinds = [];
      if (spellIdx[id]) kinds.push("spell");
      if (itemCounts.get(id)) kinds.push("item");
      if (monsterIdx[id]) kinds.push("monster");
      out.push({ id, name: (_g = m == null ? void 0 : m.name) != null ? _g : id, group: (_h = m == null ? void 0 : m.group) != null ? _h : "other", published: m == null ? void 0 : m.published, edition: editionOf(m == null ? void 0 : m.published), kinds, items: (_i = itemCounts.get(id)) != null ? _i : 0 });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    const last = Array.isArray(changelog) ? changelog[changelog.length - 1] : void 0;
    return { books: out, version: isObj2(last) ? str(last.ver) : void 0 };
  }
  /* ---------------- plan importu ---------------- */
  /** Wczytuje wybrane książki i przygotowuje notatki (bez zapisu). */
  async plan(opts) {
    var _a2, _b2, _c, _d;
    const books = new Set(opts.books);
    const warnings = [];
    const warn2 = (m) => warnings.push(m);
    const progress = opts.onProgress;
    const catalog = await this.catalog();
    const bookName = new Map(catalog.books.map((b) => [b.id, b.name]));
    const pools = { spell: /* @__PURE__ */ new Map(), item: /* @__PURE__ */ new Map(), monster: /* @__PURE__ */ new Map() };
    const fluffPools = { spell: /* @__PURE__ */ new Map(), item: /* @__PURE__ */ new Map(), monster: /* @__PURE__ */ new Map() };
    const key = (name, source) => `${name}|${source}`.toLowerCase();
    const add = (pool2, list2, map2) => {
      for (const o of arr(list2)) if (isObj2(o) && str(o.name)) {
        const obj = map2 ? map2(o) : o;
        pool2.set(key(obj.name, obj.source), obj);
      }
    };
    const loaded = /* @__PURE__ */ new Set();
    const loadIndexed = async (kind, src, fluff2) => {
      const dir = kind === "spell" ? "spells" : "bestiary";
      const idx = await this.index(`${dir}/${fluff2 ? "fluff-index" : "index"}.json`);
      const file = idx[src];
      const id = `${dir}/${fluff2}/${src}`;
      if (!file || loaded.has(id)) return;
      loaded.add(id);
      progress(`Reading ${file}\u2026`);
      try {
        const j = await this.json(`${dir}/${file}`);
        const arrKey = fluff2 ? `${kind}Fluff` : kind;
        add(fluff2 ? fluffPools[kind] : pools[kind], isObj2(j) ? j[arrKey] : void 0);
      } catch (e) {
        warn2(`${file}: ${e.message}`);
      }
    };
    const loadCopyBases = async (kind, pool2, fluff2) => {
      for (let round = 0; round < 5; round++) {
        const missing = /* @__PURE__ */ new Set();
        for (const o of pool2.values()) {
          const c = o._copy;
          if (isObj2(c) && !pool2.has(key(c.name, c.source)) && str(c.source)) missing.add(c.source);
        }
        const before = loaded.size;
        for (const src of missing) await loadIndexed(kind, src, fluff2);
        if (loaded.size === before) return;
      }
    };
    const wantSpells = opts.kinds.includes("spell");
    const wantItems = opts.kinds.includes("item");
    const wantMonsters = opts.kinds.includes("monster");
    for (const src of books) {
      if (opts.isCancelled()) break;
      if (wantSpells) await loadIndexed("spell", src, false);
      if (wantMonsters) await loadIndexed("monster", src, false);
      if (wantSpells) await loadIndexed("spell", src, true);
      if (wantMonsters) await loadIndexed("monster", src, true);
    }
    if (wantSpells) await loadCopyBases("spell", pools.spell, false);
    if (wantMonsters) await loadCopyBases("monster", pools.monster, false);
    if (wantSpells) await loadCopyBases("spell", fluffPools.spell, true);
    if (wantMonsters) await loadCopyBases("monster", fluffPools.monster, true);
    if (wantItems) {
      progress("Reading items\u2026");
      const get2 = async (f, k) => {
        const j = await this.optional(f);
        return isObj2(j) ? j[k] : void 0;
      };
      add(pools.item, await get2("items-base.json", "baseitem"));
      add(pools.item, await get2("items.json", "item"));
      const variants = /* @__PURE__ */ new Map();
      add(variants, await get2("magicvariants.json", "magicvariant"), (v) => {
        var _a3;
        return { ...v, source: (_a3 = str(v.source)) != null ? _a3 : str(isObj2(v.inherits) ? v.inherits.source : void 0) };
      });
      for (const v of variants.values()) {
        try {
          pools.item.set(key(v.name, v.source), magicVariantToItem(resolveCopy(v, (n, s) => variants.get(key(n, s)), warn2)));
        } catch (e) {
          warn2(`${v.name}: ${e.message}`);
        }
      }
      add(fluffPools.item, await get2("fluff-items.json", "itemFluff"));
    }
    const spellSources = wantSpells ? await this.optional("spells/sources.json") : void 0;
    const spellClasses = (name, source) => {
      const bySrc = isObj2(spellSources) ? spellSources[source] : void 0;
      const entry2 = isObj2(bySrc) ? bySrc[name] : void 0;
      if (!isObj2(entry2)) return void 0;
      const ok = (src) => !src || src === "PHB" || src === "XPHB" || books.has(src);
      const names = arr(entry2.class).filter(isObj2).filter((c) => ok(str(c.source))).map((c) => str(c.name));
      return [...new Set(names.filter((x) => !!x))];
    };
    const groups = /* @__PURE__ */ new Map();
    if (wantMonsters) {
      const lg = await this.optional("bestiary/legendarygroups.json");
      for (const g of arr(isObj2(lg) ? lg.legendaryGroup : [])) if (isObj2(g)) groups.set(key(g.name, g.source), g);
    }
    const fluffCache = /* @__PURE__ */ new Map();
    const fluff = /* @__PURE__ */ new Map();
    const base = opts.images === "none" ? void 0 : resolveImageBase(opts.imageBase, this.source.label);
    const ctx = {
      statblocks: opts.statblocks,
      fluffImages: opts.images === "all" || opts.images === "links",
      tokens: opts.images !== "none",
      imageBase: base,
      fluff,
      spellClasses,
      legendaryGroup: (n, s) => {
        const g = groups.get(key(n, s));
        return g ? resolveCopy(g, (bn, bs) => groups.get(key(bn, bs)), warn2) : void 0;
      }
    };
    const entries = [];
    const perBook = {};
    let reprintsSkipped = 0;
    const reprintedInSelection = (o) => arr(o.reprintedAs).some((r) => {
      const uid = isObj2(r) ? str(r.uid) : str(r);
      const src = uid == null ? void 0 : uid.split("|")[1];
      return !!src && [...books].some((b) => b.toLowerCase() === src.toLowerCase());
    });
    for (const kind of opts.kinds) {
      const pool2 = pools[kind];
      const fpool = fluffPools[kind];
      let done = 0;
      for (const raw of pool2.values()) {
        if (opts.isCancelled()) break;
        const src = str(raw.source);
        if (!src || !books.has(src)) continue;
        if (++done % 200 === 0) progress(`Preparing notes\u2026 ${entries.length}`);
        try {
          const o = resolveCopy(raw, (n, s) => pool2.get(key(n, s)), warn2);
          if (opts.reprints === "newest" && reprintedInSelection(raw)) {
            reprintsSkipped++;
            continue;
          }
          const name = (_a2 = str(o.name)) != null ? _a2 : "?";
          const fk = fluffKey(kind, name, src);
          if (!fluffCache.has(fk)) {
            const f = fpool.get(key(name, src));
            if (f) {
              try {
                fluffCache.set(fk, buildFluff(resolveCopy(f, (n, s) => fpool.get(key(n, s)), () => {
                }), base));
              } catch (e) {
              }
            }
          }
          const fl2 = fluffCache.get(fk);
          if (fl2) fluff.set(fk, fl2);
          entries.push(convertFiveTools(kind, o, src, (_b2 = bookName.get(src)) != null ? _b2 : src, ctx));
          const pb = (_c = perBook[src]) != null ? _c : perBook[src] = {};
          pb[kind] = ((_d = pb[kind]) != null ? _d : 0) + 1;
        } catch (e) {
          warn2(`${raw.name} (${src}): ${e.message}`);
        }
      }
    }
    progress(`Prepared ${entries.length} notes`);
    return { entries, warnings: [...new Set(warnings)], perBook, reprintsSkipped };
  }
};
function resolveImageBase(imageBase, dataLabel) {
  let b = imageBase == null ? void 0 : imageBase.trim();
  if (!b && dataLabel && /^https?:\/\//i.test(dataLabel)) b = dataLabel.replace(/\/+$/, "").replace(/\/data$/, "") + "/img/";
  if (!b) return void 0;
  const site = b.match(/^(https?:\/\/[^/]+)\/?$/i);
  if (site) b = `${site[1]}/img/`;
  return b.replace(/\/*$/, "/");
}
function estimateImages(entries) {
  let count = 0;
  let kb = 0;
  for (const e of entries)
    for (const url of e.images.slice(0, 4)) {
      count++;
      kb += /\/tokens\//.test(url) ? 40 : 250;
    }
  return { count, mb: Math.max(1, Math.round(kb / 1024)) };
}

// node_modules/fflate/esm/browser.js
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i = 0; i < 31; ++i) {
    b[i] = start += 1 << eb[i - 1];
  }
  var r = new i32(b[30]);
  for (var i = 1; i < 30; ++i) {
    for (var j = b[i]; j < b[i + 1]; ++j) {
      r[j] = j - b[i] << 5 | i;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = function(cd, mb, r) {
  var s = cd.length;
  var i = 0;
  var l = new u16(mb);
  for (; i < s; ++i) {
    if (cd[i])
      ++l[cd[i] - 1];
  }
  var le = new u16(mb);
  for (i = 1; i < mb; ++i) {
    le[i] = le[i - 1] + l[i - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i = 0; i < s; ++i) {
      if (cd[i]) {
        var sv = i << 4 | cd[i];
        var r_1 = mb - cd[i];
        var v = le[cd[i] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i = 0; i < s; ++i) {
      if (cd[i]) {
        co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
      }
    }
  }
  return co;
};
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
var max = function(a) {
  var m = a[0];
  for (var i = 1; i < a.length; ++i) {
    if (a[i] > m)
      m = a[i];
  }
  return m;
};
var bits = function(d, p, m) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  "no callback",
  "invalid UTF-8 data",
  "extra field too long",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data"
  // determined by unknown compression method
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var inflt = function(dat, st, buf, dict) {
  var sl = dat.length, dl = dict ? dict.length : 0;
  if (!sl || st.f && !st.l)
    return buf || new u8(0);
  var noBuf = !buf;
  var resize = noBuf || st.i != 2;
  var noSt = st.i;
  if (noBuf)
    buf = new u8(sl * 3);
  var cbuf = function(l2) {
    var bl = buf.length;
    if (l2 > bl) {
      var nbuf = new u8(Math.max(bl * 2, l2));
      nbuf.set(buf);
      buf = nbuf;
    }
  };
  var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
  var tbts = sl * 8;
  do {
    if (!lm) {
      final = bits(dat, pos, 1);
      var type = bits(dat, pos + 1, 3);
      pos += 3;
      if (!type) {
        var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
        if (t > sl) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + l);
        buf.set(dat.subarray(s, t), bt);
        st.b = bt += l, st.p = pos = t * 8, st.f = final;
        continue;
      } else if (type == 1)
        lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
      else if (type == 2) {
        var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
        var tl = hLit + bits(dat, pos + 5, 31) + 1;
        pos += 14;
        var ldt = new u8(tl);
        var clt = new u8(19);
        for (var i = 0; i < hcLen; ++i) {
          clt[clim[i]] = bits(dat, pos + i * 3, 7);
        }
        pos += hcLen * 3;
        var clb = max(clt), clbmsk = (1 << clb) - 1;
        var clm = hMap(clt, clb, 1);
        for (var i = 0; i < tl; ) {
          var r = clm[bits(dat, pos, clbmsk)];
          pos += r & 15;
          var s = r >> 4;
          if (s < 16) {
            ldt[i++] = s;
          } else {
            var c = 0, n = 0;
            if (s == 16)
              n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
            else if (s == 17)
              n = 3 + bits(dat, pos, 7), pos += 3;
            else if (s == 18)
              n = 11 + bits(dat, pos, 127), pos += 7;
            while (n--)
              ldt[i++] = c;
          }
        }
        var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
        lbt = max(lt);
        dbt = max(dt);
        lm = hMap(lt, lbt, 1);
        dm = hMap(dt, dbt, 1);
      } else
        err(1);
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
    }
    if (resize)
      cbuf(bt + 131072);
    var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
    var lpos = pos;
    for (; ; lpos = pos) {
      var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
      pos += c & 15;
      if (pos > tbts) {
        if (noSt)
          err(0);
        break;
      }
      if (!c)
        err(2);
      if (sym < 256)
        buf[bt++] = sym;
      else if (sym == 256) {
        lpos = pos, lm = null;
        break;
      } else {
        var add = sym - 254;
        if (sym > 264) {
          var i = sym - 257, b = fleb[i];
          add = bits(dat, pos, (1 << b) - 1) + fl[i];
          pos += b;
        }
        var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
        if (!d)
          err(3);
        pos += d & 15;
        var dt = fd[dsym];
        if (dsym > 3) {
          var b = fdeb[dsym];
          dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
        }
        if (pos > tbts) {
          if (noSt)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + 131072);
        var end = bt + add;
        if (bt < dt) {
          var shift = dl - dt, dend = Math.min(dt, end);
          if (shift + bt < 0)
            err(3);
          for (; bt < dend; ++bt)
            buf[bt] = dict[shift + bt];
        }
        for (; bt < end; ++bt)
          buf[bt] = buf[bt - dt];
      }
    }
    st.l = lm, st.p = lpos, st.b = bt, st.f = final;
    if (lm)
      final = 1, st.m = lbt, st.d = dm, st.n = dbt;
  } while (!final);
  return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var et = /* @__PURE__ */ new u8(0);
var b2 = function(d, b) {
  return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
  return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
  return b4(d, b) + b4(d, b + 4) * 4294967296;
};
function inflateSync(data, opts) {
  return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
}
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}
var dutf8 = function(d) {
  for (var r = "", i = 0; ; ) {
    var c = d[i++];
    var eb = (c > 127) + (c > 223) + (c > 239);
    if (i + eb > d.length)
      return { s: r, r: slc(d, i - 1) };
    if (!eb)
      r += String.fromCharCode(c);
    else if (eb == 3) {
      c = ((c & 15) << 18 | (d[i++] & 63) << 12 | (d[i++] & 63) << 6 | d[i++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
    } else if (eb & 1)
      r += String.fromCharCode((c & 31) << 6 | d[i++] & 63);
    else
      r += String.fromCharCode((c & 15) << 12 | (d[i++] & 63) << 6 | d[i++] & 63);
  }
};
function strFromU8(dat, latin1) {
  if (latin1) {
    var r = "";
    for (var i = 0; i < dat.length; i += 16384)
      r += String.fromCharCode.apply(null, dat.subarray(i, i + 16384));
    return r;
  } else if (td) {
    return td.decode(dat);
  } else {
    var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
    if (r.length)
      err(8);
    return s;
  }
}
var slzh = function(d, b) {
  return b + 30 + b2(d, b + 26) + b2(d, b + 28);
};
var zh = function(d, b, z) {
  var fnl = b2(d, b + 28), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl, bs = b4(d, b + 20);
  var _a2 = z && bs == 4294967295 ? z64e(d, es) : [bs, b4(d, b + 24), b4(d, b + 42)], sc = _a2[0], su = _a2[1], off = _a2[2];
  return [b2(d, b + 10), sc, su, fn, es + b2(d, b + 30) + b2(d, b + 32), off];
};
var z64e = function(d, b) {
  for (; b2(d, b) != 1; b += 4 + b2(d, b + 2))
    ;
  return [b8(d, b + 12), b8(d, b + 4), b8(d, b + 20)];
};
function unzipSync(data, opts) {
  var files = {};
  var e = data.length - 22;
  for (; b4(data, e) != 101010256; --e) {
    if (!e || data.length - e > 65558)
      err(13);
  }
  ;
  var c = b2(data, e + 8);
  if (!c)
    return {};
  var o = b4(data, e + 16);
  var z = o == 4294967295 || c == 65535;
  if (z) {
    var ze = b4(data, e - 12);
    z = b4(data, ze) == 101075792;
    if (z) {
      c = b4(data, ze + 32);
      o = b4(data, ze + 48);
    }
  }
  var fltr = opts && opts.filter;
  for (var i = 0; i < c; ++i) {
    var _a2 = zh(data, o, z), c_2 = _a2[0], sc = _a2[1], su = _a2[2], fn = _a2[3], no = _a2[4], off = _a2[5], b = slzh(data, off);
    o = no;
    if (!fltr || fltr({
      name: fn,
      size: sc,
      originalSize: su,
      compression: c_2
    })) {
      if (!c_2)
        files[fn] = slc(data, b, b + sc);
      else if (c_2 == 8)
        files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
      else
        err(14, "unknown compression type " + c_2);
    }
  }
  return files;
}

// src/compendium/fivetools-zip.ts
function zipSource(data, label) {
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data);
  const names = [];
  unzipSync(buf, {
    filter: (f) => {
      names.push(f.name);
      return false;
    }
  });
  const prefix = findDataPrefix(names);
  if (prefix === void 0) throw new Error("this ZIP file has no 5etools data/ folder");
  return {
    label,
    async read(rel) {
      const name = prefix + rel;
      const out = unzipSync(buf, { filter: (f) => f.name === name });
      if (!out[name]) throw new Error(`file ${rel} is not in the ZIP`);
      return strFromU8(out[name]);
    }
  };
}

// src/compendium/library-sources.ts
var import_obsidian12 = require("obsidian");
var isUrl2 = (s) => /^https?:\/\//i.test(s);
var isAbsolute = (s) => /^([a-zA-Z]:[\\/]|\/|\\\\)/.test(s);
var isZip = (s) => /\.zip$/i.test(s);
function nodeFs() {
  if (!import_obsidian12.Platform.isDesktopApp) return null;
  try {
    return require("fs");
  } catch (e) {
    return null;
  }
}
function vaultFiles(app) {
  const a = app.vault.adapter;
  return {
    exists: (p) => a.exists((0, import_obsidian12.normalizePath)(p)),
    isFolder: async (p) => {
      var _a2;
      return ((_a2 = await a.stat((0, import_obsidian12.normalizePath)(p))) == null ? void 0 : _a2.type) === "folder";
    },
    list: async (p) => (await a.list((0, import_obsidian12.normalizePath)(p))).folders,
    readText: (p) => a.read((0, import_obsidian12.normalizePath)(p)),
    readBinary: (p) => a.readBinary((0, import_obsidian12.normalizePath)(p)),
    join: (x, y) => (0, import_obsidian12.normalizePath)(`${x}/${y}`)
  };
}
function diskFiles(fs) {
  const sep = (p) => p.replace(/\\/g, "/").replace(/\/+$/, "");
  return {
    exists: async (p) => fs.existsSync(p),
    isFolder: async (p) => fs.existsSync(p) && fs.statSync(p).isDirectory(),
    list: async (p) => fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${sep(p)}/${d.name}`),
    readText: async (p) => fs.promises.readFile(p, "utf8"),
    readBinary: async (p) => {
      const b = await fs.promises.readFile(p);
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    },
    join: (x, y) => `${sep(x)}/${y}`
  };
}
async function findDataFolder(files, root) {
  const isData = async (dir) => (await Promise.all(DATA_MARKERS.slice(0, 2).map((m) => files.exists(files.join(dir, m))))).every(Boolean);
  for (const dir of [root, files.join(root, "data")]) if (await isData(dir)) return dir;
  for (const sub of await files.list(root)) for (const dir of [sub, files.join(sub, "data")]) if (await isData(dir)) return dir;
  return void 0;
}
function urlSource(base) {
  const root = base.replace(/\/+$/, "") + "/";
  return { label: root, read: async (rel) => (await get(root + rel)).text };
}
async function openSource(app, kind, location) {
  var _a2;
  const loc = location.trim();
  if (!loc) throw new Error("enter an address or a path");
  if (kind === "url") {
    if (!isUrl2(loc)) throw new Error("the address must start with http:// or https://");
    const base = loc.replace(/\/+$/, "").replace(/\/[^/]+\.html?$/i, "");
    const errors = [];
    for (const candidate of [`${base}/data`, base]) {
      const src = urlSource(candidate);
      try {
        JSON.parse(await src.read("spells/index.json"));
        return src;
      } catch (e) {
        errors.push(e.message);
      }
    }
    throw new Error(`no 5etools data found at this address (${errors[errors.length - 1]})`);
  }
  const onDisk = isAbsolute(loc);
  const fs = onDisk ? nodeFs() : null;
  if (onDisk && !fs) throw new Error("paths outside the vault only work in the desktop app \u2014 on mobile, pick a file in the vault");
  const files = fs ? diskFiles(fs) : vaultFiles(app);
  if (!await files.exists(loc)) throw new Error(`"${loc}" does not exist${onDisk ? "" : " in the vault"}`);
  if (isZip(loc)) return zipSource(await files.readBinary(loc), (_a2 = loc.split(/[\\/]/).pop()) != null ? _a2 : loc);
  if (!await files.isFolder(loc)) throw new Error("pick a folder or a .zip file");
  const dir = await findDataFolder(files, loc);
  if (!dir) throw new Error("this folder has no 5etools data (looked for spells/index.json and bestiary/index.json)");
  return { label: dir, read: (rel) => files.readText(files.join(dir, rel)) };
}
function pickedFilePath(file) {
  var _a2;
  const legacy = file.path;
  if (legacy) return legacy;
  try {
    const electron = import_obsidian12.Platform.isDesktopApp ? require("electron") : void 0;
    return ((_a2 = electron == null ? void 0 : electron.webUtils) == null ? void 0 : _a2.getPathForFile(file)) || void 0;
  } catch (e) {
    return void 0;
  }
}

// src/compendium/library-modal.ts
var session = null;
var today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
var formatDate = (iso) => iso;
var LibraryModal = class extends import_obsidian13.Modal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
    this.screen = "connect";
    this.source = null;
    this.catalog = null;
    this.filter = "";
    this.edition = "all";
    this.plan = null;
    this.updateRun = false;
    // „Zaktualizuj moje książki” — nadpisuje część generowaną
    this.running = false;
    this.cancelled = false;
    this.statusEl = null;
    this.listEl = null;
    this.footerEl = null;
    this.memoryZip = null;
    const lib = this.lib;
    this.selected = new Set(lib.books);
    this.connLoc = lib.location;
    this.connKind = lib.kind === "url" ? "url" : /\.zip$/i.test(lib.location) ? "zip" : lib.kind === "path" ? "folder" : "zip";
  }
  get lib() {
    return this.plugin.settings.compendium.library;
  }
  get comp() {
    return this.plugin.settings.compendium;
  }
  save() {
    return this.plugin.saveSettings();
  }
  async onOpen() {
    this.setTitle("5etools Library");
    this.modalEl.addClass("cs-library");
    const key = `${this.lib.kind}|${this.lib.location}`;
    if (session && (session.key === key || !this.lib.location)) {
      this.source = session.source;
      this.catalog = session.catalog;
      this.screen = "books";
    } else if (this.lib.kind && this.lib.location) {
      this.renderMessage("Loading the book list\u2026");
      try {
        await this.connect(this.lib.kind, this.lib.location);
        this.screen = "books";
      } catch (e) {
        this.screen = "connect";
        this.render();
        this.setStatus(`Could not open the saved source: ${e.message}`, true);
        return;
      }
    }
    this.render();
  }
  onClose() {
    this.cancelled = true;
    this.contentEl.empty();
  }
  renderMessage(text2) {
    this.contentEl.empty();
    this.contentEl.createDiv({ cls: "cs-import-status", text: text2 });
  }
  setStatus(text2, error = false) {
    if (!this.statusEl) return;
    this.statusEl.setText(text2);
    this.statusEl.toggleClass("cs-error-text", error);
  }
  render() {
    this.contentEl.empty();
    this.statusEl = null;
    if (this.screen === "connect") this.renderConnect();
    else if (this.screen === "books") this.renderBooks();
    else if (this.screen === "preview") this.renderPreview();
    else this.renderRun();
  }
  /* ---------------- 1. połączenie ---------------- */
  async connect(kind, location, memory) {
    const source = memory ? zipSource(memory.data, memory.name) : await openSource(this.app, kind, location);
    const catalog = await new FiveToolsLibrary(source).catalog();
    this.source = source;
    this.catalog = catalog;
    session = { key: `${kind}|${memory ? "" : location}`, source, catalog };
  }
  renderConnect() {
    const el = this.contentEl;
    el.createEl("p", {
      text: "Point to the 5etools data once \u2014 after that, just tick the books you own. The plugin finds the spells, items and monsters, full book names, spell class lists and descriptions on its own."
    });
    el.createDiv({
      cls: "cs-import-note",
      text: '5etools data contains content from paid Wizards of the Coast books. Only import books you own. The plugin only goes online when you click "Connect" or "Import".'
    });
    new import_obsidian13.Setting(el).setName("Where to get the data").addDropdown(
      (d) => d.addOption("url", "Online address").addOption("zip", "ZIP file").addOption("folder", "Folder").setValue(this.connKind).onChange((v) => {
        this.connKind = v;
        this.render();
      })
    );
    const DESC = {
      url: "The address of the 5etools site or a mirror (the main address is enough \u2014 the plugin finds the data/ folder itself). The site may block automated downloads \u2014 use a ZIP file then.",
      zip: "A ZIP of a 5etools source release (Releases of the source repository on GitHub) or the ZIP of the Plutonium module for Foundry \u2014 both contain the whole data/ folder. A vault path, or on desktop any path on your disk (no need to copy the file into the vault).",
      folder: "An unpacked 5etools folder or just its data/ folder \u2014 in the vault or (on desktop) anywhere on your disk."
    };
    const PLACEHOLDER = {
      url: "https://\u2026/",
      zip: "Data/5etools.zip  or  C:\\Users\\\u2026\\5etools.zip",
      folder: "Data/5etools  or  D:\\5etools\\data"
    };
    const loc = new import_obsidian13.Setting(el).setName(this.connKind === "url" ? "Address" : this.connKind === "zip" ? "ZIP file" : "Folder").setDesc(DESC[this.connKind]);
    loc.addText((t) => {
      t.setPlaceholder(PLACEHOLDER[this.connKind]).setValue(this.memoryZip && this.connKind === "zip" ? "" : this.connLoc).onChange((v) => {
        this.connLoc = v.trim();
        this.memoryZip = null;
      });
      t.inputEl.addClass("cs-import-urls");
    });
    if (this.connKind === "zip") {
      const input = el.createEl("input", { attr: { type: "file", accept: ".zip,application/zip" } });
      input.hide();
      loc.addButton((b) => b.setButtonText("Choose file\u2026").onClick(() => input.click()));
      input.addEventListener("change", async () => {
        var _a2;
        const file = (_a2 = input.files) == null ? void 0 : _a2[0];
        if (!file) return;
        const path = pickedFilePath(file);
        if (path) {
          this.connLoc = path;
          this.memoryZip = null;
        } else {
          this.setStatus(`Reading ${file.name}\u2026`);
          this.memoryZip = { data: await file.arrayBuffer(), name: file.name };
          this.connLoc = "";
        }
        this.render();
        if (this.memoryZip) this.setStatus(`Selected ${file.name} (for this session \u2014 choose it again for the next update).`);
      });
    }
    const imgSetting = new import_obsidian13.Setting(el).setName("Image address (optional)");
    const example = () => {
      const dataUrl = this.connKind === "url" ? this.connLoc : void 0;
      const base = resolveImageBase(this.lib.imageBase, dataUrl);
      imgSetting.setDesc(
        base ? `Example image: ${base}spells/XPHB/Fireball.webp \u2014 if this address does not open in a browser, fix the field.` : "The 5etools site address, the address of its img/ folder, or a folder with the images (with bestiary/, items/, spells/ subfolders). Without it, notes get no tokens or illustrations."
      );
    };
    imgSetting.addText((t) => {
      t.setPlaceholder(this.connKind === "url" ? "empty = <site address>/img/" : "https://\u2026/img/").setValue(this.lib.imageBase).onChange(async (v) => {
        this.lib.imageBase = v.trim();
        example();
        await this.save();
      });
      t.inputEl.addClass("cs-import-urls");
    });
    example();
    const help = el.createEl("details", { cls: "cs-library-help" });
    help.createEl("summary", { text: "Where do I find the data?" });
    const ul = help.createEl("ul");
    ul.createEl("li", { text: "The 5etools site has no download button \u2014 it is an app that loads JSON files from its data/ folder (you can see them in the browser developer tools, Network tab)." });
    ul.createEl("li", { text: "The whole data/ folder is in the Releases of the 5etools source repository on GitHub \u2014 download the ZIP and point to it here." });
    ul.createEl("li", { text: "The Plutonium module for Foundry VTT ships a full copy of the data/ folder in its ZIP \u2014 that ZIP works too." });
    ul.createEl("li", { text: "5etools images are stored separately (an image repository or the site image server) \u2014 enter their address in the field above." });
    new import_obsidian13.Setting(el).addButton(
      (b) => b.setButtonText("Connect").setCta().onClick(async () => {
        var _a2;
        const kind = this.connKind === "url" ? "url" : "path";
        if (!this.connLoc && !this.memoryZip) return void this.setStatus("Enter an address or a path.", true);
        this.setStatus("Looking for 5etools data\u2026");
        b.setDisabled(true);
        try {
          await this.connect(kind, this.connLoc, (_a2 = this.memoryZip) != null ? _a2 : void 0);
          this.lib.kind = kind;
          this.lib.location = this.memoryZip ? "" : this.connLoc;
          await this.save();
          this.screen = "books";
          this.render();
        } catch (e) {
          b.setDisabled(false);
          this.setStatus(`Could not connect: ${e.message}`, true);
        }
      })
    );
    this.statusEl = el.createDiv({ cls: "cs-import-status" });
  }
  /* ---------------- 2. książki ---------------- */
  visibleBooks() {
    var _a2, _b2;
    const f = this.filter.trim().toLowerCase();
    return ((_b2 = (_a2 = this.catalog) == null ? void 0 : _a2.books) != null ? _b2 : []).filter(
      (b) => (this.edition === "all" || b.edition === this.edition) && (!f || `${b.name} ${b.id}`.toLowerCase().includes(f))
    );
  }
  renderBooks() {
    var _a2, _b2, _c;
    const el = this.contentEl;
    const cat = this.catalog;
    new import_obsidian13.Setting(el).setName("Source").setDesc(`${(_b2 = (_a2 = this.source) == null ? void 0 : _a2.label) != null ? _b2 : ""}${cat.version ? ` \xB7 data version ${cat.version}` : ""} \xB7 ${cat.books.length} books`).addButton(
      (b) => b.setButtonText("Change source").onClick(() => {
        this.screen = "connect";
        this.render();
      })
    );
    const bar = el.createDiv({ cls: "cs-library-bar" });
    const search = bar.createEl("input", { cls: "cs-library-search", attr: { type: "search", placeholder: "Search books\u2026" } });
    search.value = this.filter;
    search.addEventListener("input", () => {
      this.filter = search.value;
      this.renderList();
    });
    const ed = bar.createEl("select", { cls: "dropdown" });
    for (const [v, label] of [["all", "All editions"], ["2024", "2024 rules"], ["2014", "2014 rules"]]) ed.createEl("option", { value: v, text: label });
    ed.value = this.edition;
    ed.addEventListener("change", () => {
      this.edition = ed.value;
      this.renderList();
    });
    const picks = el.createDiv({ cls: "cs-library-picks" });
    const ids = new Set(cat.books.map((b) => b.id));
    const pick = (label, books, replace = true) => {
      const btn = picks.createEl("button", { text: label });
      btn.addEventListener("click", () => {
        if (replace) this.selected.clear();
        for (const b of books) if (ids.has(b)) this.selected.add(b);
        this.renderList();
      });
    };
    for (const p of QUICK_PICKS) if (p.books.some((b) => ids.has(b))) pick(p.label, p.books, false);
    const mine = [.../* @__PURE__ */ new Set([...this.lib.books, ...Object.keys(this.lib.imported)])].filter((b) => ids.has(b));
    if (mine.length) pick(`My books (${mine.length})`, mine);
    pick("Clear all", []);
    this.listEl = el.createDiv({ cls: "cs-library-list" });
    this.footerEl = el.createDiv();
    this.renderList();
    new import_obsidian13.Setting(el).setName("Import options").setHeading();
    const mats = new import_obsidian13.Setting(el).setName("Content");
    for (const kind of ["spell", "item", "monster"]) {
      mats.addToggle((t) => {
        t.setValue(this.lib.materials.includes(kind)).onChange(async (v) => {
          this.lib.materials = v ? [.../* @__PURE__ */ new Set([...this.lib.materials, kind])] : this.lib.materials.filter((k) => k !== kind);
          await this.save();
        });
        t.toggleEl.insertAdjacentText("beforebegin", MATERIAL_LABELS[kind]);
      });
    }
    mats.controlEl.addClass("cs-import-kinds");
    new import_obsidian13.Setting(el).setName("Same entry in several books").setDesc('E.g. Fireball is in both PHB 2014 and PHB 2024. "Newest version only" keeps just the newer one when both books are ticked \u2014 so the character sheet never has to guess.').addDropdown(
      (d) => d.addOption("newest", "Newest version only").addOption("all", "All versions (separate notes)").setValue(this.lib.reprints).onChange(async (v) => {
        this.lib.reprints = v;
        await this.save();
      })
    );
    const imageBase = resolveImageBase(this.lib.imageBase, (_c = this.source) == null ? void 0 : _c.label);
    const img = new import_obsidian13.Setting(el).setName("Images").setDesc(imageBase ? `From: ${imageBase}` : "Enter an image address first (Change source) \u2014 without it there will be no images.").addDropdown(
      (d) => d.addOption("none", "No images").addOption("links", "Links only (no downloads, needs internet)").addOption("tokens", "Download monster tokens").addOption("all", "Download all (tokens and illustrations)").setValue(this.lib.images).onChange(async (v) => {
        this.lib.images = v;
        await this.save();
      })
    );
    if (!imageBase) img.descEl.addClass("cs-error-text");
    new import_obsidian13.Setting(el).setName("Statblock for monsters").setDesc("For the Fantasy Statblocks plugin.").addToggle(
      (t) => t.setValue(this.comp.statblocks).onChange(async (v) => {
        this.comp.statblocks = v;
        await this.save();
      })
    );
    new import_obsidian13.Setting(el).setName("Notes that already exist").setDesc('"Update" replaces only the generated part \u2014 whatever you wrote under "My notes" stays.').addDropdown(
      (d) => d.addOption("skip", "Skip").addOption("update", "Update").setValue(this.comp.overwrite).onChange(async (v) => {
        this.comp.overwrite = v;
        await this.save();
      })
    );
    const actions = new import_obsidian13.Setting(el);
    const imported = Object.keys(this.lib.imported).filter((b) => ids.has(b));
    if (imported.length)
      actions.addButton(
        (b) => b.setButtonText(`Update my books (${imported.length})`).setTooltip("Imports all your imported books again and replaces the generated part of their notes.").onClick(() => {
          this.selected = new Set(imported);
          this.updateRun = true;
          this.toPreview();
        })
      );
    actions.addButton(
      (b) => b.setButtonText("Next: preview").setCta().onClick(() => {
        this.updateRun = false;
        this.toPreview();
      })
    );
    this.statusEl = el.createDiv({ cls: "cs-import-status" });
  }
  renderList() {
    var _a2;
    const list2 = this.listEl;
    if (!list2) return;
    list2.empty();
    const books = this.visibleBooks();
    const version = (_a2 = this.catalog) == null ? void 0 : _a2.version;
    for (const group of GROUP_ORDER) {
      const inGroup = books.filter((b) => b.group === group);
      if (!inGroup.length) continue;
      const chosen = inGroup.filter((b) => this.selected.has(b.id)).length;
      const det = list2.createEl("details", { cls: "cs-library-group" });
      det.open = group === "core" || chosen > 0 || !!this.filter.trim();
      det.createEl("summary", { text: `${GROUP_LABELS[group]} (${chosen ? `${chosen}/` : ""}${inGroup.length})` });
      for (const b of inGroup) {
        const row = det.createEl("label", { cls: "cs-import-source cs-library-book" });
        const cb = row.createEl("input", { attr: { type: "checkbox" } });
        cb.checked = this.selected.has(b.id);
        cb.addEventListener("change", () => {
          if (cb.checked) this.selected.add(b.id);
          else this.selected.delete(b.id);
          this.renderFooter();
        });
        const text2 = row.createDiv({ cls: "cs-library-book-text" });
        text2.createDiv({ text: b.name, cls: "cs-strong" });
        const kinds = b.kinds.map((k) => k === "item" ? `items (${b.items})` : MATERIAL_LABELS[k].toLowerCase()).join(", ");
        text2.createDiv({ cls: "cs-label", text: `${b.id} \xB7 ${b.edition} rules \xB7 ${kinds}` });
        const imp = this.lib.imported[b.id];
        if (imp) {
          const outdated = !!version && !!imp.version && imp.version !== version;
          const pill = row.createSpan({ cls: `cs-library-pill${outdated ? " is-outdated" : ""}`, text: outdated ? "newer data available" : `imported ${formatDate(imp.date)}` });
          pill.setAttr("title", `Imported ${formatDate(imp.date)}${imp.version ? ` (data ${imp.version})` : ""}`);
          const del = row.createEl("button", { cls: "clickable-icon cs-library-remove", attr: { "aria-label": `Delete notes from ${b.name}` } });
          (0, import_obsidian13.setIcon)(del, "trash-2");
          del.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            void this.removeBook(b);
          });
        }
      }
    }
    if (!books.length) list2.createDiv({ cls: "cs-label", text: "No books match the filter." });
    this.renderFooter();
  }
  renderFooter() {
    const f = this.footerEl;
    if (!f) return;
    f.empty();
    f.addClass("cs-label");
    f.setText(this.selected.size ? `Selected ${this.selected.size}: ${[...this.selected].join(", ")}` : "Tick the books you own.");
  }
  /* ---------------- 3. podgląd ---------------- */
  toPreview() {
    if (!this.selected.size) return void this.setStatus("Select at least one book.", true);
    if (!this.lib.materials.length) return void this.setStatus("Select at least one content type.", true);
    this.lib.books = [...this.selected];
    void this.save();
    this.plan = null;
    this.screen = "preview";
    this.render();
    void this.buildPlan();
  }
  async buildPlan() {
    this.cancelled = false;
    this.running = true;
    try {
      const plan = await new FiveToolsLibrary(this.source).plan({
        books: [...this.selected],
        kinds: this.lib.materials,
        reprints: this.lib.reprints,
        images: this.lib.images,
        imageBase: this.lib.imageBase,
        statblocks: this.comp.statblocks,
        onProgress: (t) => this.setStatus(t),
        isCancelled: () => this.cancelled
      });
      if (this.cancelled) return;
      this.plan = plan;
    } catch (e) {
      this.setStatus(`Could not prepare the import: ${e.message}`, true);
      return;
    } finally {
      this.running = false;
    }
    this.render();
  }
  writer() {
    const mode = this.updateRun ? "update" : this.comp.overwrite;
    const download = this.lib.images === "tokens" || this.lib.images === "all";
    return new CompendiumWriter(this.app, this.comp.folder, mode, download ? fetchImage : void 0, this.lib.images === "links");
  }
  renderPreview() {
    var _a2, _b2;
    const el = this.contentEl;
    if (!this.plan) {
      el.createEl("p", { text: `Preparing notes from ${this.selected.size} books\u2026` });
      this.statusEl = el.createDiv({ cls: "cs-import-status" });
      new import_obsidian13.Setting(el).addButton(
        (b) => b.setButtonText("Cancel").onClick(() => {
          this.cancelled = true;
          this.screen = "books";
          this.render();
        })
      );
      return;
    }
    const plan = this.plan;
    const count = (k) => plan.entries.filter((e) => e.kind === k).length;
    const pv = this.writer().preview(plan.entries);
    const kinds = this.lib.materials.map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${count(k)}`).join(" \xB7 ");
    el.createEl("h4", { text: `${plan.entries.length} notes \u2014 ${kinds}` });
    const ul = el.createEl("ul", { cls: "cs-library-summary" });
    ul.createEl("li", { text: `New: ${pv.create} \xB7 to update: ${pv.update} \xB7 skipped (already exist): ${pv.skip}` });
    if (this.updateRun) ul.createEl("li", { text: "Update: only the generated part is replaced, your own notes stay." });
    if (plan.reprintsSkipped) ul.createEl("li", { text: `Older versions skipped because a newer version is in the selected books: ${plan.reprintsSkipped}` });
    const share = plan.entries.length ? (pv.create + pv.update) / plan.entries.length : 0;
    const all = estimateImages(this.lib.images === "none" ? [] : plan.entries);
    const img = { count: Math.round(all.count * share), mb: Math.max(1, Math.round(all.mb * share)) };
    if (this.lib.images === "links") ul.createEl("li", { text: `Images: ${img.count} links (nothing is downloaded)` });
    else if (this.lib.images !== "none" && img.count) ul.createEl("li", { text: `Images to download: up to ${img.count} (about ~${img.mb} MB; not every entry has an image at the source)` });
    ul.createEl("li", { text: `Folder: ${this.comp.folder}` });
    const books = el.createEl("details", { cls: "cs-library-group" });
    books.createEl("summary", { text: "Per book" });
    const names = new Map(this.catalog.books.map((b) => [b.id, b.name]));
    const tbl = books.createEl("ul");
    for (const id of this.selected) {
      const c = (_a2 = plan.perBook[id]) != null ? _a2 : {};
      const parts = ["spell", "item", "monster"].filter((k) => c[k]).map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${c[k]}`);
      tbl.createEl("li", { text: `${(_b2 = names.get(id)) != null ? _b2 : id} \u2014 ${parts.join(", ") || "nothing to import (e.g. everything has a newer version)"}` });
    }
    if (plan.warnings.length) {
      const w = el.createEl("details", { cls: "cs-library-group" });
      w.createEl("summary", { text: `Warnings (${plan.warnings.length})` });
      const wl = w.createEl("ul");
      for (const msg of plan.warnings.slice(0, 50)) wl.createEl("li", { text: msg });
    }
    new import_obsidian13.Setting(el).addButton(
      (b) => b.setButtonText("Back").onClick(() => {
        this.screen = "books";
        this.render();
      })
    ).addButton(
      (b) => b.setButtonText(pv.create + pv.update ? "Import" : "Nothing to save").setCta().setDisabled(!(pv.create + pv.update)).onClick(() => {
        this.screen = "run";
        this.render();
        void this.run();
      })
    );
    this.statusEl = el.createDiv({ cls: "cs-import-status" });
  }
  /* ---------------- 4. import ---------------- */
  renderRun() {
    const el = this.contentEl;
    el.createEl("h4", { text: this.running ? "Importing\u2026" : "Import" });
    this.statusEl = el.createDiv({ cls: "cs-import-status" });
    const s = new import_obsidian13.Setting(el);
    if (this.running) s.addButton((b) => b.setButtonText("Cancel").onClick(() => this.cancelled = true));
  }
  async run() {
    var _a2;
    const plan = this.plan;
    this.cancelled = false;
    this.running = true;
    this.render();
    let summaryText = "";
    let problems = [];
    try {
      const s2 = await this.writer().write(plan.entries, (d, t) => this.setStatus(`Saving notes\u2026 ${d} / ${t}`), () => this.cancelled);
      this.plugin.compendium.rebuild();
      problems = [...plan.warnings, ...s2.failed];
      const imgs = this.lib.images === "tokens" || this.lib.images === "all" ? ` Images: ${s2.images} downloaded${s2.imagesMissing ? `, ${s2.imagesMissing} unavailable at the source` : ""}.` : "";
      summaryText = `Done: created ${s2.created}, updated ${s2.updated}, skipped ${s2.skipped}.${imgs}${this.cancelled ? " Stopped before the end." : ""}`;
      if (!this.cancelled) {
        for (const id of this.selected) this.lib.imported[id] = { date: today(), version: (_a2 = this.catalog) == null ? void 0 : _a2.version };
        await this.save();
      }
    } catch (e) {
      summaryText = `Stopped: ${e.message}`;
    } finally {
      this.running = false;
    }
    const logPath = problems.length ? await this.writeLog(summaryText, problems) : null;
    this.render();
    this.setStatus(problems.length ? `${summaryText}
Warnings: ${problems.length} \u2014 details in the log note.` : summaryText, summaryText.startsWith("Stopped"));
    new import_obsidian13.Notice(summaryText, 8e3);
    const s = new import_obsidian13.Setting(this.contentEl);
    if (logPath)
      s.addButton(
        (b) => b.setButtonText("Open log").onClick(async () => {
          const f = this.app.vault.getAbstractFileByPath(logPath);
          if (f instanceof import_obsidian13.TFile) await this.app.workspace.getLeaf(true).openFile(f);
          this.close();
        })
      );
    s.addButton(
      (b) => b.setButtonText("Back to the book list").onClick(() => {
        this.screen = "books";
        this.render();
      })
    );
    s.addButton((b) => b.setButtonText("Close").setCta().onClick(() => this.close()));
  }
  /** Notatka z problemami ostatniego importu (nadpisywana przy każdym imporcie). */
  async writeLog(summary, problems) {
    const path = (0, import_obsidian13.normalizePath)(`${this.comp.folder}/5etools import log.md`);
    const text2 = [
      `# 5etools import \u2014 ${formatDate(today())}`,
      "",
      summary,
      "",
      `Books: ${[...this.selected].join(", ")}`,
      "",
      "## Warnings",
      "",
      ...problems.map((p) => `- ${p}`),
      ""
    ].join("\n");
    try {
      const existing = this.app.vault.getAbstractFileByPath(path);
      if (existing instanceof import_obsidian13.TFile) await this.app.vault.modify(existing, text2);
      else await this.app.vault.create(path, text2);
      return path;
    } catch (e) {
      return null;
    }
  }
  /* ---------------- usuwanie książki ---------------- */
  async removeBook(book) {
    const idx = this.plugin.compendium;
    const hits = ["spell", "item", "monster"].flatMap((k) => idx.list(k)).filter((h) => h.fm.source === book.id);
    const keep = [];
    const remove = [];
    for (const h of hits) (hasUserContent(await this.app.vault.cachedRead(h.file)) ? keep : remove).push(h.file);
    const ok = await confirm2(
      this.app,
      `Delete notes from "${book.name}"?`,
      `${remove.length} notes (with their images) will be moved to the trash.${keep.length ? ` ${keep.length} notes with your own text under "My notes" will stay.` : ""}`
    );
    if (!ok) return;
    const imagesDir = (0, import_obsidian13.normalizePath)(`${this.comp.folder}/Images`) + "/";
    let images = 0;
    for (const file of remove) {
      const text2 = await this.app.vault.cachedRead(file);
      for (const m of text2.matchAll(/!\[\[([^\]|]+)/g)) {
        const img = this.app.vault.getAbstractFileByPath((0, import_obsidian13.normalizePath)(m[1]));
        if (img instanceof import_obsidian13.TFile && img.path.startsWith(imagesDir)) {
          await this.app.fileManager.trashFile(img);
          images++;
        }
      }
      await this.app.fileManager.trashFile(file);
    }
    delete this.lib.imported[book.id];
    this.selected.delete(book.id);
    await this.save();
    idx.rebuild();
    new import_obsidian13.Notice(`Deleted ${remove.length} notes and ${images} images from "${book.name}".${keep.length ? ` Kept ${keep.length} with your own notes.` : ""}`);
    this.render();
  }
};
function confirm2(app, title, text2) {
  return new Promise((resolve) => {
    const m = new import_obsidian13.Modal(app);
    let answered = false;
    m.setTitle(title);
    m.contentEl.createEl("p", { text: text2 });
    new import_obsidian13.Setting(m.contentEl).addButton((b) => b.setButtonText("Cancel").onClick(() => m.close())).addButton(
      (b) => b.setButtonText("Delete").setWarning().onClick(() => {
        answered = true;
        m.close();
      })
    );
    m.onClose = () => resolve(answered);
    m.open();
  });
}

// src/compendium/import-modal.ts
var ImportModal = class extends import_obsidian14.Modal {
  constructor(plugin) {
    var _a2;
    super(plugin.app);
    this.plugin = plugin;
    this.sources = null;
    this.filter = "";
    this.running = false;
    this.cancelled = false;
    this.statusEl = null;
    const c = plugin.settings.compendium;
    this.providerId = c.provider;
    this.url = c.urls[c.provider] || this.provider.defaultUrl;
    this.kinds = new Set(c.materials);
    this.selected = new Set((_a2 = c.sources[c.provider]) != null ? _a2 : []);
  }
  get provider() {
    return this.plugin.providers[this.providerId];
  }
  get settings() {
    return this.plugin.settings.compendium;
  }
  onOpen() {
    this.setTitle("Import compendium content");
    this.render();
  }
  onClose() {
    this.cancelled = true;
    this.contentEl.empty();
  }
  render() {
    const el = this.contentEl;
    el.empty();
    el.addClass("cs-import");
    const p = this.provider;
    new import_obsidian14.Setting(el).setName("1. Source").setDesc("Where to get the data from.").addDropdown((d) => {
      for (const prov of Object.values(this.plugin.providers)) d.addOption(prov.id, prov.label);
      d.setValue(this.providerId).onChange((v) => {
        var _a2;
        this.saveSelection();
        this.providerId = v;
        this.url = this.settings.urls[this.providerId] || this.provider.defaultUrl;
        this.selected = new Set((_a2 = this.settings.sources[this.providerId]) != null ? _a2 : []);
        this.sources = null;
        this.render();
      });
    });
    el.createDiv({ cls: "cs-import-note", text: p.licenseNote });
    if (this.providerId === "5etools")
      new import_obsidian14.Setting(el).setName("Have the whole 5etools data/ folder or a ZIP?").setDesc("The 5etools Library finds the files itself and shows full book names and an import preview.").addButton(
        (b) => b.setButtonText("Open 5etools Library").onClick(() => {
          this.close();
          new LibraryModal(this.plugin).open();
        })
      );
    const urlSetting = new import_obsidian14.Setting(el).setName("2. Source address").setDesc(p.urlHint);
    if (p.multiline) {
      urlSetting.addTextArea((t) => {
        t.setPlaceholder("https://\u2026/data/spells/index.json\nData/5etools/items.json").setValue(this.url).onChange((v) => {
          this.url = v;
          this.sources = null;
        });
        t.inputEl.rows = 4;
        t.inputEl.addClass("cs-import-urls");
      });
    } else {
      urlSetting.addText(
        (t) => t.setPlaceholder(p.defaultUrl).setValue(this.url).onChange((v) => {
          this.url = v;
          this.sources = null;
        })
      );
      if (this.url !== p.defaultUrl)
        urlSetting.addExtraButton(
          (b) => b.setIcon("rotate-ccw").setTooltip("Restore default address").onClick(() => {
            this.url = p.defaultUrl;
            this.render();
          })
        );
    }
    const mats = new import_obsidian14.Setting(el).setName("3. Content").setDesc("What to import.");
    for (const kind of p.materials) {
      mats.addToggle((t) => {
        t.setValue(this.kinds.has(kind)).setTooltip(MATERIAL_LABELS[kind]).onChange((v) => {
          if (v) this.kinds.add(kind);
          else this.kinds.delete(kind);
          this.render();
        });
        t.toggleEl.insertAdjacentText("beforebegin", MATERIAL_LABELS[kind]);
      });
    }
    mats.controlEl.addClass("cs-import-kinds");
    const srcSetting = new import_obsidian14.Setting(el).setName("4. Books and documents").setDesc(this.sources ? `${this.selected.size} of ${this.sources.length} selected.` : "Load the list of available sources from the address.").addButton(
      (b) => b.setButtonText(this.sources ? "Refresh list" : "Load list").onClick(() => this.loadSources())
    );
    if (this.sources) this.renderSources(el, srcSetting);
    new import_obsidian14.Setting(el).setName("5. Saving").setDesc(`Folder: ${this.settings.folder} (change it in the plugin settings).`).addDropdown(
      (d) => d.addOption("skip", "Skip existing notes").addOption("update", "Update existing notes").setValue(this.settings.overwrite).onChange(async (v) => {
        this.settings.overwrite = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian14.Setting(el).setName("Images").setDesc("Downloads images when the source has them, saves them in the Images folder and embeds them in the notes.").addToggle(
      (t) => t.setValue(this.settings.images).onChange(async (v) => {
        this.settings.images = v;
        await this.plugin.saveSettings();
        this.render();
      })
    );
    if (this.settings.images && this.providerId === "5etools")
      new import_obsidian14.Setting(el).setName("5etools image address (optional)").setDesc("A URL or vault folder with 5etools images (e.g. a folder with bestiary/ and items/ subfolders). Needed for images from fluff files and monster tokens. Images with a full address in the data download without it.").addText(
        (t) => t.setPlaceholder("https://\u2026/img").setValue(this.settings.imageBase).onChange(async (v) => {
          this.settings.imageBase = v.trim();
          await this.plugin.saveSettings();
        })
      );
    if (this.kinds.has("monster"))
      new import_obsidian14.Setting(el).setName("Statblock for monsters").setDesc("Adds a ```statblock block, rendered by the Fantasy Statblocks plugin.").addToggle(
        (t) => t.setValue(this.settings.statblocks).onChange(async (v) => {
          this.settings.statblocks = v;
          await this.plugin.saveSettings();
        })
      );
    new import_obsidian14.Setting(el).addButton((b) => b.setButtonText("Close").onClick(() => this.close())).addButton(
      (b) => b.setButtonText(this.running ? "Cancel" : "Import").setCta().onClick(() => this.running ? this.cancelled = true : this.run())
    );
    this.statusEl = el.createDiv({ cls: "cs-import-status" });
  }
  renderSources(el, setting) {
    var _a2;
    const all = (_a2 = this.sources) != null ? _a2 : [];
    setting.addButton(
      (b) => b.setButtonText("Select visible").onClick(() => {
        for (const s of this.visibleSources()) this.selected.add(s.key);
        this.render();
      })
    );
    setting.addButton(
      (b) => b.setButtonText("Clear").onClick(() => {
        this.selected.clear();
        this.render();
      })
    );
    if (all.length > 8) {
      const search = el.createEl("input", { cls: "cs-import-search", attr: { type: "search", placeholder: "Filter sources\u2026" } });
      search.value = this.filter;
      search.addEventListener("input", () => {
        this.filter = search.value;
        this.renderSourceList(list2);
      });
    }
    const list2 = el.createDiv({ cls: "cs-import-sources" });
    this.renderSourceList(list2);
  }
  visibleSources() {
    var _a2;
    const f = this.filter.trim().toLowerCase();
    return ((_a2 = this.sources) != null ? _a2 : []).filter((s) => {
      var _a3;
      return !f || `${s.key} ${s.name} ${(_a3 = s.detail) != null ? _a3 : ""}`.toLowerCase().includes(f);
    });
  }
  renderSourceList(list2) {
    list2.empty();
    for (const s of this.visibleSources()) {
      const row = list2.createEl("label", { cls: "cs-import-source" });
      const cb = row.createEl("input", { attr: { type: "checkbox" } });
      cb.checked = this.selected.has(s.key);
      cb.addEventListener("change", () => {
        if (cb.checked) this.selected.add(s.key);
        else this.selected.delete(s.key);
      });
      const text2 = row.createDiv();
      text2.createDiv({ text: s.name === s.key ? s.name : `${s.name} (${s.key})`, cls: "cs-strong" });
      if (s.detail) text2.createDiv({ text: s.detail, cls: "cs-label" });
    }
  }
  setStatus(text2, cls) {
    if (!this.statusEl) return;
    this.statusEl.setText(text2);
    this.statusEl.toggleClass("cs-error-text", cls === "error");
  }
  async loadSources() {
    if (!this.url.trim()) {
      new import_obsidian14.Notice("Enter a source address.");
      return;
    }
    this.setStatus("Loading the source list\u2026");
    try {
      this.sources = await this.provider.listSources(this.url);
      if (!this.selected.size) {
        for (const s of this.sources) if (/^srd/i.test(s.key)) this.selected.add(s.key);
      }
      const keys = new Set(this.sources.map((s) => s.key));
      for (const k of [...this.selected]) if (!keys.has(k)) this.selected.delete(k);
      this.render();
      if (!this.sources.length) this.setStatus("No sources found at this address.", "error");
    } catch (e) {
      this.setStatus(`Could not load sources: ${e.message}`, "error");
    }
  }
  saveSelection() {
    const c = this.settings;
    c.provider = this.providerId;
    c.urls[this.providerId] = this.url;
    c.sources[this.providerId] = [...this.selected];
    c.materials = [...this.kinds];
  }
  async run() {
    var _a2, _b2, _c;
    if (!this.url.trim()) return void new import_obsidian14.Notice("Enter a source address.");
    if (!this.kinds.size) return void new import_obsidian14.Notice("Select at least one content type.");
    if (!this.selected.size) return void new import_obsidian14.Notice("Load the list and select at least one source.");
    this.saveSelection();
    await this.plugin.saveSettings();
    this.running = true;
    this.cancelled = false;
    this.render();
    const isCancelled = () => this.cancelled;
    try {
      const kinds = this.provider.materials.filter((k) => this.kinds.has(k));
      const { entries, warnings } = await this.provider.fetch(this.url, {
        kinds,
        sources: [...this.selected],
        statblocks: this.settings.statblocks,
        images: this.settings.images,
        imageBase: this.settings.imageBase,
        onProgress: (t) => this.setStatus(`Importing\u2026 ${t}`),
        isCancelled
      });
      if (this.cancelled) throw new Error("cancelled");
      const writer = new CompendiumWriter(this.app, this.settings.folder, this.settings.overwrite, this.settings.images ? fetchImage : void 0);
      const s = await writer.write(entries, (d, t) => this.setStatus(`Saving notes\u2026 ${d} / ${t}`), isCancelled);
      this.plugin.compendium.rebuild();
      const counts = kinds.map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${entries.filter((e) => e.kind === k).length}`).join(", ");
      const problems = [...warnings, ...s.failed];
      const imgs = this.settings.images ? ` Images: ${s.images} downloaded${s.imagesMissing ? `, ${s.imagesMissing} unavailable at the source` : ""}.` : "";
      const summary = `Done (${counts}). Created ${s.created}, updated ${s.updated}, skipped ${s.skipped}.${imgs}${this.cancelled ? " Stopped before the end." : ""}`;
      this.setStatus(problems.length ? `${summary}
Problems (${problems.length}):
${problems.slice(0, 8).join("\n")}` : summary, problems.length ? "error" : void 0);
      new import_obsidian14.Notice(summary, 8e3);
    } catch (e) {
      this.setStatus(`Stopped: ${e.message}`, "error");
    } finally {
      this.running = false;
      const status = (_b2 = (_a2 = this.statusEl) == null ? void 0 : _a2.getText()) != null ? _b2 : "";
      const err2 = (_c = this.statusEl) == null ? void 0 : _c.hasClass("cs-error-text");
      if (this.contentEl.isConnected) {
        this.render();
        this.setStatus(status, err2 ? "error" : void 0);
      }
    }
  }
};

// src/encounter.ts
var import_obsidian15 = require("obsidian");
var EVENT_ENCOUNTER = "dnd-cs:encounter";
var newId = () => Math.random().toString(36).slice(2, 10);
var EncounterController = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  get state() {
    return this.plugin.settings.encounter;
  }
  sorted() {
    return sortCombatants(this.state.combatants);
  }
  async commit() {
    await this.plugin.saveSettings();
    this.plugin.app.workspace.trigger(EVENT_ENCOUNTER);
  }
  async addCharacter(file, quiet = false) {
    var _a2, _b2;
    if (this.state.combatants.some((c) => c.file === file.path)) {
      if (!quiet) new import_obsidian15.Notice(`${file.basename} is already in the encounter.`);
      return false;
    }
    let loaded;
    try {
      loaded = await this.plugin.store.load(file);
    } catch (e) {
      new import_obsidian15.Notice(`Error in the sheet ${file.basename}: ${e.message}`);
      return false;
    }
    if (!loaded) {
      new import_obsidian15.Notice(`${file.basename} has no character sheet.`);
      return false;
    }
    const { data, state } = loaded;
    this.state.combatants.push({
      id: newId(),
      name: (_a2 = data.name) != null ? _a2 : file.basename,
      initiative: null,
      initBonus: initiativeBonus(data),
      ac: data.ac,
      hp: data.hp,
      hpMax: maxHp(data, state),
      file: file.path
    });
    await this.commit();
    if (!quiet) new import_obsidian15.Notice(`Added to the encounter: ${(_b2 = data.name) != null ? _b2 : file.basename}`);
    return true;
  }
  async addParty() {
    const files = await this.plugin.store.findCharacters();
    let added = 0;
    for (const f of files) {
      const loaded = await this.plugin.store.load(f).catch(() => null);
      if ((loaded == null ? void 0 : loaded.data.party) && await this.addCharacter(f, true)) added++;
    }
    new import_obsidian15.Notice(added ? `Party members added: ${added}` : "No new characters with `party: true`.");
  }
  async addMonsters(m) {
    var _a2, _b2;
    const count = Math.max(1, Math.min(30, m.count));
    for (let i = 1; i <= count; i++) {
      const hp2 = (_b2 = (_a2 = rollFormula(m.hp)) == null ? void 0 : _a2.total) != null ? _b2 : 0;
      this.state.combatants.push({
        id: newId(),
        name: count > 1 ? `${m.name} ${i}` : m.name,
        initiative: null,
        initBonus: m.initBonus,
        ac: m.ac,
        hp: hp2,
        hpMax: hp2,
        note: m.note
      });
    }
    await this.commit();
  }
  /** Rzuca inicjatywę: wszystkim albo tylko tym, którzy jej jeszcze nie mają. */
  async rollInitiative(onlyMissing) {
    for (const c of this.state.combatants) {
      if (onlyMissing && c.initiative !== null) continue;
      c.initiative = 1 + Math.floor(Math.random() * 20) + c.initBonus;
    }
    const first = this.sorted()[0];
    if (first && !onlyMissing) {
      this.state.activeId = first.id;
      this.state.round = 1;
    } else if (first && !this.state.activeId) {
      this.state.activeId = first.id;
    }
    await this.commit();
  }
  async setInitiative(id, value) {
    const c = this.state.combatants.find((x) => x.id === id);
    if (!c) return;
    c.initiative = value;
    await this.commit();
  }
  async nextTurn() {
    const list2 = this.sorted();
    if (!list2.length) return;
    const idx = list2.findIndex((c) => c.id === this.state.activeId);
    if (idx === -1) {
      this.state.activeId = list2[0].id;
    } else if (idx === list2.length - 1) {
      this.state.activeId = list2[0].id;
      this.state.round++;
    } else {
      this.state.activeId = list2[idx + 1].id;
    }
    await this.commit();
    const active = list2.find((c) => c.id === this.state.activeId);
    if (active) new import_obsidian15.Notice(`Round ${this.state.round}: ${active.name}'s turn`);
  }
  async previousTurn() {
    const list2 = this.sorted();
    if (!list2.length) return;
    const idx = list2.findIndex((c) => c.id === this.state.activeId);
    if (idx <= 0) {
      if (this.state.round > 1) this.state.round--;
      this.state.activeId = list2[list2.length - 1].id;
    } else {
      this.state.activeId = list2[idx - 1].id;
    }
    await this.commit();
  }
  async remove(id) {
    var _a2;
    if (this.state.activeId === id) {
      const list2 = this.sorted();
      const idx = list2.findIndex((c) => c.id === id);
      const next = (_a2 = list2[idx + 1]) != null ? _a2 : list2[0];
      this.state.activeId = next && next.id !== id ? next.id : null;
    }
    this.state.combatants = this.state.combatants.filter((c) => c.id !== id);
    await this.commit();
  }
  async clear() {
    this.plugin.settings.encounter = { round: 1, activeId: null, combatants: [] };
    await this.commit();
  }
  characterFile(c) {
    if (!c.file) return null;
    const file = this.plugin.app.vault.getAbstractFileByPath(c.file);
    return file instanceof import_obsidian15.TFile ? file : null;
  }
  /** Aktualne HP: postać — z jej notatki (przycięte do maksimum), potwór — z trackera. */
  hpOf(c) {
    var _a2, _b2, _c, _d;
    const file = this.characterFile(c);
    if (!file) return (_a2 = c.hp) != null ? _a2 : 0;
    const hp2 = (_d = (_c = (_b2 = this.plugin.store.getState(file).hp) != null ? _b2 : c.hp) != null ? _c : c.hpMax) != null ? _d : 0;
    return c.hpMax ? Math.min(hp2, c.hpMax) : hp2;
  }
  /** PW tymczasowe postaci (potwory ich nie mają). */
  tempOf(c) {
    var _a2;
    const file = this.characterFile(c);
    return file ? (_a2 = this.plugin.store.getState(file).temp_hp) != null ? _a2 : 0 : 0;
  }
  /** Zmiana HP o `delta` (ujemne = obrażenia). Postaciom zapisuje do ich notatki, najpierw zbijając PW tymczasowe. */
  async changeHp(id, delta) {
    var _a2;
    const c = this.state.combatants.find((x) => x.id === id);
    if (!c) return;
    const max2 = (_a2 = c.hpMax) != null ? _a2 : Infinity;
    const file = this.characterFile(c);
    if (file) {
      const current = this.hpOf(c);
      await this.plugin.store.updateState(file, (s) => applyHpChange(s, delta, current, max2));
      this.plugin.app.workspace.trigger(EVENT_ENCOUNTER);
      return;
    }
    c.hp = Math.max(0, Math.min(max2, this.hpOf(c) + delta));
    await this.commit();
  }
  /** Odświeża dane postaci (imię, KP, max HP z tymczasową zmianą) po zmianie jej notatki. */
  async syncCharacter(file) {
    var _a2;
    const c = this.state.combatants.find((x) => x.file === file.path);
    if (!c) return;
    const loaded = await this.plugin.store.load(file).catch(() => null);
    if (loaded) {
      c.name = (_a2 = loaded.data.name) != null ? _a2 : file.basename;
      c.ac = loaded.data.ac;
      c.hp = loaded.data.hp;
      c.hpMax = maxHp(loaded.data, loaded.state);
      c.initBonus = initiativeBonus(loaded.data);
    }
    await this.commit();
  }
  async renameFile(oldPath, newPath) {
    let changed = false;
    for (const c of this.state.combatants) {
      if (c.file === oldPath) {
        c.file = newPath;
        changed = true;
      }
      if (c.note === oldPath) {
        c.note = newPath;
        changed = true;
      }
    }
    if (changed) await this.commit();
  }
};

// src/modals.ts
var import_obsidian16 = require("obsidian");
var CharacterSuggestModal = class extends import_obsidian16.FuzzySuggestModal {
  constructor(app, files, onChoose) {
    super(app);
    this.files = files;
    this.onChoose = onChoose;
    this.setPlaceholder("Choose a character\u2026");
  }
  getItems() {
    return this.files;
  }
  getItemText(file) {
    return file.basename;
  }
  onChooseItem(file) {
    this.onChoose(file);
  }
};
var MonsterSuggestModal = class extends import_obsidian16.FuzzySuggestModal {
  constructor(app, hits, onChoose) {
    super(app);
    this.hits = hits;
    this.onChoose = onChoose;
    this.setPlaceholder("Choose a monster from the compendium\u2026");
  }
  getItems() {
    return this.hits;
  }
  getItemText(hit) {
    const cr = hit.fm.cr !== void 0 ? ` \u2014 CR ${hit.fm.cr}` : "";
    return `${hit.file.basename}${cr}`;
  }
  onChooseItem(hit) {
    this.onChoose(hit);
  }
};
var MonsterModal = class extends import_obsidian16.Modal {
  constructor(app, onSubmit, initial) {
    super(app);
    this.onSubmit = onSubmit;
    this.input = { name: "", count: 1, initBonus: 0, hp: "7", ac: void 0, ...initial };
  }
  onOpen() {
    const { contentEl } = this;
    this.setTitle("Add monsters");
    const num2 = (v, fallback) => {
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? fallback : n;
    };
    new import_obsidian16.Setting(contentEl).setName("Name").addText(
      (t) => t.setPlaceholder("Goblin").setValue(this.input.name).onChange((v) => this.input.name = v.trim())
    );
    new import_obsidian16.Setting(contentEl).setName("Count").addText((t) => {
      t.inputEl.type = "number";
      t.setValue("1").onChange((v) => this.input.count = num2(v, 1));
    });
    new import_obsidian16.Setting(contentEl).setName("Initiative bonus").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(String(this.input.initBonus)).onChange((v) => this.input.initBonus = num2(v, 0));
    });
    new import_obsidian16.Setting(contentEl).setName("HP").setDesc("A number or a formula, e.g. 2d6 \u2014 each monster gets its own roll.").addText((t) => t.setValue(this.input.hp).onChange((v) => this.input.hp = v.trim()));
    new import_obsidian16.Setting(contentEl).setName("AC").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(this.input.ac !== void 0 ? String(this.input.ac) : "").onChange((v) => this.input.ac = v ? num2(v, 10) : void 0);
    });
    new import_obsidian16.Setting(contentEl).addButton(
      (b) => b.setButtonText("Add").setCta().onClick(() => {
        if (!this.input.name) {
          new import_obsidian16.Notice("Enter the monster name.");
          return;
        }
        this.onSubmit(this.input);
        this.close();
      })
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};
var ShortRestModal = class extends import_obsidian16.Modal {
  constructor(app, info, onSubmit) {
    super(app);
    this.info = info;
    this.onSubmit = onSubmit;
    this.input = { hitDice: 0, healed: 0 };
  }
  onOpen() {
    const { contentEl } = this;
    const { info } = this;
    this.setTitle(`Short rest \u2014 ${info.name}`);
    contentEl.createDiv({
      cls: "cs-settings-info",
      text: info.die ? `For each die you spend, roll d${info.die} ${fmt(info.conMod)} (CON) and enter the total as HP regained.` : "Enter how many Hit Dice you spend and how many HP the character regained."
    });
    const toInt = (v) => {
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? 0 : n;
    };
    let healedText = null;
    new import_obsidian16.Setting(contentEl).setName("Hit Dice spent").setDesc(`${info.hitDiceLeft} of ${info.hitDiceTotal} left.`).addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.min = "0";
      t.inputEl.max = String(info.hitDiceLeft);
      t.setPlaceholder("0").onChange((v) => this.input.hitDice = Math.max(0, Math.min(info.hitDiceLeft, toInt(v))));
    });
    const healed = new import_obsidian16.Setting(contentEl).setName("HP regained").setDesc("Capped at your maximum. Leave empty for no healing.").addText((t) => {
      healedText = t;
      t.inputEl.type = "number";
      t.inputEl.min = "0";
      t.setPlaceholder("0").onChange((v) => this.input.healed = Math.max(0, toInt(v)));
    });
    if (info.rolls && info.die) {
      const die = info.die;
      healed.addExtraButton(
        (b) => b.setIcon("dice").setTooltip("Roll the spent dice for me").onClick(() => {
          if (!this.input.hitDice) return void new import_obsidian16.Notice("First enter how many dice you spend.");
          const rolls = Array.from({ length: this.input.hitDice }, () => 1 + Math.floor(Math.random() * die));
          const total = rolls.reduce((s, r) => s + Math.max(0, r + info.conMod), 0);
          this.input.healed = total;
          healedText == null ? void 0 : healedText.setValue(String(total));
          new import_obsidian16.Notice(`Hit Dice: [${rolls.join(", ")}] ${fmt(info.conMod)} per die = ${total} HP`);
        })
      );
    }
    contentEl.createDiv({
      cls: "cs-settings-info",
      text: "Recharges: features and feats with recharge: short, custom counters with recharge: short, and spell slots with spellcasting.recharge: short."
    });
    new import_obsidian16.Setting(contentEl).addButton(
      (b) => b.setButtonText("Rest").setCta().onClick(() => {
        this.onSubmit(this.input);
        this.close();
      })
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};
var NewCharacterModal = class extends import_obsidian16.Modal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
    this.input = { name: "", className: "", level: 1 };
  }
  onOpen() {
    this.setTitle("New character");
    const el = this.contentEl;
    const submit = () => {
      if (!this.input.name.trim()) return void new import_obsidian16.Notice("Enter the character name.");
      this.close();
      this.onSubmit({ ...this.input, name: this.input.name.trim() });
    };
    new import_obsidian16.Setting(el).setName("Name").setDesc("The note will be named after it.").addText((t) => {
      t.setPlaceholder("e.g. Mira of the Vale").onChange((v) => this.input.name = v);
      t.inputEl.addEventListener("keydown", (e) => e.key === "Enter" && submit());
      window.setTimeout(() => t.inputEl.focus(), 0);
    });
    new import_obsidian16.Setting(el).setName("Class").setDesc("e.g. Cleric, Wizard. Used to pick the Hit Die, spellcasting ability and spell slots.").addText((t) => t.setPlaceholder("e.g. Cleric").onChange((v) => this.input.className = v));
    new import_obsidian16.Setting(el).setName("Level").addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.min = "1";
      t.inputEl.max = "20";
      t.setValue("1").onChange((v) => this.input.level = Math.max(1, Math.min(20, parseInt(v, 10) || 1)));
    });
    new import_obsidian16.Setting(el).addButton((b) => b.setButtonText("Create").setCta().onClick(submit));
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/new-character.ts
var CLASSES = [
  [/^(barbarian|barbarzy)/, { die: 12, caster: "none" }],
  [/^(fighter|wojowni)/, { die: 10, caster: "none" }],
  [/^paladyn|^paladin/, { die: 10, caster: "half", ability: "cha" }],
  [/^(ranger|łowc|lowc|tropiciel)/, { die: 10, caster: "half", ability: "wis" }],
  [/^(monk|mnich|mnisz)/, { die: 8, caster: "none" }],
  [/^(rogue|łotr|lotr)/, { die: 8, caster: "none" }],
  [/^bard/, { die: 8, caster: "full", ability: "cha" }],
  [/^(cleric|kleryk|kleryc|kapła|kapla)/, { die: 8, caster: "full", ability: "wis" }],
  [/^(druid)/, { die: 8, caster: "full", ability: "wis" }],
  [/^(warlock|czarnoksię|czarnoksie)/, { die: 8, caster: "pact", ability: "cha" }],
  [/^(sorcerer|zaklinacz)/, { die: 6, caster: "full", ability: "cha" }],
  [/^(wizard|czarodziej|mag\b)/, { die: 6, caster: "full", ability: "int" }],
  [/^(artificer|wynalaz)/, { die: 8, caster: "half", ability: "int" }]
];
function classInfo(className) {
  var _a2, _b2;
  const c = className.trim().toLowerCase();
  return (_b2 = (_a2 = CLASSES.find(([re]) => re.test(c))) == null ? void 0 : _a2[1]) != null ? _b2 : { die: 8, caster: "none" };
}
var FULL = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1]
];
function spellSlots(info, level) {
  const lvl = Math.max(1, Math.min(20, Math.floor(level)));
  let row = [];
  if (info.caster === "full") row = FULL[lvl - 1];
  else if (info.caster === "half") row = FULL[Math.ceil(lvl / 2) - 1];
  else if (info.caster === "pact") {
    const count = lvl === 1 ? 1 : lvl < 11 ? 2 : lvl < 17 ? 3 : 4;
    const slotLevel = Math.min(5, Math.ceil(lvl / 2));
    return { [String(slotLevel)]: count };
  }
  const out = {};
  row.forEach((n, i) => out[String(i + 1)] = n);
  return out;
}
var quote = (s) => s === "" || /[:#{}[\],&*!|>'"%@`]|^\s|\s$/.test(s) ? JSON.stringify(s) : s;
function blankCharacterYaml(c) {
  var _a2, _b2;
  const cls = ((_a2 = c.className) != null ? _a2 : "").trim();
  const level = Math.max(1, Math.min(20, Math.floor((_b2 = c.level) != null ? _b2 : 1)));
  const info = classInfo(cls);
  const hp2 = info.die + (level - 1) * (info.die / 2 + 1);
  const lines2 = [
    `name: ${quote(c.name.trim() || "New character")}`,
    `race: ""`,
    `class: ${quote(cls)}`,
    `level: ${level}`,
    `background: ""`,
    `ac: 10`,
    `hp_max: ${hp2}`,
    `hit_dice: ${level}d${info.die}`,
    `speed: 30 ft.`,
    `stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }`,
    `saves: []`,
    `skills: []`,
    `attacks: []`,
    `inventory: []`,
    `features: []`,
    `coins: { gp: 0 }`
  ];
  if (info.caster !== "none" && info.ability) {
    const slots = spellSlots(info, level);
    const slotText = Object.entries(slots).map(([k, v]) => `${k}: ${v}`).join(", ");
    lines2.push("spellcasting:", `  ability: ${info.ability}`, `  slots: { ${slotText} }`);
    if (info.caster === "pact") lines2.push("  recharge: short");
    lines2.push("spells: []");
  }
  return lines2.join("\n") + "\n";
}

// src/settings-tab.ts
var import_obsidian17 = require("obsidian");
var CharacterSheetSettingTab = class extends import_obsidian17.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const el = this.containerEl;
    el.empty();
    const c = this.plugin.settings.compendium;
    const idx = this.plugin.compendium;
    this.sheetSettings(el);
    new import_obsidian17.Setting(el).setName("Compendium: spells, items, monsters").setHeading();
    new import_obsidian17.Setting(el).setName("Import content").setDesc("Choose a source, enter its address, pick content and books, and the plugin saves them as notes.").addButton((b) => b.setButtonText("Import content\u2026").setCta().onClick(() => new ImportModal(this.plugin).open()));
    const lib = c.library;
    const imported = Object.keys(lib.imported);
    new import_obsidian17.Setting(el).setName("5etools Library").setDesc(
      lib.kind ? `Connected: ${lib.location || "ZIP file from this session"}.${imported.length ? ` Imported books: ${imported.join(", ")}.` : ""}` : "Point to the full 5etools data once (an address, a ZIP file or a folder), then tick the books you own \u2014 with full names, a preview and updates."
    ).addButton((b) => b.setButtonText("Open library\u2026").onClick(() => new LibraryModal(this.plugin).open()));
    new import_obsidian17.Setting(el).setName("Library icon in the ribbon").setDesc('Shows the 5etools Library icon in the left ribbon. Without it, open the library with the "5etools Library (choose books)" command or the button above.').addToggle(
      (t) => t.setValue(lib.ribbon).onChange(async (v) => {
        lib.ribbon = v;
        await this.plugin.saveSettings();
        this.plugin.updateLibraryRibbon();
      })
    );
    new import_obsidian17.Setting(el).setName("Homebrew creator").setDesc("Your own spell, item or monster, with suggestions in the fields \u2014 saved in the same format as imported content.").addButton((b) => b.setButtonText("Spell").onClick(() => new HomebrewModal(this.plugin, "spell").open())).addButton((b) => b.setButtonText("Item").onClick(() => new HomebrewModal(this.plugin, "item").open())).addButton((b) => b.setButtonText("Monster").onClick(() => new HomebrewModal(this.plugin, "monster").open()));
    new import_obsidian17.Setting(el).setName("Default homebrew source").setDesc("E.g. your campaign name. The creator fills it in for new entries (you can change it for each).").addText(
      (t) => t.setPlaceholder("Homebrew").setValue(c.homebrewSource).onChange(async (v) => {
        c.homebrewSource = v.trim() || "Homebrew";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian17.Setting(el).setName("Compendium folder").setDesc("Imported notes go here (subfolders Spells, Items, Monsters). The character sheet looks up spells and items in it.").addText(
      (t) => t.setPlaceholder("Assets/5etools").setValue(c.folder).onChange(async (v) => {
        c.folder = (0, import_obsidian17.normalizePath)(v.trim() || "Assets/5etools");
        await this.plugin.saveSettings();
        idx.rebuildSoon();
      })
    );
    new import_obsidian17.Setting(el).setName("Link compendium entries from the character sheet").setDesc('Spells and items written by name only (e.g. "Fireball") become links to compendium notes, and missing fields (level, school, damage\u2026) are filled in from them. While editing a character block, names from the compendium are suggested under spells, inventory and attacks.').addToggle(
      (t) => t.setValue(c.autoLink).onChange(async (v) => {
        c.autoLink = v;
        await this.plugin.saveSettings();
        this.plugin.refreshSheets();
      })
    );
    new import_obsidian17.Setting(el).setName("Existing notes when importing again").setDesc('"Update" replaces only the generated part \u2014 whatever you wrote under "My notes" stays.').addDropdown(
      (d) => d.addOption("skip", "Skip").addOption("update", "Update").setValue(c.overwrite).onChange(async (v) => {
        c.overwrite = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian17.Setting(el).setName("Download images").setDesc("Spell, item and monster images (when the source has them) are saved to <folder>/Images and embedded in the notes.").addToggle(
      (t) => t.setValue(c.images).onChange(async (v) => {
        c.images = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian17.Setting(el).setName("Statblock for monsters").setDesc("Adds a ```statblock block for the Fantasy Statblocks plugin to monster notes.").addToggle(
      (t) => t.setValue(c.statblocks).onChange(async (v) => {
        c.statblocks = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian17.Setting(el).setName("Compendium contents").setDesc(`Spells: ${idx.count("spell")} \xB7 Items: ${idx.count("item")} \xB7 Monsters: ${idx.count("monster")}`).addExtraButton(
      (b) => b.setIcon("refresh-cw").setTooltip("Rescan folder").onClick(() => {
        idx.rebuild();
        this.display();
      })
    );
    const info = el.createDiv({ cls: "cs-settings-info" });
    info.createEl("p", { text: "Available sources:" });
    const ul = info.createEl("ul");
    ul.createEl("li", { text: "Open5e \u2014 an open API with SRD 5.1 and 5.2 plus openly licensed content from other publishers. Works out of the box." });
    ul.createEl("li", { text: "D&D 5e API (dnd5eapi.co) \u2014 SRD 5.1 (2014 rules). Works out of the box." });
    ul.createEl("li", { text: "JSON files \u2014 your own files or folders (a URL or a vault path). The format is detected automatically: 5etools (including homebrew and fluff files with images), Open5e and D&D 5e API exports. Only import books you own." });
    info.createEl("p", {
      text: "D&D Beyond has no public API, so content cannot be imported from it. The plugin only goes online when you click Import/Connect, and only to the address you enter."
    });
    if (!this.plugin.settings.sheet.rolls) return;
    new import_obsidian17.Setting(el).setName("d20 roll mode").addDropdown(
      (d) => d.addOption("normal", "Normal roll").addOption("adv", "Advantage").addOption("dis", "Disadvantage").setValue(this.plugin.settings.rollMode).onChange(async (v) => {
        this.plugin.settings.rollMode = v;
        await this.plugin.saveSettings();
        this.plugin.app.workspace.trigger("dnd-cs:roll-mode");
      })
    );
  }
  sheetSettings(el) {
    const sh = this.plugin.settings.sheet;
    const save = async () => {
      await this.plugin.saveSettings();
      this.plugin.refreshSheets();
    };
    new import_obsidian17.Setting(el).setName("Character sheet").setHeading();
    const sections = new import_obsidian17.Setting(el).setName("Default sections").setDesc(`Section order of the full sheet (a character block without sheet.show, and the side panel). Available: ${SECTION_IDS.join(", ")}, custom.<id> and preset names.`).addTextArea((t) => {
      t.setValue(sh.defaultSections.join(", ")).onChange(async (v) => {
        const list2 = toList(v);
        const check2 = resolveView({ show: list2 }, [], sh.presets);
        sections.descEl.toggleClass("cs-error-text", check2.errors.length > 0);
        if (check2.errors.length) return;
        sh.defaultSections = list2;
        await save();
      });
      t.inputEl.rows = 3;
      t.inputEl.addClass("cs-import-urls");
    });
    const presets = new import_obsidian17.Setting(el).setName("Section presets").setDesc('One preset per line: "name: section, section". Use them in show, e.g. show: fight. The "party" preset sets the default columns of the party table.').addTextArea((t) => {
      t.setValue(formatPresets(sh.presets)).onChange(async (v) => {
        const parsed = parsePresets(v);
        const errors = Object.values(parsed).flatMap((ids) => resolveView({ show: ids }, [], {}).errors);
        presets.descEl.toggleClass("cs-error-text", errors.length > 0);
        if (errors.length) return;
        sh.presets = parsed;
        await save();
      });
      t.inputEl.rows = 5;
      t.inputEl.addClass("cs-import-urls");
    });
    new import_obsidian17.Setting(el).setName("Default layout").setDesc("Compact: each section in one or two lines. A block can override this with the layout field.").addDropdown(
      (d) => d.addOption("full", "Full").addOption("compact", "Compact").setValue(sh.layout).onChange(async (v) => {
        sh.layout = v;
        await save();
      })
    );
    new import_obsidian17.Setting(el).setName("Hide sheet state in note properties").setDesc("HP, spell slots, coins and other changes made on the sheet are stored in the note frontmatter (key cs). This option hides them in the Properties panel \u2014 the data stays in the note and is visible in source mode and Dataview.").addToggle(
      (t) => t.setValue(sh.hideState).onChange(async (v) => {
        sh.hideState = v;
        await this.plugin.saveSettings();
        this.plugin.updateStateVisibility();
      })
    );
    new import_obsidian17.Setting(el).setName("Roll dice on click").setDesc('Off = a "paper" sheet: values only, edited like with a pencil (HP, slots, checkboxes). On: clicking an ability, skill or attack rolls a d20, a "Cast" button next to spells, damage dice.').addToggle(
      (t) => t.setValue(sh.rolls).onChange(async (v) => {
        sh.rolls = v;
        await save();
        this.display();
      })
    );
  }
};

// src/store.ts
var import_obsidian18 = require("obsidian");

// node_modules/yaml/browser/dist/nodes/identity.js
var ALIAS = Symbol.for("yaml.alias");
var DOC = Symbol.for("yaml.document");
var MAP = Symbol.for("yaml.map");
var PAIR = Symbol.for("yaml.pair");
var SCALAR = Symbol.for("yaml.scalar");
var SEQ = Symbol.for("yaml.seq");
var NODE_TYPE = Symbol.for("yaml.node.type");
var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case MAP:
      case SEQ:
        return true;
    }
  return false;
}
function isNode(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case ALIAS:
      case MAP:
      case SCALAR:
      case SEQ:
        return true;
    }
  return false;
}
var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;

// node_modules/yaml/browser/dist/visit.js
var BREAK = Symbol("break visit");
var SKIP2 = Symbol("skip children");
var REMOVE = Symbol("remove node");
function visit(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    visit_(null, node, visitor_, Object.freeze([]));
}
visit.BREAK = BREAK;
visit.SKIP = SKIP2;
visit.REMOVE = REMOVE;
function visit_(key, node, visitor, path) {
  const ctrl = callVisitor(key, node, visitor, path);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path, ctrl);
    return visit_(key, ctrl, visitor, path);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path = Object.freeze(path.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = visit_(i, node.items[i], visitor, path);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path = Object.freeze(path.concat(node));
      const ck = visit_("key", node.key, visitor, path);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = visit_("value", node.value, visitor, path);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
async function visitAsync(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    await visitAsync_(null, node, visitor_, Object.freeze([]));
}
visitAsync.BREAK = BREAK;
visitAsync.SKIP = SKIP2;
visitAsync.REMOVE = REMOVE;
async function visitAsync_(key, node, visitor, path) {
  const ctrl = await callVisitor(key, node, visitor, path);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path, ctrl);
    return visitAsync_(key, ctrl, visitor, path);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path = Object.freeze(path.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = await visitAsync_(i, node.items[i], visitor, path);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path = Object.freeze(path.concat(node));
      const ck = await visitAsync_("key", node.key, visitor, path);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = await visitAsync_("value", node.value, visitor, path);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
function initVisitor(visitor) {
  if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
    return Object.assign({
      Alias: visitor.Node,
      Map: visitor.Node,
      Scalar: visitor.Node,
      Seq: visitor.Node
    }, visitor.Value && {
      Map: visitor.Value,
      Scalar: visitor.Value,
      Seq: visitor.Value
    }, visitor.Collection && {
      Map: visitor.Collection,
      Seq: visitor.Collection
    }, visitor);
  }
  return visitor;
}
function callVisitor(key, node, visitor, path) {
  var _a2, _b2, _c, _d, _e;
  if (typeof visitor === "function")
    return visitor(key, node, path);
  if (isMap(node))
    return (_a2 = visitor.Map) == null ? void 0 : _a2.call(visitor, key, node, path);
  if (isSeq(node))
    return (_b2 = visitor.Seq) == null ? void 0 : _b2.call(visitor, key, node, path);
  if (isPair(node))
    return (_c = visitor.Pair) == null ? void 0 : _c.call(visitor, key, node, path);
  if (isScalar(node))
    return (_d = visitor.Scalar) == null ? void 0 : _d.call(visitor, key, node, path);
  if (isAlias(node))
    return (_e = visitor.Alias) == null ? void 0 : _e.call(visitor, key, node, path);
  return void 0;
}
function replaceNode(key, path, node) {
  const parent = path[path.length - 1];
  if (isCollection(parent)) {
    parent.items[key] = node;
  } else if (isPair(parent)) {
    if (key === "key")
      parent.key = node;
    else
      parent.value = node;
  } else if (isDocument(parent)) {
    parent.contents = node;
  } else {
    const pt = isAlias(parent) ? "alias" : "scalar";
    throw new Error(`Cannot replace node with ${pt} parent`);
  }
}

// node_modules/yaml/browser/dist/doc/directives.js
var escapeChars = {
  "!": "%21",
  ",": "%2C",
  "[": "%5B",
  "]": "%5D",
  "{": "%7B",
  "}": "%7D"
};
var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class _Directives {
  constructor(yaml, tags) {
    this.docStart = null;
    this.docEnd = false;
    this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
    this.tags = Object.assign({}, _Directives.defaultTags, tags);
  }
  clone() {
    const copy = new _Directives(this.yaml, this.tags);
    copy.docStart = this.docStart;
    return copy;
  }
  /**
   * During parsing, get a Directives instance for the current document and
   * update the stream state according to the current version's spec.
   */
  atDocument() {
    const res = new _Directives(this.yaml, this.tags);
    switch (this.yaml.version) {
      case "1.1":
        this.atNextDocument = true;
        break;
      case "1.2":
        this.atNextDocument = false;
        this.yaml = {
          explicit: _Directives.defaultYaml.explicit,
          version: "1.2"
        };
        this.tags = Object.assign({}, _Directives.defaultTags);
        break;
    }
    return res;
  }
  /**
   * @param onError - May be called even if the action was successful
   * @returns `true` on success
   */
  add(line2, onError) {
    if (this.atNextDocument) {
      this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
      this.tags = Object.assign({}, _Directives.defaultTags);
      this.atNextDocument = false;
    }
    const parts = line2.trim().split(/[ \t]+/);
    const name = parts.shift();
    switch (name) {
      case "%TAG": {
        if (parts.length !== 2) {
          onError(0, "%TAG directive should contain exactly two parts");
          if (parts.length < 2)
            return false;
        }
        const [handle, prefix] = parts;
        this.tags[handle] = prefix;
        return true;
      }
      case "%YAML": {
        this.yaml.explicit = true;
        if (parts.length !== 1) {
          onError(0, "%YAML directive should contain exactly one part");
          return false;
        }
        const [version] = parts;
        if (version === "1.1" || version === "1.2") {
          this.yaml.version = version;
          return true;
        } else {
          const isValid = /^\d+\.\d+$/.test(version);
          onError(6, `Unsupported YAML version ${version}`, isValid);
          return false;
        }
      }
      default:
        onError(0, `Unknown directive ${name}`, true);
        return false;
    }
  }
  /**
   * Resolves a tag, matching handles to those defined in %TAG directives.
   *
   * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
   *   `'!local'` tag, or `null` if unresolvable.
   */
  tagName(source, onError) {
    if (source === "!")
      return "!";
    if (source[0] !== "!") {
      onError(`Not a valid tag: ${source}`);
      return null;
    }
    if (source[1] === "<") {
      const verbatim = source.slice(2, -1);
      if (verbatim === "!" || verbatim === "!!") {
        onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
        return null;
      }
      if (source[source.length - 1] !== ">")
        onError("Verbatim tags must end with a >");
      return verbatim;
    }
    const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
    if (!suffix)
      onError(`The ${source} tag has no suffix`);
    const prefix = this.tags[handle];
    if (prefix) {
      try {
        return prefix + decodeURIComponent(suffix);
      } catch (error) {
        onError(String(error));
        return null;
      }
    }
    if (handle === "!")
      return source;
    onError(`Could not resolve tag: ${source}`);
    return null;
  }
  /**
   * Given a fully resolved tag, returns its printable string form,
   * taking into account current tag prefixes and defaults.
   */
  tagString(tag) {
    for (const [handle, prefix] of Object.entries(this.tags)) {
      if (tag.startsWith(prefix))
        return handle + escapeTagName(tag.substring(prefix.length));
    }
    return tag[0] === "!" ? tag : `!<${tag}>`;
  }
  toString(doc) {
    const lines2 = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
    const tagEntries = Object.entries(this.tags);
    let tagNames;
    if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
      const tags = {};
      visit(doc.contents, (_key, node) => {
        if (isNode(node) && node.tag)
          tags[node.tag] = true;
      });
      tagNames = Object.keys(tags);
    } else
      tagNames = [];
    for (const [handle, prefix] of tagEntries) {
      if (handle === "!!" && prefix === "tag:yaml.org,2002:")
        continue;
      if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
        lines2.push(`%TAG ${handle} ${prefix}`);
    }
    return lines2.join("\n");
  }
};
Directives.defaultYaml = { explicit: false, version: "1.2" };
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };

// node_modules/yaml/browser/dist/doc/anchors.js
function anchorIsValid(anchor) {
  if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
    const sa = JSON.stringify(anchor);
    const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
    throw new Error(msg);
  }
  return true;
}
function anchorNames(root) {
  const anchors = /* @__PURE__ */ new Set();
  visit(root, {
    Value(_key, node) {
      if (node.anchor)
        anchors.add(node.anchor);
    }
  });
  return anchors;
}
function findNewAnchor(prefix, exclude) {
  for (let i = 1; true; ++i) {
    const name = `${prefix}${i}`;
    if (!exclude.has(name))
      return name;
  }
}
function createNodeAnchors(doc, prefix) {
  const aliasObjects = [];
  const sourceObjects = /* @__PURE__ */ new Map();
  let prevAnchors = null;
  return {
    onAnchor: (source) => {
      aliasObjects.push(source);
      if (!prevAnchors)
        prevAnchors = anchorNames(doc);
      const anchor = findNewAnchor(prefix, prevAnchors);
      prevAnchors.add(anchor);
      return anchor;
    },
    /**
     * With circular references, the source node is only resolved after all
     * of its child nodes are. This is why anchors are set only after all of
     * the nodes have been created.
     */
    setAnchors: () => {
      for (const source of aliasObjects) {
        const ref = sourceObjects.get(source);
        if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) {
          ref.node.anchor = ref.anchor;
        } else {
          const error = new Error("Failed to resolve repeated object (this should not happen)");
          error.source = source;
          throw error;
        }
      }
    },
    sourceObjects
  };
}

// node_modules/yaml/browser/dist/doc/applyReviver.js
function applyReviver(reviver, obj, key, val) {
  if (val && typeof val === "object") {
    if (Array.isArray(val)) {
      for (let i = 0, len = val.length; i < len; ++i) {
        const v0 = val[i];
        const v1 = applyReviver(reviver, val, String(i), v0);
        if (v1 === void 0)
          delete val[i];
        else if (v1 !== v0)
          val[i] = v1;
      }
    } else if (val instanceof Map) {
      for (const k of Array.from(val.keys())) {
        const v0 = val.get(k);
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          val.delete(k);
        else if (v1 !== v0)
          val.set(k, v1);
      }
    } else if (val instanceof Set) {
      for (const v0 of Array.from(val)) {
        const v1 = applyReviver(reviver, val, v0, v0);
        if (v1 === void 0)
          val.delete(v0);
        else if (v1 !== v0) {
          val.delete(v0);
          val.add(v1);
        }
      }
    } else {
      for (const [k, v0] of Object.entries(val)) {
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          delete val[k];
        else if (v1 !== v0)
          val[k] = v1;
      }
    }
  }
  return reviver.call(obj, key, val);
}

// node_modules/yaml/browser/dist/nodes/toJS.js
function toJS(value, arg, ctx) {
  if (Array.isArray(value))
    return value.map((v, i) => toJS(v, String(i), ctx));
  if (value && typeof value.toJSON === "function") {
    if (!ctx || !hasAnchor(value))
      return value.toJSON(arg, ctx);
    const data = { aliasCount: 0, count: 1, res: void 0 };
    ctx.anchors.set(value, data);
    ctx.onCreate = (res2) => {
      data.res = res2;
      delete ctx.onCreate;
    };
    const res = value.toJSON(arg, ctx);
    if (ctx.onCreate)
      ctx.onCreate(res);
    return res;
  }
  if (typeof value === "bigint" && !(ctx == null ? void 0 : ctx.keep))
    return Number(value);
  return value;
}

// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
  constructor(type) {
    Object.defineProperty(this, NODE_TYPE, { value: type });
  }
  /** Create a copy of this node.  */
  clone() {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** A plain JavaScript representation of this node. */
  toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    if (!isDocument(doc))
      throw new TypeError("A document argument is required");
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc,
      keep: true,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this, "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
};

// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
  constructor(source) {
    super(ALIAS);
    this.source = source;
    Object.defineProperty(this, "tag", {
      set() {
        throw new Error("Alias nodes cannot have tags");
      }
    });
  }
  /**
   * Resolve the value of this alias within `doc`, finding the last
   * instance of the `source` anchor before this node.
   */
  resolve(doc) {
    let found = void 0;
    visit(doc, {
      Node: (_key, node) => {
        if (node === this)
          return visit.BREAK;
        if (node.anchor === this.source)
          found = node;
      }
    });
    return found;
  }
  toJSON(_arg, ctx) {
    if (!ctx)
      return { source: this.source };
    const { anchors, doc, maxAliasCount } = ctx;
    const source = this.resolve(doc);
    if (!source) {
      const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
      throw new ReferenceError(msg);
    }
    let data = anchors.get(source);
    if (!data) {
      toJS(source, null, ctx);
      data = anchors.get(source);
    }
    if (!data || data.res === void 0) {
      const msg = "This should not happen: Alias anchor was not resolved?";
      throw new ReferenceError(msg);
    }
    if (maxAliasCount >= 0) {
      data.count += 1;
      if (data.aliasCount === 0)
        data.aliasCount = getAliasCount(doc, source, anchors);
      if (data.count * data.aliasCount > maxAliasCount) {
        const msg = "Excessive alias count indicates a resource exhaustion attack";
        throw new ReferenceError(msg);
      }
    }
    return data.res;
  }
  toString(ctx, _onComment, _onChompKeep) {
    const src = `*${this.source}`;
    if (ctx) {
      anchorIsValid(this.source);
      if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new Error(msg);
      }
      if (ctx.implicitKey)
        return `${src} `;
    }
    return src;
  }
};
function getAliasCount(doc, node, anchors) {
  if (isAlias(node)) {
    const source = node.resolve(doc);
    const anchor = anchors && source && anchors.get(source);
    return anchor ? anchor.count * anchor.aliasCount : 0;
  } else if (isCollection(node)) {
    let count = 0;
    for (const item of node.items) {
      const c = getAliasCount(doc, item, anchors);
      if (c > count)
        count = c;
    }
    return count;
  } else if (isPair(node)) {
    const kc = getAliasCount(doc, node.key, anchors);
    const vc = getAliasCount(doc, node.value, anchors);
    return Math.max(kc, vc);
  }
  return 1;
}

// node_modules/yaml/browser/dist/nodes/Scalar.js
var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
  constructor(value) {
    super(SCALAR);
    this.value = value;
  }
  toJSON(arg, ctx) {
    return (ctx == null ? void 0 : ctx.keep) ? this.value : toJS(this.value, arg, ctx);
  }
  toString() {
    return String(this.value);
  }
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";

// node_modules/yaml/browser/dist/doc/createNode.js
var defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
  var _a2;
  if (tagName) {
    const match = tags.filter((t) => t.tag === tagName);
    const tagObj = (_a2 = match.find((t) => !t.format)) != null ? _a2 : match[0];
    if (!tagObj)
      throw new Error(`Tag ${tagName} not found`);
    return tagObj;
  }
  return tags.find((t) => {
    var _a3;
    return ((_a3 = t.identify) == null ? void 0 : _a3.call(t, value)) && !t.format;
  });
}
function createNode(value, tagName, ctx) {
  var _a2, _b2, _c;
  if (isDocument(value))
    value = value.contents;
  if (isNode(value))
    return value;
  if (isPair(value)) {
    const map2 = (_b2 = (_a2 = ctx.schema[MAP]).createNode) == null ? void 0 : _b2.call(_a2, ctx.schema, null, ctx);
    map2.items.push(value);
    return map2;
  }
  if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
    value = value.valueOf();
  }
  const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema4, sourceObjects } = ctx;
  let ref = void 0;
  if (aliasDuplicateObjects && value && typeof value === "object") {
    ref = sourceObjects.get(value);
    if (ref) {
      if (!ref.anchor)
        ref.anchor = onAnchor(value);
      return new Alias(ref.anchor);
    } else {
      ref = { anchor: null, node: null };
      sourceObjects.set(value, ref);
    }
  }
  if (tagName == null ? void 0 : tagName.startsWith("!!"))
    tagName = defaultTagPrefix + tagName.slice(2);
  let tagObj = findTagObject(value, tagName, schema4.tags);
  if (!tagObj) {
    if (value && typeof value.toJSON === "function") {
      value = value.toJSON();
    }
    if (!value || typeof value !== "object") {
      const node2 = new Scalar(value);
      if (ref)
        ref.node = node2;
      return node2;
    }
    tagObj = value instanceof Map ? schema4[MAP] : Symbol.iterator in Object(value) ? schema4[SEQ] : schema4[MAP];
  }
  if (onTagObj) {
    onTagObj(tagObj);
    delete ctx.onTagObj;
  }
  const node = (tagObj == null ? void 0 : tagObj.createNode) ? tagObj.createNode(ctx.schema, value, ctx) : typeof ((_c = tagObj == null ? void 0 : tagObj.nodeClass) == null ? void 0 : _c.from) === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
  if (tagName)
    node.tag = tagName;
  else if (!tagObj.default)
    node.tag = tagObj.tag;
  if (ref)
    ref.node = node;
  return node;
}

// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema4, path, value) {
  let v = value;
  for (let i = path.length - 1; i >= 0; --i) {
    const k = path[i];
    if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
      const a = [];
      a[k] = v;
      v = a;
    } else {
      v = /* @__PURE__ */ new Map([[k, v]]);
    }
  }
  return createNode(v, void 0, {
    aliasDuplicateObjects: false,
    keepUndefined: false,
    onAnchor: () => {
      throw new Error("This should not happen, please report a bug.");
    },
    schema: schema4,
    sourceObjects: /* @__PURE__ */ new Map()
  });
}
var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
  constructor(type, schema4) {
    super(type);
    Object.defineProperty(this, "schema", {
      value: schema4,
      configurable: true,
      enumerable: false,
      writable: true
    });
  }
  /**
   * Create a copy of this collection.
   *
   * @param schema - If defined, overwrites the original's schema
   */
  clone(schema4) {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (schema4)
      copy.schema = schema4;
    copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema4) : it);
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /**
   * Adds a value to the collection. For `!!map` and `!!omap` the value must
   * be a Pair instance or a `{ key, value }` object, which may not have a key
   * that already exists in the map.
   */
  addIn(path, value) {
    if (isEmptyPath(path))
      this.add(value);
    else {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (isCollection(node))
        node.addIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
  /**
   * Removes a value from the collection.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path) {
    const [key, ...rest] = path;
    if (rest.length === 0)
      return this.delete(key);
    const node = this.get(key, true);
    if (isCollection(node))
      return node.deleteIn(rest);
    else
      throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path, keepScalar) {
    const [key, ...rest] = path;
    const node = this.get(key, true);
    if (rest.length === 0)
      return !keepScalar && isScalar(node) ? node.value : node;
    else
      return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
  }
  hasAllNullValues(allowScalar) {
    return this.items.every((node) => {
      if (!isPair(node))
        return false;
      const n = node.value;
      return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
    });
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   */
  hasIn(path) {
    const [key, ...rest] = path;
    if (rest.length === 0)
      return this.has(key);
    const node = this.get(key, true);
    return isCollection(node) ? node.hasIn(rest) : false;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path, value) {
    const [key, ...rest] = path;
    if (rest.length === 0) {
      this.set(key, value);
    } else {
      const node = this.get(key, true);
      if (isCollection(node))
        node.setIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyComment.js
var stringifyComment = (str2) => str2.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
  if (/^\n+$/.test(comment))
    return comment.substring(1);
  return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
var lineComment = (str2, indent, comment) => str2.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str2.endsWith(" ") ? "" : " ") + comment;

// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
var FOLD_FLOW = "flow";
var FOLD_BLOCK = "block";
var FOLD_QUOTED = "quoted";
function foldFlowLines(text2, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
  if (!lineWidth || lineWidth < 0)
    return text2;
  if (lineWidth < minContentWidth)
    minContentWidth = 0;
  const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
  if (text2.length <= endStep)
    return text2;
  const folds = [];
  const escapedFolds = {};
  let end = lineWidth - indent.length;
  if (typeof indentAtStart === "number") {
    if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
      folds.push(0);
    else
      end = lineWidth - indentAtStart;
  }
  let split = void 0;
  let prev = void 0;
  let overflow = false;
  let i = -1;
  let escStart = -1;
  let escEnd = -1;
  if (mode === FOLD_BLOCK) {
    i = consumeMoreIndentedLines(text2, i, indent.length);
    if (i !== -1)
      end = i + endStep;
  }
  for (let ch; ch = text2[i += 1]; ) {
    if (mode === FOLD_QUOTED && ch === "\\") {
      escStart = i;
      switch (text2[i + 1]) {
        case "x":
          i += 3;
          break;
        case "u":
          i += 5;
          break;
        case "U":
          i += 9;
          break;
        default:
          i += 1;
      }
      escEnd = i;
    }
    if (ch === "\n") {
      if (mode === FOLD_BLOCK)
        i = consumeMoreIndentedLines(text2, i, indent.length);
      end = i + indent.length + endStep;
      split = void 0;
    } else {
      if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
        const next = text2[i + 1];
        if (next && next !== " " && next !== "\n" && next !== "	")
          split = i;
      }
      if (i >= end) {
        if (split) {
          folds.push(split);
          end = split + endStep;
          split = void 0;
        } else if (mode === FOLD_QUOTED) {
          while (prev === " " || prev === "	") {
            prev = ch;
            ch = text2[i += 1];
            overflow = true;
          }
          const j = i > escEnd + 1 ? i - 2 : escStart - 1;
          if (escapedFolds[j])
            return text2;
          folds.push(j);
          escapedFolds[j] = true;
          end = j + endStep;
          split = void 0;
        } else {
          overflow = true;
        }
      }
    }
    prev = ch;
  }
  if (overflow && onOverflow)
    onOverflow();
  if (folds.length === 0)
    return text2;
  if (onFold)
    onFold();
  let res = text2.slice(0, folds[0]);
  for (let i2 = 0; i2 < folds.length; ++i2) {
    const fold = folds[i2];
    const end2 = folds[i2 + 1] || text2.length;
    if (fold === 0)
      res = `
${indent}${text2.slice(0, end2)}`;
    else {
      if (mode === FOLD_QUOTED && escapedFolds[fold])
        res += `${text2[fold]}\\`;
      res += `
${indent}${text2.slice(fold + 1, end2)}`;
    }
  }
  return res;
}
function consumeMoreIndentedLines(text2, i, indent) {
  let end = i;
  let start = i + 1;
  let ch = text2[start];
  while (ch === " " || ch === "	") {
    if (i < start + indent) {
      ch = text2[++i];
    } else {
      do {
        ch = text2[++i];
      } while (ch && ch !== "\n");
      end = i;
      start = i + 1;
      ch = text2[start];
    }
  }
  return end;
}

// node_modules/yaml/browser/dist/stringify/stringifyString.js
var getFoldOptions = (ctx, isBlock2) => ({
  indentAtStart: isBlock2 ? ctx.indent.length : ctx.indentAtStart,
  lineWidth: ctx.options.lineWidth,
  minContentWidth: ctx.options.minContentWidth
});
var containsDocumentMarker = (str2) => /^(%|---|\.\.\.)/m.test(str2);
function lineLengthOverLimit(str2, lineWidth, indentLength) {
  if (!lineWidth || lineWidth < 0)
    return false;
  const limit = lineWidth - indentLength;
  const strLen = str2.length;
  if (strLen <= limit)
    return false;
  for (let i = 0, start = 0; i < strLen; ++i) {
    if (str2[i] === "\n") {
      if (i - start > limit)
        return true;
      start = i + 1;
      if (strLen - start <= limit)
        return false;
    }
  }
  return true;
}
function doubleQuotedString(value, ctx) {
  const json = JSON.stringify(value);
  if (ctx.options.doubleQuotedAsJSON)
    return json;
  const { implicitKey } = ctx;
  const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  let str2 = "";
  let start = 0;
  for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
    if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
      str2 += json.slice(start, i) + "\\ ";
      i += 1;
      start = i;
      ch = "\\";
    }
    if (ch === "\\")
      switch (json[i + 1]) {
        case "u":
          {
            str2 += json.slice(start, i);
            const code2 = json.substr(i + 2, 4);
            switch (code2) {
              case "0000":
                str2 += "\\0";
                break;
              case "0007":
                str2 += "\\a";
                break;
              case "000b":
                str2 += "\\v";
                break;
              case "001b":
                str2 += "\\e";
                break;
              case "0085":
                str2 += "\\N";
                break;
              case "00a0":
                str2 += "\\_";
                break;
              case "2028":
                str2 += "\\L";
                break;
              case "2029":
                str2 += "\\P";
                break;
              default:
                if (code2.substr(0, 2) === "00")
                  str2 += "\\x" + code2.substr(2);
                else
                  str2 += json.substr(i, 6);
            }
            i += 5;
            start = i + 1;
          }
          break;
        case "n":
          if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
            i += 1;
          } else {
            str2 += json.slice(start, i) + "\n\n";
            while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
              str2 += "\n";
              i += 2;
            }
            str2 += indent;
            if (json[i + 2] === " ")
              str2 += "\\";
            i += 1;
            start = i + 1;
          }
          break;
        default:
          i += 1;
      }
  }
  str2 = start ? str2 + json.slice(start) : json;
  return implicitKey ? str2 : foldFlowLines(str2, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
  if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
    return doubleQuotedString(value, ctx);
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
  return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
  const { singleQuote } = ctx.options;
  let qs;
  if (singleQuote === false)
    qs = doubleQuotedString;
  else {
    const hasDouble = value.includes('"');
    const hasSingle = value.includes("'");
    if (hasDouble && !hasSingle)
      qs = singleQuotedString;
    else if (hasSingle && !hasDouble)
      qs = doubleQuotedString;
    else
      qs = singleQuote ? singleQuotedString : doubleQuotedString;
  }
  return qs(value, ctx);
}
var blockEndNewlines;
try {
  blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch (e) {
  blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
  const { blockQuote, commentString, lineWidth } = ctx.options;
  if (!blockQuote || /\n[\t ]+$/.test(value) || /^\s*$/.test(value)) {
    return quotedString(value, ctx);
  }
  const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
  const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
  if (!value)
    return literal ? "|\n" : ">\n";
  let chomp;
  let endStart;
  for (endStart = value.length; endStart > 0; --endStart) {
    const ch = value[endStart - 1];
    if (ch !== "\n" && ch !== "	" && ch !== " ")
      break;
  }
  let end = value.substring(endStart);
  const endNlPos = end.indexOf("\n");
  if (endNlPos === -1) {
    chomp = "-";
  } else if (value === end || endNlPos !== end.length - 1) {
    chomp = "+";
    if (onChompKeep)
      onChompKeep();
  } else {
    chomp = "";
  }
  if (end) {
    value = value.slice(0, -end.length);
    if (end[end.length - 1] === "\n")
      end = end.slice(0, -1);
    end = end.replace(blockEndNewlines, `$&${indent}`);
  }
  let startWithSpace = false;
  let startEnd;
  let startNlPos = -1;
  for (startEnd = 0; startEnd < value.length; ++startEnd) {
    const ch = value[startEnd];
    if (ch === " ")
      startWithSpace = true;
    else if (ch === "\n")
      startNlPos = startEnd;
    else
      break;
  }
  let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
  if (start) {
    value = value.substring(start.length);
    start = start.replace(/\n+/g, `$&${indent}`);
  }
  const indentSize = indent ? "2" : "1";
  let header3 = (startWithSpace ? indentSize : "") + chomp;
  if (comment) {
    header3 += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
    if (onComment)
      onComment();
  }
  if (!literal) {
    const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
    let literalFallback = false;
    const foldOptions = getFoldOptions(ctx, true);
    if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) {
      foldOptions.onOverflow = () => {
        literalFallback = true;
      };
    }
    const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
    if (!literalFallback)
      return `>${header3}
${indent}${body}`;
  }
  value = value.replace(/\n+/g, `$&${indent}`);
  return `|${header3}
${indent}${start}${value}${end}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
  const { type, value } = item;
  const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
  if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
    return quotedString(value, ctx);
  }
  if (!value || /^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
    return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
  }
  if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) {
    return blockString(item, ctx, onComment, onChompKeep);
  }
  if (containsDocumentMarker(value)) {
    if (indent === "") {
      ctx.forceBlockIndent = true;
      return blockString(item, ctx, onComment, onChompKeep);
    } else if (implicitKey && indent === indentStep) {
      return quotedString(value, ctx);
    }
  }
  const str2 = value.replace(/\n+/g, `$&
${indent}`);
  if (actualString) {
    const test = (tag) => {
      var _a2;
      return tag.default && tag.tag !== "tag:yaml.org,2002:str" && ((_a2 = tag.test) == null ? void 0 : _a2.test(str2));
    };
    const { compat, tags } = ctx.doc.schema;
    if (tags.some(test) || (compat == null ? void 0 : compat.some(test)))
      return quotedString(value, ctx);
  }
  return implicitKey ? str2 : foldFlowLines(str2, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
  const { implicitKey, inFlow } = ctx;
  const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
  let { type } = item;
  if (type !== Scalar.QUOTE_DOUBLE) {
    if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
      type = Scalar.QUOTE_DOUBLE;
  }
  const _stringify = (_type) => {
    switch (_type) {
      case Scalar.BLOCK_FOLDED:
      case Scalar.BLOCK_LITERAL:
        return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
      case Scalar.QUOTE_DOUBLE:
        return doubleQuotedString(ss.value, ctx);
      case Scalar.QUOTE_SINGLE:
        return singleQuotedString(ss.value, ctx);
      case Scalar.PLAIN:
        return plainString(ss, ctx, onComment, onChompKeep);
      default:
        return null;
    }
  };
  let res = _stringify(type);
  if (res === null) {
    const { defaultKeyType, defaultStringType } = ctx.options;
    const t = implicitKey && defaultKeyType || defaultStringType;
    res = _stringify(t);
    if (res === null)
      throw new Error(`Unsupported default string type ${t}`);
  }
  return res;
}

// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
  const opt = Object.assign({
    blockQuote: true,
    commentString: stringifyComment,
    defaultKeyType: null,
    defaultStringType: "PLAIN",
    directives: null,
    doubleQuotedAsJSON: false,
    doubleQuotedMinMultiLineLength: 40,
    falseStr: "false",
    flowCollectionPadding: true,
    indentSeq: true,
    lineWidth: 80,
    minContentWidth: 20,
    nullStr: "null",
    simpleKeys: false,
    singleQuote: null,
    trueStr: "true",
    verifyAliasOrder: true
  }, doc.schema.toStringOptions, options);
  let inFlow;
  switch (opt.collectionStyle) {
    case "block":
      inFlow = false;
      break;
    case "flow":
      inFlow = true;
      break;
    default:
      inFlow = null;
  }
  return {
    anchors: /* @__PURE__ */ new Set(),
    doc,
    flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
    indent: "",
    indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
    inFlow,
    options: opt
  };
}
function getTagObject(tags, item) {
  var _a2, _b2, _c, _d;
  if (item.tag) {
    const match = tags.filter((t) => t.tag === item.tag);
    if (match.length > 0)
      return (_a2 = match.find((t) => t.format === item.format)) != null ? _a2 : match[0];
  }
  let tagObj = void 0;
  let obj;
  if (isScalar(item)) {
    obj = item.value;
    let match = tags.filter((t) => {
      var _a3;
      return (_a3 = t.identify) == null ? void 0 : _a3.call(t, obj);
    });
    if (match.length > 1) {
      const testMatch = match.filter((t) => t.test);
      if (testMatch.length > 0)
        match = testMatch;
    }
    tagObj = (_b2 = match.find((t) => t.format === item.format)) != null ? _b2 : match.find((t) => !t.format);
  } else {
    obj = item;
    tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
  }
  if (!tagObj) {
    const name = (_d = (_c = obj == null ? void 0 : obj.constructor) == null ? void 0 : _c.name) != null ? _d : typeof obj;
    throw new Error(`Tag not resolved for ${name} value`);
  }
  return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
  if (!doc.directives)
    return "";
  const props = [];
  const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
  if (anchor && anchorIsValid(anchor)) {
    anchors.add(anchor);
    props.push(`&${anchor}`);
  }
  const tag = node.tag ? node.tag : tagObj.default ? null : tagObj.tag;
  if (tag)
    props.push(doc.directives.tagString(tag));
  return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
  var _a2, _b2;
  if (isPair(item))
    return item.toString(ctx, onComment, onChompKeep);
  if (isAlias(item)) {
    if (ctx.doc.directives)
      return item.toString(ctx);
    if ((_a2 = ctx.resolvedAliases) == null ? void 0 : _a2.has(item)) {
      throw new TypeError(`Cannot stringify circular structure without alias nodes`);
    } else {
      if (ctx.resolvedAliases)
        ctx.resolvedAliases.add(item);
      else
        ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
      item = item.resolve(ctx.doc);
    }
  }
  let tagObj = void 0;
  const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
  if (!tagObj)
    tagObj = getTagObject(ctx.doc.schema.tags, node);
  const props = stringifyProps(node, tagObj, ctx);
  if (props.length > 0)
    ctx.indentAtStart = ((_b2 = ctx.indentAtStart) != null ? _b2 : 0) + props.length + 1;
  const str2 = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
  if (!props)
    return str2;
  return isScalar(node) || str2[0] === "{" || str2[0] === "[" ? `${props} ${str2}` : `${props}
${ctx.indent}${str2}`;
}

// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
  var _a2, _b2;
  const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
  let keyComment = isNode(key) && key.comment || null;
  if (simpleKeys) {
    if (keyComment) {
      throw new Error("With simple keys, key nodes cannot have comments");
    }
    if (isCollection(key) || !isNode(key) && typeof key === "object") {
      const msg = "With simple keys, collection cannot be used as a key value";
      throw new Error(msg);
    }
  }
  let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
  ctx = Object.assign({}, ctx, {
    allNullValues: false,
    implicitKey: !explicitKey && (simpleKeys || !allNullValues),
    indent: indent + indentStep
  });
  let keyCommentDone = false;
  let chompKeep = false;
  let str2 = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
  if (!explicitKey && !ctx.inFlow && str2.length > 1024) {
    if (simpleKeys)
      throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
    explicitKey = true;
  }
  if (ctx.inFlow) {
    if (allNullValues || value == null) {
      if (keyCommentDone && onComment)
        onComment();
      return str2 === "" ? "?" : explicitKey ? `? ${str2}` : str2;
    }
  } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
    str2 = `? ${str2}`;
    if (keyComment && !keyCommentDone) {
      str2 += lineComment(str2, ctx.indent, commentString(keyComment));
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str2;
  }
  if (keyCommentDone)
    keyComment = null;
  if (explicitKey) {
    if (keyComment)
      str2 += lineComment(str2, ctx.indent, commentString(keyComment));
    str2 = `? ${str2}
${indent}:`;
  } else {
    str2 = `${str2}:`;
    if (keyComment)
      str2 += lineComment(str2, ctx.indent, commentString(keyComment));
  }
  let vsb, vcb, valueComment;
  if (isNode(value)) {
    vsb = !!value.spaceBefore;
    vcb = value.commentBefore;
    valueComment = value.comment;
  } else {
    vsb = false;
    vcb = null;
    valueComment = null;
    if (value && typeof value === "object")
      value = doc.createNode(value);
  }
  ctx.implicitKey = false;
  if (!explicitKey && !keyComment && isScalar(value))
    ctx.indentAtStart = str2.length + 1;
  chompKeep = false;
  if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) {
    ctx.indent = ctx.indent.substring(2);
  }
  let valueCommentDone = false;
  const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
  let ws = " ";
  if (keyComment || vsb || vcb) {
    ws = vsb ? "\n" : "";
    if (vcb) {
      const cs = commentString(vcb);
      ws += `
${indentComment(cs, ctx.indent)}`;
    }
    if (valueStr === "" && !ctx.inFlow) {
      if (ws === "\n")
        ws = "\n\n";
    } else {
      ws += `
${ctx.indent}`;
    }
  } else if (!explicitKey && isCollection(value)) {
    const vs0 = valueStr[0];
    const nl0 = valueStr.indexOf("\n");
    const hasNewline = nl0 !== -1;
    const flow = (_b2 = (_a2 = ctx.inFlow) != null ? _a2 : value.flow) != null ? _b2 : value.items.length === 0;
    if (hasNewline || !flow) {
      let hasPropsLine = false;
      if (hasNewline && (vs0 === "&" || vs0 === "!")) {
        let sp0 = valueStr.indexOf(" ");
        if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
          sp0 = valueStr.indexOf(" ", sp0 + 1);
        }
        if (sp0 === -1 || nl0 < sp0)
          hasPropsLine = true;
      }
      if (!hasPropsLine)
        ws = `
${ctx.indent}`;
    }
  } else if (valueStr === "" || valueStr[0] === "\n") {
    ws = "";
  }
  str2 += ws + valueStr;
  if (ctx.inFlow) {
    if (valueCommentDone && onComment)
      onComment();
  } else if (valueComment && !valueCommentDone) {
    str2 += lineComment(str2, ctx.indent, commentString(valueComment));
  } else if (chompKeep && onChompKeep) {
    onChompKeep();
  }
  return str2;
}

// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
  if (logLevel === "debug" || logLevel === "warn") {
    if (typeof process !== "undefined" && process.emitWarning)
      process.emitWarning(warning);
    else
      console.warn(warning);
  }
}

// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var MERGE_KEY = "<<";
var merge = {
  identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
  default: "key",
  tag: "tag:yaml.org,2002:merge",
  test: /^<<$/,
  resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), {
    addToJSMap: addMergeToJSMap
  }),
  stringify: () => MERGE_KEY
};
var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && (ctx == null ? void 0 : ctx.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default));
function addMergeToJSMap(ctx, map2, value) {
  value = ctx && isAlias(value) ? value.resolve(ctx.doc) : value;
  if (isSeq(value))
    for (const it of value.items)
      mergeValue(ctx, map2, it);
  else if (Array.isArray(value))
    for (const it of value)
      mergeValue(ctx, map2, it);
  else
    mergeValue(ctx, map2, value);
}
function mergeValue(ctx, map2, value) {
  const source = ctx && isAlias(value) ? value.resolve(ctx.doc) : value;
  if (!isMap(source))
    throw new Error("Merge sources must be maps or map aliases");
  const srcMap = source.toJSON(null, ctx, Map);
  for (const [key, value2] of srcMap) {
    if (map2 instanceof Map) {
      if (!map2.has(key))
        map2.set(key, value2);
    } else if (map2 instanceof Set) {
      map2.add(key);
    } else if (!Object.prototype.hasOwnProperty.call(map2, key)) {
      Object.defineProperty(map2, key, {
        value: value2,
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
  }
  return map2;
}

// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map2, { key, value }) {
  if (isNode(key) && key.addToJSMap)
    key.addToJSMap(ctx, map2, value);
  else if (isMergeKey(ctx, key))
    addMergeToJSMap(ctx, map2, value);
  else {
    const jsKey = toJS(key, "", ctx);
    if (map2 instanceof Map) {
      map2.set(jsKey, toJS(value, jsKey, ctx));
    } else if (map2 instanceof Set) {
      map2.add(jsKey);
    } else {
      const stringKey = stringifyKey(key, jsKey, ctx);
      const jsValue = toJS(value, stringKey, ctx);
      if (stringKey in map2)
        Object.defineProperty(map2, stringKey, {
          value: jsValue,
          writable: true,
          enumerable: true,
          configurable: true
        });
      else
        map2[stringKey] = jsValue;
    }
  }
  return map2;
}
function stringifyKey(key, jsKey, ctx) {
  if (jsKey === null)
    return "";
  if (typeof jsKey !== "object")
    return String(jsKey);
  if (isNode(key) && (ctx == null ? void 0 : ctx.doc)) {
    const strCtx = createStringifyContext(ctx.doc, {});
    strCtx.anchors = /* @__PURE__ */ new Set();
    for (const node of ctx.anchors.keys())
      strCtx.anchors.add(node.anchor);
    strCtx.inFlow = true;
    strCtx.inStringifyKey = true;
    const strKey = key.toString(strCtx);
    if (!ctx.mapKeyWarned) {
      let jsonStr = JSON.stringify(strKey);
      if (jsonStr.length > 40)
        jsonStr = jsonStr.substring(0, 36) + '..."';
      warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
      ctx.mapKeyWarned = true;
    }
    return strKey;
  }
  return JSON.stringify(jsKey);
}

// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
  const k = createNode(key, void 0, ctx);
  const v = createNode(value, void 0, ctx);
  return new Pair(k, v);
}
var Pair = class _Pair {
  constructor(key, value = null) {
    Object.defineProperty(this, NODE_TYPE, { value: PAIR });
    this.key = key;
    this.value = value;
  }
  clone(schema4) {
    let { key, value } = this;
    if (isNode(key))
      key = key.clone(schema4);
    if (isNode(value))
      value = value.clone(schema4);
    return new _Pair(key, value);
  }
  toJSON(_, ctx) {
    const pair = (ctx == null ? void 0 : ctx.mapAsMap) ? /* @__PURE__ */ new Map() : {};
    return addPairToJSMap(ctx, pair, this);
  }
  toString(ctx, onComment, onChompKeep) {
    return (ctx == null ? void 0 : ctx.doc) ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
  var _a2;
  const flow = (_a2 = ctx.inFlow) != null ? _a2 : collection.flow;
  const stringify4 = flow ? stringifyFlowCollection : stringifyBlockCollection;
  return stringify4(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
  const { indent, options: { commentString } } = ctx;
  const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
  let chompKeep = false;
  const lines2 = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment2 = null;
    if (isNode(item)) {
      if (!chompKeep && item.spaceBefore)
        lines2.push("");
      addCommentBefore(ctx, lines2, item.commentBefore, chompKeep);
      if (item.comment)
        comment2 = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (!chompKeep && ik.spaceBefore)
          lines2.push("");
        addCommentBefore(ctx, lines2, ik.commentBefore, chompKeep);
      }
    }
    chompKeep = false;
    let str3 = stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
    if (comment2)
      str3 += lineComment(str3, itemIndent, commentString(comment2));
    if (chompKeep && comment2)
      chompKeep = false;
    lines2.push(blockItemPrefix + str3);
  }
  let str2;
  if (lines2.length === 0) {
    str2 = flowChars.start + flowChars.end;
  } else {
    str2 = lines2[0];
    for (let i = 1; i < lines2.length; ++i) {
      const line2 = lines2[i];
      str2 += line2 ? `
${indent}${line2}` : "\n";
    }
  }
  if (comment) {
    str2 += "\n" + indentComment(commentString(comment), indent);
    if (onComment)
      onComment();
  } else if (chompKeep && onChompKeep)
    onChompKeep();
  return str2;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
  const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
  itemIndent += indentStep;
  const itemCtx = Object.assign({}, ctx, {
    indent: itemIndent,
    inFlow: true,
    type: null
  });
  let reqNewline = false;
  let linesAtValue = 0;
  const lines2 = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment = null;
    if (isNode(item)) {
      if (item.spaceBefore)
        lines2.push("");
      addCommentBefore(ctx, lines2, item.commentBefore, false);
      if (item.comment)
        comment = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (ik.spaceBefore)
          lines2.push("");
        addCommentBefore(ctx, lines2, ik.commentBefore, false);
        if (ik.comment)
          reqNewline = true;
      }
      const iv = isNode(item.value) ? item.value : null;
      if (iv) {
        if (iv.comment)
          comment = iv.comment;
        if (iv.commentBefore)
          reqNewline = true;
      } else if (item.value == null && (ik == null ? void 0 : ik.comment)) {
        comment = ik.comment;
      }
    }
    if (comment)
      reqNewline = true;
    let str2 = stringify(item, itemCtx, () => comment = null);
    if (i < items.length - 1)
      str2 += ",";
    if (comment)
      str2 += lineComment(str2, itemIndent, commentString(comment));
    if (!reqNewline && (lines2.length > linesAtValue || str2.includes("\n")))
      reqNewline = true;
    lines2.push(str2);
    linesAtValue = lines2.length;
  }
  const { start, end } = flowChars;
  if (lines2.length === 0) {
    return start + end;
  } else {
    if (!reqNewline) {
      const len = lines2.reduce((sum, line2) => sum + line2.length + 2, 2);
      reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
    }
    if (reqNewline) {
      let str2 = start;
      for (const line2 of lines2)
        str2 += line2 ? `
${indentStep}${indent}${line2}` : "\n";
      return `${str2}
${indent}${end}`;
    } else {
      return `${start}${fcPadding}${lines2.join(" ")}${fcPadding}${end}`;
    }
  }
}
function addCommentBefore({ indent, options: { commentString } }, lines2, comment, chompKeep) {
  if (comment && chompKeep)
    comment = comment.replace(/^\n+/, "");
  if (comment) {
    const ic = indentComment(commentString(comment), indent);
    lines2.push(ic.trimStart());
  }
}

// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
  const k = isScalar(key) ? key.value : key;
  for (const it of items) {
    if (isPair(it)) {
      if (it.key === key || it.key === k)
        return it;
      if (isScalar(it.key) && it.key.value === k)
        return it;
    }
  }
  return void 0;
}
var YAMLMap = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:map";
  }
  constructor(schema4) {
    super(MAP, schema4);
    this.items = [];
  }
  /**
   * A generic collection parsing method that can be extended
   * to other node classes that inherit from YAMLMap
   */
  static from(schema4, obj, ctx) {
    const { keepUndefined, replacer } = ctx;
    const map2 = new this(schema4);
    const add = (key, value) => {
      if (typeof replacer === "function")
        value = replacer.call(obj, key, value);
      else if (Array.isArray(replacer) && !replacer.includes(key))
        return;
      if (value !== void 0 || keepUndefined)
        map2.items.push(createPair(key, value, ctx));
    };
    if (obj instanceof Map) {
      for (const [key, value] of obj)
        add(key, value);
    } else if (obj && typeof obj === "object") {
      for (const key of Object.keys(obj))
        add(key, obj[key]);
    }
    if (typeof schema4.sortMapEntries === "function") {
      map2.items.sort(schema4.sortMapEntries);
    }
    return map2;
  }
  /**
   * Adds a value to the collection.
   *
   * @param overwrite - If not set `true`, using a key that is already in the
   *   collection will throw. Otherwise, overwrites the previous value.
   */
  add(pair, overwrite) {
    var _a2;
    let _pair;
    if (isPair(pair))
      _pair = pair;
    else if (!pair || typeof pair !== "object" || !("key" in pair)) {
      _pair = new Pair(pair, pair == null ? void 0 : pair.value);
    } else
      _pair = new Pair(pair.key, pair.value);
    const prev = findPair(this.items, _pair.key);
    const sortEntries = (_a2 = this.schema) == null ? void 0 : _a2.sortMapEntries;
    if (prev) {
      if (!overwrite)
        throw new Error(`Key ${_pair.key} already set`);
      if (isScalar(prev.value) && isScalarValue(_pair.value))
        prev.value.value = _pair.value;
      else
        prev.value = _pair.value;
    } else if (sortEntries) {
      const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
      if (i === -1)
        this.items.push(_pair);
      else
        this.items.splice(i, 0, _pair);
    } else {
      this.items.push(_pair);
    }
  }
  delete(key) {
    const it = findPair(this.items, key);
    if (!it)
      return false;
    const del = this.items.splice(this.items.indexOf(it), 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    var _a2;
    const it = findPair(this.items, key);
    const node = it == null ? void 0 : it.value;
    return (_a2 = !keepScalar && isScalar(node) ? node.value : node) != null ? _a2 : void 0;
  }
  has(key) {
    return !!findPair(this.items, key);
  }
  set(key, value) {
    this.add(new Pair(key, value), true);
  }
  /**
   * @param ctx - Conversion context, originally set in Document#toJS()
   * @param {Class} Type - If set, forces the returned collection type
   * @returns Instance of Type, Map, or Object
   */
  toJSON(_, ctx, Type) {
    const map2 = Type ? new Type() : (ctx == null ? void 0 : ctx.mapAsMap) ? /* @__PURE__ */ new Map() : {};
    if (ctx == null ? void 0 : ctx.onCreate)
      ctx.onCreate(map2);
    for (const item of this.items)
      addPairToJSMap(ctx, map2, item);
    return map2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    for (const item of this.items) {
      if (!isPair(item))
        throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
    }
    if (!ctx.allNullValues && this.hasAllNullValues(false))
      ctx = Object.assign({}, ctx, { allNullValues: true });
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "",
      flowChars: { start: "{", end: "}" },
      itemIndent: ctx.indent || "",
      onChompKeep,
      onComment
    });
  }
};

// node_modules/yaml/browser/dist/schema/common/map.js
var map = {
  collection: "map",
  default: true,
  nodeClass: YAMLMap,
  tag: "tag:yaml.org,2002:map",
  resolve(map2, onError) {
    if (!isMap(map2))
      onError("Expected a mapping for this tag");
    return map2;
  },
  createNode: (schema4, obj, ctx) => YAMLMap.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:seq";
  }
  constructor(schema4) {
    super(SEQ, schema4);
    this.items = [];
  }
  add(value) {
    this.items.push(value);
  }
  /**
   * Removes a value from the collection.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   *
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return false;
    const del = this.items.splice(idx, 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return void 0;
    const it = this.items[idx];
    return !keepScalar && isScalar(it) ? it.value : it;
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   */
  has(key) {
    const idx = asItemIndex(key);
    return typeof idx === "number" && idx < this.items.length;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   *
   * If `key` does not contain a representation of an integer, this will throw.
   * It may be wrapped in a `Scalar`.
   */
  set(key, value) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      throw new Error(`Expected a valid index, not ${key}.`);
    const prev = this.items[idx];
    if (isScalar(prev) && isScalarValue(value))
      prev.value = value;
    else
      this.items[idx] = value;
  }
  toJSON(_, ctx) {
    const seq2 = [];
    if (ctx == null ? void 0 : ctx.onCreate)
      ctx.onCreate(seq2);
    let i = 0;
    for (const item of this.items)
      seq2.push(toJS(item, String(i++), ctx));
    return seq2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "- ",
      flowChars: { start: "[", end: "]" },
      itemIndent: (ctx.indent || "") + "  ",
      onChompKeep,
      onComment
    });
  }
  static from(schema4, obj, ctx) {
    const { replacer } = ctx;
    const seq2 = new this(schema4);
    if (obj && Symbol.iterator in Object(obj)) {
      let i = 0;
      for (let it of obj) {
        if (typeof replacer === "function") {
          const key = obj instanceof Set ? it : String(i++);
          it = replacer.call(obj, key, it);
        }
        seq2.items.push(createNode(it, void 0, ctx));
      }
    }
    return seq2;
  }
};
function asItemIndex(key) {
  let idx = isScalar(key) ? key.value : key;
  if (idx && typeof idx === "string")
    idx = Number(idx);
  return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}

// node_modules/yaml/browser/dist/schema/common/seq.js
var seq = {
  collection: "seq",
  default: true,
  nodeClass: YAMLSeq,
  tag: "tag:yaml.org,2002:seq",
  resolve(seq2, onError) {
    if (!isSeq(seq2))
      onError("Expected a sequence for this tag");
    return seq2;
  },
  createNode: (schema4, obj, ctx) => YAMLSeq.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/schema/common/string.js
var string = {
  identify: (value) => typeof value === "string",
  default: true,
  tag: "tag:yaml.org,2002:str",
  resolve: (str2) => str2,
  stringify(item, ctx, onComment, onChompKeep) {
    ctx = Object.assign({ actualString: true }, ctx);
    return stringifyString(item, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/common/null.js
var nullTag = {
  identify: (value) => value == null,
  createNode: () => new Scalar(null),
  default: true,
  tag: "tag:yaml.org,2002:null",
  test: /^(?:~|[Nn]ull|NULL)?$/,
  resolve: () => new Scalar(null),
  stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
};

// node_modules/yaml/browser/dist/schema/core/bool.js
var boolTag = {
  identify: (value) => typeof value === "boolean",
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
  resolve: (str2) => new Scalar(str2[0] === "t" || str2[0] === "T"),
  stringify({ source, value }, ctx) {
    if (source && boolTag.test.test(source)) {
      const sv = source[0] === "t" || source[0] === "T";
      if (value === sv)
        return source;
    }
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format, minFractionDigits, tag, value }) {
  if (typeof value === "bigint")
    return String(value);
  const num2 = typeof value === "number" ? value : Number(value);
  if (!isFinite(num2))
    return isNaN(num2) ? ".nan" : num2 < 0 ? "-.inf" : ".inf";
  let n = JSON.stringify(value);
  if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^\d/.test(n)) {
    let i = n.indexOf(".");
    if (i < 0) {
      i = n.length;
      n += ".";
    }
    let d = minFractionDigits - (n.length - i - 1);
    while (d-- > 0)
      n += "0";
  }
  return n;
}

// node_modules/yaml/browser/dist/schema/core/float.js
var floatNaN = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
  resolve: (str2) => parseFloat(str2),
  stringify(node) {
    const num2 = Number(node.value);
    return isFinite(num2) ? num2.toExponential() : stringifyNumber(node);
  }
};
var float = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
  resolve(str2) {
    const node = new Scalar(parseFloat(str2));
    const dot = str2.indexOf(".");
    if (dot !== -1 && str2[str2.length - 1] === "0")
      node.minFractionDigits = str2.length - dot - 1;
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/core/int.js
var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
var intResolve = (str2, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2.substring(offset), radix);
function intStringify(node, radix, prefix) {
  const { value } = node;
  if (intIdentify(value) && value >= 0)
    return prefix + value.toString(radix);
  return stringifyNumber(node);
}
var intOct = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^0o[0-7]+$/,
  resolve: (str2, _onError, opt) => intResolve(str2, 2, 8, opt),
  stringify: (node) => intStringify(node, 8, "0o")
};
var int = {
  identify: intIdentify,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9]+$/,
  resolve: (str2, _onError, opt) => intResolve(str2, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^0x[0-9a-fA-F]+$/,
  resolve: (str2, _onError, opt) => intResolve(str2, 2, 16, opt),
  stringify: (node) => intStringify(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/core/schema.js
var schema = [
  map,
  seq,
  string,
  nullTag,
  boolTag,
  intOct,
  int,
  intHex,
  floatNaN,
  floatExp,
  float
];

// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify2(value) {
  return typeof value === "bigint" || Number.isInteger(value);
}
var stringifyJSON = ({ value }) => JSON.stringify(value);
var jsonScalars = [
  {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str2) => str2,
    stringify: stringifyJSON
  },
  {
    identify: (value) => value == null,
    createNode: () => new Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^null$/,
    resolve: () => null,
    stringify: stringifyJSON
  },
  {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^true$|^false$/,
    resolve: (str2) => str2 === "true",
    stringify: stringifyJSON
  },
  {
    identify: intIdentify2,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^-?(?:0|[1-9][0-9]*)$/,
    resolve: (str2, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str2) : parseInt(str2, 10),
    stringify: ({ value }) => intIdentify2(value) ? value.toString() : JSON.stringify(value)
  },
  {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
    resolve: (str2) => parseFloat(str2),
    stringify: stringifyJSON
  }
];
var jsonError = {
  default: true,
  tag: "",
  test: /^/,
  resolve(str2, onError) {
    onError(`Unresolved plain scalar ${JSON.stringify(str2)}`);
    return str2;
  }
};
var schema2 = [map, seq].concat(jsonScalars, jsonError);

// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
var binary = {
  identify: (value) => value instanceof Uint8Array,
  // Buffer inherits from Uint8Array
  default: false,
  tag: "tag:yaml.org,2002:binary",
  /**
   * Returns a Buffer in node and an Uint8Array in browsers
   *
   * To use the resulting buffer as an image, you'll want to do something like:
   *
   *   const blob = new Blob([buffer], { type: 'image/jpeg' })
   *   document.querySelector('#photo').src = URL.createObjectURL(blob)
   */
  resolve(src, onError) {
    if (typeof Buffer === "function") {
      return Buffer.from(src, "base64");
    } else if (typeof atob === "function") {
      const str2 = atob(src.replace(/[\n\r]/g, ""));
      const buffer = new Uint8Array(str2.length);
      for (let i = 0; i < str2.length; ++i)
        buffer[i] = str2.charCodeAt(i);
      return buffer;
    } else {
      onError("This environment does not support reading binary tags; either Buffer or atob is required");
      return src;
    }
  },
  stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
    const buf = value;
    let str2;
    if (typeof Buffer === "function") {
      str2 = buf instanceof Buffer ? buf.toString("base64") : Buffer.from(buf.buffer).toString("base64");
    } else if (typeof btoa === "function") {
      let s = "";
      for (let i = 0; i < buf.length; ++i)
        s += String.fromCharCode(buf[i]);
      str2 = btoa(s);
    } else {
      throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
    }
    if (!type)
      type = Scalar.BLOCK_LITERAL;
    if (type !== Scalar.QUOTE_DOUBLE) {
      const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
      const n = Math.ceil(str2.length / lineWidth);
      const lines2 = new Array(n);
      for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
        lines2[i] = str2.substr(o, lineWidth);
      }
      str2 = lines2.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
    }
    return stringifyString({ comment, type, value: str2 }, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq2, onError) {
  var _a2;
  if (isSeq(seq2)) {
    for (let i = 0; i < seq2.items.length; ++i) {
      let item = seq2.items[i];
      if (isPair(item))
        continue;
      else if (isMap(item)) {
        if (item.items.length > 1)
          onError("Each pair must have its own sequence indicator");
        const pair = item.items[0] || new Pair(new Scalar(null));
        if (item.commentBefore)
          pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
        if (item.comment) {
          const cn = (_a2 = pair.value) != null ? _a2 : pair.key;
          cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
        }
        item = pair;
      }
      seq2.items[i] = isPair(item) ? item : new Pair(item);
    }
  } else
    onError("Expected a sequence for this tag");
  return seq2;
}
function createPairs(schema4, iterable, ctx) {
  const { replacer } = ctx;
  const pairs2 = new YAMLSeq(schema4);
  pairs2.tag = "tag:yaml.org,2002:pairs";
  let i = 0;
  if (iterable && Symbol.iterator in Object(iterable))
    for (let it of iterable) {
      if (typeof replacer === "function")
        it = replacer.call(iterable, String(i++), it);
      let key, value;
      if (Array.isArray(it)) {
        if (it.length === 2) {
          key = it[0];
          value = it[1];
        } else
          throw new TypeError(`Expected [key, value] tuple: ${it}`);
      } else if (it && it instanceof Object) {
        const keys = Object.keys(it);
        if (keys.length === 1) {
          key = keys[0];
          value = it[key];
        } else {
          throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
        }
      } else {
        key = it;
      }
      pairs2.items.push(createPair(key, value, ctx));
    }
  return pairs2;
}
var pairs = {
  collection: "seq",
  default: false,
  tag: "tag:yaml.org,2002:pairs",
  resolve: resolvePairs,
  createNode: createPairs
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class _YAMLOMap extends YAMLSeq {
  constructor() {
    super();
    this.add = YAMLMap.prototype.add.bind(this);
    this.delete = YAMLMap.prototype.delete.bind(this);
    this.get = YAMLMap.prototype.get.bind(this);
    this.has = YAMLMap.prototype.has.bind(this);
    this.set = YAMLMap.prototype.set.bind(this);
    this.tag = _YAMLOMap.tag;
  }
  /**
   * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
   * but TypeScript won't allow widening the signature of a child method.
   */
  toJSON(_, ctx) {
    if (!ctx)
      return super.toJSON(_);
    const map2 = /* @__PURE__ */ new Map();
    if (ctx == null ? void 0 : ctx.onCreate)
      ctx.onCreate(map2);
    for (const pair of this.items) {
      let key, value;
      if (isPair(pair)) {
        key = toJS(pair.key, "", ctx);
        value = toJS(pair.value, key, ctx);
      } else {
        key = toJS(pair, "", ctx);
      }
      if (map2.has(key))
        throw new Error("Ordered maps must not include duplicate keys");
      map2.set(key, value);
    }
    return map2;
  }
  static from(schema4, iterable, ctx) {
    const pairs2 = createPairs(schema4, iterable, ctx);
    const omap2 = new this();
    omap2.items = pairs2.items;
    return omap2;
  }
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
var omap = {
  collection: "seq",
  identify: (value) => value instanceof Map,
  nodeClass: YAMLOMap,
  default: false,
  tag: "tag:yaml.org,2002:omap",
  resolve(seq2, onError) {
    const pairs2 = resolvePairs(seq2, onError);
    const seenKeys = [];
    for (const { key } of pairs2.items) {
      if (isScalar(key)) {
        if (seenKeys.includes(key.value)) {
          onError(`Ordered maps must not include duplicate keys: ${key.value}`);
        } else {
          seenKeys.push(key.value);
        }
      }
    }
    return Object.assign(new YAMLOMap(), pairs2);
  },
  createNode: (schema4, iterable, ctx) => YAMLOMap.from(schema4, iterable, ctx)
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source }, ctx) {
  const boolObj = value ? trueTag : falseTag;
  if (source && boolObj.test.test(source))
    return source;
  return value ? ctx.options.trueStr : ctx.options.falseStr;
}
var trueTag = {
  identify: (value) => value === true,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
  resolve: () => new Scalar(true),
  stringify: boolStringify
};
var falseTag = {
  identify: (value) => value === false,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
  resolve: () => new Scalar(false),
  stringify: boolStringify
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
var floatNaN2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str2) => str2.slice(-3).toLowerCase() === "nan" ? NaN : str2[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
  resolve: (str2) => parseFloat(str2.replace(/_/g, "")),
  stringify(node) {
    const num2 = Number(node.value);
    return isFinite(num2) ? num2.toExponential() : stringifyNumber(node);
  }
};
var float2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
  resolve(str2) {
    const node = new Scalar(parseFloat(str2.replace(/_/g, "")));
    const dot = str2.indexOf(".");
    if (dot !== -1) {
      const f = str2.substring(dot + 1).replace(/_/g, "");
      if (f[f.length - 1] === "0")
        node.minFractionDigits = f.length;
    }
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
var intIdentify3 = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve2(str2, offset, radix, { intAsBigInt }) {
  const sign = str2[0];
  if (sign === "-" || sign === "+")
    offset += 1;
  str2 = str2.substring(offset).replace(/_/g, "");
  if (intAsBigInt) {
    switch (radix) {
      case 2:
        str2 = `0b${str2}`;
        break;
      case 8:
        str2 = `0o${str2}`;
        break;
      case 16:
        str2 = `0x${str2}`;
        break;
    }
    const n2 = BigInt(str2);
    return sign === "-" ? BigInt(-1) * n2 : n2;
  }
  const n = parseInt(str2, radix);
  return sign === "-" ? -1 * n : n;
}
function intStringify2(node, radix, prefix) {
  const { value } = node;
  if (intIdentify3(value)) {
    const str2 = value.toString(radix);
    return value < 0 ? "-" + prefix + str2.substr(1) : prefix + str2;
  }
  return stringifyNumber(node);
}
var intBin = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "BIN",
  test: /^[-+]?0b[0-1_]+$/,
  resolve: (str2, _onError, opt) => intResolve2(str2, 2, 2, opt),
  stringify: (node) => intStringify2(node, 2, "0b")
};
var intOct2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^[-+]?0[0-7_]+$/,
  resolve: (str2, _onError, opt) => intResolve2(str2, 1, 8, opt),
  stringify: (node) => intStringify2(node, 8, "0")
};
var int2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9][0-9_]*$/,
  resolve: (str2, _onError, opt) => intResolve2(str2, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^[-+]?0x[0-9a-fA-F_]+$/,
  resolve: (str2, _onError, opt) => intResolve2(str2, 2, 16, opt),
  stringify: (node) => intStringify2(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class _YAMLSet extends YAMLMap {
  constructor(schema4) {
    super(schema4);
    this.tag = _YAMLSet.tag;
  }
  add(key) {
    let pair;
    if (isPair(key))
      pair = key;
    else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
      pair = new Pair(key.key, null);
    else
      pair = new Pair(key, null);
    const prev = findPair(this.items, pair.key);
    if (!prev)
      this.items.push(pair);
  }
  /**
   * If `keepPair` is `true`, returns the Pair matching `key`.
   * Otherwise, returns the value of that Pair's key.
   */
  get(key, keepPair) {
    const pair = findPair(this.items, key);
    return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
  }
  set(key, value) {
    if (typeof value !== "boolean")
      throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
    const prev = findPair(this.items, key);
    if (prev && !value) {
      this.items.splice(this.items.indexOf(prev), 1);
    } else if (!prev && value) {
      this.items.push(new Pair(key));
    }
  }
  toJSON(_, ctx) {
    return super.toJSON(_, ctx, Set);
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    if (this.hasAllNullValues(true))
      return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
    else
      throw new Error("Set items must all have null values");
  }
  static from(schema4, iterable, ctx) {
    const { replacer } = ctx;
    const set2 = new this(schema4);
    if (iterable && Symbol.iterator in Object(iterable))
      for (let value of iterable) {
        if (typeof replacer === "function")
          value = replacer.call(iterable, value, value);
        set2.items.push(createPair(value, null, ctx));
      }
    return set2;
  }
};
YAMLSet.tag = "tag:yaml.org,2002:set";
var set = {
  collection: "map",
  identify: (value) => value instanceof Set,
  nodeClass: YAMLSet,
  default: false,
  tag: "tag:yaml.org,2002:set",
  createNode: (schema4, iterable, ctx) => YAMLSet.from(schema4, iterable, ctx),
  resolve(map2, onError) {
    if (isMap(map2)) {
      if (map2.hasAllNullValues(true))
        return Object.assign(new YAMLSet(), map2);
      else
        onError("Set items must all have null values");
    } else
      onError("Expected a mapping for this tag");
    return map2;
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function parseSexagesimal(str2, asBigInt) {
  const sign = str2[0];
  const parts = sign === "-" || sign === "+" ? str2.substring(1) : str2;
  const num2 = (n) => asBigInt ? BigInt(n) : Number(n);
  const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num2(60) + num2(p), num2(0));
  return sign === "-" ? num2(-1) * res : res;
}
function stringifySexagesimal(node) {
  let { value } = node;
  let num2 = (n) => n;
  if (typeof value === "bigint")
    num2 = (n) => BigInt(n);
  else if (isNaN(value) || !isFinite(value))
    return stringifyNumber(node);
  let sign = "";
  if (value < 0) {
    sign = "-";
    value *= num2(-1);
  }
  const _60 = num2(60);
  const parts = [value % _60];
  if (value < 60) {
    parts.unshift(0);
  } else {
    value = (value - parts[0]) / _60;
    parts.unshift(value % _60);
    if (value >= 60) {
      value = (value - parts[0]) / _60;
      parts.unshift(value);
    }
  }
  return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var intTime = {
  identify: (value) => typeof value === "bigint" || Number.isInteger(value),
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
  resolve: (str2, _onError, { intAsBigInt }) => parseSexagesimal(str2, intAsBigInt),
  stringify: stringifySexagesimal
};
var floatTime = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
  resolve: (str2) => parseSexagesimal(str2, false),
  stringify: stringifySexagesimal
};
var timestamp = {
  identify: (value) => value instanceof Date,
  default: true,
  tag: "tag:yaml.org,2002:timestamp",
  // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
  // may be omitted altogether, resulting in a date format. In such a case, the time part is
  // assumed to be 00:00:00Z (start of day, UTC).
  test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
  resolve(str2) {
    const match = str2.match(timestamp.test);
    if (!match)
      throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
    const [, year, month, day, hour, minute, second] = match.map(Number);
    const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
    let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
    const tz = match[8];
    if (tz && tz !== "Z") {
      let d = parseSexagesimal(tz, false);
      if (Math.abs(d) < 30)
        d *= 60;
      date -= 6e4 * d;
    }
    return new Date(date);
  },
  stringify: ({ value }) => value.toISOString().replace(/(T00:00:00)?\.000Z$/, "")
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
var schema3 = [
  map,
  seq,
  string,
  nullTag,
  trueTag,
  falseTag,
  intBin,
  intOct2,
  int2,
  intHex2,
  floatNaN2,
  floatExp2,
  float2,
  binary,
  merge,
  omap,
  pairs,
  set,
  intTime,
  floatTime,
  timestamp
];

// node_modules/yaml/browser/dist/schema/tags.js
var schemas = /* @__PURE__ */ new Map([
  ["core", schema],
  ["failsafe", [map, seq, string]],
  ["json", schema2],
  ["yaml11", schema3],
  ["yaml-1.1", schema3]
]);
var tagsByName = {
  binary,
  bool: boolTag,
  float,
  floatExp,
  floatNaN,
  floatTime,
  int,
  intHex,
  intOct,
  intTime,
  map,
  merge,
  null: nullTag,
  omap,
  pairs,
  seq,
  set,
  timestamp
};
var coreKnownTags = {
  "tag:yaml.org,2002:binary": binary,
  "tag:yaml.org,2002:merge": merge,
  "tag:yaml.org,2002:omap": omap,
  "tag:yaml.org,2002:pairs": pairs,
  "tag:yaml.org,2002:set": set,
  "tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
  const schemaTags = schemas.get(schemaName);
  if (schemaTags && !customTags) {
    return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
  }
  let tags = schemaTags;
  if (!tags) {
    if (Array.isArray(customTags))
      tags = [];
    else {
      const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
    }
  }
  if (Array.isArray(customTags)) {
    for (const tag of customTags)
      tags = tags.concat(tag);
  } else if (typeof customTags === "function") {
    tags = customTags(tags.slice());
  }
  if (addMergeTag)
    tags = tags.concat(merge);
  return tags.reduce((tags2, tag) => {
    const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
    if (!tagObj) {
      const tagName = JSON.stringify(tag);
      const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
    }
    if (!tags2.includes(tagObj))
      tags2.push(tagObj);
    return tags2;
  }, []);
}

// node_modules/yaml/browser/dist/schema/Schema.js
var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
var Schema = class _Schema {
  constructor({ compat, customTags, merge: merge2, resolveKnownTags, schema: schema4, sortMapEntries, toStringDefaults }) {
    this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
    this.name = typeof schema4 === "string" && schema4 || "core";
    this.knownTags = resolveKnownTags ? coreKnownTags : {};
    this.tags = getTags(customTags, this.name, merge2);
    this.toStringOptions = toStringDefaults != null ? toStringDefaults : null;
    Object.defineProperty(this, MAP, { value: map });
    Object.defineProperty(this, SCALAR, { value: string });
    Object.defineProperty(this, SEQ, { value: seq });
    this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
  }
  clone() {
    const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
    copy.tags = this.tags.slice();
    return copy;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
  var _a2;
  const lines2 = [];
  let hasDirectives = options.directives === true;
  if (options.directives !== false && doc.directives) {
    const dir = doc.directives.toString(doc);
    if (dir) {
      lines2.push(dir);
      hasDirectives = true;
    } else if (doc.directives.docStart)
      hasDirectives = true;
  }
  if (hasDirectives)
    lines2.push("---");
  const ctx = createStringifyContext(doc, options);
  const { commentString } = ctx.options;
  if (doc.commentBefore) {
    if (lines2.length !== 1)
      lines2.unshift("");
    const cs = commentString(doc.commentBefore);
    lines2.unshift(indentComment(cs, ""));
  }
  let chompKeep = false;
  let contentComment = null;
  if (doc.contents) {
    if (isNode(doc.contents)) {
      if (doc.contents.spaceBefore && hasDirectives)
        lines2.push("");
      if (doc.contents.commentBefore) {
        const cs = commentString(doc.contents.commentBefore);
        lines2.push(indentComment(cs, ""));
      }
      ctx.forceBlockIndent = !!doc.comment;
      contentComment = doc.contents.comment;
    }
    const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
    let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
    if (contentComment)
      body += lineComment(body, "", commentString(contentComment));
    if ((body[0] === "|" || body[0] === ">") && lines2[lines2.length - 1] === "---") {
      lines2[lines2.length - 1] = `--- ${body}`;
    } else
      lines2.push(body);
  } else {
    lines2.push(stringify(doc.contents, ctx));
  }
  if ((_a2 = doc.directives) == null ? void 0 : _a2.docEnd) {
    if (doc.comment) {
      const cs = commentString(doc.comment);
      if (cs.includes("\n")) {
        lines2.push("...");
        lines2.push(indentComment(cs, ""));
      } else {
        lines2.push(`... ${cs}`);
      }
    } else {
      lines2.push("...");
    }
  } else {
    let dc = doc.comment;
    if (dc && chompKeep)
      dc = dc.replace(/^\n+/, "");
    if (dc) {
      if ((!chompKeep || contentComment) && lines2[lines2.length - 1] !== "")
        lines2.push("");
      lines2.push(indentComment(commentString(dc), ""));
    }
  }
  return lines2.join("\n") + "\n";
}

// node_modules/yaml/browser/dist/doc/Document.js
var Document = class _Document {
  constructor(value, replacer, options) {
    this.commentBefore = null;
    this.comment = null;
    this.errors = [];
    this.warnings = [];
    Object.defineProperty(this, NODE_TYPE, { value: DOC });
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const opt = Object.assign({
      intAsBigInt: false,
      keepSourceTokens: false,
      logLevel: "warn",
      prettyErrors: true,
      strict: true,
      stringKeys: false,
      uniqueKeys: true,
      version: "1.2"
    }, options);
    this.options = opt;
    let { version } = opt;
    if (options == null ? void 0 : options._directives) {
      this.directives = options._directives.atDocument();
      if (this.directives.yaml.explicit)
        version = this.directives.yaml.version;
    } else
      this.directives = new Directives({ version });
    this.setSchema(version, options);
    this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
  }
  /**
   * Create a deep copy of this Document and its contents.
   *
   * Custom Node values that inherit from `Object` still refer to their original instances.
   */
  clone() {
    const copy = Object.create(_Document.prototype, {
      [NODE_TYPE]: { value: DOC }
    });
    copy.commentBefore = this.commentBefore;
    copy.comment = this.comment;
    copy.errors = this.errors.slice();
    copy.warnings = this.warnings.slice();
    copy.options = Object.assign({}, this.options);
    if (this.directives)
      copy.directives = this.directives.clone();
    copy.schema = this.schema.clone();
    copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** Adds a value to the document. */
  add(value) {
    if (assertCollection(this.contents))
      this.contents.add(value);
  }
  /** Adds a value to the document. */
  addIn(path, value) {
    if (assertCollection(this.contents))
      this.contents.addIn(path, value);
  }
  /**
   * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
   *
   * If `node` already has an anchor, `name` is ignored.
   * Otherwise, the `node.anchor` value will be set to `name`,
   * or if an anchor with that name is already present in the document,
   * `name` will be used as a prefix for a new unique anchor.
   * If `name` is undefined, the generated anchor will use 'a' as a prefix.
   */
  createAlias(node, name) {
    if (!node.anchor) {
      const prev = anchorNames(this);
      node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
    }
    return new Alias(node.anchor);
  }
  createNode(value, replacer, options) {
    let _replacer = void 0;
    if (typeof replacer === "function") {
      value = replacer.call({ "": value }, "", value);
      _replacer = replacer;
    } else if (Array.isArray(replacer)) {
      const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
      const asStr = replacer.filter(keyToStr).map(String);
      if (asStr.length > 0)
        replacer = replacer.concat(asStr);
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options != null ? options : {};
    const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(
      this,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      anchorPrefix || "a"
    );
    const ctx = {
      aliasDuplicateObjects: aliasDuplicateObjects != null ? aliasDuplicateObjects : true,
      keepUndefined: keepUndefined != null ? keepUndefined : false,
      onAnchor,
      onTagObj,
      replacer: _replacer,
      schema: this.schema,
      sourceObjects
    };
    const node = createNode(value, tag, ctx);
    if (flow && isCollection(node))
      node.flow = true;
    setAnchors();
    return node;
  }
  /**
   * Convert a key and a value into a `Pair` using the current schema,
   * recursively wrapping all values as `Scalar` or `Collection` nodes.
   */
  createPair(key, value, options = {}) {
    const k = this.createNode(key, null, options);
    const v = this.createNode(value, null, options);
    return new Pair(k, v);
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    return assertCollection(this.contents) ? this.contents.delete(key) : false;
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path) {
    if (isEmptyPath(path)) {
      if (this.contents == null)
        return false;
      this.contents = null;
      return true;
    }
    return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  get(key, keepScalar) {
    return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
  }
  /**
   * Returns item at `path`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path, keepScalar) {
    if (isEmptyPath(path))
      return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
    return isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
  }
  /**
   * Checks if the document includes a value with the key `key`.
   */
  has(key) {
    return isCollection(this.contents) ? this.contents.has(key) : false;
  }
  /**
   * Checks if the document includes a value at `path`.
   */
  hasIn(path) {
    if (isEmptyPath(path))
      return this.contents !== void 0;
    return isCollection(this.contents) ? this.contents.hasIn(path) : false;
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  set(key, value) {
    if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, [key], value);
    } else if (assertCollection(this.contents)) {
      this.contents.set(key, value);
    }
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path, value) {
    if (isEmptyPath(path)) {
      this.contents = value;
    } else if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, Array.from(path), value);
    } else if (assertCollection(this.contents)) {
      this.contents.setIn(path, value);
    }
  }
  /**
   * Change the YAML version and schema used by the document.
   * A `null` version disables support for directives, explicit tags, anchors, and aliases.
   * It also requires the `schema` option to be given as a `Schema` instance value.
   *
   * Overrides all previously set schema options.
   */
  setSchema(version, options = {}) {
    if (typeof version === "number")
      version = String(version);
    let opt;
    switch (version) {
      case "1.1":
        if (this.directives)
          this.directives.yaml.version = "1.1";
        else
          this.directives = new Directives({ version: "1.1" });
        opt = { resolveKnownTags: false, schema: "yaml-1.1" };
        break;
      case "1.2":
      case "next":
        if (this.directives)
          this.directives.yaml.version = version;
        else
          this.directives = new Directives({ version });
        opt = { resolveKnownTags: true, schema: "core" };
        break;
      case null:
        if (this.directives)
          delete this.directives;
        opt = null;
        break;
      default: {
        const sv = JSON.stringify(version);
        throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
      }
    }
    if (options.schema instanceof Object)
      this.schema = options.schema;
    else if (opt)
      this.schema = new Schema(Object.assign(opt, options));
    else
      throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
  }
  // json & jsonArg are only used from toJSON()
  toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc: this,
      keep: !json,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this.contents, jsonArg != null ? jsonArg : "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
  /**
   * A JSON representation of the document `contents`.
   *
   * @param jsonArg Used by `JSON.stringify` to indicate the array index or
   *   property name.
   */
  toJSON(jsonArg, onAnchor) {
    return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
  }
  /** A YAML representation of the document. */
  toString(options = {}) {
    if (this.errors.length > 0)
      throw new Error("Document with errors cannot be stringified");
    if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
      const s = JSON.stringify(options.indent);
      throw new Error(`"indent" option must be a positive integer, not ${s}`);
    }
    return stringifyDocument(this, options);
  }
};
function assertCollection(contents) {
  if (isCollection(contents))
    return true;
  throw new Error("Expected a YAML collection as document contents");
}

// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
  constructor(name, pos, code2, message) {
    super();
    this.name = name;
    this.code = code2;
    this.message = message;
    this.pos = pos;
  }
};
var YAMLParseError = class extends YAMLError {
  constructor(pos, code2, message) {
    super("YAMLParseError", pos, code2, message);
  }
};
var YAMLWarning = class extends YAMLError {
  constructor(pos, code2, message) {
    super("YAMLWarning", pos, code2, message);
  }
};
var prettifyError = (src, lc) => (error) => {
  if (error.pos[0] === -1)
    return;
  error.linePos = error.pos.map((pos) => lc.linePos(pos));
  const { line: line2, col } = error.linePos[0];
  error.message += ` at line ${line2}, column ${col}`;
  let ci = col - 1;
  let lineStr = src.substring(lc.lineStarts[line2 - 1], lc.lineStarts[line2]).replace(/[\n\r]+$/, "");
  if (ci >= 60 && lineStr.length > 80) {
    const trimStart = Math.min(ci - 39, lineStr.length - 79);
    lineStr = "\u2026" + lineStr.substring(trimStart);
    ci -= trimStart - 1;
  }
  if (lineStr.length > 80)
    lineStr = lineStr.substring(0, 79) + "\u2026";
  if (line2 > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
    let prev = src.substring(lc.lineStarts[line2 - 2], lc.lineStarts[line2 - 1]);
    if (prev.length > 80)
      prev = prev.substring(0, 79) + "\u2026\n";
    lineStr = prev + lineStr;
  }
  if (/[^ ]/.test(lineStr)) {
    let count = 1;
    const end = error.linePos[1];
    if (end && end.line === line2 && end.col > col) {
      count = Math.max(1, Math.min(end.col - col, 80 - ci));
    }
    const pointer = " ".repeat(ci) + "^".repeat(count);
    error.message += `:

${lineStr}
${pointer}
`;
  }
};

// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
  let spaceBefore = false;
  let atNewline = startOnNewline;
  let hasSpace = startOnNewline;
  let comment = "";
  let commentSep = "";
  let hasNewline = false;
  let reqSpace = false;
  let tab = null;
  let anchor = null;
  let tag = null;
  let newlineAfterProp = null;
  let comma = null;
  let found = null;
  let start = null;
  for (const token of tokens) {
    if (reqSpace) {
      if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
        onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      reqSpace = false;
    }
    if (tab) {
      if (atNewline && token.type !== "comment" && token.type !== "newline") {
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      }
      tab = null;
    }
    switch (token.type) {
      case "space":
        if (!flow && (indicator !== "doc-start" || (next == null ? void 0 : next.type) !== "flow-collection") && token.source.includes("	")) {
          tab = token;
        }
        hasSpace = true;
        break;
      case "comment": {
        if (!hasSpace)
          onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
        const cb = token.source.substring(1) || " ";
        if (!comment)
          comment = cb;
        else
          comment += commentSep + cb;
        commentSep = "";
        atNewline = false;
        break;
      }
      case "newline":
        if (atNewline) {
          if (comment)
            comment += token.source;
          else
            spaceBefore = true;
        } else
          commentSep += token.source;
        atNewline = true;
        hasNewline = true;
        if (anchor || tag)
          newlineAfterProp = token;
        hasSpace = true;
        break;
      case "anchor":
        if (anchor)
          onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
        if (token.source.endsWith(":"))
          onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
        anchor = token;
        if (start === null)
          start = token.offset;
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      case "tag": {
        if (tag)
          onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
        tag = token;
        if (start === null)
          start = token.offset;
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      }
      case indicator:
        if (anchor || tag)
          onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
        if (found)
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow != null ? flow : "collection"}`);
        found = token;
        atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
        hasSpace = false;
        break;
      case "comma":
        if (flow) {
          if (comma)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
          comma = token;
          atNewline = false;
          hasSpace = false;
          break;
        }
      // else fallthrough
      default:
        onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
        atNewline = false;
        hasSpace = false;
    }
  }
  const last = tokens[tokens.length - 1];
  const end = last ? last.offset + last.source.length : offset;
  if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
    onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
  }
  if (tab && (atNewline && tab.indent <= parentIndent || (next == null ? void 0 : next.type) === "block-map" || (next == null ? void 0 : next.type) === "block-seq"))
    onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
  return {
    comma,
    found,
    spaceBefore,
    comment,
    hasNewline,
    anchor,
    tag,
    newlineAfterProp,
    end,
    start: start != null ? start : end
  };
}

// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
  if (!key)
    return null;
  switch (key.type) {
    case "alias":
    case "scalar":
    case "double-quoted-scalar":
    case "single-quoted-scalar":
      if (key.source.includes("\n"))
        return true;
      if (key.end) {
        for (const st of key.end)
          if (st.type === "newline")
            return true;
      }
      return false;
    case "flow-collection":
      for (const it of key.items) {
        for (const st of it.start)
          if (st.type === "newline")
            return true;
        if (it.sep) {
          for (const st of it.sep)
            if (st.type === "newline")
              return true;
        }
        if (containsNewline(it.key) || containsNewline(it.value))
          return true;
      }
      return false;
    default:
      return true;
  }
}

// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
  if ((fc == null ? void 0 : fc.type) === "flow-collection") {
    const end = fc.end[0];
    if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) {
      const msg = "Flow end indicator should be more indented than parent";
      onError(end, "BAD_INDENT", msg, true);
    }
  }
}

// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
  const { uniqueKeys } = ctx.options;
  if (uniqueKeys === false)
    return false;
  const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
  return items.some((pair) => isEqual(pair.key, search));
}

// node_modules/yaml/browser/dist/compose/resolve-block-map.js
var startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bm, onError, tag) {
  var _a2, _b2;
  const NodeClass = (_a2 = tag == null ? void 0 : tag.nodeClass) != null ? _a2 : YAMLMap;
  const map2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  let offset = bm.offset;
  let commentEnd = null;
  for (const collItem of bm.items) {
    const { start, key, sep, value } = collItem;
    const keyProps = resolveProps(start, {
      indicator: "explicit-key-ind",
      next: key != null ? key : sep == null ? void 0 : sep[0],
      offset,
      onError,
      parentIndent: bm.indent,
      startOnNewline: true
    });
    const implicitKey = !keyProps.found;
    if (implicitKey) {
      if (key) {
        if (key.type === "block-seq")
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
        else if ("indent" in key && key.indent !== bm.indent)
          onError(offset, "BAD_INDENT", startColMsg);
      }
      if (!keyProps.anchor && !keyProps.tag && !sep) {
        commentEnd = keyProps.end;
        if (keyProps.comment) {
          if (map2.comment)
            map2.comment += "\n" + keyProps.comment;
          else
            map2.comment = keyProps.comment;
        }
        continue;
      }
      if (keyProps.newlineAfterProp || containsNewline(key)) {
        onError(key != null ? key : start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
      }
    } else if (((_b2 = keyProps.found) == null ? void 0 : _b2.indent) !== bm.indent) {
      onError(offset, "BAD_INDENT", startColMsg);
    }
    ctx.atKey = true;
    const keyStart = keyProps.end;
    const keyNode = key ? composeNode2(ctx, key, keyProps, onError) : composeEmptyNode2(ctx, keyStart, start, null, keyProps, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bm.indent, key, onError);
    ctx.atKey = false;
    if (mapIncludes(ctx, map2.items, keyNode))
      onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
    const valueProps = resolveProps(sep != null ? sep : [], {
      indicator: "map-value-ind",
      next: value,
      offset: keyNode.range[2],
      onError,
      parentIndent: bm.indent,
      startOnNewline: !key || key.type === "block-scalar"
    });
    offset = valueProps.end;
    if (valueProps.found) {
      if (implicitKey) {
        if ((value == null ? void 0 : value.type) === "block-map" && !valueProps.hasNewline)
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
        if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
          onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : composeEmptyNode2(ctx, offset, sep, null, valueProps, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bm.indent, value, onError);
      offset = valueNode.range[2];
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    } else {
      if (implicitKey)
        onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
      if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    }
  }
  if (commentEnd && commentEnd < offset)
    onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
  map2.range = [bm.offset, offset, commentEnd != null ? commentEnd : offset];
  return map2;
}

// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bs, onError, tag) {
  var _a2;
  const NodeClass = (_a2 = tag == null ? void 0 : tag.nodeClass) != null ? _a2 : YAMLSeq;
  const seq2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = bs.offset;
  let commentEnd = null;
  for (const { start, value } of bs.items) {
    const props = resolveProps(start, {
      indicator: "seq-item-ind",
      next: value,
      offset,
      onError,
      parentIndent: bs.indent,
      startOnNewline: true
    });
    if (!props.found) {
      if (props.anchor || props.tag || value) {
        if (value && value.type === "block-seq")
          onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
        else
          onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
      } else {
        commentEnd = props.end;
        if (props.comment)
          seq2.comment = props.comment;
        continue;
      }
    }
    const node = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, start, null, props, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bs.indent, value, onError);
    offset = node.range[2];
    seq2.items.push(node);
  }
  seq2.range = [bs.offset, offset, commentEnd != null ? commentEnd : offset];
  return seq2;
}

// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end, offset, reqSpace, onError) {
  let comment = "";
  if (end) {
    let hasSpace = false;
    let sep = "";
    for (const token of end) {
      const { source, type } = token;
      switch (type) {
        case "space":
          hasSpace = true;
          break;
        case "comment": {
          if (reqSpace && !hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += sep + cb;
          sep = "";
          break;
        }
        case "newline":
          if (comment)
            sep += source;
          hasSpace = true;
          break;
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
      }
      offset += source.length;
    }
  }
  return { comment, offset };
}

// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var blockMsg = "Block collections are not allowed within flow collections";
var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, fc, onError, tag) {
  var _a2, _b2;
  const isMap2 = fc.start.source === "{";
  const fcName = isMap2 ? "flow map" : "flow sequence";
  const NodeClass = (_a2 = tag == null ? void 0 : tag.nodeClass) != null ? _a2 : isMap2 ? YAMLMap : YAMLSeq;
  const coll = new NodeClass(ctx.schema);
  coll.flow = true;
  const atRoot = ctx.atRoot;
  if (atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = fc.offset + fc.start.source.length;
  for (let i = 0; i < fc.items.length; ++i) {
    const collItem = fc.items[i];
    const { start, key, sep, value } = collItem;
    const props = resolveProps(start, {
      flow: fcName,
      indicator: "explicit-key-ind",
      next: key != null ? key : sep == null ? void 0 : sep[0],
      offset,
      onError,
      parentIndent: fc.indent,
      startOnNewline: false
    });
    if (!props.found) {
      if (!props.anchor && !props.tag && !sep && !value) {
        if (i === 0 && props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        else if (i < fc.items.length - 1)
          onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
        if (props.comment) {
          if (coll.comment)
            coll.comment += "\n" + props.comment;
          else
            coll.comment = props.comment;
        }
        offset = props.end;
        continue;
      }
      if (!isMap2 && ctx.options.strict && containsNewline(key))
        onError(
          key,
          // checked by containsNewline()
          "MULTILINE_IMPLICIT_KEY",
          "Implicit keys of flow sequence pairs need to be on a single line"
        );
    }
    if (i === 0) {
      if (props.comma)
        onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
    } else {
      if (!props.comma)
        onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
      if (props.comment) {
        let prevItemComment = "";
        loop: for (const st of start) {
          switch (st.type) {
            case "comma":
            case "space":
              break;
            case "comment":
              prevItemComment = st.source.substring(1);
              break loop;
            default:
              break loop;
          }
        }
        if (prevItemComment) {
          let prev = coll.items[coll.items.length - 1];
          if (isPair(prev))
            prev = (_b2 = prev.value) != null ? _b2 : prev.key;
          if (prev.comment)
            prev.comment += "\n" + prevItemComment;
          else
            prev.comment = prevItemComment;
          props.comment = props.comment.substring(prevItemComment.length + 1);
        }
      }
    }
    if (!isMap2 && !sep && !props.found) {
      const valueNode = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, sep, null, props, onError);
      coll.items.push(valueNode);
      offset = valueNode.range[2];
      if (isBlock(value))
        onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
    } else {
      ctx.atKey = true;
      const keyStart = props.end;
      const keyNode = key ? composeNode2(ctx, key, props, onError) : composeEmptyNode2(ctx, keyStart, start, null, props, onError);
      if (isBlock(key))
        onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
      ctx.atKey = false;
      const valueProps = resolveProps(sep != null ? sep : [], {
        flow: fcName,
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (valueProps.found) {
        if (!isMap2 && !props.found && ctx.options.strict) {
          if (sep)
            for (const st of sep) {
              if (st === valueProps.found)
                break;
              if (st.type === "newline") {
                onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                break;
              }
            }
          if (props.start < valueProps.found.offset - 1024)
            onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
        }
      } else if (value) {
        if ("source" in value && value.source && value.source[0] === ":")
          onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
        else
          onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode2(ctx, valueProps.end, sep, null, valueProps, onError) : null;
      if (valueNode) {
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      if (isMap2) {
        const map2 = coll;
        if (mapIncludes(ctx, map2.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        map2.items.push(pair);
      } else {
        const map2 = new YAMLMap(ctx.schema);
        map2.flow = true;
        map2.items.push(pair);
        const endRange = (valueNode != null ? valueNode : keyNode).range;
        map2.range = [keyNode.range[0], endRange[1], endRange[2]];
        coll.items.push(map2);
      }
      offset = valueNode ? valueNode.range[2] : valueProps.end;
    }
  }
  const expectedEnd = isMap2 ? "}" : "]";
  const [ce, ...ee] = fc.end;
  let cePos = offset;
  if (ce && ce.source === expectedEnd)
    cePos = ce.offset + ce.source.length;
  else {
    const name = fcName[0].toUpperCase() + fcName.substring(1);
    const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
    onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
    if (ce && ce.source.length !== 1)
      ee.unshift(ce);
  }
  if (ee.length > 0) {
    const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
    if (end.comment) {
      if (coll.comment)
        coll.comment += "\n" + end.comment;
      else
        coll.comment = end.comment;
    }
    coll.range = [fc.offset, cePos, end.offset];
  } else {
    coll.range = [fc.offset, cePos, cePos];
  }
  return coll;
}

// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN2, ctx, token, onError, tagName, tag) {
  const coll = token.type === "block-map" ? resolveBlockMap(CN2, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN2, ctx, token, onError, tag) : resolveFlowCollection(CN2, ctx, token, onError, tag);
  const Coll = coll.constructor;
  if (tagName === "!" || tagName === Coll.tagName) {
    coll.tag = Coll.tagName;
    return coll;
  }
  if (tagName)
    coll.tag = tagName;
  return coll;
}
function composeCollection(CN2, ctx, token, props, onError) {
  var _a2, _b2;
  const tagToken = props.tag;
  const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
  if (token.type === "block-seq") {
    const { anchor, newlineAfterProp: nl } = props;
    const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor != null ? anchor : tagToken;
    if (lastProp && (!nl || nl.offset < lastProp.offset)) {
      const message = "Missing newline after block sequence props";
      onError(lastProp, "MISSING_CHAR", message);
    }
  }
  const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
  if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") {
    return resolveCollection(CN2, ctx, token, onError, tagName);
  }
  let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
  if (!tag) {
    const kt = ctx.schema.knownTags[tagName];
    if (kt && kt.collection === expType) {
      ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
      tag = kt;
    } else {
      if (kt == null ? void 0 : kt.collection) {
        onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection}`, true);
      } else {
        onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
      }
      return resolveCollection(CN2, ctx, token, onError, tagName);
    }
  }
  const coll = resolveCollection(CN2, ctx, token, onError, tagName, tag);
  const res = (_b2 = (_a2 = tag.resolve) == null ? void 0 : _a2.call(tag, coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options)) != null ? _b2 : coll;
  const node = isNode(res) ? res : new Scalar(res);
  node.range = coll.range;
  node.tag = tagName;
  if (tag == null ? void 0 : tag.format)
    node.format = tag.format;
  return node;
}

// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
  const start = scalar.offset;
  const header3 = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
  if (!header3)
    return { value: "", type: null, comment: "", range: [start, start, start] };
  const type = header3.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
  const lines2 = scalar.source ? splitLines(scalar.source) : [];
  let chompStart = lines2.length;
  for (let i = lines2.length - 1; i >= 0; --i) {
    const content = lines2[i][1];
    if (content === "" || content === "\r")
      chompStart = i;
    else
      break;
  }
  if (chompStart === 0) {
    const value2 = header3.chomp === "+" && lines2.length > 0 ? "\n".repeat(Math.max(1, lines2.length - 1)) : "";
    let end2 = start + header3.length;
    if (scalar.source)
      end2 += scalar.source.length;
    return { value: value2, type, comment: header3.comment, range: [start, end2, end2] };
  }
  let trimIndent = scalar.indent + header3.indent;
  let offset = scalar.offset + header3.length;
  let contentStart = 0;
  for (let i = 0; i < chompStart; ++i) {
    const [indent, content] = lines2[i];
    if (content === "" || content === "\r") {
      if (header3.indent === 0 && indent.length > trimIndent)
        trimIndent = indent.length;
    } else {
      if (indent.length < trimIndent) {
        const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
        onError(offset + indent.length, "MISSING_CHAR", message);
      }
      if (header3.indent === 0)
        trimIndent = indent.length;
      contentStart = i;
      if (trimIndent === 0 && !ctx.atRoot) {
        const message = "Block scalar values in collections must be indented";
        onError(offset, "BAD_INDENT", message);
      }
      break;
    }
    offset += indent.length + content.length + 1;
  }
  for (let i = lines2.length - 1; i >= chompStart; --i) {
    if (lines2[i][0].length > trimIndent)
      chompStart = i + 1;
  }
  let value = "";
  let sep = "";
  let prevMoreIndented = false;
  for (let i = 0; i < contentStart; ++i)
    value += lines2[i][0].slice(trimIndent) + "\n";
  for (let i = contentStart; i < chompStart; ++i) {
    let [indent, content] = lines2[i];
    offset += indent.length + content.length + 1;
    const crlf = content[content.length - 1] === "\r";
    if (crlf)
      content = content.slice(0, -1);
    if (content && indent.length < trimIndent) {
      const src = header3.indent ? "explicit indentation indicator" : "first line";
      const message = `Block scalar lines must not be less indented than their ${src}`;
      onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
      indent = "";
    }
    if (type === Scalar.BLOCK_LITERAL) {
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
    } else if (indent.length > trimIndent || content[0] === "	") {
      if (sep === " ")
        sep = "\n";
      else if (!prevMoreIndented && sep === "\n")
        sep = "\n\n";
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
      prevMoreIndented = true;
    } else if (content === "") {
      if (sep === "\n")
        value += "\n";
      else
        sep = "\n";
    } else {
      value += sep + content;
      sep = " ";
      prevMoreIndented = false;
    }
  }
  switch (header3.chomp) {
    case "-":
      break;
    case "+":
      for (let i = chompStart; i < lines2.length; ++i)
        value += "\n" + lines2[i][0].slice(trimIndent);
      if (value[value.length - 1] !== "\n")
        value += "\n";
      break;
    default:
      value += "\n";
  }
  const end = start + header3.length + scalar.source.length;
  return { value, type, comment: header3.comment, range: [start, end, end] };
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
  if (props[0].type !== "block-scalar-header") {
    onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
    return null;
  }
  const { source } = props[0];
  const mode = source[0];
  let indent = 0;
  let chomp = "";
  let error = -1;
  for (let i = 1; i < source.length; ++i) {
    const ch = source[i];
    if (!chomp && (ch === "-" || ch === "+"))
      chomp = ch;
    else {
      const n = Number(ch);
      if (!indent && n)
        indent = n;
      else if (error === -1)
        error = offset + i;
    }
  }
  if (error !== -1)
    onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
  let hasSpace = false;
  let comment = "";
  let length = source.length;
  for (let i = 1; i < props.length; ++i) {
    const token = props[i];
    switch (token.type) {
      case "space":
        hasSpace = true;
      // fallthrough
      case "newline":
        length += token.source.length;
        break;
      case "comment":
        if (strict && !hasSpace) {
          const message = "Comments must be separated from other tokens by white space characters";
          onError(token, "MISSING_CHAR", message);
        }
        length += token.source.length;
        comment = token.source.substring(1);
        break;
      case "error":
        onError(token, "UNEXPECTED_TOKEN", token.message);
        length += token.source.length;
        break;
      /* istanbul ignore next should not happen */
      default: {
        const message = `Unexpected token in block scalar header: ${token.type}`;
        onError(token, "UNEXPECTED_TOKEN", message);
        const ts = token.source;
        if (ts && typeof ts === "string")
          length += ts.length;
      }
    }
  }
  return { mode, indent, chomp, comment, length };
}
function splitLines(source) {
  const split = source.split(/\n( *)/);
  const first = split[0];
  const m = first.match(/^( *)/);
  const line0 = (m == null ? void 0 : m[1]) ? [m[1], first.slice(m[1].length)] : ["", first];
  const lines2 = [line0];
  for (let i = 1; i < split.length; i += 2)
    lines2.push([split[i], split[i + 1]]);
  return lines2;
}

// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
  const { offset, type, source, end } = scalar;
  let _type;
  let value;
  const _onError = (rel, code2, msg) => onError(offset + rel, code2, msg);
  switch (type) {
    case "scalar":
      _type = Scalar.PLAIN;
      value = plainValue(source, _onError);
      break;
    case "single-quoted-scalar":
      _type = Scalar.QUOTE_SINGLE;
      value = singleQuotedValue(source, _onError);
      break;
    case "double-quoted-scalar":
      _type = Scalar.QUOTE_DOUBLE;
      value = doubleQuotedValue(source, _onError);
      break;
    /* istanbul ignore next should not happen */
    default:
      onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
      return {
        value: "",
        type: null,
        comment: "",
        range: [offset, offset + source.length, offset + source.length]
      };
  }
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, strict, onError);
  return {
    value,
    type: _type,
    comment: re.comment,
    range: [offset, valueEnd, re.offset]
  };
}
function plainValue(source, onError) {
  let badChar = "";
  switch (source[0]) {
    /* istanbul ignore next should not happen */
    case "	":
      badChar = "a tab character";
      break;
    case ",":
      badChar = "flow indicator character ,";
      break;
    case "%":
      badChar = "directive indicator character %";
      break;
    case "|":
    case ">": {
      badChar = `block scalar indicator ${source[0]}`;
      break;
    }
    case "@":
    case "`": {
      badChar = `reserved character ${source[0]}`;
      break;
    }
  }
  if (badChar)
    onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
  return foldLines(source);
}
function singleQuotedValue(source, onError) {
  if (source[source.length - 1] !== "'" || source.length === 1)
    onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
  return foldLines(source.slice(1, -1)).replace(/''/g, "'");
}
function foldLines(source) {
  var _a2;
  let first, line2;
  try {
    first = new RegExp("(.*?)(?<![ 	])[ 	]*\r?\n", "sy");
    line2 = new RegExp("[ 	]*(.*?)(?:(?<![ 	])[ 	]*)?\r?\n", "sy");
  } catch (e) {
    first = /(.*?)[ \t]*\r?\n/sy;
    line2 = /[ \t]*(.*?)[ \t]*\r?\n/sy;
  }
  let match = first.exec(source);
  if (!match)
    return source;
  let res = match[1];
  let sep = " ";
  let pos = first.lastIndex;
  line2.lastIndex = pos;
  while (match = line2.exec(source)) {
    if (match[1] === "") {
      if (sep === "\n")
        res += sep;
      else
        sep = "\n";
    } else {
      res += sep + match[1];
      sep = " ";
    }
    pos = line2.lastIndex;
  }
  const last = /[ \t]*(.*)/sy;
  last.lastIndex = pos;
  match = last.exec(source);
  return res + sep + ((_a2 = match == null ? void 0 : match[1]) != null ? _a2 : "");
}
function doubleQuotedValue(source, onError) {
  let res = "";
  for (let i = 1; i < source.length - 1; ++i) {
    const ch = source[i];
    if (ch === "\r" && source[i + 1] === "\n")
      continue;
    if (ch === "\n") {
      const { fold, offset } = foldNewline(source, i);
      res += fold;
      i = offset;
    } else if (ch === "\\") {
      let next = source[++i];
      const cc = escapeCodes[next];
      if (cc)
        res += cc;
      else if (next === "\n") {
        next = source[i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "\r" && source[i + 1] === "\n") {
        next = source[++i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "x" || next === "u" || next === "U") {
        const length = { x: 2, u: 4, U: 8 }[next];
        res += parseCharCode(source, i + 1, length, onError);
        i += length;
      } else {
        const raw = source.substr(i - 1, 2);
        onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        res += raw;
      }
    } else if (ch === " " || ch === "	") {
      const wsStart = i;
      let next = source[i + 1];
      while (next === " " || next === "	")
        next = source[++i + 1];
      if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
        res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
    } else {
      res += ch;
    }
  }
  if (source[source.length - 1] !== '"' || source.length === 1)
    onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
  return res;
}
function foldNewline(source, offset) {
  let fold = "";
  let ch = source[offset + 1];
  while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
    if (ch === "\r" && source[offset + 2] !== "\n")
      break;
    if (ch === "\n")
      fold += "\n";
    offset += 1;
    ch = source[offset + 1];
  }
  if (!fold)
    fold = " ";
  return { fold, offset };
}
var escapeCodes = {
  "0": "\0",
  // null character
  a: "\x07",
  // bell character
  b: "\b",
  // backspace
  e: "\x1B",
  // escape character
  f: "\f",
  // form feed
  n: "\n",
  // line feed
  r: "\r",
  // carriage return
  t: "	",
  // horizontal tab
  v: "\v",
  // vertical tab
  N: "\x85",
  // Unicode next line
  _: "\xA0",
  // Unicode non-breaking space
  L: "\u2028",
  // Unicode line separator
  P: "\u2029",
  // Unicode paragraph separator
  " ": " ",
  '"': '"',
  "/": "/",
  "\\": "\\",
  "	": "	"
};
function parseCharCode(source, offset, length, onError) {
  const cc = source.substr(offset, length);
  const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
  const code2 = ok ? parseInt(cc, 16) : NaN;
  if (isNaN(code2)) {
    const raw = source.substr(offset - 2, length + 2);
    onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
    return raw;
  }
  return String.fromCodePoint(code2);
}

// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
  const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
  const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
  let tag;
  if (ctx.options.stringKeys && ctx.atKey) {
    tag = ctx.schema[SCALAR];
  } else if (tagName)
    tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
  else if (token.type === "scalar")
    tag = findScalarTagByTest(ctx, value, token, onError);
  else
    tag = ctx.schema[SCALAR];
  let scalar;
  try {
    const res = tag.resolve(value, (msg) => onError(tagToken != null ? tagToken : token, "TAG_RESOLVE_FAILED", msg), ctx.options);
    scalar = isScalar(res) ? res : new Scalar(res);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    onError(tagToken != null ? tagToken : token, "TAG_RESOLVE_FAILED", msg);
    scalar = new Scalar(value);
  }
  scalar.range = range;
  scalar.source = value;
  if (type)
    scalar.type = type;
  if (tagName)
    scalar.tag = tagName;
  if (tag.format)
    scalar.format = tag.format;
  if (comment)
    scalar.comment = comment;
  return scalar;
}
function findScalarTagByName(schema4, value, tagName, tagToken, onError) {
  var _a2;
  if (tagName === "!")
    return schema4[SCALAR];
  const matchWithTest = [];
  for (const tag of schema4.tags) {
    if (!tag.collection && tag.tag === tagName) {
      if (tag.default && tag.test)
        matchWithTest.push(tag);
      else
        return tag;
    }
  }
  for (const tag of matchWithTest)
    if ((_a2 = tag.test) == null ? void 0 : _a2.test(value))
      return tag;
  const kt = schema4.knownTags[tagName];
  if (kt && !kt.collection) {
    schema4.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
    return kt;
  }
  onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
  return schema4[SCALAR];
}
function findScalarTagByTest({ atKey, directives, schema: schema4 }, value, token, onError) {
  var _a2;
  const tag = schema4.tags.find((tag2) => {
    var _a3;
    return (tag2.default === true || atKey && tag2.default === "key") && ((_a3 = tag2.test) == null ? void 0 : _a3.test(value));
  }) || schema4[SCALAR];
  if (schema4.compat) {
    const compat = (_a2 = schema4.compat.find((tag2) => {
      var _a3;
      return tag2.default && ((_a3 = tag2.test) == null ? void 0 : _a3.test(value));
    })) != null ? _a2 : schema4[SCALAR];
    if (tag.tag !== compat.tag) {
      const ts = directives.tagString(tag.tag);
      const cs = directives.tagString(compat.tag);
      const msg = `Value may be parsed as either ${ts} or ${cs}`;
      onError(token, "TAG_RESOLVE_FAILED", msg, true);
    }
  }
  return tag;
}

// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
  if (before) {
    if (pos === null)
      pos = before.length;
    for (let i = pos - 1; i >= 0; --i) {
      let st = before[i];
      switch (st.type) {
        case "space":
        case "comment":
        case "newline":
          offset -= st.source.length;
          continue;
      }
      st = before[++i];
      while ((st == null ? void 0 : st.type) === "space") {
        offset += st.source.length;
        st = before[++i];
      }
      break;
    }
  }
  return offset;
}

// node_modules/yaml/browser/dist/compose/compose-node.js
var CN = { composeNode, composeEmptyNode };
function composeNode(ctx, token, props, onError) {
  const atKey = ctx.atKey;
  const { spaceBefore, comment, anchor, tag } = props;
  let node;
  let isSrcToken = true;
  switch (token.type) {
    case "alias":
      node = composeAlias(ctx, token, onError);
      if (anchor || tag)
        onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
      break;
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "block-scalar":
      node = composeScalar(ctx, token, tag, onError);
      if (anchor)
        node.anchor = anchor.source.substring(1);
      break;
    case "block-map":
    case "block-seq":
    case "flow-collection":
      node = composeCollection(CN, ctx, token, props, onError);
      if (anchor)
        node.anchor = anchor.source.substring(1);
      break;
    default: {
      const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
      onError(token, "UNEXPECTED_TOKEN", message);
      node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError);
      isSrcToken = false;
    }
  }
  if (anchor && node.anchor === "")
    onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
    const msg = "With stringKeys, all keys must be strings";
    onError(tag != null ? tag : token, "NON_STRING_KEY", msg);
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    if (token.type === "scalar" && token.source === "")
      node.comment = comment;
    else
      node.commentBefore = comment;
  }
  if (ctx.options.keepSourceTokens && isSrcToken)
    node.srcToken = token;
  return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
  const token = {
    type: "scalar",
    offset: emptyScalarPosition(offset, before, pos),
    indent: -1,
    source: ""
  };
  const node = composeScalar(ctx, token, tag, onError);
  if (anchor) {
    node.anchor = anchor.source.substring(1);
    if (node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    node.comment = comment;
    node.range[2] = end;
  }
  return node;
}
function composeAlias({ options }, { offset, source, end }, onError) {
  const alias = new Alias(source.substring(1));
  if (alias.source === "")
    onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
  if (alias.source.endsWith(":"))
    onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, options.strict, onError);
  alias.range = [offset, valueEnd, re.offset];
  if (re.comment)
    alias.comment = re.comment;
  return alias;
}

// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives, { offset, start, value, end }, onError) {
  const opts = Object.assign({ _directives: directives }, options);
  const doc = new Document(void 0, opts);
  const ctx = {
    atKey: false,
    atRoot: true,
    directives: doc.directives,
    options: doc.options,
    schema: doc.schema
  };
  const props = resolveProps(start, {
    indicator: "doc-start",
    next: value != null ? value : end == null ? void 0 : end[0],
    offset,
    onError,
    parentIndent: 0,
    startOnNewline: true
  });
  if (props.found) {
    doc.directives.docStart = true;
    if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
      onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
  }
  doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
  const contentEnd = doc.contents.range[2];
  const re = resolveEnd(end, contentEnd, false, onError);
  if (re.comment)
    doc.comment = re.comment;
  doc.range = [offset, contentEnd, re.offset];
  return doc;
}

// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
  if (typeof src === "number")
    return [src, src + 1];
  if (Array.isArray(src))
    return src.length === 2 ? src : [src[0], src[1]];
  const { offset, source } = src;
  return [offset, offset + (typeof source === "string" ? source.length : 1)];
}
function parsePrelude(prelude) {
  var _a2;
  let comment = "";
  let atComment = false;
  let afterEmptyLine = false;
  for (let i = 0; i < prelude.length; ++i) {
    const source = prelude[i];
    switch (source[0]) {
      case "#":
        comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
        atComment = true;
        afterEmptyLine = false;
        break;
      case "%":
        if (((_a2 = prelude[i + 1]) == null ? void 0 : _a2[0]) !== "#")
          i += 1;
        atComment = false;
        break;
      default:
        if (!atComment)
          afterEmptyLine = true;
        atComment = false;
    }
  }
  return { comment, afterEmptyLine };
}
var Composer = class {
  constructor(options = {}) {
    this.doc = null;
    this.atDirectives = false;
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
    this.onError = (source, code2, message, warning) => {
      const pos = getErrorPos(source);
      if (warning)
        this.warnings.push(new YAMLWarning(pos, code2, message));
      else
        this.errors.push(new YAMLParseError(pos, code2, message));
    };
    this.directives = new Directives({ version: options.version || "1.2" });
    this.options = options;
  }
  decorate(doc, afterDoc) {
    const { comment, afterEmptyLine } = parsePrelude(this.prelude);
    if (comment) {
      const dc = doc.contents;
      if (afterDoc) {
        doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
      } else if (afterEmptyLine || doc.directives.docStart || !dc) {
        doc.commentBefore = comment;
      } else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
        let it = dc.items[0];
        if (isPair(it))
          it = it.key;
        const cb = it.commentBefore;
        it.commentBefore = cb ? `${comment}
${cb}` : comment;
      } else {
        const cb = dc.commentBefore;
        dc.commentBefore = cb ? `${comment}
${cb}` : comment;
      }
    }
    if (afterDoc) {
      Array.prototype.push.apply(doc.errors, this.errors);
      Array.prototype.push.apply(doc.warnings, this.warnings);
    } else {
      doc.errors = this.errors;
      doc.warnings = this.warnings;
    }
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
  }
  /**
   * Current stream status information.
   *
   * Mostly useful at the end of input for an empty stream.
   */
  streamInfo() {
    return {
      comment: parsePrelude(this.prelude).comment,
      directives: this.directives,
      errors: this.errors,
      warnings: this.warnings
    };
  }
  /**
   * Compose tokens into documents.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *compose(tokens, forceDoc = false, endOffset = -1) {
    for (const token of tokens)
      yield* this.next(token);
    yield* this.end(forceDoc, endOffset);
  }
  /** Advance the composer by one CST token. */
  *next(token) {
    switch (token.type) {
      case "directive":
        this.directives.add(token.source, (offset, message, warning) => {
          const pos = getErrorPos(token);
          pos[0] += offset;
          this.onError(pos, "BAD_DIRECTIVE", message, warning);
        });
        this.prelude.push(token.source);
        this.atDirectives = true;
        break;
      case "document": {
        const doc = composeDoc(this.options, this.directives, token, this.onError);
        if (this.atDirectives && !doc.directives.docStart)
          this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
        this.decorate(doc, false);
        if (this.doc)
          yield this.doc;
        this.doc = doc;
        this.atDirectives = false;
        break;
      }
      case "byte-order-mark":
      case "space":
        break;
      case "comment":
      case "newline":
        this.prelude.push(token.source);
        break;
      case "error": {
        const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
        const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
        if (this.atDirectives || !this.doc)
          this.errors.push(error);
        else
          this.doc.errors.push(error);
        break;
      }
      case "doc-end": {
        if (!this.doc) {
          const msg = "Unexpected doc-end without preceding document";
          this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
          break;
        }
        this.doc.directives.docEnd = true;
        const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
        this.decorate(this.doc, true);
        if (end.comment) {
          const dc = this.doc.comment;
          this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
        }
        this.doc.range[2] = end.offset;
        break;
      }
      default:
        this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
    }
  }
  /**
   * Call at end of input to yield any remaining document.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *end(forceDoc = false, endOffset = -1) {
    if (this.doc) {
      this.decorate(this.doc, true);
      yield this.doc;
      this.doc = null;
    } else if (forceDoc) {
      const opts = Object.assign({ _directives: this.directives }, this.options);
      const doc = new Document(void 0, opts);
      if (this.atDirectives)
        this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
      doc.range = [0, endOffset, endOffset];
      this.decorate(doc, false);
      yield doc;
    }
  }
};

// node_modules/yaml/browser/dist/parse/cst-visit.js
var BREAK2 = Symbol("break visit");
var SKIP3 = Symbol("skip children");
var REMOVE2 = Symbol("remove item");
function visit2(cst, visitor) {
  if ("type" in cst && cst.type === "document")
    cst = { start: cst.start, value: cst.value };
  _visit(Object.freeze([]), cst, visitor);
}
visit2.BREAK = BREAK2;
visit2.SKIP = SKIP3;
visit2.REMOVE = REMOVE2;
visit2.itemAtPath = (cst, path) => {
  let item = cst;
  for (const [field2, index] of path) {
    const tok = item == null ? void 0 : item[field2];
    if (tok && "items" in tok) {
      item = tok.items[index];
    } else
      return void 0;
  }
  return item;
};
visit2.parentCollection = (cst, path) => {
  const parent = visit2.itemAtPath(cst, path.slice(0, -1));
  const field2 = path[path.length - 1][0];
  const coll = parent == null ? void 0 : parent[field2];
  if (coll && "items" in coll)
    return coll;
  throw new Error("Parent collection not found");
};
function _visit(path, item, visitor) {
  let ctrl = visitor(item, path);
  if (typeof ctrl === "symbol")
    return ctrl;
  for (const field2 of ["key", "value"]) {
    const token = item[field2];
    if (token && "items" in token) {
      for (let i = 0; i < token.items.length; ++i) {
        const ci = _visit(Object.freeze(path.concat([[field2, i]])), token.items[i], visitor);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK2)
          return BREAK2;
        else if (ci === REMOVE2) {
          token.items.splice(i, 1);
          i -= 1;
        }
      }
      if (typeof ctrl === "function" && field2 === "key")
        ctrl = ctrl(item, path);
    }
  }
  return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
}

// node_modules/yaml/browser/dist/parse/cst.js
var BOM = "\uFEFF";
var DOCUMENT = "";
var FLOW_END = "";
var SCALAR2 = "";
function tokenType(source) {
  switch (source) {
    case BOM:
      return "byte-order-mark";
    case DOCUMENT:
      return "doc-mode";
    case FLOW_END:
      return "flow-error-end";
    case SCALAR2:
      return "scalar";
    case "---":
      return "doc-start";
    case "...":
      return "doc-end";
    case "":
    case "\n":
    case "\r\n":
      return "newline";
    case "-":
      return "seq-item-ind";
    case "?":
      return "explicit-key-ind";
    case ":":
      return "map-value-ind";
    case "{":
      return "flow-map-start";
    case "}":
      return "flow-map-end";
    case "[":
      return "flow-seq-start";
    case "]":
      return "flow-seq-end";
    case ",":
      return "comma";
  }
  switch (source[0]) {
    case " ":
    case "	":
      return "space";
    case "#":
      return "comment";
    case "%":
      return "directive-line";
    case "*":
      return "alias";
    case "&":
      return "anchor";
    case "!":
      return "tag";
    case "'":
      return "single-quoted-scalar";
    case '"':
      return "double-quoted-scalar";
    case "|":
    case ">":
      return "block-scalar-header";
  }
  return null;
}

// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
  switch (ch) {
    case void 0:
    case " ":
    case "\n":
    case "\r":
    case "	":
      return true;
    default:
      return false;
  }
}
var hexDigits = new Set("0123456789ABCDEFabcdef");
var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
var flowIndicatorChars = new Set(",[]{}");
var invalidAnchorChars = new Set(" ,[]{}\n\r	");
var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
var Lexer = class {
  constructor() {
    this.atEnd = false;
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    this.buffer = "";
    this.flowKey = false;
    this.flowLevel = 0;
    this.indentNext = 0;
    this.indentValue = 0;
    this.lineEndPos = null;
    this.next = null;
    this.pos = 0;
  }
  /**
   * Generate YAML tokens from the `source` string. If `incomplete`,
   * a part of the last line may be left as a buffer for the next call.
   *
   * @returns A generator of lexical tokens
   */
  *lex(source, incomplete = false) {
    var _a2;
    if (source) {
      if (typeof source !== "string")
        throw TypeError("source is not a string");
      this.buffer = this.buffer ? this.buffer + source : source;
      this.lineEndPos = null;
    }
    this.atEnd = !incomplete;
    let next = (_a2 = this.next) != null ? _a2 : "stream";
    while (next && (incomplete || this.hasChars(1)))
      next = yield* this.parseNext(next);
  }
  atLineEnd() {
    let i = this.pos;
    let ch = this.buffer[i];
    while (ch === " " || ch === "	")
      ch = this.buffer[++i];
    if (!ch || ch === "#" || ch === "\n")
      return true;
    if (ch === "\r")
      return this.buffer[i + 1] === "\n";
    return false;
  }
  charAt(n) {
    return this.buffer[this.pos + n];
  }
  continueScalar(offset) {
    let ch = this.buffer[offset];
    if (this.indentNext > 0) {
      let indent = 0;
      while (ch === " ")
        ch = this.buffer[++indent + offset];
      if (ch === "\r") {
        const next = this.buffer[indent + offset + 1];
        if (next === "\n" || !next && !this.atEnd)
          return offset + indent + 1;
      }
      return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
    }
    if (ch === "-" || ch === ".") {
      const dt = this.buffer.substr(offset, 3);
      if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
        return -1;
    }
    return offset;
  }
  getLine() {
    let end = this.lineEndPos;
    if (typeof end !== "number" || end !== -1 && end < this.pos) {
      end = this.buffer.indexOf("\n", this.pos);
      this.lineEndPos = end;
    }
    if (end === -1)
      return this.atEnd ? this.buffer.substring(this.pos) : null;
    if (this.buffer[end - 1] === "\r")
      end -= 1;
    return this.buffer.substring(this.pos, end);
  }
  hasChars(n) {
    return this.pos + n <= this.buffer.length;
  }
  setNext(state) {
    this.buffer = this.buffer.substring(this.pos);
    this.pos = 0;
    this.lineEndPos = null;
    this.next = state;
    return null;
  }
  peek(n) {
    return this.buffer.substr(this.pos, n);
  }
  *parseNext(next) {
    switch (next) {
      case "stream":
        return yield* this.parseStream();
      case "line-start":
        return yield* this.parseLineStart();
      case "block-start":
        return yield* this.parseBlockStart();
      case "doc":
        return yield* this.parseDocument();
      case "flow":
        return yield* this.parseFlowCollection();
      case "quoted-scalar":
        return yield* this.parseQuotedScalar();
      case "block-scalar":
        return yield* this.parseBlockScalar();
      case "plain-scalar":
        return yield* this.parsePlainScalar();
    }
  }
  *parseStream() {
    let line2 = this.getLine();
    if (line2 === null)
      return this.setNext("stream");
    if (line2[0] === BOM) {
      yield* this.pushCount(1);
      line2 = line2.substring(1);
    }
    if (line2[0] === "%") {
      let dirEnd = line2.length;
      let cs = line2.indexOf("#");
      while (cs !== -1) {
        const ch = line2[cs - 1];
        if (ch === " " || ch === "	") {
          dirEnd = cs - 1;
          break;
        } else {
          cs = line2.indexOf("#", cs + 1);
        }
      }
      while (true) {
        const ch = line2[dirEnd - 1];
        if (ch === " " || ch === "	")
          dirEnd -= 1;
        else
          break;
      }
      const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
      yield* this.pushCount(line2.length - n);
      this.pushNewline();
      return "stream";
    }
    if (this.atLineEnd()) {
      const sp = yield* this.pushSpaces(true);
      yield* this.pushCount(line2.length - sp);
      yield* this.pushNewline();
      return "stream";
    }
    yield DOCUMENT;
    return yield* this.parseLineStart();
  }
  *parseLineStart() {
    const ch = this.charAt(0);
    if (!ch && !this.atEnd)
      return this.setNext("line-start");
    if (ch === "-" || ch === ".") {
      if (!this.atEnd && !this.hasChars(4))
        return this.setNext("line-start");
      const s = this.peek(3);
      if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
        yield* this.pushCount(3);
        this.indentValue = 0;
        this.indentNext = 0;
        return s === "---" ? "doc" : "stream";
      }
    }
    this.indentValue = yield* this.pushSpaces(false);
    if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
      this.indentNext = this.indentValue;
    return yield* this.parseBlockStart();
  }
  *parseBlockStart() {
    const [ch0, ch1] = this.peek(2);
    if (!ch1 && !this.atEnd)
      return this.setNext("block-start");
    if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
      const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
      this.indentNext = this.indentValue + 1;
      this.indentValue += n;
      return yield* this.parseBlockStart();
    }
    return "doc";
  }
  *parseDocument() {
    yield* this.pushSpaces(true);
    const line2 = this.getLine();
    if (line2 === null)
      return this.setNext("doc");
    let n = yield* this.pushIndicators();
    switch (line2[n]) {
      case "#":
        yield* this.pushCount(line2.length - n);
      // fallthrough
      case void 0:
        yield* this.pushNewline();
        return yield* this.parseLineStart();
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel = 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        return "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "doc";
      case '"':
      case "'":
        return yield* this.parseQuotedScalar();
      case "|":
      case ">":
        n += yield* this.parseBlockScalarHeader();
        n += yield* this.pushSpaces(true);
        yield* this.pushCount(line2.length - n);
        yield* this.pushNewline();
        return yield* this.parseBlockScalar();
      default:
        return yield* this.parsePlainScalar();
    }
  }
  *parseFlowCollection() {
    let nl, sp;
    let indent = -1;
    do {
      nl = yield* this.pushNewline();
      if (nl > 0) {
        sp = yield* this.pushSpaces(false);
        this.indentValue = indent = sp;
      } else {
        sp = 0;
      }
      sp += yield* this.pushSpaces(true);
    } while (nl + sp > 0);
    const line2 = this.getLine();
    if (line2 === null)
      return this.setNext("flow");
    if (indent !== -1 && indent < this.indentNext && line2[0] !== "#" || indent === 0 && (line2.startsWith("---") || line2.startsWith("...")) && isEmpty(line2[3])) {
      const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line2[0] === "]" || line2[0] === "}");
      if (!atFlowEndMarker) {
        this.flowLevel = 0;
        yield FLOW_END;
        return yield* this.parseLineStart();
      }
    }
    let n = 0;
    while (line2[n] === ",") {
      n += yield* this.pushCount(1);
      n += yield* this.pushSpaces(true);
      this.flowKey = false;
    }
    n += yield* this.pushIndicators();
    switch (line2[n]) {
      case void 0:
        return "flow";
      case "#":
        yield* this.pushCount(line2.length - n);
        return "flow";
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel += 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        this.flowKey = true;
        this.flowLevel -= 1;
        return this.flowLevel ? "flow" : "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "flow";
      case '"':
      case "'":
        this.flowKey = true;
        return yield* this.parseQuotedScalar();
      case ":": {
        const next = this.charAt(1);
        if (this.flowKey || isEmpty(next) || next === ",") {
          this.flowKey = false;
          yield* this.pushCount(1);
          yield* this.pushSpaces(true);
          return "flow";
        }
      }
      // fallthrough
      default:
        this.flowKey = false;
        return yield* this.parsePlainScalar();
    }
  }
  *parseQuotedScalar() {
    const quote2 = this.charAt(0);
    let end = this.buffer.indexOf(quote2, this.pos + 1);
    if (quote2 === "'") {
      while (end !== -1 && this.buffer[end + 1] === "'")
        end = this.buffer.indexOf("'", end + 2);
    } else {
      while (end !== -1) {
        let n = 0;
        while (this.buffer[end - 1 - n] === "\\")
          n += 1;
        if (n % 2 === 0)
          break;
        end = this.buffer.indexOf('"', end + 1);
      }
    }
    const qb = this.buffer.substring(0, end);
    let nl = qb.indexOf("\n", this.pos);
    if (nl !== -1) {
      while (nl !== -1) {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = qb.indexOf("\n", cs);
      }
      if (nl !== -1) {
        end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
      }
    }
    if (end === -1) {
      if (!this.atEnd)
        return this.setNext("quoted-scalar");
      end = this.buffer.length;
    }
    yield* this.pushToIndex(end + 1, false);
    return this.flowLevel ? "flow" : "doc";
  }
  *parseBlockScalarHeader() {
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    let i = this.pos;
    while (true) {
      const ch = this.buffer[++i];
      if (ch === "+")
        this.blockScalarKeep = true;
      else if (ch > "0" && ch <= "9")
        this.blockScalarIndent = Number(ch) - 1;
      else if (ch !== "-")
        break;
    }
    return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
  }
  *parseBlockScalar() {
    let nl = this.pos - 1;
    let indent = 0;
    let ch;
    loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
      switch (ch) {
        case " ":
          indent += 1;
          break;
        case "\n":
          nl = i2;
          indent = 0;
          break;
        case "\r": {
          const next = this.buffer[i2 + 1];
          if (!next && !this.atEnd)
            return this.setNext("block-scalar");
          if (next === "\n")
            break;
        }
        // fallthrough
        default:
          break loop;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("block-scalar");
    if (indent >= this.indentNext) {
      if (this.blockScalarIndent === -1)
        this.indentNext = indent;
      else {
        this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
      }
      do {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = this.buffer.indexOf("\n", cs);
      } while (nl !== -1);
      if (nl === -1) {
        if (!this.atEnd)
          return this.setNext("block-scalar");
        nl = this.buffer.length;
      }
    }
    let i = nl + 1;
    ch = this.buffer[i];
    while (ch === " ")
      ch = this.buffer[++i];
    if (ch === "	") {
      while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
        ch = this.buffer[++i];
      nl = i - 1;
    } else if (!this.blockScalarKeep) {
      do {
        let i2 = nl - 1;
        let ch2 = this.buffer[i2];
        if (ch2 === "\r")
          ch2 = this.buffer[--i2];
        const lastChar = i2;
        while (ch2 === " ")
          ch2 = this.buffer[--i2];
        if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
          nl = i2;
        else
          break;
      } while (true);
    }
    yield SCALAR2;
    yield* this.pushToIndex(nl + 1, true);
    return yield* this.parseLineStart();
  }
  *parsePlainScalar() {
    const inFlow = this.flowLevel > 0;
    let end = this.pos - 1;
    let i = this.pos - 1;
    let ch;
    while (ch = this.buffer[++i]) {
      if (ch === ":") {
        const next = this.buffer[i + 1];
        if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
          break;
        end = i;
      } else if (isEmpty(ch)) {
        let next = this.buffer[i + 1];
        if (ch === "\r") {
          if (next === "\n") {
            i += 1;
            ch = "\n";
            next = this.buffer[i + 1];
          } else
            end = i;
        }
        if (next === "#" || inFlow && flowIndicatorChars.has(next))
          break;
        if (ch === "\n") {
          const cs = this.continueScalar(i + 1);
          if (cs === -1)
            break;
          i = Math.max(i, cs - 2);
        }
      } else {
        if (inFlow && flowIndicatorChars.has(ch))
          break;
        end = i;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("plain-scalar");
    yield SCALAR2;
    yield* this.pushToIndex(end + 1, true);
    return inFlow ? "flow" : "doc";
  }
  *pushCount(n) {
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos += n;
      return n;
    }
    return 0;
  }
  *pushToIndex(i, allowEmpty) {
    const s = this.buffer.slice(this.pos, i);
    if (s) {
      yield s;
      this.pos += s.length;
      return s.length;
    } else if (allowEmpty)
      yield "";
    return 0;
  }
  *pushIndicators() {
    switch (this.charAt(0)) {
      case "!":
        return (yield* this.pushTag()) + (yield* this.pushSpaces(true)) + (yield* this.pushIndicators());
      case "&":
        return (yield* this.pushUntil(isNotAnchorChar)) + (yield* this.pushSpaces(true)) + (yield* this.pushIndicators());
      case "-":
      // this is an error
      case "?":
      // this is an error outside flow collections
      case ":": {
        const inFlow = this.flowLevel > 0;
        const ch1 = this.charAt(1);
        if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
          if (!inFlow)
            this.indentNext = this.indentValue + 1;
          else if (this.flowKey)
            this.flowKey = false;
          return (yield* this.pushCount(1)) + (yield* this.pushSpaces(true)) + (yield* this.pushIndicators());
        }
      }
    }
    return 0;
  }
  *pushTag() {
    if (this.charAt(1) === "<") {
      let i = this.pos + 2;
      let ch = this.buffer[i];
      while (!isEmpty(ch) && ch !== ">")
        ch = this.buffer[++i];
      return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
    } else {
      let i = this.pos + 1;
      let ch = this.buffer[i];
      while (ch) {
        if (tagChars.has(ch))
          ch = this.buffer[++i];
        else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
          ch = this.buffer[i += 3];
        } else
          break;
      }
      return yield* this.pushToIndex(i, false);
    }
  }
  *pushNewline() {
    const ch = this.buffer[this.pos];
    if (ch === "\n")
      return yield* this.pushCount(1);
    else if (ch === "\r" && this.charAt(1) === "\n")
      return yield* this.pushCount(2);
    else
      return 0;
  }
  *pushSpaces(allowTabs) {
    let i = this.pos - 1;
    let ch;
    do {
      ch = this.buffer[++i];
    } while (ch === " " || allowTabs && ch === "	");
    const n = i - this.pos;
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos = i;
    }
    return n;
  }
  *pushUntil(test) {
    let i = this.pos;
    let ch = this.buffer[i];
    while (!test(ch))
      ch = this.buffer[++i];
    return yield* this.pushToIndex(i, false);
  }
};

// node_modules/yaml/browser/dist/parse/line-counter.js
var LineCounter = class {
  constructor() {
    this.lineStarts = [];
    this.addNewLine = (offset) => this.lineStarts.push(offset);
    this.linePos = (offset) => {
      let low = 0;
      let high = this.lineStarts.length;
      while (low < high) {
        const mid = low + high >> 1;
        if (this.lineStarts[mid] < offset)
          low = mid + 1;
        else
          high = mid;
      }
      if (this.lineStarts[low] === offset)
        return { line: low + 1, col: 1 };
      if (low === 0)
        return { line: 0, col: offset };
      const start = this.lineStarts[low - 1];
      return { line: low, col: offset - start + 1 };
    };
  }
};

// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list2, type) {
  for (let i = 0; i < list2.length; ++i)
    if (list2[i].type === type)
      return true;
  return false;
}
function findNonEmptyIndex(list2) {
  for (let i = 0; i < list2.length; ++i) {
    switch (list2[i].type) {
      case "space":
      case "comment":
      case "newline":
        break;
      default:
        return i;
    }
  }
  return -1;
}
function isFlowToken(token) {
  switch (token == null ? void 0 : token.type) {
    case "alias":
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "flow-collection":
      return true;
    default:
      return false;
  }
}
function getPrevProps(parent) {
  var _a2;
  switch (parent.type) {
    case "document":
      return parent.start;
    case "block-map": {
      const it = parent.items[parent.items.length - 1];
      return (_a2 = it.sep) != null ? _a2 : it.start;
    }
    case "block-seq":
      return parent.items[parent.items.length - 1].start;
    /* istanbul ignore next should not happen */
    default:
      return [];
  }
}
function getFirstKeyStartProps(prev) {
  var _a2;
  if (prev.length === 0)
    return [];
  let i = prev.length;
  loop: while (--i >= 0) {
    switch (prev[i].type) {
      case "doc-start":
      case "explicit-key-ind":
      case "map-value-ind":
      case "seq-item-ind":
      case "newline":
        break loop;
    }
  }
  while (((_a2 = prev[++i]) == null ? void 0 : _a2.type) === "space") {
  }
  return prev.splice(i, prev.length);
}
function fixFlowSeqItems(fc) {
  if (fc.start.type === "flow-seq-start") {
    for (const it of fc.items) {
      if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
        if (it.key)
          it.value = it.key;
        delete it.key;
        if (isFlowToken(it.value)) {
          if (it.value.end)
            Array.prototype.push.apply(it.value.end, it.sep);
          else
            it.value.end = it.sep;
        } else
          Array.prototype.push.apply(it.start, it.sep);
        delete it.sep;
      }
    }
  }
}
var Parser2 = class {
  /**
   * @param onNewLine - If defined, called separately with the start position of
   *   each new line (in `parse()`, including the start of input).
   */
  constructor(onNewLine) {
    this.atNewLine = true;
    this.atScalar = false;
    this.indent = 0;
    this.offset = 0;
    this.onKeyLine = false;
    this.stack = [];
    this.source = "";
    this.type = "";
    this.lexer = new Lexer();
    this.onNewLine = onNewLine;
  }
  /**
   * Parse `source` as a YAML stream.
   * If `incomplete`, a part of the last line may be left as a buffer for the next call.
   *
   * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
   *
   * @returns A generator of tokens representing each directive, document, and other structure.
   */
  *parse(source, incomplete = false) {
    if (this.onNewLine && this.offset === 0)
      this.onNewLine(0);
    for (const lexeme of this.lexer.lex(source, incomplete))
      yield* this.next(lexeme);
    if (!incomplete)
      yield* this.end();
  }
  /**
   * Advance the parser by the `source` of one lexical token.
   */
  *next(source) {
    this.source = source;
    if (this.atScalar) {
      this.atScalar = false;
      yield* this.step();
      this.offset += source.length;
      return;
    }
    const type = tokenType(source);
    if (!type) {
      const message = `Not a YAML token: ${source}`;
      yield* this.pop({ type: "error", offset: this.offset, message, source });
      this.offset += source.length;
    } else if (type === "scalar") {
      this.atNewLine = false;
      this.atScalar = true;
      this.type = "scalar";
    } else {
      this.type = type;
      yield* this.step();
      switch (type) {
        case "newline":
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine)
            this.onNewLine(this.offset + source.length);
          break;
        case "space":
          if (this.atNewLine && source[0] === " ")
            this.indent += source.length;
          break;
        case "explicit-key-ind":
        case "map-value-ind":
        case "seq-item-ind":
          if (this.atNewLine)
            this.indent += source.length;
          break;
        case "doc-mode":
        case "flow-error-end":
          return;
        default:
          this.atNewLine = false;
      }
      this.offset += source.length;
    }
  }
  /** Call at end of input to push out any remaining constructions */
  *end() {
    while (this.stack.length > 0)
      yield* this.pop();
  }
  get sourceToken() {
    const st = {
      type: this.type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
    return st;
  }
  *step() {
    const top = this.peek(1);
    if (this.type === "doc-end" && (!top || top.type !== "doc-end")) {
      while (this.stack.length > 0)
        yield* this.pop();
      this.stack.push({
        type: "doc-end",
        offset: this.offset,
        source: this.source
      });
      return;
    }
    if (!top)
      return yield* this.stream();
    switch (top.type) {
      case "document":
        return yield* this.document(top);
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return yield* this.scalar(top);
      case "block-scalar":
        return yield* this.blockScalar(top);
      case "block-map":
        return yield* this.blockMap(top);
      case "block-seq":
        return yield* this.blockSequence(top);
      case "flow-collection":
        return yield* this.flowCollection(top);
      case "doc-end":
        return yield* this.documentEnd(top);
    }
    yield* this.pop();
  }
  peek(n) {
    return this.stack[this.stack.length - n];
  }
  *pop(error) {
    const token = error != null ? error : this.stack.pop();
    if (!token) {
      const message = "Tried to pop an empty stack";
      yield { type: "error", offset: this.offset, source: "", message };
    } else if (this.stack.length === 0) {
      yield token;
    } else {
      const top = this.peek(1);
      if (token.type === "block-scalar") {
        token.indent = "indent" in top ? top.indent : 0;
      } else if (token.type === "flow-collection" && top.type === "document") {
        token.indent = 0;
      }
      if (token.type === "flow-collection")
        fixFlowSeqItems(token);
      switch (top.type) {
        case "document":
          top.value = token;
          break;
        case "block-scalar":
          top.props.push(token);
          break;
        case "block-map": {
          const it = top.items[top.items.length - 1];
          if (it.value) {
            top.items.push({ start: [], key: token, sep: [] });
            this.onKeyLine = true;
            return;
          } else if (it.sep) {
            it.value = token;
          } else {
            Object.assign(it, { key: token, sep: [] });
            this.onKeyLine = !it.explicitKey;
            return;
          }
          break;
        }
        case "block-seq": {
          const it = top.items[top.items.length - 1];
          if (it.value)
            top.items.push({ start: [], value: token });
          else
            it.value = token;
          break;
        }
        case "flow-collection": {
          const it = top.items[top.items.length - 1];
          if (!it || it.value)
            top.items.push({ start: [], key: token, sep: [] });
          else if (it.sep)
            it.value = token;
          else
            Object.assign(it, { key: token, sep: [] });
          return;
        }
        /* istanbul ignore next should not happen */
        default:
          yield* this.pop();
          yield* this.pop(token);
      }
      if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
        const last = token.items[token.items.length - 1];
        if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
          if (top.type === "document")
            top.end = last.start;
          else
            top.items.push({ start: last.start });
          token.items.splice(-1, 1);
        }
      }
    }
  }
  *stream() {
    switch (this.type) {
      case "directive-line":
        yield { type: "directive", offset: this.offset, source: this.source };
        return;
      case "byte-order-mark":
      case "space":
      case "comment":
      case "newline":
        yield this.sourceToken;
        return;
      case "doc-mode":
      case "doc-start": {
        const doc = {
          type: "document",
          offset: this.offset,
          start: []
        };
        if (this.type === "doc-start")
          doc.start.push(this.sourceToken);
        this.stack.push(doc);
        return;
      }
    }
    yield {
      type: "error",
      offset: this.offset,
      message: `Unexpected ${this.type} token in YAML stream`,
      source: this.source
    };
  }
  *document(doc) {
    if (doc.value)
      return yield* this.lineEnd(doc);
    switch (this.type) {
      case "doc-start": {
        if (findNonEmptyIndex(doc.start) !== -1) {
          yield* this.pop();
          yield* this.step();
        } else
          doc.start.push(this.sourceToken);
        return;
      }
      case "anchor":
      case "tag":
      case "space":
      case "comment":
      case "newline":
        doc.start.push(this.sourceToken);
        return;
    }
    const bv = this.startBlockValue(doc);
    if (bv)
      this.stack.push(bv);
    else {
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML document`,
        source: this.source
      };
    }
  }
  *scalar(scalar) {
    if (this.type === "map-value-ind") {
      const prev = getPrevProps(this.peek(2));
      const start = getFirstKeyStartProps(prev);
      let sep;
      if (scalar.end) {
        sep = scalar.end;
        sep.push(this.sourceToken);
        delete scalar.end;
      } else
        sep = [this.sourceToken];
      const map2 = {
        type: "block-map",
        offset: scalar.offset,
        indent: scalar.indent,
        items: [{ start, key: scalar, sep }]
      };
      this.onKeyLine = true;
      this.stack[this.stack.length - 1] = map2;
    } else
      yield* this.lineEnd(scalar);
  }
  *blockScalar(scalar) {
    switch (this.type) {
      case "space":
      case "comment":
      case "newline":
        scalar.props.push(this.sourceToken);
        return;
      case "scalar":
        scalar.source = this.source;
        this.atNewLine = true;
        this.indent = 0;
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        yield* this.pop();
        break;
      /* istanbul ignore next should not happen */
      default:
        yield* this.pop();
        yield* this.step();
    }
  }
  *blockMap(map2) {
    var _a2;
    const it = map2.items[map2.items.length - 1];
    switch (this.type) {
      case "newline":
        this.onKeyLine = false;
        if (it.value) {
          const end = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if ((last == null ? void 0 : last.type) === "comment")
            end == null ? void 0 : end.push(this.sourceToken);
          else
            map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          it.start.push(this.sourceToken);
        }
        return;
      case "space":
      case "comment":
        if (it.value) {
          map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          if (this.atIndentedComment(it.start, map2.indent)) {
            const prev = map2.items[map2.items.length - 2];
            const end = (_a2 = prev == null ? void 0 : prev.value) == null ? void 0 : _a2.end;
            if (Array.isArray(end)) {
              Array.prototype.push.apply(end, it.start);
              end.push(this.sourceToken);
              map2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
    }
    if (this.indent >= map2.indent) {
      const atMapIndent = !this.onKeyLine && this.indent === map2.indent;
      const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
      let start = [];
      if (atNextItem && it.sep && !it.value) {
        const nl = [];
        for (let i = 0; i < it.sep.length; ++i) {
          const st = it.sep[i];
          switch (st.type) {
            case "newline":
              nl.push(i);
              break;
            case "space":
              break;
            case "comment":
              if (st.indent > map2.indent)
                nl.length = 0;
              break;
            default:
              nl.length = 0;
          }
        }
        if (nl.length >= 2)
          start = it.sep.splice(nl[1]);
      }
      switch (this.type) {
        case "anchor":
        case "tag":
          if (atNextItem || it.value) {
            start.push(this.sourceToken);
            map2.items.push({ start });
            this.onKeyLine = true;
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "explicit-key-ind":
          if (!it.sep && !it.explicitKey) {
            it.start.push(this.sourceToken);
            it.explicitKey = true;
          } else if (atNextItem || it.value) {
            start.push(this.sourceToken);
            map2.items.push({ start, explicitKey: true });
          } else {
            this.stack.push({
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken], explicitKey: true }]
            });
          }
          this.onKeyLine = true;
          return;
        case "map-value-ind":
          if (it.explicitKey) {
            if (!it.sep) {
              if (includesToken(it.start, "newline")) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else {
                const start2 = getFirstKeyStartProps(it.start);
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                });
              }
            } else if (it.value) {
              map2.items.push({ start: [], key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start, key: null, sep: [this.sourceToken] }]
              });
            } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
              const start2 = getFirstKeyStartProps(it.start);
              const key = it.key;
              const sep = it.sep;
              sep.push(this.sourceToken);
              delete it.key;
              delete it.sep;
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: start2, key, sep }]
              });
            } else if (start.length > 0) {
              it.sep = it.sep.concat(start, this.sourceToken);
            } else {
              it.sep.push(this.sourceToken);
            }
          } else {
            if (!it.sep) {
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            } else if (it.value || atNextItem) {
              map2.items.push({ start, key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [], key: null, sep: [this.sourceToken] }]
              });
            } else {
              it.sep.push(this.sourceToken);
            }
          }
          this.onKeyLine = true;
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (atNextItem || it.value) {
            map2.items.push({ start, key: fs, sep: [] });
            this.onKeyLine = true;
          } else if (it.sep) {
            this.stack.push(fs);
          } else {
            Object.assign(it, { key: fs, sep: [] });
            this.onKeyLine = true;
          }
          return;
        }
        default: {
          const bv = this.startBlockValue(map2);
          if (bv) {
            if (atMapIndent && bv.type !== "block-seq") {
              map2.items.push({ start });
            }
            this.stack.push(bv);
            return;
          }
        }
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *blockSequence(seq2) {
    var _a2;
    const it = seq2.items[seq2.items.length - 1];
    switch (this.type) {
      case "newline":
        if (it.value) {
          const end = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if ((last == null ? void 0 : last.type) === "comment")
            end == null ? void 0 : end.push(this.sourceToken);
          else
            seq2.items.push({ start: [this.sourceToken] });
        } else
          it.start.push(this.sourceToken);
        return;
      case "space":
      case "comment":
        if (it.value)
          seq2.items.push({ start: [this.sourceToken] });
        else {
          if (this.atIndentedComment(it.start, seq2.indent)) {
            const prev = seq2.items[seq2.items.length - 2];
            const end = (_a2 = prev == null ? void 0 : prev.value) == null ? void 0 : _a2.end;
            if (Array.isArray(end)) {
              Array.prototype.push.apply(end, it.start);
              end.push(this.sourceToken);
              seq2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
      case "anchor":
      case "tag":
        if (it.value || this.indent <= seq2.indent)
          break;
        it.start.push(this.sourceToken);
        return;
      case "seq-item-ind":
        if (this.indent !== seq2.indent)
          break;
        if (it.value || includesToken(it.start, "seq-item-ind"))
          seq2.items.push({ start: [this.sourceToken] });
        else
          it.start.push(this.sourceToken);
        return;
    }
    if (this.indent > seq2.indent) {
      const bv = this.startBlockValue(seq2);
      if (bv) {
        this.stack.push(bv);
        return;
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *flowCollection(fc) {
    const it = fc.items[fc.items.length - 1];
    if (this.type === "flow-error-end") {
      let top;
      do {
        yield* this.pop();
        top = this.peek(1);
      } while (top && top.type === "flow-collection");
    } else if (fc.end.length === 0) {
      switch (this.type) {
        case "comma":
        case "explicit-key-ind":
          if (!it || it.sep)
            fc.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
        case "map-value-ind":
          if (!it || it.value)
            fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            Object.assign(it, { key: null, sep: [this.sourceToken] });
          return;
        case "space":
        case "comment":
        case "newline":
        case "anchor":
        case "tag":
          if (!it || it.value)
            fc.items.push({ start: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            it.start.push(this.sourceToken);
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (!it || it.value)
            fc.items.push({ start: [], key: fs, sep: [] });
          else if (it.sep)
            this.stack.push(fs);
          else
            Object.assign(it, { key: fs, sep: [] });
          return;
        }
        case "flow-map-end":
        case "flow-seq-end":
          fc.end.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(fc);
      if (bv)
        this.stack.push(bv);
      else {
        yield* this.pop();
        yield* this.step();
      }
    } else {
      const parent = this.peek(2);
      if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
        yield* this.pop();
        yield* this.step();
      } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        fixFlowSeqItems(fc);
        const sep = fc.end.splice(1, fc.end.length);
        sep.push(this.sourceToken);
        const map2 = {
          type: "block-map",
          offset: fc.offset,
          indent: fc.indent,
          items: [{ start, key: fc, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map2;
      } else {
        yield* this.lineEnd(fc);
      }
    }
  }
  flowScalar(type) {
    if (this.onNewLine) {
      let nl = this.source.indexOf("\n") + 1;
      while (nl !== 0) {
        this.onNewLine(this.offset + nl);
        nl = this.source.indexOf("\n", nl) + 1;
      }
    }
    return {
      type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
  }
  startBlockValue(parent) {
    switch (this.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return this.flowScalar(this.type);
      case "block-scalar-header":
        return {
          type: "block-scalar",
          offset: this.offset,
          indent: this.indent,
          props: [this.sourceToken],
          source: ""
        };
      case "flow-map-start":
      case "flow-seq-start":
        return {
          type: "flow-collection",
          offset: this.offset,
          indent: this.indent,
          start: this.sourceToken,
          items: [],
          end: []
        };
      case "seq-item-ind":
        return {
          type: "block-seq",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: [this.sourceToken] }]
        };
      case "explicit-key-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        start.push(this.sourceToken);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, explicitKey: true }]
        };
      }
      case "map-value-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, key: null, sep: [this.sourceToken] }]
        };
      }
    }
    return null;
  }
  atIndentedComment(start, indent) {
    if (this.type !== "comment")
      return false;
    if (this.indent <= indent)
      return false;
    return start.every((st) => st.type === "newline" || st.type === "space");
  }
  *documentEnd(docEnd) {
    if (this.type !== "doc-mode") {
      if (docEnd.end)
        docEnd.end.push(this.sourceToken);
      else
        docEnd.end = [this.sourceToken];
      if (this.type === "newline")
        yield* this.pop();
    }
  }
  *lineEnd(token) {
    switch (this.type) {
      case "comma":
      case "doc-start":
      case "doc-end":
      case "flow-seq-end":
      case "flow-map-end":
      case "map-value-ind":
        yield* this.pop();
        yield* this.step();
        break;
      case "newline":
        this.onKeyLine = false;
      // fallthrough
      case "space":
      case "comment":
      default:
        if (token.end)
          token.end.push(this.sourceToken);
        else
          token.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
    }
  }
};

// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
  const prettyErrors = options.prettyErrors !== false;
  const lineCounter = options.lineCounter || prettyErrors && new LineCounter() || null;
  return { lineCounter, prettyErrors };
}
function parseDocument(source, options = {}) {
  const { lineCounter, prettyErrors } = parseOptions(options);
  const parser = new Parser2(lineCounter == null ? void 0 : lineCounter.addNewLine);
  const composer = new Composer(options);
  let doc = null;
  for (const _doc of composer.compose(parser.parse(source), true, source.length)) {
    if (!doc)
      doc = _doc;
    else if (doc.options.logLevel !== "silent") {
      doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
      break;
    }
  }
  if (prettyErrors && lineCounter) {
    doc.errors.forEach(prettifyError(source, lineCounter));
    doc.warnings.forEach(prettifyError(source, lineCounter));
  }
  return doc;
}

// src/yaml-patch.ts
var isPlainObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var isScalarValue2 = (v) => v === null || ["string", "number", "boolean"].includes(typeof v);
var same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var optsFor = (text2) => ({ lineWidth: 0, flowCollectionPadding: /[[{] /.test(text2) || !/[[{]/.test(text2) });
function patchYaml(source, next) {
  const chunks = splitTopLevel(source);
  if (!chunks || !isPlainObj(next)) return patchDocument(source, next);
  const out = [chunks.prefix];
  const seen = /* @__PURE__ */ new Set();
  for (const c of chunks.items) {
    seen.add(c.key);
    if (!(c.key in next) || next[c.key] === void 0) continue;
    out.push(same(c.value, next[c.key]) ? c.text : ensureNewline(patchDocument(c.text, { [c.key]: next[c.key] })));
  }
  const added = Object.fromEntries(Object.entries(next).filter(([k, v]) => !seen.has(k) && v !== void 0));
  if (Object.keys(added).length) {
    const doc = new Document(added);
    if (out.length && !out[out.length - 1].endsWith("\n")) out.push("\n");
    out.push(doc.toString(optsFor(source)));
  }
  return out.join("");
}
var ensureNewline = (s) => s.endsWith("\n") ? s : `${s}
`;
function splitTopLevel(source) {
  var _a2, _b2;
  const whole = parseDocument(source);
  if (whole.errors.length) throw new Error(whole.errors[0].message);
  const data = (_a2 = whole.toJS()) != null ? _a2 : {};
  if (!isPlainObj(data)) return null;
  const lines2 = source.split(/(?<=\n)/);
  const starts = [];
  for (const [i, l] of lines2.entries()) {
    const m = l.match(/^([^\s#\-?:][^:]*?|"[^"]+"|'[^']+'):(\s|$)/);
    if (m) starts.push({ line: i, key: m[1].replace(/^["']|["']$/g, "") });
  }
  if (starts.length !== Object.keys(data).length || starts.some((s) => !(s.key in data))) return null;
  const begin = starts.map((s) => {
    let b = s.line;
    while (b > 0 && /^\s*(#.*)?\r?\n?$/.test(lines2[b - 1]) && !starts.some((x) => x.line === b - 1)) b--;
    return b;
  });
  const items = starts.map((s, i) => ({
    key: s.key,
    value: data[s.key],
    text: lines2.slice(begin[i], i + 1 < starts.length ? begin[i + 1] : lines2.length).join("")
  }));
  return { prefix: lines2.slice(0, (_b2 = begin[0]) != null ? _b2 : lines2.length).join(""), items };
}
function patchDocument(source, next) {
  var _a2;
  const doc = parseDocument(source);
  if (doc.errors.length) throw new Error(doc.errors[0].message);
  const prev = (_a2 = doc.toJS()) != null ? _a2 : {};
  if (!isMap(doc.contents) || !isPlainObj(prev) || !isPlainObj(next)) {
    return new Document(next).toString(optsFor(source));
  }
  patchMap(doc, doc.contents, prev, next);
  return doc.toString(optsFor(source));
}
function patchable(node, prev, next) {
  if (isMap(node)) return isPlainObj(prev) && isPlainObj(next);
  if (isSeq(node)) return Array.isArray(prev) && Array.isArray(next);
  if (isScalar(node)) return isScalarValue2(prev) && isScalarValue2(next);
  return false;
}
function patchValue(doc, node, prev, next) {
  if (isMap(node)) patchMap(doc, node, prev, next);
  else if (isSeq(node)) {
    patchSeq(doc, node, prev, next);
    if (node.flow && next.some((x) => x !== null && typeof x === "object")) node.flow = false;
  } else if (isScalar(node)) node.value = next;
}
function patchMap(doc, node, prev, next) {
  for (const key of Object.keys(prev)) if (!(key in next) || next[key] === void 0) node.delete(key);
  for (const [key, value] of Object.entries(next)) {
    if (value === void 0) continue;
    if (!(key in prev)) {
      node.set(key, doc.createNode(value));
      continue;
    }
    if (same(prev[key], value)) continue;
    const child = node.get(key, true);
    if (patchable(child, prev[key], value)) patchValue(doc, child, prev[key], value);
    else node.set(key, doc.createNode(value));
  }
}
function patchSeq(doc, node, prev, next) {
  if (next.length === prev.length - 1) {
    const i = prev.findIndex((_, k) => same([...prev.slice(0, k), ...prev.slice(k + 1)], next));
    if (i !== -1) return void node.items.splice(i, 1);
  }
  if (next.length === prev.length + 1) {
    const i = next.findIndex((_, k) => same([...next.slice(0, k), ...next.slice(k + 1)], prev));
    if (i !== -1) return void node.items.splice(i, 0, doc.createNode(next[i]));
  }
  const common = Math.min(prev.length, next.length);
  for (let i = 0; i < common; i++) {
    if (same(prev[i], next[i])) continue;
    const child = node.get(i, true);
    if (patchable(child, prev[i], next[i])) patchValue(doc, child, prev[i], next[i]);
    else node.set(i, doc.createNode(next[i]));
  }
  if (next.length > prev.length) for (const item of next.slice(prev.length)) node.add(doc.createNode(item));
  else node.items.splice(next.length);
}

// src/store.ts
var BLOCK_RE = /^```character[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/m;
var STATE_KEY = "cs";
function parseCharacter(source) {
  const parsed = (0, import_obsidian18.parseYaml)(source);
  if (parsed === null || parsed === void 0) return {};
  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("the block must contain key: value fields");
  }
  return parsed;
}
var CharacterStore = class {
  constructor(app) {
    this.app = app;
  }
  findBlock(text2) {
    const m = BLOCK_RE.exec(text2);
    if (!m) return null;
    const start = m.index + m[0].indexOf("\n") + 1;
    return { source: m[1], start, end: start + m[1].length };
  }
  /** Stan z frontmattera (z pamięci podręcznej metadanych — synchronicznie). */
  getState(file) {
    var _a2;
    const fm = (_a2 = this.app.metadataCache.getFileCache(file)) == null ? void 0 : _a2.frontmatter;
    const raw = fm == null ? void 0 : fm[STATE_KEY];
    return raw && typeof raw === "object" ? { ...raw } : {};
  }
  async hasCharacter(file) {
    if (file.extension !== "md") return false;
    return this.findBlock(await this.app.vault.cachedRead(file)) !== null;
  }
  /** Zwraca postać, `null` gdy w pliku nie ma bloku, albo rzuca błąd YAML. */
  async load(file) {
    const block = this.findBlock(await this.app.vault.cachedRead(file));
    if (!block) return null;
    return { file, data: parseCharacter(block.source), state: this.getState(file) };
  }
  /** Wszystkie notatki z kartą postaci w vaulcie. */
  async findCharacters() {
    const out = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (await this.hasCharacter(file)) out.push(file);
    }
    return out.sort((a, b) => a.basename.localeCompare(b.basename, "pl"));
  }
  /**
   * Zmienia stałe dane w bloku (np. biegłości, ekwipunek, edycja karty). Zmieniane są tylko
   * wartości, które się różnią — komentarze i formatowanie użytkownika zostają (patchYaml).
   * Gdy blok ma błąd YAML, zapisujemy go na nowo przez stringifyYaml.
   */
  async updateData(file, fn) {
    await this.app.vault.process(file, (text2) => {
      const block = this.findBlock(text2);
      if (!block) return text2;
      const next = fn(parseCharacter(block.source));
      let yaml;
      try {
        yaml = patchYaml(block.source, next);
      } catch (e) {
        yaml = (0, import_obsidian18.stringifyYaml)(next);
      }
      return text2.slice(0, block.start) + yaml + text2.slice(block.end);
    });
  }
  /** Zmienia zmienny stan (HP, sloty, przygotowane czary) we frontmatterze. */
  async updateState(file, fn) {
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      const raw = fm[STATE_KEY];
      const state = raw && typeof raw === "object" ? raw : {};
      fn(state);
      fm[STATE_KEY] = state;
    });
  }
  /** Krótki odpoczynek — reguły w rules.applyShortRest. Zwraca liczbę wydanych kości wytrzymałości. */
  async shortRest(file, data, input) {
    let spent = 0;
    await this.updateState(file, (s) => void (spent = applyShortRest(s, data, input)));
    return spent;
  }
  /** Długi odpoczynek — reguły w rules.applyLongRest. */
  async longRest(file, data) {
    await this.updateState(file, (s) => applyLongRest(s, data));
  }
};

// src/template-suggest.ts
var import_obsidian19 = require("obsidian");
var TemplateSuggest = class extends import_obsidian19.EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }
  onTrigger(cursor, editor, _file) {
    var _a2, _b2;
    const line2 = editor.getLine(cursor.line).slice(0, cursor.ch);
    const open = line2.lastIndexOf("{{");
    if (open < 0 || line2.indexOf("}}", open) >= 0 || line2[open - 1] === "\\") return null;
    const inner = line2.slice(open + 2);
    if (inner.includes("@")) return null;
    const name = (_b2 = (_a2 = /[a-z_][a-z0-9_.]*$/i.exec(inner)) == null ? void 0 : _a2[0]) != null ? _b2 : "";
    const before = inner.slice(0, inner.length - name.length);
    if (before.trim() && !/[+\-*/(,:\s]$/.test(before)) return null;
    return { start: { line: cursor.line, ch: cursor.ch - name.length }, end: cursor, query: name };
  }
  async getSuggestions(ctx) {
    var _a2;
    let vars = null;
    const custom2 = [];
    if (ctx.file) {
      const loaded = await this.plugin.store.load(ctx.file).catch(() => null);
      if (loaded) {
        vars = templateVars(loaded.data, loaded.state);
        for (const f of (_a2 = loaded.data.custom) != null ? _a2 : []) custom2.push({ name: `custom.${f.id.toLowerCase()}`, desc: `custom field: ${f.name}` });
      }
    }
    const all = [
      ...VARIABLES.map((v) => ({ ...v, value: vars == null ? void 0 : vars[v.name] })),
      ...custom2.map((c) => ({ ...c, value: vars == null ? void 0 : vars[c.name] })),
      ...FUNCTIONS.map((f) => ({ ...f, fn: true }))
    ];
    const q = ctx.query.toLowerCase();
    const starts = all.filter((i) => i.name.startsWith(q));
    const contains = all.filter((i) => !i.name.startsWith(q) && (i.name.includes(q) || i.desc.toLowerCase().includes(q)));
    return [...starts, ...contains].slice(0, 40);
  }
  renderSuggestion(item, el) {
    el.addClass("cs-suggest");
    el.createDiv({ text: `${item.fn ? `${item.name}(\u2026)` : item.name}${item.value !== void 0 ? ` = ${item.value}` : ""}` });
    el.createDiv({ text: item.desc, cls: "cs-label" });
  }
  selectSuggestion(item) {
    const ctx = this.context;
    if (!ctx) return;
    const { editor, start, end } = ctx;
    const line2 = editor.getLine(start.line);
    const inner = line2.slice(line2.lastIndexOf("{{", start.ch) + 2, start.ch);
    const insert = item.fn ? `${item.name}(` : item.name;
    const close = !item.fn && !inner.trim() && !line2.slice(end.ch).includes("}}") ? "}}" : "";
    editor.replaceRange(insert + close, start, end);
    editor.setCursor({ line: start.line, ch: start.ch + insert.length + close.length });
  }
};

// src/types.ts
var DEFAULT_SECTIONS = [
  "header",
  "combat",
  "abilities",
  "skills",
  "attacks",
  "spellcasting",
  "spells",
  "inventory",
  "coins",
  "features",
  "feats",
  "proficiencies",
  "personality",
  "custom",
  "notes"
];
var DEFAULT_SETTINGS = {
  pinnedCharacter: null,
  sheet: {
    defaultSections: [...DEFAULT_SECTIONS],
    presets: {
      fight: ["hp", "combat", "attacks"],
      stats: ["abilities", "skills"],
      magic: ["spellcasting", "spells"],
      party: ["header", "ac", "hp", "passive", "conditions"]
    },
    layout: "full",
    rolls: false,
    hideState: true
  },
  rollMode: "normal",
  encounter: { round: 1, activeId: null, combatants: [] },
  compendium: {
    folder: "Assets/5etools",
    autoLink: true,
    overwrite: "skip",
    statblocks: true,
    images: true,
    imageBase: "",
    homebrewSource: "Homebrew",
    provider: "open5e",
    urls: { open5e: "https://api.open5e.com", dnd5eapi: "https://www.dnd5eapi.co", "5etools": "" },
    sources: { open5e: [], dnd5eapi: ["srd-2014"], "5etools": [] },
    materials: ["spell", "item"],
    library: {
      kind: "",
      location: "",
      imageBase: "",
      books: [],
      imported: {},
      materials: ["spell", "item", "monster"],
      reprints: "newest",
      images: "tokens",
      ribbon: true
    }
  }
};

// src/views/character-view.ts
var import_obsidian20 = require("obsidian");
var VIEW_CHARACTER = "dnd-character-sheet-view";
var CharacterView = class extends import_obsidian20.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.file = null;
    this.inner = null;
    this.renderToken = 0;
  }
  getViewType() {
    return VIEW_CHARACTER;
  }
  getDisplayText() {
    return this.file ? `Character: ${this.file.basename}` : "Character sheet";
  }
  getIcon() {
    return "user";
  }
  async onOpen() {
    this.registerEvent(this.app.workspace.on("file-open", () => this.refresh()));
    this.registerEvent(
      this.app.metadataCache.on("changed", (f) => {
        var _a2;
        if (f.path === ((_a2 = this.file) == null ? void 0 : _a2.path)) this.refresh();
      })
    );
    this.registerEvent(this.plugin.compendium.on("changed", () => this.refresh()));
    await this.refresh();
  }
  async onClose() {
    this.contentEl.empty();
  }
  /** Wybiera, którą postać pokazać. */
  async pickFile() {
    const pinned = this.plugin.settings.pinnedCharacter;
    if (pinned) {
      const f = this.app.vault.getAbstractFileByPath(pinned);
      if (f instanceof import_obsidian20.TFile) return f;
    }
    const active = this.app.workspace.getActiveFile();
    if (active && await this.plugin.store.hasCharacter(active)) return active;
    if (this.file && this.app.vault.getAbstractFileByPath(this.file.path)) return this.file;
    return null;
  }
  async refresh() {
    var _a2, _b2;
    const token = ++this.renderToken;
    const file = await this.pickFile();
    let loaded = null;
    let error = null;
    if (file) {
      try {
        loaded = await this.plugin.store.load(file);
      } catch (e) {
        error = e.message;
      }
    }
    if (token !== this.renderToken) return;
    this.file = file;
    if (this.inner) this.removeChild(this.inner);
    this.inner = this.addChild(new import_obsidian20.Component());
    const el = this.contentEl;
    el.empty();
    el.addClass("cs-view");
    const bar = el.createDiv({ cls: "cs-view-bar" });
    const title = bar.createDiv({ cls: "cs-view-title", text: file ? file.basename : "No character" });
    if (file) {
      title.addClass("cs-clickable");
      this.inner.registerDomEvent(title, "click", () => this.app.workspace.getLeaf(false).openFile(file));
    }
    const isPinned = !!file && this.plugin.settings.pinnedCharacter === file.path;
    const pin = bar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": isPinned ? "Unpin" : "Pin this character" } });
    (0, import_obsidian20.setIcon)(pin, isPinned ? "pin-off" : "pin");
    pin.toggleClass("is-active", isPinned);
    pin.disabled = !file;
    this.inner.registerDomEvent(pin, "click", () => {
      var _a3;
      return this.plugin.setPinned(isPinned ? null : (_a3 = file == null ? void 0 : file.path) != null ? _a3 : null);
    });
    if (error) {
      el.createDiv({ cls: "cs-error", text: `YAML error in the character sheet: ${error}` });
    } else if (!loaded) {
      el.createDiv({
        cls: "cs-empty",
        text: "Open a note with a ```character block, or pin a character, to see its sheet here."
      });
      const create = el.createEl("button", { text: "+ New character", cls: "cs-btn mod-cta cs-add-row" });
      this.inner.registerDomEvent(create, "click", () => this.plugin.newCharacter());
    } else {
      const s = this.plugin.settings.sheet;
      const view = resolveView(void 0, s.defaultSections, s.presets, s.layout);
      renderSheet(
        el,
        { plugin: this.plugin, component: this.inner, file: loaded.file, data: loaded.data, state: loaded.state, inView: true, layout: view.layout, filters: {}, showTitle: true },
        view.ids,
        true
      );
    }
    (_b2 = (_a2 = this.leaf).updateHeader) == null ? void 0 : _b2.call(_a2);
  }
};

// src/views/initiative-view.ts
var import_obsidian21 = require("obsidian");
var VIEW_INITIATIVE = "dnd-initiative-tracker";
var InitiativeView = class extends import_obsidian21.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    /** Komponent na jedno narysowanie — zdarzenia DOM sprzątają się przy następnym render(). */
    this.ui = new import_obsidian21.Component();
  }
  getViewType() {
    return VIEW_INITIATIVE;
  }
  getDisplayText() {
    return "Initiative";
  }
  getIcon() {
    return "swords";
  }
  get enc() {
    return this.plugin.encounter;
  }
  async onOpen() {
    this.registerEvent(this.app.workspace.on(EVENT_ENCOUNTER, () => this.render()));
    this.registerEvent(
      this.app.metadataCache.on("changed", (f) => {
        if (this.enc.state.combatants.some((c) => c.file === f.path)) this.render();
      })
    );
    this.render();
  }
  async onClose() {
    this.contentEl.empty();
  }
  iconButton(parent, icon, label, onClick) {
    const b = parent.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label } });
    (0, import_obsidian21.setIcon)(b, icon);
    this.ui.registerDomEvent(b, "click", onClick);
    return b;
  }
  render() {
    this.removeChild(this.ui);
    this.ui = this.addChild(new import_obsidian21.Component());
    const el = this.contentEl;
    el.empty();
    el.addClass("cs-view", "cs-init-view");
    const state = this.enc.state;
    const tools = el.createDiv({ cls: "cs-init-tools" });
    const add = tools.createDiv({ cls: "cs-init-group" });
    this.iconButton(add, "user-plus", "Add character", async () => {
      const files = await this.plugin.store.findCharacters();
      if (!files.length) {
        new import_obsidian21.Notice("There are no notes with a ```character block in the vault.");
        return;
      }
      new CharacterSuggestModal(this.app, files, (f) => this.enc.addCharacter(f)).open();
    });
    this.iconButton(add, "users", "Add party (characters with party: true)", () => this.enc.addParty());
    this.iconButton(add, "skull", "Add monsters", () => new MonsterModal(this.app, (m) => this.enc.addMonsters(m)).open());
    this.iconButton(add, "book-open", "Add monster from compendium", () => {
      const hits = this.plugin.compendium.list("monster");
      if (!hits.length) {
        new import_obsidian21.Notice("The compendium has no monsters yet \u2014 import them in the plugin settings.");
        return;
      }
      new MonsterSuggestModal(this.app, hits, (hit) => {
        var _a2, _b2;
        const fm = hit.fm;
        const n = (k) => typeof fm[k] === "number" ? fm[k] : void 0;
        new MonsterModal(this.app, (m) => this.enc.addMonsters(m), {
          name: typeof fm.name === "string" ? fm.name : hit.file.basename,
          initBonus: (_a2 = n("init_bonus")) != null ? _a2 : 0,
          hp: typeof fm.hit_dice === "string" ? fm.hit_dice.replace(/\s+/g, "") : String((_b2 = n("hp")) != null ? _b2 : 1),
          ac: n("ac"),
          note: hit.file.path
        }).open();
      }).open();
    });
    const flow = tools.createDiv({ cls: "cs-init-group" });
    this.iconButton(flow, "dice", "Roll initiative for everyone (new encounter)", () => this.enc.rollInitiative(false));
    this.iconButton(flow, "dice-1", "Roll initiative only for those missing it", () => this.enc.rollInitiative(true));
    this.iconButton(flow, "chevron-left", "Previous turn", () => this.enc.previousTurn());
    this.iconButton(flow, "chevron-right", "Next turn", () => this.enc.nextTurn());
    this.iconButton(flow, "trash-2", "Clear encounter", () => {
      if (!state.combatants.length) return;
      if (confirm("Remove everyone from the encounter?")) this.enc.clear();
    });
    el.createDiv({ cls: "cs-init-round", text: `Round ${state.round}` });
    const list2 = this.enc.sorted();
    if (!list2.length) {
      el.createDiv({
        cls: "cs-empty",
        text: 'Add characters and monsters, then roll initiative. The "To combat" button on a character sheet adds it here too.'
      });
      return;
    }
    const table = el.createDiv({ cls: "cs-init-list" });
    for (const c of list2) this.renderCombatant(table, c, c.id === state.activeId);
  }
  renderCombatant(parent, c, active) {
    var _a2, _b2, _c;
    const hp2 = this.enc.hpOf(c);
    const temp = this.enc.tempOf(c);
    const row = parent.createDiv({ cls: "cs-init-row" });
    if (active) row.addClass("is-active");
    if (hp2 <= 0 && ((_a2 = c.hpMax) != null ? _a2 : 0) > 0) row.addClass("is-down");
    const init = row.createEl("input", { cls: "cs-init-value" });
    init.type = "number";
    init.value = c.initiative === null ? "" : String(c.initiative);
    init.placeholder = fmt(c.initBonus);
    init.setAttr("aria-label", "Initiative");
    this.ui.registerDomEvent(init, "change", () => {
      const v = parseInt(init.value, 10);
      this.enc.setInitiative(c.id, Number.isNaN(v) ? null : v);
    });
    const info = row.createDiv({ cls: "cs-init-info" });
    const name = info.createDiv({ cls: "cs-init-name", text: c.name });
    const notePath = (_b2 = c.file) != null ? _b2 : c.note;
    if (notePath) {
      name.addClass("cs-clickable");
      if (c.file) name.addClass("is-pc");
      this.ui.registerDomEvent(name, "click", () => {
        const f = this.app.vault.getAbstractFileByPath(notePath);
        if (f instanceof import_obsidian21.TFile) this.app.workspace.getLeaf(false).openFile(f);
      });
    }
    info.createDiv({ cls: "cs-label", text: [c.ac !== void 0 ? `AC ${c.ac}` : null, c.file ? "character" : null].filter(Boolean).join(" \xB7 ") });
    const hpEl = row.createDiv({ cls: "cs-init-hp" });
    const hpLine = hpEl.createDiv({ cls: "cs-strong", text: `${hp2}/${(_c = c.hpMax) != null ? _c : "?"}` });
    if (temp) hpLine.createSpan({ text: ` +${temp}`, cls: "cs-init-temp", attr: { title: "PW tymczasowe" } });
    const ctrl = hpEl.createDiv({ cls: "cs-init-hp-ctrl" });
    const minus = ctrl.createEl("button", { text: "\u2212", attr: { "aria-label": "Damage" } });
    const amount = ctrl.createEl("input", { cls: "cs-init-amount" });
    amount.type = "number";
    amount.min = "1";
    amount.placeholder = "1";
    const plus = ctrl.createEl("button", { text: "+", attr: { "aria-label": "Healing" } });
    const value = () => Math.max(1, parseInt(amount.value, 10) || 1);
    this.ui.registerDomEvent(minus, "click", () => this.enc.changeHp(c.id, -value()));
    this.ui.registerDomEvent(plus, "click", () => this.enc.changeHp(c.id, value()));
    this.iconButton(row, "x", "Remove from encounter", () => this.enc.remove(c.id));
  }
};

// main.ts
var DICE_ROLLER_ID = "obsidian-dice-roller";
var TEMPLATE = `\`\`\`character
name: Mira of the Vale
race: Half-Elf
class: Cleric
level: 3
background: Acolyte
party: true
ac: 16
hp: 24
hp_max: 24
speed: 30 ft.
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
attacks:
  - name: Mace
    ability: str
    damage: 1d6
spellcasting:
  ability: wis
  slots: { 1: 4, 2: 2 }
spells:
  - name: Sacred Flame
    level: 0
    damage: 1d8
  - name: Cure Wounds
    level: 1
    prepared: true
    damage: 1d8+3
  - name: Bless
    level: 1
    prepared: true
    concentration: true
  - name: Spiritual Weapon
    level: 2
inventory:
  - name: Mace
    equipped: true
  - name: Shield
    equipped: true
  - name: Potion of Healing
    qty: 2
features:
  - name: Channel Divinity
    desc: Turn Undead.
    uses: 1
    recharge: short
hit_dice: 3d8
coins: { gp: 15, sp: 4 }
proficiencies:
  armor: [light, medium, shields]
  weapons: simple
  languages: [Common, Elvish]
personality:
  ideals: Mercy for everyone.
custom:
  - id: grace
    name: Goddess's Grace
    type: counter
    max: 3
    recharge: long
\`\`\`
`;
var CharacterSheetPlugin = class extends import_obsidian22.Plugin {
  constructor() {
    super(...arguments);
    this.settings = structuredClone(DEFAULT_SETTINGS);
    this.libraryRibbon = null;
    /* ---------- tryb edycji karty ---------- */
    /** Szkice edytowanych postaci (ścieżka notatki → dane). Zapis do pliku dopiero po „Save”. */
    this.drafts = /* @__PURE__ */ new Map();
  }
  async onload() {
    await this.loadSettings();
    this.store = new CharacterStore(this.app);
    this.templates = new TemplateNotes(this);
    this.encounter = new EncounterController(this);
    this.compendium = new CompendiumIndex(this.app, () => this.settings.compendium.folder);
    this.providers = createProviders(createIo(this.app));
    this.addSettingTab(new CharacterSheetSettingTab(this.app, this));
    this.registerEditorSuggest(new TemplateSuggest(this));
    this.registerEditorSuggest(new CompendiumEditorSuggest(this));
    this.registerMarkdownPostProcessor((el, ctx) => this.templates.process(el, ctx));
    this.app.workspace.onLayoutReady(() => this.compendium.rebuild());
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (this.compendium.isCompendiumFile(file)) this.compendium.rebuildSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file instanceof import_obsidian22.TFile && this.compendium.isCompendiumFile(file)) this.compendium.rebuildSoon();
      })
    );
    this.registerHoverLinkSource(HOVER_SOURCE, { display: "D&D Character Sheet", defaultMod: true });
    this.registerView(VIEW_CHARACTER, (leaf) => new CharacterView(leaf, this));
    this.registerView(VIEW_INITIATIVE, (leaf) => new InitiativeView(leaf, this));
    this.registerMarkdownCodeBlockProcessor("character", (source, el, ctx) => {
      let data;
      try {
        data = parseCharacter(source);
      } catch (e) {
        el.createDiv({ cls: "cs-error", text: `YAML error in the character sheet: ${e.message}` });
        return;
      }
      ctx.addChild(new CharacterBlock(el, this, data, ctx.sourcePath));
    });
    this.registerMarkdownCodeBlockProcessor("cs", (source, el, ctx) => {
      ctx.addChild(new CsViewBlock(el, this, source, ctx.sourcePath));
    });
    this.addRibbonIcon("user", "Character sheet panel", () => this.openView(VIEW_CHARACTER));
    this.addRibbonIcon("swords", "Initiative tracker", () => this.openView(VIEW_INITIATIVE));
    this.updateLibraryRibbon();
    this.updateStateVisibility();
    this.register(() => document.body.removeClass("cs-hide-state"));
    const onActive = (id, name, run) => this.addCommand({
      id,
      name,
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || file.extension !== "md") return false;
        if (!checking) run(file);
        return true;
      }
    });
    this.addCommand({ id: "new-character", name: "New character (blank sheet in a new note)", callback: () => this.newCharacter() });
    this.addCommand({
      id: "insert-blank-character-sheet",
      name: "Insert blank character sheet",
      // Imię z nazwy notatki, reszta do wpisania
      editorCallback: (editor, ctx) => {
        var _a2, _b2;
        return editor.replaceSelection("```character\n" + blankCharacterYaml({ name: (_b2 = (_a2 = ctx.file) == null ? void 0 : _a2.basename) != null ? _b2 : "" }) + "```\n");
      }
    });
    this.addCommand({
      id: "insert-character-sheet",
      name: "Insert example character (Mira, cleric)",
      editorCallback: (editor) => editor.replaceSelection(TEMPLATE)
    });
    this.addCommand({ id: "open-character-view", name: "Open character sheet panel", callback: () => this.openView(VIEW_CHARACTER) });
    this.addCommand({ id: "open-initiative-view", name: "Open initiative tracker", callback: () => this.openView(VIEW_INITIATIVE) });
    onActive("pin-character", "Pin current character to the panel", (f) => this.pinIfCharacter(f));
    onActive("edit-character", "Edit character sheet (current note) \u2014 save if already editing", (f) => this.toggleEdit(f));
    onActive("short-rest", "Short rest (current character)", (f) => this.shortRest(f));
    onActive("long-rest", "Long rest (current character)", (f) => this.longRest(f));
    onActive("add-to-encounter", "Add current character to the encounter", (f) => this.encounter.addCharacter(f));
    this.addCommand({ id: "next-turn", name: "Next turn", callback: () => this.encounter.nextTurn() });
    this.addCommand({ id: "previous-turn", name: "Previous turn", callback: () => this.encounter.previousTurn() });
    this.addCommand({ id: "import-compendium", name: "Import compendium content", callback: () => new ImportModal(this).open() });
    this.addCommand({ id: "open-5etools-library", name: "5etools Library (choose books)", callback: () => new LibraryModal(this).open() });
    this.addCommand({ id: "homebrew-spell", name: "Homebrew creator: spell", callback: () => new HomebrewModal(this, "spell").open() });
    this.addCommand({ id: "homebrew-item", name: "Homebrew creator: item", callback: () => new HomebrewModal(this, "item").open() });
    this.addCommand({ id: "homebrew-monster", name: "Homebrew creator: monster", callback: () => new HomebrewModal(this, "monster").open() });
    this.addCommand({ id: "cycle-roll-mode", name: "Cycle advantage/disadvantage", callback: () => this.cycleRollMode() });
    this.registerEvent(
      this.app.vault.on("rename", async (file, oldPath) => {
        if (this.settings.pinnedCharacter === oldPath) await this.setPinned(file.path);
        await this.encounter.renameFile(oldPath, file.path);
        this.compendium.rebuildSoon();
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", async (file) => {
        if (this.settings.pinnedCharacter === file.path) await this.setPinned(null);
      })
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (this.settings.encounter.combatants.some((c) => c.file === file.path)) this.encounter.syncCharacter(file);
      })
    );
  }
  /* ---------- ustawienia ---------- */
  async loadSettings() {
    var _a2, _b2, _c, _d, _e, _f, _g, _h;
    const saved = (_a2 = await this.loadData()) != null ? _a2 : {};
    const defaults = structuredClone(DEFAULT_SETTINGS);
    const comp = saved.compendium;
    this.settings = {
      ...defaults,
      ...saved,
      sheet: {
        ...defaults.sheet,
        ...(_b2 = saved.sheet) != null ? _b2 : {},
        presets: migratePresets((_d = (_c = saved.sheet) == null ? void 0 : _c.presets) != null ? _d : {}, defaults.sheet.presets)
      },
      encounter: { ...defaults.encounter, ...(_e = saved.encounter) != null ? _e : {} },
      compendium: {
        ...defaults.compendium,
        ...comp != null ? comp : {},
        urls: { ...defaults.compendium.urls, ...(_f = comp == null ? void 0 : comp.urls) != null ? _f : {} },
        sources: { ...defaults.compendium.sources, ...(_g = comp == null ? void 0 : comp.sources) != null ? _g : {} },
        library: { ...defaults.compendium.library, ...(_h = comp == null ? void 0 : comp.library) != null ? _h : {} }
      }
    };
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  /** Pokazuje albo chowa ikonę Biblioteki 5etools na pasku bocznym (ustawienie `library.ribbon`). */
  updateLibraryRibbon() {
    const show = this.settings.compendium.library.ribbon;
    if (show && !this.libraryRibbon) {
      this.libraryRibbon = this.addRibbonIcon("library", "5etools Library", () => new LibraryModal(this).open());
    } else if (!show && this.libraryRibbon) {
      this.libraryRibbon.remove();
      this.libraryRibbon = null;
    }
  }
  /** „Nowa postać”: okno z imieniem, klasą i poziomem → nowa notatka z pustą kartą, od razu otwarta. */
  newCharacter() {
    new NewCharacterModal(this.app, async ({ name, className, level }) => {
      var _a2;
      const active = this.app.workspace.getActiveFile();
      const folder = this.app.fileManager.getNewFileParent((_a2 = active == null ? void 0 : active.path) != null ? _a2 : "");
      const base = name.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || "New character";
      let path = (0, import_obsidian22.normalizePath)(`${folder.path}/${base}.md`);
      for (let i = 2; this.app.vault.getAbstractFileByPath(path); i++) path = (0, import_obsidian22.normalizePath)(`${folder.path}/${base} ${i}.md`);
      const file = await this.app.vault.create(path, "```character\n" + blankCharacterYaml({ name, className, level }) + "```\n\n## Notes\n\n");
      await this.app.workspace.getLeaf(false).openFile(file);
      new import_obsidian22.Notice(`Created character: ${name}. Fill in ability scores, AC and HP in the character block.`);
    }).open();
  }
  startEdit(file, data) {
    if (!this.drafts.has(file.path)) this.drafts.set(file.path, structuredClone(data));
    this.refreshSheets();
  }
  /** Zmiana szkicu z przerysowaniem kart (np. dodanie albo usunięcie wiersza). */
  editDraft(file, fn) {
    const d = this.drafts.get(file.path);
    if (!d) return;
    this.drafts.set(file.path, fn(d));
    this.refreshSheets();
  }
  async saveEdit(file) {
    var _a2;
    const d = this.drafts.get(file.path);
    if (!d) return;
    try {
      await this.store.updateData(file, () => cleanCharacter(d));
    } catch (e) {
      new import_obsidian22.Notice(`Could not save the character: ${e.message}`);
      return;
    }
    this.drafts.delete(file.path);
    this.refreshSheets();
    new import_obsidian22.Notice(`Saved: ${(_a2 = d.name) != null ? _a2 : file.basename}`);
  }
  cancelEdit(file) {
    this.drafts.delete(file.path);
    this.refreshSheets();
  }
  /** Komenda: tryb edycji dla postaci z bieżącej notatki (albo zapis, gdy już trwa). */
  async toggleEdit(file) {
    if (this.drafts.has(file.path)) return void await this.saveEdit(file);
    const loaded = await this.loadForAction(file);
    if (loaded) this.startEdit(file, loaded.data);
  }
  /** Chowa (albo pokazuje) stan karty `cs` w panelu Właściwości — dane dalej są w notatce. */
  updateStateVisibility() {
    document.body.toggleClass("cs-hide-state", this.settings.sheet.hideState);
  }
  /** Przerysowuje karty (np. po zmianie ustawień kompendium lub karty). */
  refreshSheets() {
    this.compendium.trigger("changed");
  }
  /* ---------- rzuty ---------- */
  roll(label, bonus) {
    const r = d20(this.settings.rollMode);
    const tag = r.value === 20 ? " \u2014 CRITICAL!" : r.value === 1 ? " \u2014 natural 1!" : "";
    new import_obsidian22.Notice(`${label}: ${r.value + bonus}  (${r.detail} ${fmt(bonus)})${tag}`);
  }
  async cycleRollMode() {
    this.settings.rollMode = nextRollMode(this.settings.rollMode);
    await this.saveSettings();
    this.app.workspace.trigger(EVENT_ROLL_MODE);
    new import_obsidian22.Notice(`Roll mode: ${ROLL_MODE_LABELS[this.settings.rollMode]}`);
  }
  diceRollerEnabled() {
    var _a2;
    const plugins = this.app.plugins;
    return !!((_a2 = plugins == null ? void 0 : plugins.enabledPlugins) == null ? void 0 : _a2.has(DICE_ROLLER_ID));
  }
  /* ---------- panele ---------- */
  async openView(type) {
    const leaf = await this.app.workspace.ensureSideLeaf(type, "right", { active: true, reveal: true });
    await this.app.workspace.revealLeaf(leaf);
  }
  async setPinned(path) {
    this.settings.pinnedCharacter = path;
    await this.saveSettings();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_CHARACTER)) {
      if (leaf.view instanceof CharacterView) await leaf.view.refresh();
    }
  }
  async pinIfCharacter(file) {
    if (!await this.store.hasCharacter(file)) {
      new import_obsidian22.Notice("This note has no ```character block.");
      return;
    }
    await this.setPinned(file.path);
    await this.openView(VIEW_CHARACTER);
    new import_obsidian22.Notice(`Pinned: ${file.basename}`);
  }
  /* ---------- odpoczynki ---------- */
  /** Wczytuje postać do akcji; przy braku bloku albo błędzie YAML pokazuje komunikat i zwraca null. */
  async loadForAction(file) {
    try {
      const loaded = await this.store.load(file);
      if (!loaded) new import_obsidian22.Notice("This note has no ```character block.");
      return loaded;
    } catch (e) {
      new import_obsidian22.Notice(`YAML error in the character sheet: ${e.message}`);
      return null;
    }
  }
  /** Krótki odpoczynek: okno z wydanymi kośćmi wytrzymałości i odzyskanymi PW. */
  async shortRest(file) {
    var _a2, _b2;
    const loaded = await this.loadForAction(file);
    if (!loaded) return;
    const { data, state } = loaded;
    const name = (_a2 = data.name) != null ? _a2 : file.basename;
    const total = hitDiceTotal(data);
    new ShortRestModal(
      this.app,
      {
        name,
        hitDiceLeft: Math.max(0, total - ((_b2 = state.hit_dice_used) != null ? _b2 : 0)),
        hitDiceTotal: total,
        die: hitDieType(data),
        conMod: abilityMods(data).con,
        rolls: this.settings.sheet.rolls
      },
      async (input) => {
        const spent = await this.store.shortRest(file, data, input);
        const parts = [
          input.healed > 0 && `+${input.healed} HP`,
          spent > 0 && `Hit Dice spent: ${spent}`,
          "short-rest features recharged"
        ].filter(Boolean);
        new import_obsidian22.Notice(`${name}: short rest \u2014 ${parts.join(", ")}.`);
      }
    ).open();
  }
  async longRest(file) {
    var _a2;
    const loaded = await this.loadForAction(file);
    if (!loaded) return;
    await this.store.longRest(file, loaded.data);
    new import_obsidian22.Notice(`${(_a2 = loaded.data.name) != null ? _a2 : file.basename}: long rest \u2014 HP, spell slots, feature uses and Hit Dice restored.`);
  }
};
