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
var import_obsidian18 = require("obsidian");

// src/blocks.ts
var import_obsidian3 = require("obsidian");

// src/view-config.ts
var SECTION_LABELS = {
  header: "Nag\u0142\xF3wek",
  combat: "Walka",
  hp: "Punkty wytrzyma\u0142o\u015Bci",
  ac: "KP",
  passive: "Pasywna percepcja",
  conditions: "Stany",
  abilities: "Cechy",
  saves: "Rzuty obronne",
  skills: "Umiej\u0119tno\u015Bci",
  attacks: "Ataki",
  spellcasting: "Rzucanie czar\xF3w",
  spells: "Czary",
  inventory: "Ekwipunek",
  coins: "Monety",
  features: "Zdolno\u015Bci",
  feats: "Atuty",
  proficiencies: "Bieg\u0142o\u015Bci",
  personality: "Osobowo\u015B\u0107",
  notes: "Notatki",
  custom: "W\u0142asne pola"
};
var SECTION_IDS = Object.keys(SECTION_LABELS);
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
    const presetKey = Object.keys(presets).find((k) => k.toLowerCase() === t.toLowerCase());
    if (presetKey && depth < 3) out.push(...expand(presets[presetKey], presets, errors, depth + 1));
    else if (SECTION_LABELS[t.toLowerCase()]) out.push(t.toLowerCase());
    else if (/^custom\.[\w-]+$/i.test(t)) out.push(`custom.${t.slice(7)}`);
    else errors.push(`Nieznana sekcja lub zestaw \u201E${t}\u201D.`);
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
  if (c.layout !== void 0 && c.layout !== "compact" && c.layout !== "full") errors.push(`Nieznany uk\u0142ad \u201E${String(c.layout)}\u201D \u2014 dost\u0119pne: full, compact.`);
  const filters = {};
  if (c.skills !== void 0) filters.skills = toList(c.skills).map((s) => s.toLowerCase());
  if (isObj(c.spells))
    filters.spells = {
      prepared_only: c.spells.prepared_only === true,
      levels: Array.isArray(c.spells.levels) ? c.spells.levels.filter((x) => typeof x === "number") : void 0
    };
  if (isObj(c.inventory)) filters.inventory = { equipped_only: c.inventory.equipped_only === true };
  if (errors.length) errors.push(`Dost\u0119pne sekcje: ${SECTION_IDS.join(", ")}${Object.keys(presets).length ? `; zestawy: ${Object.keys(presets).join(", ")}` : ""}; w\u0142asne pola: custom.<id>.`);
  return { ids: unique, layout, filters, errors };
}
function parsePresets(text) {
  const out = {};
  for (const line2 of text.split(/\r?\n/)) {
    const m = line2.match(/^\s*([^:#]+?)\s*:\s*(.+)$/);
    if (m) out[m[1]] = toList(m[2]);
  }
  return out;
}
var formatPresets = (p) => Object.entries(p).map(([k, v]) => `${k}: ${v.join(", ")}`).join("\n");

// src/sections/context.ts
var import_obsidian = require("obsidian");

// src/rules.ts
var ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
var ABILITY_LABELS = {
  str: "SI\u0141",
  dex: "ZRC",
  con: "KON",
  int: "INT",
  wis: "MDR",
  cha: "CHA"
};
var SKILLS = {
  acrobatics: { label: "Akrobatyka", ability: "dex" },
  animal_handling: { label: "Opieka nad zwierz\u0119tami", ability: "wis" },
  arcana: { label: "Wiedza tajemna", ability: "int" },
  athletics: { label: "Atletyka", ability: "str" },
  deception: { label: "Oszustwo", ability: "cha" },
  history: { label: "Historia", ability: "int" },
  insight: { label: "Intuicja", ability: "wis" },
  intimidation: { label: "Zastraszanie", ability: "cha" },
  investigation: { label: "\u015Aledztwo", ability: "int" },
  medicine: { label: "Medycyna", ability: "wis" },
  nature: { label: "Natura", ability: "int" },
  perception: { label: "Percepcja", ability: "wis" },
  performance: { label: "Wyst\u0119py", ability: "cha" },
  persuasion: { label: "Perswazja", ability: "cha" },
  religion: { label: "Religia", ability: "int" },
  sleight_of_hand: { label: "Zr\u0119czne d\u0142onie", ability: "dex" },
  stealth: { label: "Skradanie", ability: "dex" },
  survival: { label: "Sztuka przetrwania", ability: "wis" }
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
  var _a;
  return abilityMods(data).dex + ((_a = data.initiative_bonus) != null ? _a : 0);
}
function maxHp(data, state) {
  var _a, _b, _c;
  const base = (_b = (_a = data.hp_max) != null ? _a : data.hp) != null ? _b : 0;
  return Math.max(0, base + ((_c = state == null ? void 0 : state.temp_max_hp) != null ? _c : 0));
}
function currentHp(data, state) {
  var _a, _b;
  const max = maxHp(data, state);
  const hp2 = (_b = (_a = state.hp) != null ? _a : data.hp) != null ? _b : max;
  return max > 0 ? Math.min(hp2, max) : hp2;
}
function applyHpChange(s, delta, current, max) {
  let d = delta;
  if (d < 0 && s.temp_hp) {
    const absorbed = Math.min(s.temp_hp, -d);
    const left = s.temp_hp - absorbed;
    if (left) s.temp_hp = left;
    else delete s.temp_hp;
    d += absorbed;
  }
  s.hp = Math.max(0, Math.min(max, current + d));
}
function hitDiceTotal(data) {
  var _a, _b;
  const m = (_a = data.hit_dice) == null ? void 0 : _a.match(/^\s*(\d+)/);
  return m ? parseInt(m[1], 10) : (_b = data.level) != null ? _b : 1;
}
function hitDieType(data) {
  var _a;
  const m = (_a = data.hit_dice) == null ? void 0 : _a.match(/[dk](\d+)/i);
  return m ? parseInt(m[1], 10) : void 0;
}
var recharges = (recharge, rest) => recharge === "short" || rest === "long" && recharge === "long";
var featureObjects = (data) => {
  var _a, _b;
  return [...(_a = data.features) != null ? _a : [], ...(_b = data.feats) != null ? _b : []].filter((f) => typeof f === "object" && !!f);
};
function resetByRecharge(s, data, rest) {
  var _a;
  if (s.uses) {
    for (const f of featureObjects(data)) if (recharges(f.recharge, rest)) delete s.uses[f.name];
    if (!Object.keys(s.uses).length) delete s.uses;
  }
  if (s.custom) {
    for (const f of (_a = data.custom) != null ? _a : []) if (f.type === "counter" && recharges(f.recharge, rest)) delete s.custom[f.id];
    if (!Object.keys(s.custom).length) delete s.custom;
  }
}
function applyShortRest(s, data, input) {
  var _a, _b;
  const used = (_a = s.hit_dice_used) != null ? _a : 0;
  const spent = Math.max(0, Math.min(Math.floor(input.hitDice) || 0, hitDiceTotal(data) - used));
  if (spent) s.hit_dice_used = used + spent;
  if (input.healed > 0) s.hp = Math.min(maxHp(data, s), currentHp(data, s) + Math.floor(input.healed));
  resetByRecharge(s, data, "short");
  if (((_b = data.spellcasting) == null ? void 0 : _b.recharge) === "short") delete s.slots_used;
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
  return { value, detail: `${mode === "adv" ? "u\u0142atwienie" : "utrudnienie"} [${a}, ${b}]` };
}
var ROLL_MODE_LABELS = {
  normal: "Zwyk\u0142y rzut",
  adv: "U\u0142atwienie",
  dis: "Utrudnienie"
};
var nextRollMode = (m) => m === "normal" ? "adv" : m === "adv" ? "dis" : "normal";
function cycleSkill(data, key) {
  var _a, _b;
  const skills2 = new Set((_a = data.skills) != null ? _a : []);
  const expertise = new Set((_b = data.expertise) != null ? _b : []);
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
  var _a;
  const saves2 = new Set((_a = data.saves) != null ? _a : []);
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
      var _a, _b;
      return ((_a = b.initiative) != null ? _a : -Infinity) - ((_b = a.initiative) != null ? _b : -Infinity) || b.initBonus - a.initBonus || a.name.localeCompare(b.name, "pl");
    }
  );
}
var normalizeSpell = (s) => typeof s === "string" ? { name: s } : s;
var normalizeItem = (i) => typeof i === "string" ? { name: i } : i;
function toggleInventoryFlag(data, index, flag) {
  var _a;
  const inventory2 = ((_a = data.inventory) != null ? _a : []).map((it, i) => {
    if (i !== index) return it;
    const item = { ...normalizeItem(it) };
    if (item[flag]) delete item[flag];
    else item[flag] = true;
    return item;
  });
  return { ...data, inventory: inventory2 };
}

// src/template.ts
var TemplateError = class extends Error {
};
var LITERAL_OPEN = "{\u2060{";
var ABILITY_NAMES = { str: "Si\u0142a", dex: "Zr\u0119czno\u015B\u0107", con: "Kondycja", int: "Inteligencja", wis: "M\u0105dro\u015B\u0107", cha: "Charyzma" };
var VARIABLES = [
  { name: "level", desc: "poziom postaci" },
  { name: "prof", desc: "premia z bieg\u0142o\u015Bci" },
  ...ABILITIES.map((a) => ({ name: `mod.${a}`, desc: `modyfikator: ${ABILITY_NAMES[a]}` })),
  ...ABILITIES.map((a) => ({ name: a, desc: `warto\u015B\u0107 cechy: ${ABILITY_NAMES[a]}` })),
  ...ABILITIES.map((a) => ({ name: `save.${a}`, desc: `rzut obronny: ${ABILITY_NAMES[a]}` })),
  { name: "mod.spell", desc: "modyfikator cechy czar\xF3w (spellcasting.ability)" },
  { name: "spell_dc", desc: "ST rzutu obronnego przeciw czarom" },
  { name: "spell_attack", desc: "premia do ataku czarem" },
  { name: "passive", desc: "pasywna percepcja" },
  { name: "ac", desc: "KP" },
  { name: "hp_max", desc: "maksimum PW (z tymczasow\u0105 zmian\u0105)" },
  { name: "hit_dice", desc: "liczba ko\u015Bci wytrzyma\u0142o\u015Bci" },
  ...Object.entries(SKILLS).map(([k, s]) => ({ name: `skill.${k}`, desc: `umiej\u0119tno\u015B\u0107: ${s.label}` }))
];
var FUNCTIONS = [
  { name: "max", desc: "max(a, b, \u2026) \u2014 najwi\u0119ksza warto\u015B\u0107, np. max(1, mod.cha)" },
  { name: "min", desc: "min(a, b, \u2026) \u2014 najmniejsza warto\u015B\u0107" },
  { name: "scale", desc: "scale(level, 1:1, 5:2, 11:3, 17:4) \u2014 warto\u015B\u0107 z prog\xF3w" }
];
var KNOWN = new Set(VARIABLES.map((v) => v.name));
var SPELL_VARS = /* @__PURE__ */ new Set(["mod.spell", "spell_dc", "spell_attack"]);
function templateVars(data, state = {}) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const mods = abilityMods(data);
  const stats = normalizeStats(data.stats);
  const level = (_a = data.level) != null ? _a : 1;
  const prof = proficiencyBonus(level);
  const saves2 = new Set((_b = data.saves) != null ? _b : []);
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
    throw new TemplateError(`Nieoczekiwany znak \u201E${ch}\u201D.`);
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
    if (!this.isOp(v)) throw new TemplateError(`Brakuje \u201E${v}\u201D.`);
    this.i++;
  }
  parse() {
    if (!this.toks.length) throw new TemplateError("Pusta formu\u0142a.");
    const v = this.expr();
    const t = this.peek();
    if (t) throw new TemplateError(`Nadmiarowy fragment \u201E${tokText(t)}\u201D.`);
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
        if (r === 0) throw new TemplateError("Dzielenie przez zero.");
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
    if (!t) throw new TemplateError("Niedoko\u0144czona formu\u0142a.");
    this.i++;
    if (t.t === "num") return t.v;
    if (t.t === "op" && t.v === "(") {
      const v = this.expr();
      this.expect(")");
      return v;
    }
    if (t.t === "id") return this.isOp("(") ? this.call(t.v) : this.lookup(t.v);
    throw new TemplateError(`Nieoczekiwane \u201E${tokText(t)}\u201D.`);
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
      if (!args.length) throw new TemplateError(`${name}() potrzebuje co najmniej jednej warto\u015Bci.`);
      if (args.some((a) => a.at !== void 0)) throw new TemplateError(`${name}() nie przyjmuje prog\xF3w \u201Ea:b\u201D.`);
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
          throw new TemplateError("scale(warto\u015B\u0107, pr\xF3g:wynik, \u2026), np. scale(level, 1:1, 5:2, 11:3).");
        let out = 0;
        let best = -Infinity;
        for (const s of steps) if (s.at <= x.v && s.at >= best) [best, out] = [s.at, s.v];
        return out;
      }
      default:
        throw new TemplateError(`Nieznana funkcja \u201E${name}\u201D \u2014 dost\u0119pne: max, min, scale.`);
    }
  }
};
function lookupIn(vars) {
  return (name) => {
    if (name in vars) return vars[name];
    if (SPELL_VARS.has(name)) throw new TemplateError(`\u201E${name}\u201D wymaga spellcasting.ability w bloku postaci.`);
    if (name.startsWith("custom.")) throw new TemplateError(`Brak liczbowego pola \u201E${name.slice(7)}\u201D (custom) u tej postaci.`);
    throw new TemplateError(`Nieznana zmienna \u201E${name}\u201D.`);
  };
}
function evaluate(expr, vars) {
  return Math.floor(new Parser(tokenize(expr), lookupIn(vars)).parse());
}
function checkFormula(expr) {
  try {
    new Parser(tokenize(expr), (name) => {
      if (KNOWN.has(name) || /^custom\.[a-z0-9_]+$/.test(name)) return 1;
      throw new TemplateError(`Nieznana zmienna \u201E${name}\u201D.`);
    }).parse();
    return null;
  } catch (e) {
    return e instanceof TemplateError ? e.message : String(e);
  }
}
var TPL_RE = /(\\)?\{\{([^{}\n]*)\}\}/g;
function splitTemplate(text) {
  var _a;
  const out = [];
  let last = 0;
  for (const m of text.matchAll(TPL_RE)) {
    const idx = (_a = m.index) != null ? _a : 0;
    if (idx > last) out.push(text.slice(last, idx));
    last = idx + m[0].length;
    if (m[1]) {
      out.push(`${LITERAL_OPEN}${m[2]}}}`);
      continue;
    }
    let inner = m[2].trim();
    const signed2 = inner.startsWith("+");
    if (signed2) inner = inner.slice(1).trim();
    let at;
    const a = inner.indexOf("@");
    if (a >= 0) {
      at = inner.slice(a + 1).trim().replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0].trim();
      inner = inner.slice(0, a).trim();
    }
    out.push({ raw: m[0], expr: inner, signed: signed2, at });
  }
  if (last < text.length) out.push(text.slice(last));
  return out.reduce((acc, p) => {
    if (typeof p === "string" && typeof acc[acc.length - 1] === "string") acc[acc.length - 1] += p;
    else acc.push(p);
    return acc;
  }, []);
}
var formatValue = (n, signed2) => signed2 ? fmt(n) : String(n);
function renderTemplate(text, vars, opts = {}) {
  if (!text.includes("{{")) return { text, errors: [] };
  const errors = [];
  const out = splitTemplate(text).map((p) => {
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
  if (typeof raw !== "string") return { error: "Oczekiwano liczby albo formu\u0142y." };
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
    var _a;
    this.prof = proficiencyBonus((_a = o.data.level) != null ? _a : 1);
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
    var _a;
    return (_a = this.o.data.name) != null ? _a : this.o.file.basename;
  }
  /* ---------- szablony {{ }} ---------- */
  /** Zmienne szablonów tej postaci (liczone raz na rysowanie karty). */
  get vars() {
    var _a;
    return (_a = this.varsCache) != null ? _a : this.varsCache = templateVars(this.o.data, this.o.state);
  }
  /** Zwykły tekst z policzonymi formułami (do setText, title, kości). */
  t(text) {
    return renderTemplate(text, this.vars).text;
  }
  /** Markdown z policzonymi formułami: wynik podkreślony, w podpowiedzi formuła; błąd na czerwono. */
  md(text) {
    return renderTemplate(text, this.vars, {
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
  updateData(fn) {
    return this.plugin.store.updateData(this.file, fn);
  }
  /** Kliknięcie rzuca k20 — tylko gdy rzuty są włączone w ustawieniach. */
  rollable(el, label, bonus) {
    if (!this.rolls) return;
    el.addClass("cs-clickable");
    el.setAttr("title", "Kliknij, aby rzuci\u0107");
    this.on(el, "click", () => this.plugin.roll(label, bonus));
  }
  /** Markdown na karcie — formuły {{ }} liczą się dla tej postaci. */
  markdown(text, el) {
    import_obsidian.MarkdownRenderer.render(this.app, this.md(text), el, this.file.path, this.o.component);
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
    var _a;
    const input = parent.createEl("input", { cls: "cs-num" });
    input.type = "number";
    if (opts.min !== void 0) input.min = String(opts.min);
    if (opts.max !== void 0) input.max = String(opts.max);
    input.placeholder = (_a = opts.placeholder) != null ? _a : "";
    input.value = value === void 0 ? "" : String(value);
    if (opts.width) input.style.width = opts.width;
    this.on(input, "change", () => {
      var _a2;
      const n = parseInt(input.value, 10);
      onSave(Number.isNaN(n) ? void 0 : opts.max !== void 0 ? Math.min(opts.max, Math.max((_a2 = opts.min) != null ? _a2 : n, n)) : n);
    });
    return input;
  }
  /** Rząd checkboxów (sloty, użycia, rzuty przeciw śmierci…): zaznaczone = `used`. */
  checkboxes(parent, max, used, onSave, title = "") {
    const wrap = parent.createSpan({ cls: "cs-checks" });
    for (let i = 0; i < max; i++) {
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
    dot.setAttr("title", "Kliknij, aby zmieni\u0107 bieg\u0142o\u015B\u0107");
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
      import_obsidian.MarkdownRenderer.render(this.app, `\`dice: ${formula}\``, cell2, this.file.path, this.o.component);
      cell2.addClass("cs-dice");
      return;
    }
    const span = cell2.createSpan({ text: formula, cls: "cs-clickable cs-formula" });
    this.on(span, "click", () => {
      const r = rollFormula(formula);
      new import_obsidian.Notice(r ? `${label}: ${r.total}  ${r.detail}` : `Nie rozumiem formu\u0142y: ${formula}`);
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
    var _a, _b, _c, _d, _e, _f, _g;
    const { text, fm } = this.linkName(raw.name, "spell");
    const s = (k) => fm && typeof fm[k] === "string" ? fm[k] : void 0;
    const n = (k) => fm && typeof fm[k] === "number" ? fm[k] : void 0;
    const sp = fm ? {
      ...raw,
      name: text,
      level: (_a = raw.level) != null ? _a : n("level"),
      school: (_b = raw.school) != null ? _b : s("school"),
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
      var _a, _b;
      return (_b = (_a = evt.target) == null ? void 0 : _a.closest("a.internal-link")) != null ? _b : null;
    };
    const hrefOf = (a) => {
      var _a, _b;
      return (_b = (_a = a.getAttribute("data-href")) != null ? _a : a.getAttribute("href")) != null ? _b : "";
    };
    this.on(root, "click", (evt) => {
      const a = linkOf(evt);
      if (!a) return;
      evt.preventDefault();
      evt.stopPropagation();
      this.plugin.templates.clearHover();
      this.app.workspace.openLinkText(hrefOf(a), this.file.path, import_obsidian.Keymap.isModEvent(evt));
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
  var _a, _b;
  const s = SKILLS[key];
  const level = ((_a = c.data.expertise) != null ? _a : []).includes(key) ? 2 : ((_b = c.data.skills) != null ? _b : []).includes(key) ? 1 : 0;
  return { level, bonus: c.mods[s.ability] + c.prof * level };
};
var passivePerception = (c) => 10 + skillBonus(c, "perception").bonus;
var line = (el, parts) => el.createSpan({ text: parts.filter(Boolean).join(" \xB7 "), cls: "cs-line" });
var subtitle = (c) => {
  var _a;
  return [c.data.race, c.data.class && `${c.data.class} ${(_a = c.data.level) != null ? _a : 1}`, c.data.background, c.data.alignment, c.data.xp !== void 0 ? `${c.data.xp} PD` : void 0].filter(Boolean).join(" \xB7 ");
};
var header = {
  id: "header",
  label: "Nag\u0142\xF3wek",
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
    const short = actions.createEl("button", { text: "Kr\xF3tki odpoczynek", cls: "cs-btn" });
    short.setAttr("title", "Wydaj ko\u015Bci wytrzyma\u0142o\u015Bci, odn\xF3w zdolno\u015Bci z recharge: short");
    c.on(short, "click", () => c.plugin.shortRest(c.file));
    const long = actions.createEl("button", { text: "D\u0142ugi odpoczynek", cls: "cs-btn" });
    long.setAttr("title", "Pe\u0142ne PW, sloty, u\u017Cycia zdolno\u015Bci, po\u0142owa ko\u015Bci wytrzyma\u0142o\u015Bci");
    c.on(long, "click", () => c.plugin.longRest(c.file));
    const fight = actions.createEl("button", { text: "Do walki", cls: "cs-btn" });
    fight.setAttr("title", "Dodaj posta\u0107 do trackera inicjatywy");
    c.on(fight, "click", () => c.plugin.encounter.addCharacter(c.file));
  },
  compact(el, c) {
    if (c.o.showTitle) el.createSpan({ text: c.name, cls: "cs-strong" });
    const sub = subtitle(c);
    if (sub) el.createSpan({ text: `${c.o.showTitle ? " \u2014 " : ""}${sub}`, cls: "cs-subtitle" });
  },
  cell(el, c) {
    var _a;
    el.setText([c.data.class && `${c.data.class} ${(_a = c.data.level) != null ? _a : 1}`, c.data.race].filter(Boolean).join(", ") || "\u2014");
  }
};
function maxLabel(parent, c) {
  const base = maxHp(c.data);
  const max = maxHp(c.data, c.state);
  const el = parent.createSpan({ text: `/ ${max}`, cls: "cs-label" });
  if (max !== base) {
    el.addClass("cs-hp-mod");
    el.setAttr("title", `Maksimum ${base} ${fmt(max - base)} tymczasowo \u2014 wraca po d\u0142ugim odpoczynku`);
  }
  return el;
}
function hpEditor(el, c, withBar) {
  const max = maxHp(c.data, c.state);
  const cur = currentHp(c.data, c.state);
  const wrap = el.createDiv({ cls: "cs-hp-edit" });
  c.numberInput(wrap, cur, (n) => c.updateState((s) => void (s.hp = n === void 0 ? void 0 : Math.max(0, Math.min(maxHp(c.data, s), n)))), { min: 0, max, width: "4em" });
  maxLabel(wrap, c);
  wrap.createSpan({ text: "tymcz.", cls: "cs-label cs-gap" });
  c.numberInput(wrap, c.state.temp_hp, (n) => c.updateState((s) => n ? s.temp_hp = n : delete s.temp_hp), { min: 0, width: "3.5em", placeholder: "0" });
  if (withBar) {
    const fill = el.createDiv({ cls: "cs-hp-bar" }).createDiv({ cls: "cs-hp-fill" });
    fill.style.width = `${max ? Math.round(cur / max * 100) : 0}%`;
  }
}
function maxModField(parent, c) {
  const f = parent.createDiv({ cls: "cs-inline-field" });
  f.createSpan({ text: "Maks. PW tymczasowo", cls: "cs-label" });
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
  input.setAttr("aria-label", "Tymczasowa zmiana maksimum PW");
  input.setAttr("title", "np. 5 z czaru Aid albo -7 z wyssania \u017Cycia; znika po d\u0142ugim odpoczynku");
}
var hpText = (c) => `${currentHp(c.data, c.state)}/${maxHp(c.data, c.state)}${c.state.temp_hp ? ` (+${c.state.temp_hp})` : ""}`;
var hp = {
  id: "hp",
  label: "Punkty wytrzyma\u0142o\u015Bci",
  render(el, c) {
    hpEditor(el, c, true);
    maxModField(el.createDiv({ cls: "cs-combat-extra" }), c);
  },
  compact(el, c) {
    el.createSpan({ text: "PW ", cls: "cs-label" });
    hpEditor(el, c, false);
    if (c.state.temp_max_hp) maxModField(el, c);
  },
  cell(el, c) {
    el.setText(hpText(c));
  }
};
var combat = {
  id: "combat",
  label: "Walka",
  render(el, c) {
    var _a, _b, _c, _d, _e, _f, _g;
    const d = c.data;
    const grid = el.createDiv({ cls: "cs-combat" });
    c.box(grid, "KP", String((_a = d.ac) != null ? _a : 10));
    const hpBox = grid.createDiv({ cls: "cs-box cs-hp" });
    hpEditor(hpBox, c, true);
    hpBox.createDiv({ text: "PW", cls: "cs-label" });
    c.box(grid, "Szybko\u015B\u0107", String((_b = d.speed) != null ? _b : "9 m"));
    const init = initiativeBonus(d);
    c.rollable(c.box(grid, "Inicjatywa", fmt(init)), "Inicjatywa", init);
    c.box(grid, "Bieg\u0142o\u015B\u0107", fmt(c.prof));
    c.box(grid, "Pasywna percepcja", String(passivePerception(c)));
    const extra = el.createDiv({ cls: "cs-combat-extra" });
    maxModField(extra, c);
    const total = hitDiceTotal(d);
    const die = hitDieType(d);
    const hd = extra.createDiv({ cls: "cs-inline-field" });
    hd.createSpan({ text: `Ko\u015Bci wytrzyma\u0142o\u015Bci${die ? ` (k${die})` : ""}`, cls: "cs-label" });
    c.checkboxes(hd, Math.min(total, 20), (_c = c.state.hit_dice_used) != null ? _c : 0, (n) => c.updateState((s) => void (s.hit_dice_used = n)), "Zu\u017Cyta ko\u015B\u0107");
    const death = extra.createDiv({ cls: "cs-inline-field" });
    death.createSpan({ text: "Rzuty przeciw \u015Bmierci \u2014 sukcesy", cls: "cs-label" });
    c.checkboxes(death, 3, (_e = (_d = c.state.death) == null ? void 0 : _d.success) != null ? _e : 0, (n) => c.updateState((s) => void (s.death = { ...s.death, success: n })), "Sukces");
    death.createSpan({ text: "pora\u017Cki", cls: "cs-label" });
    c.checkboxes(death, 3, (_g = (_f = c.state.death) == null ? void 0 : _f.fail) != null ? _g : 0, (n) => c.updateState((s) => void (s.death = { ...s.death, fail: n })), "Pora\u017Cka");
    const insp = extra.createEl("label", { cls: "cs-inline-field" });
    const cb = insp.createEl("input", { cls: "cs-check" });
    cb.type = "checkbox";
    cb.checked = !!c.state.inspiration;
    c.on(cb, "change", () => c.updateState((s) => cb.checked ? s.inspiration = true : delete s.inspiration));
    insp.createSpan({ text: "Inspiracja", cls: "cs-label" });
  },
  compact(el, c) {
    var _a, _b;
    const d = c.data;
    line(el, [`KP ${(_a = d.ac) != null ? _a : 10}`, `PW ${hpText(c)}`, `Szybko\u015B\u0107 ${(_b = d.speed) != null ? _b : "9 m"}`, `Inicjatywa ${fmt(initiativeBonus(d))}`, `Bieg\u0142o\u015B\u0107 ${fmt(c.prof)}`, `PP ${passivePerception(c)}`, c.state.inspiration && "Inspiracja"]);
  }
};
var ac = {
  id: "ac",
  label: "KP",
  render(el, c) {
    var _a;
    c.box(el, "KP", String((_a = c.data.ac) != null ? _a : 10));
  },
  compact(el, c) {
    var _a;
    el.setText(`KP ${(_a = c.data.ac) != null ? _a : 10}`);
  },
  cell(el, c) {
    var _a;
    el.setText(String((_a = c.data.ac) != null ? _a : 10));
  }
};
var passive = {
  id: "passive",
  label: "Pasywna percepcja",
  render(el, c) {
    c.box(el, "Pasywna percepcja", String(passivePerception(c)));
  },
  compact(el, c) {
    el.setText(`Pasywna percepcja ${passivePerception(c)}`);
  },
  cell(el, c) {
    el.setText(String(passivePerception(c)));
  }
};
var conditions = {
  id: "conditions",
  label: "Stany",
  render(el, c) {
    var _a;
    const input = el.createEl("input", { cls: "cs-text", attr: { type: "text", placeholder: "np. poisoned, prone" } });
    input.value = ((_a = c.state.conditions) != null ? _a : []).join(", ");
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
    var _a;
    el.setText(`Stany: ${((_a = c.state.conditions) != null ? _a : []).join(", ") || "\u2014"}`);
  },
  cell(el, c) {
    var _a;
    el.setText(((_a = c.state.conditions) != null ? _a : []).join(", ") || "\u2014");
  }
};
var abilities = {
  id: "abilities",
  label: "Cechy",
  render(el, c) {
    var _a;
    const grid = el.createDiv({ cls: "cs-abilities" });
    const saves2 = new Set((_a = c.data.saves) != null ? _a : []);
    const scores = c.data.stats;
    for (const a of ABILITIES) {
      const cell2 = grid.createDiv({ cls: "cs-ability" });
      cell2.createDiv({ text: ABILITY_LABELS[a], cls: "cs-label" });
      const modEl = cell2.createDiv({ text: fmt(c.mods[a]), cls: "cs-mod" });
      c.rollable(modEl, `Test ${ABILITY_LABELS[a]}`, c.mods[a]);
      const score = Array.isArray(scores) ? scores[ABILITIES.indexOf(a)] : scores == null ? void 0 : scores[a];
      cell2.createDiv({ text: String(score != null ? score : 10), cls: "cs-score" });
      const save = c.mods[a] + (saves2.has(a) ? c.prof : 0);
      const saveEl = cell2.createDiv({ cls: "cs-save" });
      const dot = saveEl.createSpan({ text: saves2.has(a) ? "\u25CF" : "\u25CB", cls: "cs-dot" });
      dot.setAttr("title", "Bieg\u0142o\u015B\u0107 w rzucie obronnym \u2014 kliknij, aby zmieni\u0107");
      c.on(dot, "click", () => c.updateData((d) => toggleSave(d, a)));
      const sv = saveEl.createSpan({ text: ` obr. ${fmt(save)}` });
      c.rollable(sv, `Obrona ${ABILITY_LABELS[a]}`, save);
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
  label: "Rzuty obronne",
  render(el, c) {
    var _a;
    const saves2 = new Set((_a = c.data.saves) != null ? _a : []);
    for (const a of ABILITIES) {
      const bonus = c.mods[a] + (saves2.has(a) ? c.prof : 0);
      c.profRow(el, ABILITY_LABELS[a], bonus, saves2.has(a) ? 1 : 0, () => c.updateData((d) => toggleSave(d, a)), `Obrona ${ABILITY_LABELS[a]}`);
    }
  },
  compact(el, c) {
    var _a;
    const saves2 = new Set((_a = c.data.saves) != null ? _a : []);
    ABILITIES.forEach((a, i) => {
      if (i) el.appendText(", ");
      el.createSpan({ text: `${ABILITY_LABELS[a]} ${fmt(c.mods[a] + (saves2.has(a) ? c.prof : 0))}`, cls: saves2.has(a) ? "cs-strong" : "" });
    });
  }
};
var skillList = (c, compactDefault) => {
  const filter = c.o.filters.skills;
  const all = Object.entries(SKILLS).sort((x, y) => x[1].label.localeCompare(y[1].label, "pl"));
  if (filter == null ? void 0 : filter.length) return all.filter(([k, s]) => filter.includes(k) || filter.includes(s.label.toLowerCase()));
  return compactDefault ? all.filter(([k]) => skillBonus(c, k).level > 0) : all;
};
var skills = {
  id: "skills",
  label: "Umiej\u0119tno\u015Bci",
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
var toHit = (c, a) => {
  var _a, _b;
  const bonus = c.num(a.bonus);
  return { hit: c.mods[(_a = a.ability) != null ? _a : "str"] + (a.proficient === false ? 0 : c.prof) + ((_b = bonus.value) != null ? _b : 0), error: bonus.error };
};
var attacks = {
  id: "attacks",
  label: "Ataki",
  empty: (c) => {
    var _a;
    return !((_a = c.data.attacks) == null ? void 0 : _a.length);
  },
  render(el, c) {
    var _a;
    const list2 = (_a = c.data.attacks) != null ? _a : [];
    if (!list2.length) return void el.createDiv({ text: "Brak atak\xF3w.", cls: "cs-empty" });
    const table = el.createEl("table", { cls: "cs-table" });
    const head = table.createEl("tr");
    ["Bro\u0144", "Trafienie", "Obra\u017Cenia"].forEach((h) => head.createEl("th", { text: h }));
    for (const a of list2) {
      const tr = table.createEl("tr");
      const name = tr.createEl("td");
      c.markdown(c.linkName(a.name, "item").text, name.createSpan({ cls: "cs-inline-md" }));
      if (a.notes) name.setAttr("title", c.t(a.notes));
      const { hit, error } = toHit(c, a);
      const hitCell = tr.createEl("td", { text: fmt(hit), cls: "cs-strong" });
      if (error) c.numError(hitCell, a.bonus, error);
      c.rollable(hitCell, `${a.name} \u2014 trafienie`, hit);
      const dmg = tr.createEl("td");
      if (a.damage) c.dice(dmg, c.t(a.damage), `${a.name} \u2014 obra\u017Cenia`);
    }
  },
  compact(el, c) {
    var _a;
    const list2 = (_a = c.data.attacks) != null ? _a : [];
    el.setText(list2.length ? list2.map((a) => `${a.name} ${fmt(toHit(c, a).hit)}${a.damage ? ` (${c.t(a.damage)})` : ""}`).join(", ") : "\u2014");
  }
};
function itemRows(c) {
  var _a, _b;
  const equippedOnly = (_a = c.o.filters.inventory) == null ? void 0 : _a.equipped_only;
  return ((_b = c.data.inventory) != null ? _b : []).map((raw, index) => ({ index, it: normalizeItem(raw) })).filter((r) => !equippedOnly || r.it.equipped);
}
var inventory = {
  id: "inventory",
  label: "Ekwipunek",
  empty: (c) => {
    var _a;
    return !((_a = c.data.inventory) != null ? _a : []).length;
  },
  render(el, c) {
    var _a, _b, _c;
    const rows = itemRows(c);
    if (!rows.length) return void el.createDiv({ text: "Brak przedmiot\xF3w.", cls: "cs-empty" });
    const table = el.createEl("table", { cls: "cs-table cs-inventory" });
    const head = table.createEl("tr");
    ["Za\u0142o\u017Cony", "Przedmiot", "Ilo\u015B\u0107", "Waga", "Dostrojony"].forEach((h) => head.createEl("th", { text: h }));
    let totalWeight = 0;
    let attuned = 0;
    for (const { index, it } of ((_a = c.data.inventory) != null ? _a : []).map((raw, index2) => ({ index: index2, it: normalizeItem(raw) }))) {
      const { fm } = c.linkName(it.name, "item");
      const unit = (_b = it.weight) != null ? _b : typeof (fm == null ? void 0 : fm.weight) === "number" ? fm.weight : void 0;
      if (unit) totalWeight += unit * ((_c = it.qty) != null ? _c : 1);
      if (it.attuned) attuned++;
      if (!rows.some((r) => r.index === index)) continue;
      itemRow(table, c, index, it);
    }
    const foot = el.createDiv({ cls: "cs-inv-foot" });
    foot.createSpan({ text: `\u0141\u0105czna waga: ${+totalWeight.toFixed(2)} lb` });
    const att = foot.createSpan({ text: `Dostrojenia: ${attuned}/3` });
    if (attuned > 3) att.addClass("cs-error-text");
  },
  compact(el, c) {
    var _a;
    const all = ((_a = c.data.inventory) != null ? _a : []).map(normalizeItem);
    const shown = all.some((i) => i.equipped) ? all.filter((i) => i.equipped) : all;
    if (!shown.length) return void el.setText("\u2014");
    shown.forEach((it, i) => {
      var _a2;
      if (i) el.appendText(", ");
      const s = el.createSpan({ cls: "cs-inline-md" });
      c.markdown(`${c.linkName(it.name, "item").text}${((_a2 = it.qty) != null ? _a2 : 1) > 1 ? ` \xD7${it.qty}` : ""}`, s);
    });
  }
};
function itemRow(table, c, index, it) {
  var _a, _b;
  const { text, fm } = c.linkName(it.name, "item");
  const qty = (_a = it.qty) != null ? _a : 1;
  const unit = (_b = it.weight) != null ? _b : typeof (fm == null ? void 0 : fm.weight) === "number" ? fm.weight : void 0;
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
  c.markdown(text, nameCell.createSpan({ cls: "cs-inline-md" }));
  const sub = [typeof (fm == null ? void 0 : fm.rarity) === "string" ? fm.rarity : void 0, typeof (fm == null ? void 0 : fm.damage) === "string" ? c.t(fm.damage) : void 0, it.notes && c.t(it.notes)].filter(Boolean).join(" \xB7 ");
  if (sub) nameCell.createDiv({ text: sub, cls: "cs-spell-meta" });
  tr.createEl("td", { text: String(qty) });
  tr.createEl("td", { text: unit !== void 0 ? `${+(unit * qty).toFixed(2)} lb` : "\u2014" });
  const att = tr.createEl("td");
  if (needsAttune) flag(att, "attuned", !!it.attuned);
}
var COINS = [["cp", "MM"], ["sp", "SM"], ["ep", "EM"], ["gp", "ZM"], ["pp", "PM"]];
var coins = (c) => {
  var _a, _b;
  return { ...(_a = c.data.coins) != null ? _a : {}, ...(_b = c.state.coins) != null ? _b : {} };
};
var coinsSection = {
  id: "coins",
  label: "Monety",
  empty: (c) => !c.data.coins && !c.state.coins,
  render(el, c) {
    const wrap = el.createDiv({ cls: "cs-coins" });
    const now = coins(c);
    for (const [key, label] of COINS) {
      const f = wrap.createEl("label", { cls: "cs-coin" });
      f.createSpan({ text: label, cls: "cs-label" });
      c.numberInput(f, now[key], (n) => c.updateState((s) => {
        var _a;
        return void (s.coins = { ...coins(c), ...(_a = s.coins) != null ? _a : {}, [key]: n != null ? n : 0 });
      }), { min: 0, width: "5em", placeholder: "0" });
    }
  },
  compact(el, c) {
    const now = coins(c);
    el.setText(COINS.filter(([k]) => now[k]).map(([k, l]) => `${now[k]} ${l}`).join(" \xB7 ") || "\u2014");
  }
};

// src/sections/magic.ts
var import_obsidian2 = require("obsidian");
function slotLevels(c) {
  var _a, _b;
  const slots = (_b = (_a = c.data.spellcasting) == null ? void 0 : _a.slots) != null ? _b : {};
  return Object.keys(slots).map(Number).filter((l) => {
    var _a2;
    return l >= 1 && l <= 9 && ((_a2 = slots[String(l)]) != null ? _a2 : 0) > 0;
  }).sort((a, b) => a - b);
}
var slotMax = (c, lvl) => {
  var _a, _b, _c;
  return (_c = (_b = (_a = c.data.spellcasting) == null ? void 0 : _a.slots) == null ? void 0 : _b[String(lvl)]) != null ? _c : 0;
};
var slotUsed = (c, lvl) => {
  var _a, _b;
  return Math.min(slotMax(c, lvl), (_b = (_a = c.state.slots_used) == null ? void 0 : _a[String(lvl)]) != null ? _b : 0);
};
function preparedSet(c) {
  var _a;
  if (c.state.prepared) return new Set(c.state.prepared);
  return new Set(((_a = c.data.spells) != null ? _a : []).map(normalizeSpell).filter((s) => s.prepared).map((s) => spellKey(s.name)));
}
function spellRows(c, ignoreFilters = false) {
  var _a;
  const prepared = preparedSet(c);
  const f = ignoreFilters ? void 0 : c.o.filters.spells;
  return ((_a = c.data.spells) != null ? _a : []).map(normalizeSpell).map((raw) => {
    var _a2;
    const key = spellKey(raw.name);
    const sp = c.enrichSpell(raw);
    const lvl = Math.max(0, Math.min(9, (_a2 = sp.level) != null ? _a2 : 0));
    return { key, sp, lvl, prepared: lvl === 0 || !!sp.always || prepared.has(key) };
  }).filter((r) => {
    var _a2;
    return (!(f == null ? void 0 : f.prepared_only) || r.prepared) && (!((_a2 = f == null ? void 0 : f.levels) == null ? void 0 : _a2.length) || f.levels.includes(r.lvl));
  });
}
var byLevel = (rows) => {
  var _a;
  const m = /* @__PURE__ */ new Map();
  for (const r of rows) m.set(r.lvl, [...(_a = m.get(r.lvl)) != null ? _a : [], r]);
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
};
var levelLabel = (lvl) => lvl === 0 ? "Sztuczki" : `Poziom ${lvl}`;
var spellcasting = {
  id: "spellcasting",
  label: "Rzucanie czar\xF3w",
  empty: (c) => !c.data.spellcasting,
  render(el, c) {
    const sc = c.data.spellcasting;
    if (!sc) return void el.createDiv({ text: "Brak \u2014 dodaj `spellcasting` w bloku postaci.", cls: "cs-empty" });
    if (sc.ability) {
      const mod2 = c.mods[sc.ability];
      const chips = el.createDiv({ cls: "cs-chips" });
      c.chip(chips, "Cecha", ABILITY_LABELS[sc.ability]);
      c.chip(chips, "ST obrony", String(8 + c.prof + mod2));
      const atk = c.prof + mod2;
      c.rollable(c.chip(chips, "Atak czarem", fmt(atk)), "Atak czarem", atk);
      const prep = spellRows(c, true).filter((r) => r.lvl > 0 && r.prepared).length;
      c.chip(chips, "Przygotowane", String(prep));
    }
    const levels = slotLevels(c);
    if (!levels.length) return;
    const slots = el.createDiv({ cls: "cs-slots" });
    for (const lvl of levels) {
      const row = slots.createDiv({ cls: "cs-slot-row" });
      row.createSpan({ text: `Poz. ${lvl}`, cls: "cs-slot-label" });
      const max = slotMax(c, lvl);
      const used = slotUsed(c, lvl);
      c.checkboxes(row, max, used, (n) => c.updateState((s) => {
        var _a;
        return void (s.slots_used = { ...(_a = s.slots_used) != null ? _a : {}, [String(lvl)]: n });
      }), `Zu\u017Cyty slot poz. ${lvl}`);
      row.createSpan({ text: `${max - used}/${max}`, cls: "cs-slot-count" });
    }
  },
  compact(el, c) {
    const sc = c.data.spellcasting;
    if (!sc) return void el.setText("\u2014");
    const parts = [];
    if (sc.ability) {
      const mod2 = c.mods[sc.ability];
      parts.push(ABILITY_LABELS[sc.ability], `ST ${8 + c.prof + mod2}`, `atak ${fmt(c.prof + mod2)}`);
    }
    const lv = slotLevels(c);
    if (lv.length) parts.push(`sloty ${lv.map((l) => `${l}: ${slotMax(c, l) - slotUsed(c, l)}/${slotMax(c, l)}`).join(", ")}`);
    el.setText(parts.join(" \xB7 "));
  },
  cell(el, c) {
    const sc = c.data.spellcasting;
    el.setText((sc == null ? void 0 : sc.ability) ? `ST ${8 + c.prof + c.mods[sc.ability]}` : "\u2014");
  }
};
async function togglePrepared(c, key) {
  const defaults = preparedSet(c);
  await c.updateState((s) => {
    var _a;
    const set = new Set((_a = s.prepared) != null ? _a : defaults);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    s.prepared = [...set];
  });
}
async function castSpell(c, r) {
  if (!r.prepared) return void new import_obsidian2.Notice(`${r.key} nie jest przygotowany.`);
  let lvl = 0;
  for (let l = r.lvl; l <= 9; l++)
    if (slotMax(c, l) - slotUsed(c, l) > 0) {
      lvl = l;
      break;
    }
  if (!lvl) return void new import_obsidian2.Notice(`Brak wolnych slot\xF3w poziomu ${r.lvl} lub wy\u017Cszego.`);
  await c.updateState((s) => {
    var _a, _b, _c;
    return void (s.slots_used = { ...(_a = s.slots_used) != null ? _a : {}, [String(lvl)]: ((_c = (_b = s.slots_used) == null ? void 0 : _b[String(lvl)]) != null ? _c : 0) + 1 });
  });
  new import_obsidian2.Notice(`Rzucono: ${r.key}${lvl > r.lvl ? ` (wzmocniony do poz. ${lvl})` : ` (slot poz. ${lvl})`}${r.sp.concentration ? " \u2014 pami\u0119taj o koncentracji" : ""}`);
}
var spells = {
  id: "spells",
  label: "Czary",
  empty: (c) => {
    var _a;
    return !((_a = c.data.spells) != null ? _a : []).length;
  },
  render(el, c) {
    var _a, _b;
    const rows = spellRows(c);
    if (!rows.length) return void el.createDiv({ text: ((_a = c.data.spells) != null ? _a : []).length ? "Brak czar\xF3w spe\u0142niaj\u0105cych filtr." : "Brak czar\xF3w.", cls: "cs-empty" });
    const list2 = el.createDiv({ cls: "cs-spell-list" });
    if (!((_b = c.o.filters.spells) == null ? void 0 : _b.prepared_only) && rows.some((r) => !r.prepared)) {
      const btn = el.createEl("button", { text: "Tylko przygotowane", cls: "cs-btn cs-filter" });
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
          cb.setAttr("title", r.sp.always ? "Zawsze przygotowany" : "Przygotowany");
          c.on(cb, "change", () => togglePrepared(c, r.key));
        } else row.createSpan({ cls: "cs-prep-spacer" });
        const main = row.createDiv({ cls: "cs-spell-main" });
        c.markdown(r.sp.name, main.createSpan({ cls: "cs-inline-md" }));
        if (r.sp.concentration) main.createSpan({ text: "K", cls: "cs-tag", attr: { title: "Koncentracja" } });
        if (r.sp.ritual) main.createSpan({ text: "R", cls: "cs-tag", attr: { title: "Rytua\u0142" } });
        const meta = [r.sp.school, r.sp.time, r.sp.range].filter(Boolean).join(" \xB7 ");
        if (meta) main.createDiv({ text: meta, cls: "cs-spell-meta" });
        const right = row.createDiv({ cls: "cs-spell-actions" });
        if (r.sp.damage) c.dice(right.createSpan(), r.sp.damage, `${r.key} \u2014 rzut`);
        if (c.rolls && r.lvl > 0) {
          const cast = right.createEl("button", { text: "Rzu\u0107", cls: "cs-btn cs-btn-small" });
          c.on(cast, "click", () => castSpell(c, r));
        }
      }
    }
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
  if (recharge) parent.createSpan({ text: recharge === "short" ? " (kr\xF3tki odp.)" : " (d\u0142ugi odp.)", cls: "cs-label" });
}
var featName = (f) => typeof f === "string" ? f : f.name;
function featureList(el, c, list2, compact) {
  var _a, _b;
  if (!list2.length) return void el.setText("\u2014");
  if (compact) return void el.setText(list2.map(featName).join(", "));
  const ul = el.createEl("ul", { cls: "cs-features" });
  for (const f of list2) {
    const li = ul.createEl("li");
    if (typeof f === "string") {
      c.markdown(f, li.createSpan({ cls: "cs-inline-md" }));
      continue;
    }
    li.createEl("strong", { text: f.name });
    const uses = c.num(f.uses);
    if (uses.error) c.numError(li, f.uses, uses.error);
    else if (uses.value && uses.value > 0) {
      const max = Math.min(uses.value, 20);
      const used = Math.min(max, (_b = (_a = c.state.uses) == null ? void 0 : _a[f.name]) != null ? _b : 0);
      li.appendText(" ");
      c.checkboxes(li, max, used, (n) => c.updateState((s) => {
        var _a2;
        return void (s.uses = { ...(_a2 = s.uses) != null ? _a2 : {}, [f.name]: n });
      }), `${f.name} \u2014 u\u017Cycie`);
      rechargeNote(li, f.recharge);
    }
    if (f.desc) {
      li.appendText(" \u2014 ");
      c.markdown(f.desc, li.createSpan({ cls: "cs-inline-md" }));
    }
  }
}
var features = {
  id: "features",
  label: "Zdolno\u015Bci",
  empty: (c) => {
    var _a;
    return !((_a = c.data.features) == null ? void 0 : _a.length);
  },
  render: (el, c) => {
    var _a;
    return featureList(el, c, (_a = c.data.features) != null ? _a : [], false);
  },
  compact: (el, c) => {
    var _a;
    return featureList(el, c, (_a = c.data.features) != null ? _a : [], true);
  }
};
var feats = {
  id: "feats",
  label: "Atuty",
  empty: (c) => {
    var _a;
    return !((_a = c.data.feats) == null ? void 0 : _a.length);
  },
  render: (el, c) => {
    var _a;
    return featureList(el, c, (_a = c.data.feats) != null ? _a : [], false);
  },
  compact: (el, c) => {
    var _a;
    return featureList(el, c, (_a = c.data.feats) != null ? _a : [], true);
  }
};
var asText = (v) => Array.isArray(v) ? v.join(", ") : v != null ? v : "";
var PROFS = [["armor", "Pancerze"], ["weapons", "Bro\u0144"], ["tools", "Narz\u0119dzia"], ["languages", "J\u0119zyki"]];
var proficiencies = {
  id: "proficiencies",
  label: "Bieg\u0142o\u015Bci",
  empty: (c) => !c.data.proficiencies,
  render(el, c) {
    var _a;
    const p = (_a = c.data.proficiencies) != null ? _a : {};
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
    var _a;
    const p = (_a = c.data.proficiencies) != null ? _a : {};
    el.setText(PROFS.map(([k, l]) => asText(p[k]) ? `${l}: ${asText(p[k])}` : "").filter(Boolean).join(" \xB7 ") || "\u2014");
  }
};
var PERSONALITY = [["traits", "Cechy charakteru"], ["ideals", "Idea\u0142y"], ["bonds", "Wi\u0119zi"], ["flaws", "Wady"]];
var personality = {
  id: "personality",
  label: "Osobowo\u015B\u0107",
  empty: (c) => !c.data.personality,
  render(el, c) {
    var _a;
    const p = (_a = c.data.personality) != null ? _a : {};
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
  label: "Notatki",
  empty: (c) => !c.data.notes,
  render(el, c) {
    if (c.data.notes) c.markdown(c.data.notes, el.createDiv({ cls: "cs-notes" }));
  }
};
function customValue(c, f) {
  var _a, _b;
  return (_b = (_a = c.state.custom) == null ? void 0 : _a[f.id]) != null ? _b : f.default;
}
function saveCustom(c, id, value) {
  return c.updateState((s) => {
    var _a;
    const custom = { ...(_a = s.custom) != null ? _a : {} };
    if (value === void 0 || value === "" || Array.isArray(value) && !value.length) delete custom[id];
    else custom[id] = value;
    if (Object.keys(custom).length) s.custom = custom;
    else delete s.custom;
  });
}
function renderCustomField(el, c, f, compact, withLabel = true) {
  var _a;
  const row = el.createDiv({ cls: compact ? "cs-inline-field" : "cs-custom-row" });
  if (withLabel) row.createSpan({ text: f.name, cls: "cs-label" });
  const v = customValue(c, f);
  switch (f.type) {
    case "counter": {
      const m = c.num(f.max);
      if (m.error) c.numError(row, f.max, m.error);
      const max = Math.max(1, Math.min((_a = m.value) != null ? _a : 1, 30));
      const used = typeof v === "number" ? Math.min(max, v) : 0;
      c.checkboxes(row, max, used, (n) => saveCustom(c, f.id, n), f.name);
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
      if (f.type === "list") input.placeholder = "po przecinku";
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
  label: "W\u0142asne pola",
  empty: (c) => {
    var _a;
    return !((_a = c.data.custom) == null ? void 0 : _a.length);
  },
  render(el, c) {
    var _a;
    for (const f of (_a = c.data.custom) != null ? _a : []) renderCustomField(el, c, f, false);
  },
  compact(el, c) {
    var _a;
    for (const f of (_a = c.data.custom) != null ? _a : []) renderCustomField(el, c, f, true);
  }
};
function customOne(id) {
  const find = (c) => {
    var _a;
    return ((_a = c.data.custom) != null ? _a : []).find((f) => f.id === id);
  };
  return {
    id: `custom.${id}`,
    label: id,
    empty: (c) => !find(c),
    render(el, c) {
      const f = find(c);
      if (f) renderCustomField(el, c, f, false, false);
      else el.createDiv({ text: `Posta\u0107 nie ma pola \u201E${id}\u201D (dodaj je w bloku character pod custom).`, cls: "cs-empty" });
    },
    compact(el, c) {
      const f = find(c);
      if (f) renderCustomField(el, c, f, true, false);
    },
    cell(el, c) {
      var _a;
      const f = find(c);
      if (!f) return void el.setText("\u2014");
      const v = customValue(c, f);
      el.setText(f.type === "counter" ? `${typeof v === "number" ? v : 0}/${(_a = c.num(f.max).value) != null ? _a : 1}` : f.type === "check" ? v === true ? "\u2713" : "\u2014" : Array.isArray(v) ? v.join(", ") : v === void 0 ? "\u2014" : String(v));
    }
  };
}

// src/sections/index.ts
var SECTIONS = Object.fromEntries(
  [header, combat, hp, ac, passive, conditions, abilities, saves, skills, attacks, spellcasting, spells, inventory, coinsSection, features, feats, proficiencies, personality, notes, customAll].map((s) => [s.id, s])
);
function getSection(id) {
  return id.startsWith("custom.") ? customOne(id.slice(7)) : SECTIONS[id];
}
var sectionTitle = (def, c) => {
  var _a, _b, _c, _d;
  if (def.id.startsWith("custom.")) return (_c = (_b = ((_a = c.data.custom) != null ? _a : []).find((f) => `custom.${f.id}` === def.id)) == null ? void 0 : _b.name) != null ? _c : def.id;
  return (_d = SECTION_LABELS[def.id]) != null ? _d : def.label;
};
var characterLink = (c) => `[[${c.app.metadataCache.fileToLinktext(c.file, c.file.path, true)}|${c.name}]]`;
function renderSheet(container, o, ids, skipEmpty) {
  var _a, _b;
  const c = new SheetCtx(o);
  const root = container.createDiv({ cls: "cs-sheet" });
  if (o.inView) root.addClass("cs-in-view");
  if (c.compact) root.addClass("is-compact");
  c.linkHandling(root);
  if (o.showTitle && !o.inView && !ids.includes("header")) c.markdown(characterLink(c), root.createDiv({ cls: "cs-caption cs-inline-md" }));
  for (const id of ids) {
    const def = getSection(id);
    if (!def || skipEmpty && ((_a = def.empty) == null ? void 0 : _a.call(def, c))) continue;
    const body = def.bare ? root.createDiv({ cls: `cs-section-${id}` }) : c.module(root, sectionTitle(def, c), id);
    (c.compact ? (_b = def.compact) != null ? _b : def.render : def.render)(body, c);
  }
}
function renderParty(container, rows, ids) {
  var _a, _b, _c;
  const table = container.createDiv({ cls: "cs-sheet cs-party" }).createEl("table", { cls: "cs-table" });
  const head = table.createEl("tr");
  head.createEl("th", { text: "Posta\u0107" });
  const defs = ids.map(getSection).filter((d) => !!d);
  for (const def of defs) head.createEl("th", { text: def.id === "header" ? "Klasa" : def.id.startsWith("custom.") ? def.id.slice(7) : (_a = SECTION_LABELS[def.id]) != null ? _a : def.label });
  for (const o of rows) {
    const c = new SheetCtx({ ...o, layout: "compact" });
    const tr = table.createEl("tr");
    c.linkHandling(tr);
    const name = tr.createEl("td", { cls: "cs-strong" });
    c.markdown(characterLink(c), name.createSpan({ cls: "cs-inline-md" }));
    for (const def of defs) {
      const td = tr.createEl("td");
      ((_c = (_b = def.cell) != null ? _b : def.compact) != null ? _c : def.render)(td, c);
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
var CharacterBlock = class extends import_obsidian3.MarkdownRenderChild {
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
    var _a, _b, _c;
    const file = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    if (!(file instanceof import_obsidian3.TFile)) return;
    const state = this.plugin.store.getState(file);
    const json = JSON.stringify(state);
    if (!force && this.inner && json === this.stateJson) return;
    this.stateJson = json;
    if (this.inner) this.removeChild(this.inner);
    this.inner = this.addChild(new import_obsidian3.Component());
    const el = this.containerEl;
    el.empty();
    const s = this.plugin.settings.sheet;
    const view = resolveView(this.data.sheet, s.defaultSections, s.presets, s.layout);
    showErrors(el, view.errors);
    if (!view.ids.length) {
      el.createDiv({ cls: "cs-data-only", text: `Dane postaci: ${(_a = this.data.name) != null ? _a : file.basename} \u2014 karta wy\u015Bwietlana w blokach cs.` });
      return;
    }
    const title = (_b = this.data.sheet) == null ? void 0 : _b.title;
    const showTitle = typeof title === "boolean" ? title : nameDiffersFromNote(this.data, file);
    renderSheet(
      el,
      { plugin: this.plugin, component: this.inner, file, data: this.data, state, inView: false, layout: view.layout, filters: view.filters, showTitle },
      view.ids,
      ((_c = this.data.sheet) == null ? void 0 : _c.show) === void 0
    );
  }
};
var CsViewBlock = class extends import_obsidian3.MarkdownRenderChild {
  constructor(el, plugin, source, sourcePath) {
    super(el);
    this.plugin = plugin;
    this.sourcePath = sourcePath;
    this.inner = null;
    this.token = 0;
    this.watched = /* @__PURE__ */ new Set();
    this.cfg = {};
    this.parseError = null;
    this.renderSoon = (0, import_obsidian3.debounce)(() => void this.render(), 150, true);
    try {
      const parsed = (0, import_obsidian3.parseYaml)(source);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) this.cfg = parsed;
      else if (parsed !== null && parsed !== void 0) this.parseError = "Blok cs musi zawiera\u0107 pola w formacie klucz: warto\u015B\u0107.";
    } catch (e) {
      this.parseError = `B\u0142\u0105d w YAML bloku cs: ${e.message}`;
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
      if (!files.length) errors.push("\u017Badna posta\u0107 nie ma `party: true` w bloku character.");
      return { files, errors, multi: true };
    }
    if (c.characters !== void 0) {
      const files = [];
      for (const raw of toList(c.characters)) {
        const f = this.resolveLink(raw);
        if (f) files.push(f);
        else errors.push(`Nie znaleziono notatki \u201E${raw}\u201D.`);
      }
      return { files, errors, multi: true };
    }
    if (typeof c.character === "string") {
      const f = this.resolveLink(c.character);
      if (!f) errors.push(`Nie znaleziono notatki \u201E${c.character}\u201D.`);
      return { files: f ? [f] : [], errors, multi: false };
    }
    const self = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    return { files: self instanceof import_obsidian3.TFile ? [self] : [], errors, multi: false };
  }
  async render() {
    var _a;
    const token = ++this.token;
    const { files, errors, multi } = await this.targets();
    const loaded = [];
    for (const f of files) {
      try {
        const l = await this.plugin.store.load(f);
        if (l) loaded.push(l);
        else errors.push(`\u201E${f.basename}\u201D nie zawiera bloku character.`);
      } catch (e) {
        errors.push(`B\u0142\u0105d w karcie \u201E${f.basename}\u201D: ${e.message}`);
      }
    }
    if (token !== this.token) return;
    this.watched = new Set(files.map((f) => f.path));
    if (this.inner) this.removeChild(this.inner);
    this.inner = this.addChild(new import_obsidian3.Component());
    const el = this.containerEl;
    el.empty();
    if (this.parseError) return void showErrors(el, [this.parseError]);
    const s = this.plugin.settings.sheet;
    const defaults = multi ? (_a = s.presets["dru\u017Cyna"]) != null ? _a : PARTY_FALLBACK : s.defaultSections;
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

// src/compendium/editor-suggest.ts
var import_obsidian4 = require("obsidian");

// src/compendium/completion.ts
var KEY_KINDS = { spells: "spell", inventory: "item", attacks: "item" };
function findCompletion(lines2, line2, ch) {
  var _a, _b, _c;
  const current = (_a = lines2[line2]) != null ? _a : "";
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
    const token = (_b = inline[2].split(",").pop()) != null ? _b : "";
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
  var _a, _b;
  const lead = (_b = (_a = raw.match(/^\s*["']?(?:\[\[)?/)) == null ? void 0 : _a[0]) != null ? _b : "";
  const query = raw.slice(lead.length);
  if (!query.length || query.length > 60 || /[\]:{}]/.test(query)) return null;
  return { kind, query, startCh: ch - query.length };
}
function yamlName(name) {
  return /[:#,[\]{}&*!|>'"%@`]|^[-?\s]|\s$/.test(name) ? `"${name.replace(/"/g, '\\"')}"` : name;
}

// src/compendium/editor-suggest.ts
var CompendiumEditorSuggest = class extends import_obsidian4.EditorSuggest {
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
    const q = context.query.trim().toLowerCase();
    const names = (h) => [h.fm.name, ...Array.isArray(h.fm.aliases) ? h.fm.aliases : [], h.file.basename].filter((x) => typeof x === "string").map((x) => x.toLowerCase());
    const scored = [];
    for (const h of this.plugin.compendium.list(this.kind)) {
      const n = names(h);
      const score = n.some((x) => x.startsWith(q)) ? 0 : n.some((x) => x.split(/\s+/).some((w) => w.startsWith(q))) ? 1 : n.some((x) => x.includes(q)) ? 2 : -1;
      if (score >= 0) scored.push({ h, score });
    }
    return scored.sort((a, b) => a.score - b.score || a.h.file.basename.localeCompare(b.h.file.basename)).map((x) => x.h);
  }
  renderSuggestion(hit, el) {
    var _a;
    const fm = hit.fm;
    el.addClass("cs-suggest");
    el.createDiv({ text: typeof fm.name === "string" ? fm.name : hit.file.basename, cls: "cs-strong" });
    const meta = hit.kind === "spell" ? [typeof fm.level === "number" ? fm.level === 0 ? "sztuczka" : `poziom ${fm.level}` : void 0, fm.school, fm.concentration ? "K" : void 0] : [fm.category, fm.rarity, fm.attunement ? "dostrojenie" : void 0];
    const src = [fm.homebrew === true ? "homebrew" : void 0, (_a = fm.source_name) != null ? _a : fm.source];
    el.createDiv({ text: [...meta, ...src].filter((x) => typeof x === "string" && x).join(" \xB7 "), cls: "cs-label" });
  }
  selectSuggestion(hit, _evt) {
    var _a, _b;
    const ctx = this.context;
    if (!ctx) return;
    const name = typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename;
    const ambiguous = this.plugin.compendium.list(this.kind).filter((h) => h.fm.name === name).length > 1;
    const text = ambiguous ? `"[[${this.plugin.compendium.linkText(hit, (_b = (_a = ctx.file) == null ? void 0 : _a.path) != null ? _b : "")}|${name}]]"` : yamlName(name);
    const line2 = ctx.editor.getLine(ctx.start.line);
    const quoted = /["']$/.test(line2.slice(0, ctx.start.ch)) && text.startsWith('"');
    ctx.editor.replaceRange(quoted ? text.slice(1, -1) : text, ctx.start, ctx.end);
    ctx.editor.setCursor({ line: ctx.start.line, ch: ctx.start.ch + (quoted ? text.length - 2 : text.length) });
  }
};

// src/compendium/homebrew-modal.ts
var import_obsidian8 = require("obsidian");

// src/template-notes.ts
var import_obsidian5 = require("obsidian");
var HOVER_MS = 4e3;
var SKIP = "code, pre, .cs-sheet, .cs-tpl, .cs-tpl-formula, .cs-tpl-error, .math, .frontmatter";
function collect(root) {
  var _a, _b;
  const nodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (((_a = n.nodeValue) == null ? void 0 : _a.includes("{{")) && parent && !parent.closest(SKIP)) nodes.push(n);
  }
  const spots = [];
  for (const node of nodes) {
    const parts = splitTemplate((_b = node.nodeValue) != null ? _b : "");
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
var TemplateSpots = class extends import_obsidian5.MarkdownRenderChild {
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
    var _a;
    const app = this.plugin.app;
    if (s.at !== void 0) return s.at ? app.metadataCache.getFirstLinkpathDest(s.at, this.sourcePath) : null;
    const f = app.vault.getAbstractFileByPath((_a = this.hoverChar) != null ? _a : this.sourcePath);
    return f instanceof import_obsidian5.TFile ? f : null;
  }
  async fill() {
    var _a;
    const cache = /* @__PURE__ */ new Map();
    const load = async (file) => {
      var _a2;
      if (!cache.has(file.path)) cache.set(file.path, await this.plugin.store.load(file).catch(() => null));
      return (_a2 = cache.get(file.path)) != null ? _a2 : null;
    };
    this.watched.clear();
    for (const s of this.spots) {
      const file = this.fileFor(s);
      const ch = file ? await load(file) : null;
      if (file && (s.at !== void 0 || ch)) this.watched.add(file.path);
      if (s.at !== void 0 && !ch) {
        showError(s, file ? `\u201E${s.at}\u201D nie ma bloku character.` : `Nie znaleziono notatki postaci \u201E${s.at}\u201D.`);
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
        s.el.setAttr("title", `${(_a = ch.data.name) != null ? _a : ch.file.basename}: ${s.expr}`);
      } catch (e) {
        showError(s, e instanceof TemplateError ? e.message : String(e));
      }
    }
  }
};
var formulaText = (s) => `{{${s.signed ? "+" : ""}${s.expr}${s.at !== void 0 ? ` @${s.at}` : ""}}}`;
function showFormula(s) {
  const err = checkFormula(s.expr);
  if (err) return showError(s, err);
  s.el.className = "cs-tpl-formula";
  s.el.setText(formulaText(s));
  s.el.setAttr("title", "Formu\u0142a \u2014 liczy si\u0119 na karcie postaci, w podgl\u0105dzie z karty albo z @Posta\u0107");
}
function showError(s, message) {
  s.el.className = "cs-tpl-error";
  s.el.setText(`{{?${s.expr}${s.at !== void 0 ? ` @${s.at}` : ""}}}`);
  s.el.setAttr("title", message);
}
var EXAMPLES = [
  ["ST {{spell_dc}}", "ST czar\xF3w postaci"],
  ["1k8{{+mod.spell}}", "ko\u015B\u0107 + modyfikator cechy czar\xF3w, ze znakiem (1k8+3, 1k8-1)"],
  ["{{scale(level, 1:1, 5:2, 11:3, 17:4)}}k10", "liczba ko\u015Bci rosn\u0105ca z poziomem"],
  ["{{max(1, mod.cha)}}", "co najmniej 1"],
  ["{{5 * prof}} st\xF3p", "dzia\u0142ania: + \u2212 * / (dzielenie w d\xF3\u0142)"],
  ["{{passive @Mira}}", "wskazana posta\u0107 \u2014 dzia\u0142a w ka\u017Cdej notatce"],
  ["\\{{tekst}}", "dos\u0142ownie {{tekst}}, bez liczenia"]
];
function renderCheatSheet(parent) {
  const d = parent.createEl("details", { cls: "cs-tpl-help" });
  d.createEl("summary", { text: "Formu\u0142y {{ }} w opisie \u2014 \u015Bci\u0105ga" });
  d.createDiv({
    cls: "cs-settings-info",
    text: "Formu\u0142a liczy si\u0119 dla postaci, na kt\xF3rej karcie jest ten wpis (tak\u017Ce w podgl\u0105dzie po najechaniu z karty). Otwarta zwyczajnie notatka kompendium pokazuje sam\u0105 formu\u0142\u0119."
  });
  const table = d.createEl("table", { cls: "cs-table" });
  for (const [code, desc] of EXAMPLES) {
    const tr = table.createEl("tr");
    tr.createEl("td").createEl("code", { text: code });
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
var GEN_START = "%% kompendium:start \u2014 ta cz\u0119\u015B\u0107 zostanie nadpisana przy aktualizacji %%";
var GEN_END = "%% kompendium:end %%";
var MATERIAL_LABELS = { spell: "Czary", item: "Przedmioty", monster: "Potwory" };
var MATERIAL_FOLDERS = { spell: "Spells", item: "Items", monster: "Monsters" };
var MATERIAL_TAGS = { spell: "kompendium/czar", item: "kompendium/przedmiot", monster: "kompendium/potwor" };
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
function firstDice(text) {
  const m = text == null ? void 0 : text.match(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/i);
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
  var _a, _b;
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
  const head = `*${s.level === 0 ? "Sztuczka" : `Poziom ${s.level}`}${s.school ? ` \xB7 ${s.school}` : ""}${s.ritual ? " \xB7 rytua\u0142" : ""}*`;
  const table = [
    "| Czas rzucania | Zasi\u0119g | Komponenty | Czas trwania |",
    "|---|---|---|---|",
    `| ${cell(s.castingTime)} | ${cell(s.range)} | ${cell(s.components)} | ${cell(s.duration)}${s.concentration && !/concentration/i.test((_a = s.duration) != null ? _a : "") ? " (koncentracja)" : ""} |`
  ].join("\n");
  const parts = [`# ${s.name}`, head, table, s.desc];
  if (s.higherLevel) parts.push(`**Na wy\u017Cszych poziomach.** ${s.higherLevel}`);
  if ((_b = s.classes) == null ? void 0 : _b.length) parts.push(`*Klasy: ${s.classes.join(", ")}*`);
  if (s.lore) parts.push(`## Opis

${s.lore}`);
  parts.push(`*\u0179r\xF3d\u0142o: ${sourceName}*`);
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
    magic: it.magic || void 0
  });
  const sub = [it.category, it.rarity, it.attunement ? `wymaga dostrojenia${it.attunementNote ? ` (${it.attunementNote})` : ""}` : void 0].filter(Boolean).join(", ");
  const facts = [it.weight ? `**Waga:** ${it.weight} lb` : void 0, it.cost ? `**Cena:** ${it.cost}` : void 0, it.damage ? `**Obra\u017Cenia:** ${it.damage}` : void 0].filter(Boolean).join(" \xB7 ");
  const parts = [`# ${it.name}`, sub ? `*${cap(sub)}*` : "", facts, it.desc, it.lore ? `## Opis

${it.lore}` : "", `*\u0179r\xF3d\u0142o: ${sourceName}*`];
  return { kind: "item", name: it.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(it.images) };
}
var ABIL_SHORT = ["SI\u0141", "ZRC", "KON", "INT", "MDR", "CHA"];
function monsterEntry(m, source, sourceName, statblocks) {
  var _a, _b;
  const xp = (_a = m.xp) != null ? _a : xpForCr(m.cr);
  const initBonus = (_b = m.initBonus) != null ? _b : mod(m.stats[1]);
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
  const section = (title, list2) => list2.length ? `### ${title}

${list2.map((t) => `***${t.name}.*** ${t.desc}`).join("\n\n")}` : "";
  const lines2 = [
    `*${[m.size, m.type].filter(Boolean).join(" ")}${m.alignment ? `, ${m.alignment}` : ""}*`,
    [
      m.ac !== void 0 ? `**KP** ${m.ac}${m.acNote ? ` (${m.acNote})` : ""}` : "",
      m.hp !== void 0 ? `**HP** ${m.hp}${m.hitDice ? ` (${m.hitDice})` : ""}` : "",
      m.speed ? `**Szybko\u015B\u0107** ${m.speed}` : "",
      `**Inicjatywa** ${signed(initBonus)}`
    ].filter(Boolean).join(" \xB7 "),
    `| ${ABIL_SHORT.join(" | ")} |
|${" :-: |".repeat(6)}
| ${m.stats.map((s) => `${s} (${signed(mod(s))})`).join(" | ")} |`,
    [
      fmtMap(m.saves) && `**Rzuty obronne** ${fmtMap(m.saves)}`,
      fmtMap(m.skills) && `**Umiej\u0119tno\u015Bci** ${fmtMap(m.skills)}`,
      m.vulnerabilities && `**Podatno\u015Bci** ${m.vulnerabilities}`,
      m.resistances && `**Odporno\u015Bci** ${m.resistances}`,
      m.immunities && `**Niewra\u017Cliwo\u015B\u0107** ${m.immunities}`,
      m.conditionImmunities && `**Niewra\u017Cliwo\u015B\u0107 na stany** ${m.conditionImmunities}`,
      m.senses && `**Zmys\u0142y** ${m.senses}`,
      m.languages && `**J\u0119zyki** ${m.languages}`,
      m.cr && `**Wyzwanie** ${m.cr}${xp ? ` (${xp} PD)` : ""}`
    ].filter(Boolean).join("  \n"),
    section("Cechy", m.traits),
    section("Akcje", m.actions),
    section("Akcje dodatkowe", m.bonusActions),
    section("Reakcje", m.reactions),
    section("Akcje legendarne", m.legendary),
    m.lore ? `## Opis

${m.lore}` : "",
    `*\u0179r\xF3d\u0142o: ${sourceName}*`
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
  const embeds = vaultPaths.map((p) => `![[${p}|${width}]]`).join(" ");
  const lines2 = e.body.split("\n");
  const h = lines2.findIndex((l) => l.startsWith("# "));
  if (h === -1) lines2.unshift(embeds, "");
  else lines2.splice(h + 1, 0, "", embeds);
  let body = lines2.join("\n");
  body = body.replace(/```statblock\n([\s\S]*?)\n```/, (all, json) => {
    try {
      const sb = JSON.parse(json);
      return "```statblock\n" + JSON.stringify({ image: `[[${vaultPaths[0]}]]`, ...sb }, null, 2) + "\n```";
    } catch (e2) {
      return all;
    }
  });
  return { ...e, body, fm: { ...e.fm, image: `[[${vaultPaths[0]}]]` } };
}

// src/compendium/homebrew.ts
var HOMEBREW_TAG = "kompendium/homebrew";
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
  var _a;
  const seen = /* @__PURE__ */ new Map();
  const add = (v) => {
    if (typeof v !== "string" || !v.trim()) return;
    const k = v.trim().toLowerCase();
    if (!seen.has(k)) seen.set(k, v.trim());
  };
  for (const v of (_a = DEFAULT_SUGGESTIONS[key]) != null ? _a : []) add(v);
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
function parseNamedBlocks(text) {
  return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = p.match(/^\*{0,3}([^.\n]{1,80}?)\.\*{0,3}\s+([\s\S]+)$/);
    return m ? { name: m[1].trim(), desc: m[2].trim() } : { name: "", desc: p };
  });
}
var formatNamedBlocks = (items) => items.map((t) => t.name ? `${t.name}. ${t.desc}` : t.desc).join("\n\n");
function parseBonuses(text) {
  const out = {};
  for (const m of text.matchAll(/([A-Za-z][A-Za-z _]*?)\s*([+-]\s*\d+)/g)) out[m[1].trim().toLowerCase().replace(/\s+/g, "_")] = parseInt(m[2].replace(/\s+/g, ""), 10);
  return Object.keys(out).length ? out : void 0;
}
var formatBonuses = (r) => isObj2(r) ? Object.entries(r).filter(([, v]) => typeof v === "number").map(([k, v]) => `${k.replace(/_/g, " ")} ${v >= 0 ? "+" : ""}${v}`).join(", ") : "";
function validateForm(f) {
  const errors = [];
  if (!f.name.trim()) errors.push("Podaj nazw\u0119.");
  if (!f.source.trim()) errors.push("Podaj \u017Ar\xF3d\u0142o (np. nazw\u0119 kampanii).");
  if (f.kind === "spell" && (f.level < 0 || f.level > 9)) errors.push("Poziom czaru musi by\u0107 od 0 do 9.");
  if (f.kind === "monster" && f.stats.some((s) => !Number.isFinite(s) || s < 1 || s > 30)) errors.push("Warto\u015Bci cech musz\u0105 by\u0107 od 1 do 30.");
  return errors;
}
function formToEntry(f, statblocks) {
  const name = f.name.trim();
  const source = f.source.trim();
  const images = f.image.trim() ? [f.image.trim()] : [];
  const lore = f.lore.trim() || void 0;
  let entry;
  if (f.kind === "spell") {
    const comps = [f.verbal && "V", f.somatic && "S", f.material && "M"].filter(Boolean).join(", ");
    entry = spellEntry(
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
    entry = itemEntry(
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
    entry = monsterEntry(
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
      const at = [entry.body.indexOf("\n\n### "), entry.body.indexOf("\n\n## Opis"), entry.body.lastIndexOf("\n\n*\u0179r\xF3d\u0142o: ")].filter((i) => i !== -1);
      const pos = Math.min(...at);
      entry = { ...entry, body: `${entry.body.slice(0, pos)}

${desc}${entry.body.slice(pos)}` };
    }
  }
  const aliases = [.../* @__PURE__ */ new Set([...entry.fm.aliases, ...list(f.aliases)])];
  const tags = [.../* @__PURE__ */ new Set([...entry.fm.tags, HOMEBREW_TAG])];
  return { ...entry, fm: { ...entry.fm, aliases, tags, homebrew: true } };
}
function generatedPart(noteText) {
  const s = noteText.indexOf(GEN_START);
  const e = noteText.indexOf(GEN_END);
  return s !== -1 && e > s ? noteText.slice(s + GEN_START.length, e).trim() : "";
}
var SECTION_FIELDS = {
  "### Cechy": "traits",
  "### Akcje": "actions",
  "### Akcje dodatkowe": "bonusActions",
  "### Reakcje": "reactions",
  "### Akcje legendarne": "legendary",
  "## Opis": "lore"
};
function entryToForm(kind, fm, generated, defaultSource) {
  var _a, _b, _c, _d, _e;
  const f = emptyForm(kind, fm.homebrew === true ? (_a = str(fm.source)) != null ? _a : defaultSource : defaultSource);
  const s = (k) => {
    var _a2;
    return (_a2 = str(fm[k])) != null ? _a2 : "";
  };
  f.name = s("name");
  f.aliases = arr(fm.aliases).filter((a) => typeof a === "string" && a !== f.name).join(", ");
  const img = str(fm.image);
  f.image = img ? img.replace(/^\[\[|\]\]$/g, "") : "";
  if (kind === "spell") {
    f.level = (_b = num(fm.level)) != null ? _b : 0;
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
    if (c.startsWith("# ") || c.startsWith("![[") || c.startsWith("|") || /^\*Źródło: .*\*$/.test(c) || /^\*Klasy: .*\*$/.test(c)) continue;
    if (/^\*[^*].*\*$/.test(c) && !c.includes("\n")) continue;
    if (/^\*\*(Waga|Cena|Obrażenia):\*\*/.test(c)) {
      if (kind === "item") {
        const note = c.match(/\*\*Cena:\*\* ([^·]+)/);
        if (note && !f.cost) f.cost = note[1].trim();
      }
      continue;
    }
    if (/^\*\*(KP|HP|Szybkość|Inicjatywa)\*\*/.test(c) || /^\*\*(Rzuty obronne|Umiejętności|Podatności|Odporności|Niewrażliwość|Zmysły|Języki|Wyzwanie)\*\*/.test(c)) continue;
    if (c.startsWith("**Na wy\u017Cszych poziomach.** ")) {
      f.higherLevel = c.slice("**Na wy\u017Cszych poziomach.** ".length);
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
    const text = parts.join("\n\n");
    if (key === "lore") f.lore = text;
    else f[key] = formatNamedBlocks(parseNamedBlocks(text.replace(/\*{3}([^*]+?)\.\*{3}/g, "$1.")));
  }
  const attune = generated.match(/wymaga dostrojenia \(([^)]*)\)/i);
  if (attune) f.attunementNote = attune[1];
  return f;
}

// src/compendium/providers.ts
var import_obsidian6 = require("obsidian");

// src/compendium/dnd5eapi.ts
var SOURCE_KEY = "srd-2014";
var SOURCE_NAME = "SRD 5.1 (zasady 2014)";
var ENDPOINTS = {
  spell: ["spells"],
  item: ["equipment", "magic-items"],
  monster: ["monsters"]
};
var trimBase = (url) => url.trim().replace(/\/+$/, "").replace(/\/api(\/2014)?$/, "");
var lines = (v) => arr(v).map((x) => str(x)).filter((x) => !!x).join("\n\n");
var named = (v) => arr(v).filter(isObj2).map((a) => {
  var _a, _b;
  return { name: (_a = str(a.name)) != null ? _a : "", desc: (_b = str(a.desc)) != null ? _b : lines(a.desc) };
});
function dndSpell(r) {
  var _a, _b, _c, _d, _e, _f;
  const level = (_a = num(r.level)) != null ? _a : 0;
  const comps = arr(r.components).map((c) => str(c)).filter(Boolean).join(", ");
  const material = str(r.material);
  const dmg = isObj2(r.damage) ? r.damage : {};
  const bySlot = isObj2(dmg.damage_at_slot_level) ? dmg.damage_at_slot_level : void 0;
  const byChar = isObj2(dmg.damage_at_character_level) ? dmg.damage_at_character_level : void 0;
  const heal = isObj2(r.heal_at_slot_level) ? r.heal_at_slot_level : void 0;
  const damage = (_e = (_d = (_b = str(bySlot == null ? void 0 : bySlot[String(level)])) != null ? _b : str(byChar == null ? void 0 : byChar["1"])) != null ? _d : (_c = str(heal == null ? void 0 : heal[String(level)])) == null ? void 0 : _c.replace(/\s*\+\s*MOD/i, "")) != null ? _e : bySlot ? str(Object.values(bySlot)[0]) : void 0;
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
  var _a, _b, _c;
  const desc = arr(r.desc).map((x) => str(x)).filter((x) => !!x);
  const cost = isObj2(r.cost) ? `${r.cost.quantity} ${(_a = str(r.cost.unit)) != null ? _a : "gp"}` : void 0;
  const dmg = isObj2(r.damage) ? r.damage : void 0;
  const rarity = nameOf(r.rarity);
  const magic = !!rarity || /magic/i.test((_b = str(r.url)) != null ? _b : "");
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
  var _a, _b, _c, _d;
  const s = (k) => {
    var _a2;
    return (_a2 = num(r[k])) != null ? _a2 : 10;
  };
  const ac2 = arr(r.armor_class).find(isObj2);
  const speed = isObj2(r.speed) ? Object.entries(r.speed).map(([k, v]) => k === "walk" ? String(v) : k === "hover" ? "" : `${k} ${v}`).filter(Boolean).join(", ") : void 0;
  const senses = isObj2(r.senses) ? Object.entries(r.senses).map(([k, v]) => `${k.replace(/_/g, " ").replace("passive perception", "passive Perception")} ${v}`).join(", ") : void 0;
  const saves2 = {};
  const skills2 = {};
  for (const p of arr(r.proficiencies)) {
    if (!isObj2(p) || !isObj2(p.proficiency)) continue;
    const idx = (_a = str(p.proficiency.index)) != null ? _a : "";
    const v = (_b = num(p.value)) != null ? _b : 0;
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
    urlHint: "Adres D&D 5e API. Pobieranie trwa d\u0142u\u017Cej, bo ka\u017Cdy wpis to osobne zapytanie.",
    multiline: false,
    materials: ["spell", "item", "monster"],
    licenseNote: "Tre\u015B\u0107 SRD 5.1 (zasady 2014) od Wizards of the Coast, udost\u0119pniona na licencji Creative Commons (CC-BY-4.0).",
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
              var _a;
              try {
                const d = await io.getJson(`${base}${(_a = str(ref.url)) != null ? _a : `/api/2014/${ep}/${ref.index}`}`);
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

// src/compendium/open5e.ts
var ENDPOINTS2 = { spell: "spells", item: "items", monster: "creatures" };
var trimBase2 = (url) => url.trim().replace(/\/+$/, "").replace(/\/v2$/, "");
async function allPages(io, first, opts, label) {
  var _a;
  const out = [];
  let url = first;
  while (url && !(opts == null ? void 0 : opts.isCancelled())) {
    const page = await io.getJson(url);
    if (!isObj2(page)) throw new Error(`Nieoczekiwana odpowied\u017A z ${url}`);
    for (const r of arr(page.results)) if (isObj2(r)) out.push(r);
    if (label && opts) opts.onProgress(`${label}: ${out.length}${num(page.count) ? ` / ${page.count}` : ""}`);
    url = (_a = str(page.next)) != null ? _a : null;
  }
  return out;
}
function docInfo(raw) {
  var _a, _b, _c;
  const d = isObj2(raw.document) ? raw.document : {};
  const key = (_a = str(d.key)) != null ? _a : "open5e";
  return { key, name: (_c = (_b = str(d.display_name)) != null ? _b : str(d.name)) != null ? _c : key };
}
function open5eSpell(r) {
  var _a, _b, _c, _d, _e, _f;
  const comps = [r.verbal && "V", r.somatic && "S", r.material && "M"].filter(Boolean).join(", ");
  const material = str(r.material_specified);
  const desc = (_a = str(r.desc)) != null ? _a : "";
  return {
    name: (_b = str(r.name)) != null ? _b : "?",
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
  var _a, _b;
  const weight = num(r.weight);
  const cost = num(r.cost);
  const weapon = isObj2(r.weapon) ? r.weapon : void 0;
  return {
    name: (_a = str(r.name)) != null ? _a : "?",
    category: nameOf(r.category),
    rarity: nameOf(r.rarity),
    attunement: r.requires_attunement === true,
    attunementNote: str(r.attunement_detail),
    weight: weight && weight > 0 ? weight : void 0,
    cost: cost && cost > 0 ? `${cost} gp` : void 0,
    damage: weapon ? str(weapon.damage_dice) : void 0,
    magic: r.is_magic_item === true,
    desc: (_b = str(r.desc)) != null ? _b : ""
  };
}
var SPEED_ORDER = ["walk", "burrow", "climb", "fly", "swim"];
function open5eImage(r, base) {
  var _a, _b, _c;
  const ill = (_a = r.illustration) != null ? _a : r.img_main;
  const url = typeof ill === "string" ? ill : isObj2(ill) ? (_c = (_b = str(ill.file_url)) != null ? _b : str(ill.url)) != null ? _c : str(ill.image) : void 0;
  if (!url) return void 0;
  return /^https?:\/\//i.test(url) ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}
function open5eMonster(r) {
  var _a, _b, _c, _d, _e, _f, _g;
  const abil = isObj2(r.ability_scores) ? r.ability_scores : {};
  const s = (k) => {
    var _a2;
    return (_a2 = num(abil[k])) != null ? _a2 : 10;
  };
  const speedObj = isObj2(r.speed_all) ? r.speed_all : isObj2(r.speed) ? r.speed : {};
  const unit = (_a = str(speedObj.unit)) != null ? _a : "feet";
  const u = unit.startsWith("f") ? "ft." : unit;
  const speed = SPEED_ORDER.filter((k) => {
    var _a2;
    return ((_a2 = num(speedObj[k])) != null ? _a2 : 0) > 0;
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
    const t = (_b = str(a.action_type)) != null ? _b : "ACTION";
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
      var _a2, _b2;
      return { name: (_a2 = str(t.name)) != null ? _a2 : "", desc: (_b2 = str(t.desc)) != null ? _b2 : "" };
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
    urlHint: "Adres API Open5e. Domy\u015Blny dzia\u0142a od razu.",
    multiline: false,
    materials: ["spell", "item", "monster"],
    licenseNote: "Otwarte tre\u015Bci: SRD 5.1/5.2 od Wizards of the Coast i materia\u0142y innych wydawc\xF3w na licencjach OGL, ORC lub Creative Commons. Licencja ka\u017Cdego \u017Ar\xF3d\u0142a jest podana przy jego nazwie.",
    async listSources(url) {
      const docs = await allPages(io, `${trimBase2(url)}/v2/documents/?format=json&limit=100`);
      return docs.map((d) => {
        var _a, _b, _c;
        const licenses = arr(d.licenses).map(nameOf).filter(Boolean).join(", ");
        return {
          key: (_a = str(d.key)) != null ? _a : "?",
          name: (_c = (_b = str(d.display_name)) != null ? _b : str(d.name)) != null ? _c : "?",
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
          const label = `${kind === "spell" ? "Czary" : kind === "item" ? "Przedmioty" : "Potwory"} (${doc})`;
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
  monster: "monster",
  monsters: "monster",
  creatures: "monster"
};
var FLUFF_KEYS = { spellFluff: "spell", itemFluff: "item", monsterFluff: "monster" };
var imageSink = null;
function hrefToUrl(href, base) {
  if (!isObj2(href)) return void 0;
  if (href.type === "external") return str(href.url);
  if (href.type === "internal" && str(href.path)) return joinImage(base, href.path);
  return str(href.url);
}
var LINK_TAGS = /* @__PURE__ */ new Set(["spell", "item", "creature"]);
function convertTags(text) {
  let out = text;
  for (let guard = 0; guard < 10 && out.includes("{@"); guard++) {
    out = out.replace(/\{@(\w+)\s*([^{}]*)\}/g, (_m, tag, content) => {
      var _a;
      const parts = content.split("|");
      const first = parts[0].trim();
      const display = ((_a = parts[2]) != null ? _a : "").trim() || first;
      switch (tag) {
        case "b":
        case "bold":
          return `**${first}**`;
        case "i":
        case "italic":
          return `*${first}*`;
        case "damage":
        case "dice":
          return `\`dice: ${first.replace(/\s+/g, "")}\``;
        case "hit":
          return `${first.startsWith("-") ? "" : "+"}${first}`;
        case "dc":
          return `ST ${first}`;
        case "h":
          return "*Trafienie:* ";
        case "atk":
          return `*${first.includes("r") ? "Atak dystansowy" : "Atak wr\u0119cz"}:*`;
        case "recharge":
          return `(Odnowienie ${first || 6}\u20136)`;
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
  var _a, _b;
  if (typeof e === "string") return convertTags(e);
  if (!isObj2(e)) return "";
  const name = str(e.name);
  switch (e.type) {
    case "list":
      return arr(e.items).map((it) => {
        var _a2;
        if (isObj2(it) && (it.type === "item" || it.type === "itemSub")) {
          const inner = str(it.entry) ? convertTags(it.entry) : renderEntries(it.entries, depth + 1).replace(/\n\n/g, " ");
          return `- **${convertTags((_a2 = str(it.name)) != null ? _a2 : "")}** ${inner}`;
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
    case "cell":
      return isObj2(e.roll) ? `${(_a = e.roll.exact) != null ? _a : `${e.roll.min}\u2013${e.roll.max}`}` : renderEntries(e.entry ? [e.entry] : e.entries, depth);
    case "image": {
      const url = hrefToUrl(e.href, imageSink == null ? void 0 : imageSink.base);
      if (url && imageSink) imageSink.images.push(url);
      return "";
    }
    case "gallery":
      for (const img of arr(e.images)) renderEntry(img, depth);
      return "";
    case "abilityDc":
      return `**ST czar\xF3w** = 8 + premia z bieg\u0142o\u015Bci + modyfikator ${arr(e.attributes).join("/")}`;
    case "abilityAttackMod":
      return `**Modyfikator ataku czarem** = premia z bieg\u0142o\u015Bci + modyfikator ${arr(e.attributes).join("/")}`;
    default: {
      const body = renderEntries((_b = e.entries) != null ? _b : e.entry ? [e.entry] : [], depth + 1);
      if (!name) return body;
      return depth === 0 && e.type === "section" ? `### ${convertTags(name)}

${body}` : `***${convertTags(name)}.*** ${body}`;
    }
  }
}
function firstDamageTag(entries) {
  const m = JSON.stringify(entries != null ? entries : "").match(/\{@(?:damage|dice) ([^}|]+)/);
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
function spellTime(v) {
  return arr(v).filter(isObj2).map((t) => {
    var _a, _b;
    return `${plural((_a = num(t.number)) != null ? _a : 1, (_b = str(t.unit)) != null ? _b : "action")}${str(t.condition) ? `, ${t.condition}` : ""}`;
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
function spellDuration(v) {
  let concentration = false;
  const text = arr(v).filter(isObj2).map((d) => {
    var _a, _b, _c;
    if (d.concentration) concentration = true;
    if (d.type === "instant") return "Instantaneous";
    if (d.type === "permanent") return "Until dispelled";
    if (d.type === "special") return "Special";
    if (d.type === "timed" && isObj2(d.duration)) {
      const amt = (_a = num(d.duration.amount)) != null ? _a : 1;
      const t = plural(amt, (_b = str(d.duration.type)) != null ? _b : "round");
      return d.concentration ? `Concentration, up to ${t}` : t;
    }
    return (_c = str(d.type)) != null ? _c : "";
  }).filter(Boolean).join(" or ");
  return { text: text || void 0, concentration };
}
function fivetoolsSpell(r) {
  var _a, _b, _c, _d;
  const dur = spellDuration(r.duration);
  const higher = arr(r.entriesHigherLevel).map((e) => isObj2(e) ? renderEntries(e.entries) : renderEntry(e, 1)).join("\n\n");
  const classes = isObj2(r.classes) ? arr(r.classes.fromClassList).map((c) => isObj2(c) ? str(c.name) : void 0) : [];
  return {
    name: (_a = str(r.name)) != null ? _a : "?",
    level: (_b = num(r.level)) != null ? _b : 0,
    school: (_d = SCHOOLS[(_c = str(r.school)) != null ? _c : ""]) != null ? _d : str(r.school),
    castingTime: spellTime(r.time),
    range: spellRange(r.range),
    components: spellComponents(r.components),
    duration: dur.text,
    concentration: dur.concentration,
    ritual: isObj2(r.meta) && r.meta.ritual === true,
    classes: classes.filter((x) => !!x),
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
  WD: "Wand",
  $C: "Treasure",
  $A: "Treasure",
  $G: "Treasure"
};
function money(copper) {
  if (!copper) return void 0;
  if (copper >= 100) return `${+(copper / 100).toFixed(2)} gp`;
  if (copper >= 10) return `${+(copper / 10).toFixed(1)} sp`;
  return `${copper} cp`;
}
function fivetoolsItem(r) {
  var _a, _b, _c;
  const typeCode = ((_a = str(r.type)) != null ? _a : "").split("|")[0];
  const rarity = str(r.rarity);
  const attune = r.reqAttune;
  const dmg = [str(r.dmg1), str(r.dmgType)].filter(Boolean).join(" ");
  return {
    name: (_b = str(r.name)) != null ? _b : "?",
    category: r.wondrous ? "Wondrous Item" : (_c = ITEM_TYPES[typeCode]) != null ? _c : typeCode || void 0,
    rarity: rarity && rarity !== "none" && rarity !== "unknown" ? rarity : void 0,
    attunement: attune === true || typeof attune === "string",
    attunementNote: typeof attune === "string" ? convertTags(attune) : void 0,
    weight: num(r.weight),
    cost: money(num(r.value)),
    damage: dmg || void 0,
    magic: !!(rarity && rarity !== "none"),
    desc: renderEntries(r.entries)
  };
}
var SIZES = { T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" };
var ALIGN = { L: "lawful", N: "neutral", C: "chaotic", G: "good", E: "evil", U: "unaligned", A: "any alignment" };
function monsterType(v) {
  if (typeof v === "string") return v;
  if (!isObj2(v)) return void 0;
  const base = typeof v.type === "string" ? v.type : isObj2(v.type) ? arr(v.type.choose).join(" or ") : void 0;
  const tags = arr(v.tags).map((t) => typeof t === "string" ? t : isObj2(t) ? str(t.tag) : void 0).filter(Boolean);
  return base ? `${base}${tags.length ? ` (${tags.join(", ")})` : ""}` : void 0;
}
function monsterSpeed(v) {
  if (!isObj2(v)) return void 0;
  return ["walk", "burrow", "climb", "fly", "swim"].filter((k) => v[k] !== void 0).map((k) => {
    const s = v[k];
    const n = isObj2(s) ? `${s.number} ft.${str(s.condition) ? ` ${s.condition}` : ""}` : `${s} ft.`;
    return k === "walk" ? n : `${k} ${n}${k === "fly" && v.canHover ? " (hover)" : ""}`;
  }).join(", ") || void 0;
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
  var _a;
  return { name: convertTags((_a = str(t.name)) != null ? _a : ""), desc: renderEntries(t.entries).replace(/\n\n/g, " ") };
});
var textList = (v) => arr(v).map((x) => {
  var _a, _b;
  return typeof x === "string" ? x : isObj2(x) ? [arr((_b = (_a = x.immune) != null ? _a : x.resist) != null ? _b : x.vulnerable).join(", "), str(x.note)].filter(Boolean).join(" ") : "";
}).filter(Boolean).join(", ") || void 0;
function fivetoolsMonster(r) {
  var _a;
  const s = (k) => {
    var _a2;
    return (_a2 = num(r[k])) != null ? _a2 : 10;
  };
  const ac0 = arr(r.ac)[0];
  const hp2 = isObj2(r.hp) ? r.hp : {};
  const cr = isObj2(r.cr) ? str(r.cr.cr) : str(r.cr);
  const senses = [arr(r.senses).join(", "), num(r.passive) !== void 0 ? `passive Perception ${r.passive}` : ""].filter(Boolean).join(", ");
  return {
    name: (_a = str(r.name)) != null ? _a : "?",
    size: arr(r.size).map((x) => {
      var _a2;
      return (_a2 = SIZES[String(x)]) != null ? _a2 : x;
    }).join(" or ") || void 0,
    type: monsterType(r.type),
    alignment: arr(r.alignment).map((a) => {
      var _a2;
      return typeof a === "string" ? (_a2 = ALIGN[a]) != null ? _a2 : a : "";
    }).filter(Boolean).join(" ") || void 0,
    ac: isObj2(ac0) ? num(ac0.ac) : num(ac0),
    acNote: isObj2(ac0) ? arr(ac0.from).map((f) => convertTags(String(f))).join(", ") || void 0 : void 0,
    hp: num(hp2.average),
    hitDice: str(hp2.formula),
    speed: monsterSpeed(r.speed),
    stats: [s("str"), s("dex"), s("con"), s("int"), s("wis"), s("cha")],
    saves: bonusMap(r.save),
    skills: bonusMap(r.skill),
    immunities: textList(r.immune),
    resistances: textList(r.resist),
    vulnerabilities: textList(r.vulnerable),
    conditionImmunities: textList(r.conditionImmune),
    senses: senses || void 0,
    languages: arr(r.languages).join(", ") || void 0,
    cr: crToString(cr),
    traits: namedEntries(r.trait),
    actions: namedEntries(r.action),
    bonusActions: namedEntries(r.bonus),
    reactions: namedEntries(r.reaction),
    legendary: namedEntries(r.legendary)
  };
}
function detect(o, hint, fileLabel = "plik") {
  var _a, _b, _c, _d, _e;
  if (!str(o.name)) return null;
  const url = str(o.url);
  const dndShape = (url == null ? void 0 : url.startsWith("/api/")) || Array.isArray(o.desc) || o.hit_points !== void 0 && Array.isArray(o.armor_class);
  if (dndShape && !str(o.source) && !isObj2(o.document)) {
    if (o.desc === void 0 && o.hit_points === void 0 && o.equipment_category === void 0) return null;
    const kind = url && /\/spells\//.test(url) ? "spell" : url && /\/monsters\//.test(url) ? "monster" : url && /\/(equipment|magic-items)\//.test(url) ? "item" : hint != null ? hint : o.hit_points !== void 0 ? "monster" : o.casting_time !== void 0 ? "spell" : o.equipment_category !== void 0 ? "item" : void 0;
    return kind ? { format: "dnd5eapi", kind, obj: o, source: "srd-2014", sourceName: "SRD 5.1 (zasady 2014)" } : null;
  }
  if (isObj2(o.document)) {
    const d = o.document;
    const kind = hint != null ? hint : o.casting_time !== void 0 || o.level !== void 0 && o.school !== void 0 ? "spell" : o.hit_points !== void 0 || o.ability_scores !== void 0 ? "monster" : "item";
    const key = (_b = (_a = str(d.key)) != null ? _a : str(d.slug)) != null ? _b : "open5e";
    return { format: "open5e", kind, obj: o, source: key, sourceName: (_e = (_d = (_c = str(d.display_name)) != null ? _c : str(d.name)) != null ? _d : str(d.title)) != null ? _e : key };
  }
  if (str(o.source)) {
    const kind = hint != null ? hint : typeof o.level === "number" && typeof o.school === "string" ? "spell" : o.cr !== void 0 || isObj2(o.hp) || o.str !== void 0 ? "monster" : o.rarity !== void 0 || o.type !== void 0 || o.weight !== void 0 || o.value !== void 0 ? "item" : void 0;
    return kind ? { format: "5etools", kind, obj: o, source: o.source, sourceName: o.source } : null;
  }
  if (hint) return { format: "5etools", kind: hint, obj: o, source: fileLabel, sourceName: fileLabel };
  return null;
}
var fluffKey = (kind, name, source) => `${kind}|${name}|${source}`.toLowerCase();
var isIndex = (j) => isObj2(j) && Object.keys(j).length > 0 && Object.values(j).every((v) => typeof v === "string" && v.endsWith(".json"));
function resolveRelative(base, file) {
  if (/^https?:\/\//i.test(file)) return file;
  return base.replace(/[^/]*$/, "") + file;
}
function collect2(json, label, out, imageBase) {
  var _a;
  const push = (o, hint) => {
    if (!isObj2(o)) return;
    const raw = detect(o, hint, label);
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
      for (const f of arr(val)) {
        if (!isObj2(f) || !str(f.name) || f._copy) continue;
        imageSink = { images: [], base: imageBase };
        const lore = renderEntries(f.entries);
        for (const img of arr(f.images)) renderEntry(img, 0);
        out.fluff.set(fluffKey(fluffKind, f.name, (_a = str(f.source)) != null ? _a : label), { lore: lore || void 0, images: imageSink.images });
        imageSink = null;
      }
      continue;
    }
    const hint = ARRAY_KINDS[key];
    if (key === "results" || hint) for (const o of arr(val)) push(o, hint);
  }
}
function createFiveTools(io) {
  const cache = /* @__PURE__ */ new Map();
  const load = async (pathOrUrl) => {
    if (!cache.has(pathOrUrl)) cache.set(pathOrUrl, JSON.parse(await io.readText(pathOrUrl)));
    return cache.get(pathOrUrl);
  };
  const inputs = (url) => url.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  async function loadAll(url, imageBase, wanted, onProgress) {
    var _a, _b, _c;
    const out = { raws: [], fluff: /* @__PURE__ */ new Map(), index: /* @__PURE__ */ new Map(), names: /* @__PURE__ */ new Map(), warnings: [] };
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
        onProgress == null ? void 0 : onProgress(`Wczytuj\u0119 ${file.split("/").pop()}\u2026`);
        json = await load(file);
      } catch (e) {
        out.warnings.push(`${file.split("/").pop()}: ${e.message}`);
        continue;
      }
      if (isIndex(json)) {
        for (const [src, f] of Object.entries(json)) {
          const resolved = resolveRelative(file, f);
          out.index.set(src, [...(_a = out.index.get(src)) != null ? _a : [], resolved]);
          if (wanted == null ? void 0 : wanted.has(src)) queue.push(resolved);
        }
        continue;
      }
      collect2(json, (_c = (_b = file.split("/").pop()) == null ? void 0 : _b.replace(/\.json$/i, "")) != null ? _c : "plik", out, imageBase);
    }
    for (const r of out.raws) if (r.format === "5etools" && out.names.has(r.source)) r.sourceName = out.names.get(r.source);
    return out;
  }
  return {
    id: "5etools",
    label: "Pliki JSON (5etools i inne formaty)",
    defaultUrl: "",
    urlHint: "Adresy URL, pliki albo foldery w vaulcie, po jednym w linii. Format jest rozpoznawany sam: dane 5etools (tak\u017Ce homebrew, pliki fluff z obrazami i index.json), eksporty Open5e i D&D 5e API. Ka\u017Cdy czar, przedmiot i potw\xF3r trafi do osobnej notatki.",
    multiline: true,
    materials: ["spell", "item", "monster"],
    licenseNote: "Dane 5etools zawieraj\u0105 tre\u015Bci z p\u0142atnych podr\u0119cznik\xF3w Wizards of the Coast. Wskazuj tylko w\u0142asne pliki i wybieraj tylko ksi\u0105\u017Cki, kt\xF3re posiadasz. Plugin sam niczego z 5etools nie pobiera.",
    async listSources(url) {
      var _a;
      const loaded = await loadAll(url);
      const counts = /* @__PURE__ */ new Map();
      for (const r of loaded.raws) {
        const c = (_a = counts.get(r.source)) != null ? _a : { name: r.sourceName, n: 0, formats: /* @__PURE__ */ new Set() };
        c.n++;
        c.formats.add(r.format);
        counts.set(r.source, c);
      }
      const out = [...counts].map(([key, c]) => ({ key, name: c.name, detail: `${c.n} wpis\xF3w \xB7 ${[...c.formats].join(", ")}` }));
      for (const key of loaded.index.keys()) if (!counts.has(key)) out.push({ key, name: key, detail: "z pliku indeksu" });
      if (!out.length && loaded.warnings.length) throw new Error(loaded.warnings.join("; "));
      return out.sort((a, b) => a.key.localeCompare(b.key));
    },
    async fetch(url, opts) {
      var _a;
      const wanted = new Set(opts.sources);
      const base = opts.images ? ((_a = opts.imageBase) == null ? void 0 : _a.trim()) || void 0 : void 0;
      const loaded = await loadAll(url, base, wanted, opts.onProgress);
      const warnings = [...loaded.warnings];
      const entries = [];
      const seen = /* @__PURE__ */ new Set();
      let copies = 0;
      for (const r of loaded.raws) {
        if (opts.isCancelled()) break;
        if (!opts.kinds.includes(r.kind) || !wanted.has(r.source)) continue;
        if (r.obj._copy) {
          copies++;
          continue;
        }
        const id = `${r.kind}|${r.obj.name}|${r.source}`.toLowerCase();
        if (seen.has(id)) continue;
        seen.add(id);
        try {
          entries.push(convert(r, opts.statblocks, opts.images, base, loaded.fluff));
        } catch (e) {
          warnings.push(`${r.obj.name}: ${e.message}`);
        }
      }
      if (copies) warnings.push(`Pomini\u0119to wpisy b\u0119d\u0105ce kopiami innych wpis\xF3w (_copy): ${copies}`);
      opts.onProgress(`Przygotowano ${entries.length} wpis\xF3w`);
      return { entries, warnings };
    }
  };
}
function convert(r, statblocks, withImages, imageBase, fluff) {
  var _a;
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
  imageSink = { images: [], base: imageBase };
  try {
    const f = fluff.get(fluffKey(r.kind, o.name, r.source));
    const images = withImages ? [...(_a = f == null ? void 0 : f.images) != null ? _a : []] : [];
    if (r.kind === "monster" && withImages && imageBase && (o.hasToken || isObj2(o.token))) {
      const t = isObj2(o.token) ? o.token : o;
      images.push(joinImage(imageBase, `bestiary/tokens/${encodeURIComponent(String(t.source))}/${encodeURIComponent(String(t.name))}.webp`));
    }
    const lore = f == null ? void 0 : f.lore;
    if (r.kind === "spell") {
      const info2 = fivetoolsSpell(o);
      return spellEntry({ ...info2, lore, images: [...images, ...withImages ? imageSink.images : []] }, r.source, r.sourceName);
    }
    if (r.kind === "item") {
      const info2 = fivetoolsItem(o);
      return itemEntry({ ...info2, lore, images: [...images, ...withImages ? imageSink.images : []] }, r.source, r.sourceName);
    }
    const info = fivetoolsMonster(o);
    return monsterEntry({ ...info, lore, images: [...images, ...withImages ? imageSink.images : []] }, r.source, r.sourceName, statblocks);
  } finally {
    imageSink = null;
  }
}

// src/compendium/providers.ts
var isUrl = (s) => /^https?:\/\//i.test(s);
async function get(url) {
  try {
    return await (0, import_obsidian6.requestUrl)({ url, method: "GET", headers: { Accept: "application/json" } });
  } catch (e) {
    const status = e.status;
    throw new Error(status ? `HTTP ${status} \u2014 ${url}` : `brak po\u0142\u0105czenia z ${new URL(url).host}`);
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
      const path = (0, import_obsidian6.normalizePath)(pathOrUrl);
      if (!await adapter.exists(path)) throw new Error(`Nie ma pliku \u201E${path}\u201D w vaulcie`);
      return adapter.read(path);
    },
    async expand(input) {
      if (isUrl(input)) return [input];
      const path = (0, import_obsidian6.normalizePath)(input);
      const stat = await adapter.stat(path);
      if (!stat) throw new Error(`Nie ma \u201E${path}\u201D w vaulcie`);
      if (stat.type === "file") return [path];
      const files = [];
      const walk = async (dir) => {
        const list2 = await adapter.list(dir);
        files.push(...list2.files.filter((f) => f.toLowerCase().endsWith(".json")));
        for (const sub of list2.folders) await walk(sub);
      };
      await walk(path);
      if (!files.length) throw new Error(`W folderze \u201E${path}\u201D nie ma plik\xF3w .json`);
      return files.sort();
    }
  };
}
async function fetchImage(url) {
  var _a;
  const res = await (0, import_obsidian6.requestUrl)({ url, method: "GET" });
  return { data: res.arrayBuffer, contentType: (_a = res.headers["content-type"]) != null ? _a : res.headers["Content-Type"] };
}
function createProviders(io) {
  return {
    open5e: createOpen5e(io),
    dnd5eapi: createDnd5eApi(io),
    "5etools": createFiveTools(io)
  };
}

// src/compendium/writer.ts
var import_obsidian7 = require("obsidian");
var MAX_IMAGE_BYTES = 15 * 1024 * 1024;
var MAX_IMAGES_PER_ENTRY = 4;
var FORBIDDEN = /[\\/:*?"<>|#^[\]]/g;
var safeName = (name) => name.replace(FORBIDDEN, "").replace(/\s+/g, " ").trim() || "Bez nazwy";
var CompendiumWriter = class {
  constructor(app, folder, mode, fetchImage2) {
    this.app = app;
    this.folder = folder;
    this.mode = mode;
    this.fetchImage = fetchImage2;
  }
  async ensureFolder(path) {
    const parts = (0, import_obsidian7.normalizePath)(path).split("/");
    let cur = "";
    for (const p of parts) {
      cur = cur ? `${cur}/${p}` : p;
      const existing = this.app.vault.getAbstractFileByPath(cur);
      if (!existing) await this.app.vault.createFolder(cur);
      else if (!(existing instanceof import_obsidian7.TFolder)) throw new Error(`${cur} istnieje i nie jest folderem`);
    }
  }
  noteText(e) {
    return `---
${(0, import_obsidian7.stringifyYaml)(e.fm)}---
${GEN_START}
${e.body}
${GEN_END}

## Moje notatki

`;
  }
  async write(entries, onProgress, isCancelled) {
    var _a, _b;
    const summary = { created: 0, updated: 0, skipped: 0, failed: [], paths: [], images: 0, imagesMissing: 0 };
    const usedPaths = /* @__PURE__ */ new Set();
    for (const kind of new Set(entries.map((e) => e.kind))) await this.ensureFolder(`${this.folder}/${MATERIAL_FOLDERS[kind]}`);
    for (let i = 0; i < entries.length; i++) {
      if (isCancelled()) break;
      const e = entries[i];
      try {
        const dir = (0, import_obsidian7.normalizePath)(`${this.folder}/${MATERIAL_FOLDERS[e.kind]}`);
        const base = safeName(e.name);
        let path = (0, import_obsidian7.normalizePath)(`${dir}/${base}.md`);
        const existing = this.app.vault.getAbstractFileByPath(path);
        const existingSource = existing instanceof import_obsidian7.TFile ? (_b = (_a = this.app.metadataCache.getFileCache(existing)) == null ? void 0 : _a.frontmatter) == null ? void 0 : _b.source : void 0;
        const clash = usedPaths.has(path) || existing instanceof import_obsidian7.TFile && existingSource !== e.source;
        if (clash) path = (0, import_obsidian7.normalizePath)(`${dir}/${base} (${safeName(e.source)}).md`);
        usedPaths.add(path);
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
          } else if (file instanceof import_obsidian7.TFile) {
            if (await this.update(file, full)) {
              summary.updated++;
              summary.paths.push(path);
            } else summary.skipped++;
          }
        }
      } catch (err) {
        summary.failed.push(`${e.name}: ${err.message}`);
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
    const dir = (0, import_obsidian7.normalizePath)(`${this.folder}/Images/${MATERIAL_FOLDERS[e.kind]}`);
    for (const [i, src] of e.images.slice(0, MAX_IMAGES_PER_ENTRY).entries()) {
      const base = `${dir}/${noteName}${i ? `-${i + 1}` : ""}`;
      if (!/^https?:\/\//i.test(src)) {
        const local = this.app.vault.getAbstractFileByPath((0, import_obsidian7.normalizePath)(src));
        if (local instanceof import_obsidian7.TFile) out.push(local.path);
        else summary.imagesMissing++;
        continue;
      }
      const guess = imageExt(src);
      const existing = guess ? this.app.vault.getAbstractFileByPath(`${base}.${guess}`) : null;
      if (existing instanceof import_obsidian7.TFile) {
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
        if (prev instanceof import_obsidian7.TFile) await this.app.vault.modifyBinary(prev, img.data);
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
    await this.app.vault.process(file, (text) => {
      const start = text.indexOf(GEN_START);
      const end = text.indexOf(GEN_END);
      if (start === -1 || end === -1 || end < start) return text;
      replaced = true;
      return text.slice(0, start + GEN_START.length) + `
${e.body}
` + text.slice(end);
    });
    if (!replaced) return false;
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      for (const [k, v] of Object.entries(e.fm)) {
        if (k === "aliases" || k === "tags") {
          const merged = /* @__PURE__ */ new Set([...Array.isArray(fm[k]) ? fm[k] : [], ...v]);
          fm[k] = [...merged];
        } else fm[k] = v;
      }
    });
    return true;
  }
};

// src/compendium/homebrew-modal.ts
var IMAGE_EXTS = /* @__PURE__ */ new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif", "bmp"]);
var KIND_SINGULAR = { spell: "czar", item: "przedmiot", monster: "potw\xF3r" };
var ValueSuggest = class extends import_obsidian8.AbstractInputSuggest {
  constructor(app, input, values, multi, onPick) {
    super(app, input);
    this.input = input;
    this.values = values;
    this.multi = multi;
    this.onPick = onPick;
  }
  getSuggestions(query) {
    var _a;
    const token = this.multi ? (_a = query.split(",").pop()) != null ? _a : "" : query;
    const taken = this.multi ? new Set(query.split(",").slice(0, -1).map((s) => s.trim().toLowerCase())) : /* @__PURE__ */ new Set();
    return filterSuggestions(this.values().filter((v) => !taken.has(v.toLowerCase())), token);
  }
  renderSuggestion(value, el) {
    el.setText(value);
  }
  selectSuggestion(value) {
    let text = value;
    if (this.multi) {
      const parts = this.input.value.split(",").slice(0, -1).map((s) => s.trim()).filter(Boolean);
      text = [...parts, value].join(", ") + ", ";
    }
    this.setValue(text);
    this.onPick(this.multi ? text.replace(/,\s*$/, "") : text);
    this.close();
  }
};
var EntrySuggest = class extends import_obsidian8.AbstractInputSuggest {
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
var HomebrewModal = class extends import_obsidian8.Modal {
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
    this.setTitle("Kreator homebrew");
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
    var _a;
    new import_obsidian8.Setting(el).setName(name).setDesc((_a = opts.desc) != null ? _a : "").addText((t) => {
      var _a2, _b;
      t.setPlaceholder((_a2 = opts.placeholder) != null ? _a2 : "").setValue(String((_b = this.form[key]) != null ? _b : "")).onChange((v) => this.set(key, v));
      if (opts.suggest) {
        const values = typeof opts.suggest === "function" ? opts.suggest : () => suggestionsFor(opts.suggest, this.fms());
        new ValueSuggest(this.app, t.inputEl, values, !!opts.multi, (v) => this.set(key, v));
      }
    });
  }
  area(el, name, key, desc = "", rows = 4) {
    const s = new import_obsidian8.Setting(el).setName(name).setDesc(desc);
    s.settingEl.addClass("cs-homebrew-area");
    s.addTextArea((t) => {
      var _a;
      t.setValue(String((_a = this.form[key]) != null ? _a : "")).onChange((v) => this.set(key, v));
      t.inputEl.rows = rows;
    });
  }
  toggle(el, name, key, rerender = false) {
    new import_obsidian8.Setting(el).setName(name).addToggle(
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
      text: "Wpis trafia do kompendium w tym samym formacie co materia\u0142y z importu, wi\u0119c dzia\u0142a z kart\u0105 postaci (linki, uzupe\u0142nianie czar\xF3w, ekwipunek) i z trackerem inicjatywy. Pola podpowiadaj\u0105 warto\u015Bci z SRD i z Twojego kompendium."
    });
    new import_obsidian8.Setting(el).setName("Rodzaj").addDropdown((d) => {
      d.addOption("spell", "Czar").addOption("item", "Przedmiot").addOption("monster", "Potw\xF3r");
      d.setValue(f.kind).onChange((v) => {
        this.form = { ...this.form, kind: v };
        this.basedOn = null;
        this.render();
      });
    });
    new import_obsidian8.Setting(el).setName("Na podstawie (opcjonalnie)").setDesc(
      this.basedOn ? this.basedOn.fm.homebrew === true ? "Edytujesz w\u0142asny wpis \u2014 zapis zaktualizuje jego notatk\u0119 (Twoje \u201EMoje notatki\u201D zostaj\u0105)." : "Wczytano wpis z importu \u2014 zapis utworzy jego wersj\u0119 homebrew." : "Zacznij od istniej\u0105cego wpisu z kompendium albo edytuj sw\xF3j homebrew."
    ).addText((t) => {
      t.setPlaceholder(`Szukaj: ${KIND_SINGULAR[f.kind]}\u2026`);
      if (this.basedOn) t.setValue(typeof this.basedOn.fm.name === "string" ? this.basedOn.fm.name : this.basedOn.file.basename);
      new EntrySuggest(this.app, t.inputEl, () => this.plugin.compendium.list(this.form.kind), (hit) => this.loadFrom(hit));
    });
    new import_obsidian8.Setting(el).setName("Podstawowe").setHeading();
    this.text(el, "Nazwa", "name", { placeholder: f.kind === "spell" ? "Ognisty Bicz" : f.kind === "item" ? "Amulet Smoka" : "Bagienny Troll" });
    this.text(el, "\u0179r\xF3d\u0142o", "source", { desc: "Np. nazwa kampanii. Notatka z t\u0105 sam\u0105 nazw\u0105 z innego \u017Ar\xF3d\u0142a dostanie dopisek \u201E(\u017Ar\xF3d\u0142o)\u201D.", suggest: this.sourceValues });
    this.text(el, "Inne nazwy (aliasy)", "aliases", { desc: "Po przecinku \u2014 karta postaci znajdzie wpis tak\u017Ce po nich (np. nazwa po angielsku).", placeholder: "Fire Whip" });
    if (f.kind === "spell") this.spellFields(el);
    else if (f.kind === "item") this.itemFields(el);
    else this.monsterFields(el);
    new import_obsidian8.Setting(el).setName("Opis").setHeading();
    this.area(
      el,
      f.kind === "monster" ? "Opis dodatkowy" : "Opis i zasady",
      "desc",
      f.kind === "monster" ? "Markdown, linki [[\u2026]] dzia\u0142aj\u0105." : "Markdown, linki [[\u2026]] i formu\u0142y {{ }} dzia\u0142aj\u0105, np. \u201EST {{spell_dc}}\u201D.",
      6
    );
    if (f.kind !== "monster") renderCheatSheet(el);
    this.area(el, "Opis fabularny (opcjonalnie)", "lore", "Trafia do sekcji \u201EOpis\u201D.", 3);
    this.text(el, "Obraz (opcjonalnie)", "image", { desc: "Adres URL (zostanie pobrany do kompendium) albo plik z vaulta.", placeholder: "https://\u2026 lub Obrazy/bicz.png", suggest: this.imageValues });
    new import_obsidian8.Setting(el).addButton((b) => b.setButtonText("Anuluj").onClick(() => this.close())).addButton((b) => b.setButtonText("Zapisz").onClick(() => this.save(false))).addButton((b) => b.setButtonText("Zapisz i otw\xF3rz").setCta().onClick(() => this.save(true)));
  }
  spellFields(el) {
    new import_obsidian8.Setting(el).setName("Czar").setHeading();
    new import_obsidian8.Setting(el).setName("Poziom").addDropdown((d) => {
      d.addOption("0", "Sztuczka (0)");
      for (let i = 1; i <= 9; i++) d.addOption(String(i), `${i}`);
      d.setValue(String(this.form.level)).onChange((v) => this.set("level", parseInt(v, 10)));
    });
    this.text(el, "Szko\u0142a", "school", { suggest: "school" });
    this.text(el, "Czas rzucania", "castingTime", { suggest: "casting_time" });
    this.text(el, "Zasi\u0119g", "range", { desc: "Mo\u017Ce mie\u0107 formu\u0142\u0119, np. {{5 * prof}} feet.", suggest: "range" });
    const comps = new import_obsidian8.Setting(el).setName("Komponenty");
    for (const [key, label] of [["verbal", "V"], ["somatic", "S"], ["material", "M"]])
      comps.addToggle((t) => {
        t.setValue(!!this.form[key]).setTooltip(label).onChange((v) => {
          this.set(key, v);
          if (key === "material") this.render();
        });
        t.toggleEl.insertAdjacentText("beforebegin", label);
      });
    comps.controlEl.addClass("cs-import-kinds");
    if (this.form.material) this.text(el, "Materia\u0142", "materialText", { placeholder: "a pinch of sulfur" });
    this.text(el, "Czas trwania", "duration", { suggest: "duration" });
    this.toggle(el, "Koncentracja", "concentration");
    this.toggle(el, "Rytua\u0142", "ritual");
    this.text(el, "Klasy", "classes", { desc: "Po przecinku.", suggest: "classes", multi: true });
    this.text(el, "Obra\u017Cenia / leczenie", "damage", {
      desc: "Formu\u0142a, np. 2d8 albo 1d8{{+mod.spell}} \u2014 karta postaci poka\u017Ce j\u0105 przy czarze, policzon\u0105 dla tej postaci.",
      placeholder: "2d8"
    });
    this.area(el, "Na wy\u017Cszych poziomach", "higherLevel", "", 2);
  }
  itemFields(el) {
    new import_obsidian8.Setting(el).setName("Przedmiot").setHeading();
    this.text(el, "Kategoria", "category", { suggest: "category" });
    this.text(el, "Rzadko\u015B\u0107", "rarity", { suggest: "rarity" });
    this.toggle(el, "Magiczny", "magic");
    this.toggle(el, "Wymaga dostrojenia", "attunement", true);
    if (this.form.attunement) this.text(el, "Dostrojenie \u2014 warunek", "attunementNote", { placeholder: "by a sorcerer" });
    this.text(el, "Waga (lb)", "weight", { desc: "Karta postaci liczy z niej \u0142\u0105czn\u0105 wag\u0119 ekwipunku.", placeholder: "3" });
    this.text(el, "Cena", "cost", { placeholder: "50 gp" });
    this.text(el, "Obra\u017Cenia", "damage", {
      desc: "Mo\u017Ce mie\u0107 formu\u0142\u0119, np. 1d6{{+mod.cha}} \u2014 liczy si\u0119 dla postaci, kt\xF3ra ma przedmiot.",
      placeholder: "1d8 slashing",
      suggest: () => suggestionsFor("damage", this.fms())
    });
  }
  monsterFields(el) {
    new import_obsidian8.Setting(el).setName("Potw\xF3r").setHeading();
    this.text(el, "Rozmiar", "size", { suggest: "size" });
    this.text(el, "Typ", "type", { suggest: "type" });
    this.text(el, "Charakter", "alignment", { suggest: "alignment" });
    this.text(el, "KP", "ac", { placeholder: "15" });
    this.text(el, "KP \u2014 sk\u0105d", "acNote", { placeholder: "natural armor" });
    this.text(el, "HP", "hp", { placeholder: "84" });
    this.text(el, "Ko\u015Bci HP", "hitDice", { desc: "Tracker inicjatywy rzuca nimi HP ka\u017Cdego potwora.", placeholder: "8d10+40" });
    this.text(el, "Szybko\u015B\u0107", "speed", { placeholder: "30 ft., swim 30 ft." });
    const stats = new import_obsidian8.Setting(el).setName("Cechy").setDesc("SI\u0141, ZRC, KON, INT, MDR, CHA");
    stats.controlEl.addClass("cs-homebrew-stats");
    ["SI\u0141", "ZRC", "KON", "INT", "MDR", "CHA"].forEach(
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
    this.text(el, "Rzuty obronne", "saves", { placeholder: "con +8, wis +3" });
    this.text(el, "Umiej\u0119tno\u015Bci", "skills", { placeholder: "perception +2, stealth +4" });
    this.text(el, "Zmys\u0142y", "senses", { placeholder: "darkvision 60 ft., passive Perception 12", suggest: "senses" });
    this.text(el, "J\u0119zyki", "languages", { placeholder: "Common, Giant", suggest: "languages" });
    this.text(el, "Wyzwanie (CR)", "cr", { desc: "PD licz\u0105 si\u0119 same.", suggest: "cr" });
    const hint = "Akapity \u201ENazwa. Opis\u201D, oddzielone pust\u0105 lini\u0105.";
    this.area(el, "Cechy specjalne", "traits", hint);
    this.area(el, "Akcje", "actions", hint);
    this.area(el, "Akcje dodatkowe", "bonusActions", hint, 2);
    this.area(el, "Reakcje", "reactions", hint, 2);
    this.area(el, "Akcje legendarne", "legendary", hint, 2);
  }
  /* ---------- akcje ---------- */
  async loadFrom(hit) {
    try {
      const text = await this.app.vault.cachedRead(hit.file);
      this.form = entryToForm(hit.kind, hit.fm, generatedPart(text), this.defaultSource);
      this.basedOn = hit;
      this.render();
    } catch (e) {
      new import_obsidian8.Notice(`Nie uda\u0142o si\u0119 wczyta\u0107 wpisu: ${e.message}`);
    }
  }
  async save(open) {
    const errors = validateForm(this.form);
    if (errors.length) {
      new import_obsidian8.Notice(errors.join(" "));
      return;
    }
    const entry = formToEntry(this.form, this.settings.statblocks);
    const writer = new CompendiumWriter(this.app, this.settings.folder, "update", this.settings.images ? fetchImage : void 0);
    const s = await writer.write([entry], () => {
    }, () => false);
    if (s.failed.length) {
      new import_obsidian8.Notice(`Nie zapisano: ${s.failed.join("; ")}`);
      return;
    }
    const path = s.paths[0];
    if (!path) {
      new import_obsidian8.Notice("Notatka istnieje, ale nie ma znacznik\xF3w cz\u0119\u015Bci generowanej \u2014 nie nadpisuj\u0119 jej. Zmie\u0144 nazw\u0119 albo przywr\xF3\u0107 znaczniki.");
      return;
    }
    this.plugin.compendium.rebuildSoon();
    new import_obsidian8.Notice(`${s.created ? "Utworzono" : "Zaktualizowano"} ${KIND_SINGULAR[this.form.kind]}: ${this.form.name}${s.imagesMissing ? " (nie uda\u0142o si\u0119 pobra\u0107 obrazu)" : ""}`);
    this.close();
    if (open) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file instanceof import_obsidian8.TFile) await this.app.workspace.getLeaf("tab").openFile(file);
    }
  }
};

// src/compendium/index.ts
var import_obsidian9 = require("obsidian");
var CompendiumIndex = class extends import_obsidian9.Events {
  constructor(app, getFolder) {
    super();
    this.app = app;
    this.getFolder = getFolder;
    this.byKey = /* @__PURE__ */ new Map();
    this.files = [];
    this.rebuildSoon = (0, import_obsidian9.debounce)(() => this.rebuild(), 500, true);
  }
  inFolder(file) {
    const folder = this.getFolder().replace(/\/+$/, "");
    return file.extension === "md" && (folder === "" || file.path.startsWith(`${folder}/`));
  }
  isCompendiumFile(file) {
    return this.inFolder(file);
  }
  rebuild() {
    var _a, _b;
    this.byKey.clear();
    this.files = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (!this.inFolder(file)) continue;
      const fm = (_a = this.app.metadataCache.getFileCache(file)) == null ? void 0 : _a.frontmatter;
      const kind = fm == null ? void 0 : fm.compendium;
      if (kind !== "spell" && kind !== "item" && kind !== "monster") continue;
      const hit = { file, kind, fm };
      this.files.push(hit);
      const keys = /* @__PURE__ */ new Set([file.basename.toLowerCase()]);
      if (typeof fm.name === "string") keys.add(fm.name.toLowerCase());
      for (const a of Array.isArray(fm.aliases) ? fm.aliases : []) if (typeof a === "string") keys.add(a.toLowerCase());
      for (const k of keys) this.byKey.set(k, [...(_b = this.byKey.get(k)) != null ? _b : [], hit]);
    }
    this.trigger("changed");
  }
  find(name, kind) {
    var _a;
    const hits = (_a = this.byKey.get(name.trim().toLowerCase())) != null ? _a : [];
    return kind ? hits.find((h) => h.kind === kind) : hits[0];
  }
  list(kind) {
    return this.files.filter((h) => h.kind === kind).sort((a, b) => a.file.basename.localeCompare(b.file.basename));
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
var import_obsidian10 = require("obsidian");
var ImportModal = class extends import_obsidian10.Modal {
  constructor(plugin) {
    var _a;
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
    this.selected = new Set((_a = c.sources[c.provider]) != null ? _a : []);
  }
  get provider() {
    return this.plugin.providers[this.providerId];
  }
  get settings() {
    return this.plugin.settings.compendium;
  }
  onOpen() {
    this.setTitle("Pobierz materia\u0142y do kompendium");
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
    new import_obsidian10.Setting(el).setName("1. \u0179r\xF3d\u0142o").setDesc("Sk\u0105d pobra\u0107 dane.").addDropdown((d) => {
      for (const prov of Object.values(this.plugin.providers)) d.addOption(prov.id, prov.label);
      d.setValue(this.providerId).onChange((v) => {
        var _a;
        this.saveSelection();
        this.providerId = v;
        this.url = this.settings.urls[this.providerId] || this.provider.defaultUrl;
        this.selected = new Set((_a = this.settings.sources[this.providerId]) != null ? _a : []);
        this.sources = null;
        this.render();
      });
    });
    el.createDiv({ cls: "cs-import-note", text: p.licenseNote });
    const urlSetting = new import_obsidian10.Setting(el).setName("2. Adres \u017Ar\xF3d\u0142a").setDesc(p.urlHint);
    if (p.multiline) {
      urlSetting.addTextArea((t) => {
        t.setPlaceholder("https://\u2026/data/spells/index.json\nDane/5etools/items.json").setValue(this.url).onChange((v) => {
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
          (b) => b.setIcon("rotate-ccw").setTooltip("Przywr\xF3\u0107 domy\u015Blny adres").onClick(() => {
            this.url = p.defaultUrl;
            this.render();
          })
        );
    }
    const mats = new import_obsidian10.Setting(el).setName("3. Materia\u0142y").setDesc("Co pobra\u0107.");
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
    const srcSetting = new import_obsidian10.Setting(el).setName("4. Ksi\u0105\u017Cki i dokumenty").setDesc(this.sources ? `Zaznaczono ${this.selected.size} z ${this.sources.length}.` : "Wczytaj list\u0119 dost\u0119pnych \u017Ar\xF3de\u0142 z podanego adresu.").addButton(
      (b) => b.setButtonText(this.sources ? "Od\u015Bwie\u017C list\u0119" : "Wczytaj list\u0119").onClick(() => this.loadSources())
    );
    if (this.sources) this.renderSources(el, srcSetting);
    new import_obsidian10.Setting(el).setName("5. Zapis").setDesc(`Folder: ${this.settings.folder} (zmienisz go w ustawieniach pluginu).`).addDropdown(
      (d) => d.addOption("skip", "Pomi\u0144 istniej\u0105ce notatki").addOption("update", "Zaktualizuj istniej\u0105ce notatki").setValue(this.settings.overwrite).onChange(async (v) => {
        this.settings.overwrite = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian10.Setting(el).setName("Obrazy").setDesc("Pobiera obrazy, je\u015Bli \u017Ar\xF3d\u0142o je ma, zapisuje je w folderze Images i osadza w notatkach.").addToggle(
      (t) => t.setValue(this.settings.images).onChange(async (v) => {
        this.settings.images = v;
        await this.plugin.saveSettings();
        this.render();
      })
    );
    if (this.settings.images && this.providerId === "5etools")
      new import_obsidian10.Setting(el).setName("Adres obraz\xF3w 5etools (opcjonalnie)").setDesc("Adres URL albo folder w vaulcie z obrazami 5etools (np. katalog z podfolderami bestiary/, items/). Potrzebny dla obraz\xF3w z plik\xF3w fluff i token\xF3w potwor\xF3w. Obrazy z pe\u0142nym adresem w danych pobieraj\u0105 si\u0119 bez tego.").addText(
        (t) => t.setPlaceholder("https://\u2026/img").setValue(this.settings.imageBase).onChange(async (v) => {
          this.settings.imageBase = v.trim();
          await this.plugin.saveSettings();
        })
      );
    if (this.kinds.has("monster"))
      new import_obsidian10.Setting(el).setName("Blok statblock dla potwor\xF3w").setDesc("Dodaje blok ```statblock, kt\xF3ry wy\u015Bwietla plugin Fantasy Statblocks.").addToggle(
        (t) => t.setValue(this.settings.statblocks).onChange(async (v) => {
          this.settings.statblocks = v;
          await this.plugin.saveSettings();
        })
      );
    new import_obsidian10.Setting(el).addButton((b) => b.setButtonText("Zamknij").onClick(() => this.close())).addButton(
      (b) => b.setButtonText(this.running ? "Anuluj" : "Pobierz").setCta().onClick(() => this.running ? this.cancelled = true : this.run())
    );
    this.statusEl = el.createDiv({ cls: "cs-import-status" });
  }
  renderSources(el, setting) {
    var _a;
    const all = (_a = this.sources) != null ? _a : [];
    setting.addButton(
      (b) => b.setButtonText("Zaznacz widoczne").onClick(() => {
        for (const s of this.visibleSources()) this.selected.add(s.key);
        this.render();
      })
    );
    setting.addButton(
      (b) => b.setButtonText("Odznacz").onClick(() => {
        this.selected.clear();
        this.render();
      })
    );
    if (all.length > 8) {
      const search = el.createEl("input", { cls: "cs-import-search", attr: { type: "search", placeholder: "Filtruj \u017Ar\xF3d\u0142a\u2026" } });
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
    var _a;
    const f = this.filter.trim().toLowerCase();
    return ((_a = this.sources) != null ? _a : []).filter((s) => {
      var _a2;
      return !f || `${s.key} ${s.name} ${(_a2 = s.detail) != null ? _a2 : ""}`.toLowerCase().includes(f);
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
      const text = row.createDiv();
      text.createDiv({ text: s.name === s.key ? s.name : `${s.name} (${s.key})`, cls: "cs-strong" });
      if (s.detail) text.createDiv({ text: s.detail, cls: "cs-label" });
    }
  }
  setStatus(text, cls) {
    if (!this.statusEl) return;
    this.statusEl.setText(text);
    this.statusEl.toggleClass("cs-error-text", cls === "error");
  }
  async loadSources() {
    if (!this.url.trim()) {
      new import_obsidian10.Notice("Podaj adres \u017Ar\xF3d\u0142a.");
      return;
    }
    this.setStatus("Wczytuj\u0119 list\u0119 \u017Ar\xF3de\u0142\u2026");
    try {
      this.sources = await this.provider.listSources(this.url);
      if (!this.selected.size) {
        for (const s of this.sources) if (/^srd/i.test(s.key)) this.selected.add(s.key);
      }
      const keys = new Set(this.sources.map((s) => s.key));
      for (const k of [...this.selected]) if (!keys.has(k)) this.selected.delete(k);
      this.render();
      if (!this.sources.length) this.setStatus("Nie znaleziono \u017Cadnych \u017Ar\xF3de\u0142 pod tym adresem.", "error");
    } catch (e) {
      this.setStatus(`Nie uda\u0142o si\u0119 wczyta\u0107 \u017Ar\xF3de\u0142: ${e.message}`, "error");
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
    var _a, _b, _c;
    if (!this.url.trim()) return void new import_obsidian10.Notice("Podaj adres \u017Ar\xF3d\u0142a.");
    if (!this.kinds.size) return void new import_obsidian10.Notice("Zaznacz przynajmniej jeden rodzaj materia\u0142\xF3w.");
    if (!this.selected.size) return void new import_obsidian10.Notice("Wczytaj list\u0119 i zaznacz przynajmniej jedno \u017Ar\xF3d\u0142o.");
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
        onProgress: (t) => this.setStatus(`Pobieram\u2026 ${t}`),
        isCancelled
      });
      if (this.cancelled) throw new Error("anulowano");
      const writer = new CompendiumWriter(this.app, this.settings.folder, this.settings.overwrite, this.settings.images ? fetchImage : void 0);
      const s = await writer.write(entries, (d, t) => this.setStatus(`Zapisuj\u0119 notatki\u2026 ${d} / ${t}`), isCancelled);
      this.plugin.compendium.rebuild();
      const counts = kinds.map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${entries.filter((e) => e.kind === k).length}`).join(", ");
      const problems = [...warnings, ...s.failed];
      const imgs = this.settings.images ? ` Obrazy: ${s.images} pobranych${s.imagesMissing ? `, ${s.imagesMissing} niedost\u0119pnych u \u017Ar\xF3d\u0142a` : ""}.` : "";
      const summary = `Gotowe (${counts}). Utworzono ${s.created}, zaktualizowano ${s.updated}, pomini\u0119to ${s.skipped}.${imgs}${this.cancelled ? " Przerwano przed ko\u0144cem." : ""}`;
      this.setStatus(problems.length ? `${summary}
Problemy (${problems.length}):
${problems.slice(0, 8).join("\n")}` : summary, problems.length ? "error" : void 0);
      new import_obsidian10.Notice(summary, 8e3);
    } catch (e) {
      this.setStatus(`Przerwano: ${e.message}`, "error");
    } finally {
      this.running = false;
      const status = (_b = (_a = this.statusEl) == null ? void 0 : _a.getText()) != null ? _b : "";
      const err = (_c = this.statusEl) == null ? void 0 : _c.hasClass("cs-error-text");
      if (this.contentEl.isConnected) {
        this.render();
        this.setStatus(status, err ? "error" : void 0);
      }
    }
  }
};

// src/encounter.ts
var import_obsidian11 = require("obsidian");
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
    var _a, _b;
    if (this.state.combatants.some((c) => c.file === file.path)) {
      if (!quiet) new import_obsidian11.Notice(`${file.basename} ju\u017C jest w walce.`);
      return false;
    }
    let loaded;
    try {
      loaded = await this.plugin.store.load(file);
    } catch (e) {
      new import_obsidian11.Notice(`B\u0142\u0105d w karcie ${file.basename}: ${e.message}`);
      return false;
    }
    if (!loaded) {
      new import_obsidian11.Notice(`${file.basename} nie zawiera karty postaci.`);
      return false;
    }
    const { data, state } = loaded;
    this.state.combatants.push({
      id: newId(),
      name: (_a = data.name) != null ? _a : file.basename,
      initiative: null,
      initBonus: initiativeBonus(data),
      ac: data.ac,
      hp: data.hp,
      hpMax: maxHp(data, state),
      file: file.path
    });
    await this.commit();
    if (!quiet) new import_obsidian11.Notice(`Dodano do walki: ${(_b = data.name) != null ? _b : file.basename}`);
    return true;
  }
  async addParty() {
    const files = await this.plugin.store.findCharacters();
    let added = 0;
    for (const f of files) {
      const loaded = await this.plugin.store.load(f).catch(() => null);
      if ((loaded == null ? void 0 : loaded.data.party) && await this.addCharacter(f, true)) added++;
    }
    new import_obsidian11.Notice(added ? `Dodano postacie z dru\u017Cyny: ${added}` : "Brak nowych postaci z `party: true`.");
  }
  async addMonsters(m) {
    var _a, _b;
    const count = Math.max(1, Math.min(30, m.count));
    for (let i = 1; i <= count; i++) {
      const hp2 = (_b = (_a = rollFormula(m.hp)) == null ? void 0 : _a.total) != null ? _b : 0;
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
    if (active) new import_obsidian11.Notice(`Runda ${this.state.round}: tura \u2014 ${active.name}`);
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
    var _a;
    if (this.state.activeId === id) {
      const list2 = this.sorted();
      const idx = list2.findIndex((c) => c.id === id);
      const next = (_a = list2[idx + 1]) != null ? _a : list2[0];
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
    return file instanceof import_obsidian11.TFile ? file : null;
  }
  /** Aktualne HP: postać — z jej notatki (przycięte do maksimum), potwór — z trackera. */
  hpOf(c) {
    var _a, _b, _c, _d;
    const file = this.characterFile(c);
    if (!file) return (_a = c.hp) != null ? _a : 0;
    const hp2 = (_d = (_c = (_b = this.plugin.store.getState(file).hp) != null ? _b : c.hp) != null ? _c : c.hpMax) != null ? _d : 0;
    return c.hpMax ? Math.min(hp2, c.hpMax) : hp2;
  }
  /** PW tymczasowe postaci (potwory ich nie mają). */
  tempOf(c) {
    var _a;
    const file = this.characterFile(c);
    return file ? (_a = this.plugin.store.getState(file).temp_hp) != null ? _a : 0 : 0;
  }
  /** Zmiana HP o `delta` (ujemne = obrażenia). Postaciom zapisuje do ich notatki, najpierw zbijając PW tymczasowe. */
  async changeHp(id, delta) {
    var _a;
    const c = this.state.combatants.find((x) => x.id === id);
    if (!c) return;
    const max = (_a = c.hpMax) != null ? _a : Infinity;
    const file = this.characterFile(c);
    if (file) {
      const current = this.hpOf(c);
      await this.plugin.store.updateState(file, (s) => applyHpChange(s, delta, current, max));
      this.plugin.app.workspace.trigger(EVENT_ENCOUNTER);
      return;
    }
    c.hp = Math.max(0, Math.min(max, this.hpOf(c) + delta));
    await this.commit();
  }
  /** Odświeża dane postaci (imię, KP, max HP z tymczasową zmianą) po zmianie jej notatki. */
  async syncCharacter(file) {
    var _a;
    const c = this.state.combatants.find((x) => x.file === file.path);
    if (!c) return;
    const loaded = await this.plugin.store.load(file).catch(() => null);
    if (loaded) {
      c.name = (_a = loaded.data.name) != null ? _a : file.basename;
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
var import_obsidian12 = require("obsidian");
var CharacterSuggestModal = class extends import_obsidian12.FuzzySuggestModal {
  constructor(app, files, onChoose) {
    super(app);
    this.files = files;
    this.onChoose = onChoose;
    this.setPlaceholder("Wybierz posta\u0107\u2026");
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
var MonsterSuggestModal = class extends import_obsidian12.FuzzySuggestModal {
  constructor(app, hits, onChoose) {
    super(app);
    this.hits = hits;
    this.onChoose = onChoose;
    this.setPlaceholder("Wybierz potwora z kompendium\u2026");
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
var MonsterModal = class extends import_obsidian12.Modal {
  constructor(app, onSubmit, initial) {
    super(app);
    this.onSubmit = onSubmit;
    this.input = { name: "", count: 1, initBonus: 0, hp: "7", ac: void 0, ...initial };
  }
  onOpen() {
    const { contentEl } = this;
    this.setTitle("Dodaj potwory");
    const num2 = (v, fallback) => {
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? fallback : n;
    };
    new import_obsidian12.Setting(contentEl).setName("Nazwa").addText(
      (t) => t.setPlaceholder("Goblin").setValue(this.input.name).onChange((v) => this.input.name = v.trim())
    );
    new import_obsidian12.Setting(contentEl).setName("Liczba").addText((t) => {
      t.inputEl.type = "number";
      t.setValue("1").onChange((v) => this.input.count = num2(v, 1));
    });
    new import_obsidian12.Setting(contentEl).setName("Premia do inicjatywy").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(String(this.input.initBonus)).onChange((v) => this.input.initBonus = num2(v, 0));
    });
    new import_obsidian12.Setting(contentEl).setName("HP").setDesc("Liczba albo formu\u0142a, np. 2d6 \u2014 ka\u017Cdy potw\xF3r dostaje osobny rzut.").addText((t) => t.setValue(this.input.hp).onChange((v) => this.input.hp = v.trim()));
    new import_obsidian12.Setting(contentEl).setName("KP").addText((t) => {
      t.inputEl.type = "number";
      t.setValue(this.input.ac !== void 0 ? String(this.input.ac) : "").onChange((v) => this.input.ac = v ? num2(v, 10) : void 0);
    });
    new import_obsidian12.Setting(contentEl).addButton(
      (b) => b.setButtonText("Dodaj").setCta().onClick(() => {
        if (!this.input.name) {
          new import_obsidian12.Notice("Podaj nazw\u0119 potwora.");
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
var ShortRestModal = class extends import_obsidian12.Modal {
  constructor(app, info, onSubmit) {
    super(app);
    this.info = info;
    this.onSubmit = onSubmit;
    this.input = { hitDice: 0, healed: 0 };
  }
  onOpen() {
    const { contentEl } = this;
    const { info } = this;
    this.setTitle(`Kr\xF3tki odpoczynek \u2014 ${info.name}`);
    contentEl.createDiv({
      cls: "cs-settings-info",
      text: info.die ? `Za ka\u017Cd\u0105 wydan\u0105 ko\u015B\u0107 rzu\u0107 k${info.die} ${fmt(info.conMod)} (KON) i wpisz sum\u0119 jako odzyskane PW.` : "Wpisz, ile ko\u015Bci wytrzyma\u0142o\u015Bci wydajesz i ile PW posta\u0107 odzyska\u0142a."
    });
    const toInt = (v) => {
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? 0 : n;
    };
    let healedText = null;
    new import_obsidian12.Setting(contentEl).setName("Wydane ko\u015Bci wytrzyma\u0142o\u015Bci").setDesc(`Zosta\u0142o ${info.hitDiceLeft} z ${info.hitDiceTotal}.`).addText((t) => {
      t.inputEl.type = "number";
      t.inputEl.min = "0";
      t.inputEl.max = String(info.hitDiceLeft);
      t.setPlaceholder("0").onChange((v) => this.input.hitDice = Math.max(0, Math.min(info.hitDiceLeft, toInt(v))));
    });
    const healed = new import_obsidian12.Setting(contentEl).setName("Odzyskane PW").setDesc("Nie wi\u0119cej ni\u017C do maksimum. Puste pole \u2014 bez leczenia.").addText((t) => {
      healedText = t;
      t.inputEl.type = "number";
      t.inputEl.min = "0";
      t.setPlaceholder("0").onChange((v) => this.input.healed = Math.max(0, toInt(v)));
    });
    if (info.rolls && info.die) {
      const die = info.die;
      healed.addExtraButton(
        (b) => b.setIcon("dice").setTooltip("Rzu\u0107 za mnie wydane ko\u015Bci").onClick(() => {
          if (!this.input.hitDice) return void new import_obsidian12.Notice("Najpierw wpisz, ile ko\u015Bci wydajesz.");
          const rolls = Array.from({ length: this.input.hitDice }, () => 1 + Math.floor(Math.random() * die));
          const total = rolls.reduce((s, r) => s + Math.max(0, r + info.conMod), 0);
          this.input.healed = total;
          healedText == null ? void 0 : healedText.setValue(String(total));
          new import_obsidian12.Notice(`Ko\u015Bci wytrzyma\u0142o\u015Bci: [${rolls.join(", ")}] ${fmt(info.conMod)} za ko\u015B\u0107 = ${total} PW`);
        })
      );
    }
    contentEl.createDiv({
      cls: "cs-settings-info",
      text: "Odnowi\u0105 si\u0119: zdolno\u015Bci i atuty z recharge: short, w\u0142asne liczniki z recharge: short oraz sloty z spellcasting.recharge: short."
    });
    new import_obsidian12.Setting(contentEl).addButton(
      (b) => b.setButtonText("Odpocznij").setCta().onClick(() => {
        this.onSubmit(this.input);
        this.close();
      })
    );
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/settings-tab.ts
var import_obsidian13 = require("obsidian");
var CharacterSheetSettingTab = class extends import_obsidian13.PluginSettingTab {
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
    new import_obsidian13.Setting(el).setName("Kompendium: czary, przedmioty, potwory").setHeading();
    new import_obsidian13.Setting(el).setName("Pobierz materia\u0142y").setDesc("Wybierz \u017Ar\xF3d\u0142o, podaj jego adres, zaznacz materia\u0142y i ksi\u0105\u017Cki, a plugin zapisze je jako notatki.").addButton((b) => b.setButtonText("Pobierz materia\u0142y\u2026").setCta().onClick(() => new ImportModal(this.plugin).open()));
    new import_obsidian13.Setting(el).setName("Kreator homebrew").setDesc("W\u0142asny czar, przedmiot lub potw\xF3r z podpowiedziami w polach \u2014 zapisany w tym samym formacie co pobrane materia\u0142y.").addButton((b) => b.setButtonText("Czar").onClick(() => new HomebrewModal(this.plugin, "spell").open())).addButton((b) => b.setButtonText("Przedmiot").onClick(() => new HomebrewModal(this.plugin, "item").open())).addButton((b) => b.setButtonText("Potw\xF3r").onClick(() => new HomebrewModal(this.plugin, "monster").open()));
    new import_obsidian13.Setting(el).setName("Domy\u015Blne \u017Ar\xF3d\u0142o homebrew").setDesc("Np. nazwa kampanii. Kreator wpisze je w nowych wpisach (mo\u017Cna zmieni\u0107 przy ka\u017Cdym).").addText(
      (t) => t.setPlaceholder("Homebrew").setValue(c.homebrewSource).onChange(async (v) => {
        c.homebrewSource = v.trim() || "Homebrew";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian13.Setting(el).setName("Folder kompendium").setDesc("Tu trafiaj\u0105 pobrane notatki (podfoldery Spells, Items, Monsters). Karta postaci szuka w nim czar\xF3w i przedmiot\xF3w.").addText(
      (t) => t.setPlaceholder("Assets/5etools").setValue(c.folder).onChange(async (v) => {
        c.folder = (0, import_obsidian13.normalizePath)(v.trim() || "Assets/5etools");
        await this.plugin.saveSettings();
        idx.rebuildSoon();
      })
    );
    new import_obsidian13.Setting(el).setName("Linkuj materia\u0142y z karty postaci").setDesc("Czary i przedmioty wpisane sam\u0105 nazw\u0105 (np. \u201EFireball\u201D) staj\u0105 si\u0119 linkami do notatek kompendium, a brakuj\u0105ce pola (poziom, szko\u0142a, obra\u017Cenia\u2026) uzupe\u0142niaj\u0105 si\u0119 z nich. Podczas pisania bloku character pod spells, inventory i attacks pojawiaj\u0105 si\u0119 podpowiedzi nazw z kompendium.").addToggle(
      (t) => t.setValue(c.autoLink).onChange(async (v) => {
        c.autoLink = v;
        await this.plugin.saveSettings();
        this.plugin.refreshSheets();
      })
    );
    new import_obsidian13.Setting(el).setName("Istniej\u0105ce notatki przy ponownym pobraniu").setDesc("\u201EZaktualizuj\u201D podmienia tylko cz\u0119\u015B\u0107 wygenerowan\u0105 \u2014 Twoje dopiski pod nag\u0142\xF3wkiem \u201EMoje notatki\u201D zostaj\u0105.").addDropdown(
      (d) => d.addOption("skip", "Pomi\u0144").addOption("update", "Zaktualizuj").setValue(c.overwrite).onChange(async (v) => {
        c.overwrite = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian13.Setting(el).setName("Pobieraj obrazy").setDesc("Obrazy czar\xF3w, przedmiot\xF3w i potwor\xF3w (je\u015Bli \u017Ar\xF3d\u0142o je ma) trafiaj\u0105 do <folder>/Images i s\u0105 osadzane w notatkach.").addToggle(
      (t) => t.setValue(c.images).onChange(async (v) => {
        c.images = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian13.Setting(el).setName("Blok statblock dla potwor\xF3w").setDesc("Dodaje do notatek potwor\xF3w blok ```statblock dla pluginu Fantasy Statblocks.").addToggle(
      (t) => t.setValue(c.statblocks).onChange(async (v) => {
        c.statblocks = v;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian13.Setting(el).setName("Stan kompendium").setDesc(`Czary: ${idx.count("spell")} \xB7 Przedmioty: ${idx.count("item")} \xB7 Potwory: ${idx.count("monster")}`).addExtraButton(
      (b) => b.setIcon("refresh-cw").setTooltip("Przeskanuj folder").onClick(() => {
        idx.rebuild();
        this.display();
      })
    );
    const info = el.createDiv({ cls: "cs-settings-info" });
    info.createEl("p", { text: "Dost\u0119pne \u017Ar\xF3d\u0142a:" });
    const ul = info.createEl("ul");
    ul.createEl("li", { text: "Open5e \u2014 otwarte API z SRD 5.1 i 5.2 oraz materia\u0142ami innych wydawc\xF3w na otwartych licencjach. Dzia\u0142a od razu." });
    ul.createEl("li", { text: "D&D 5e API (dnd5eapi.co) \u2014 SRD 5.1 (zasady 2014). Dzia\u0142a od razu." });
    ul.createEl("li", { text: "Pliki JSON \u2014 Twoje w\u0142asne pliki lub foldery (adres URL albo \u015Bcie\u017Cka w vaulcie). Format jest rozpoznawany sam: 5etools (tak\u017Ce homebrew i pliki fluff z obrazami), eksporty Open5e i D&D 5e API. Importuj tylko ksi\u0105\u017Cki, kt\xF3re posiadasz." });
    info.createEl("p", {
      text: "D&D Beyond nie udost\u0119pnia publicznego API, wi\u0119c nie da si\u0119 z niego pobiera\u0107 materia\u0142\xF3w. Plugin \u0142\u0105czy si\u0119 z sieci\u0105 tylko po klikni\u0119ciu \u201EPobierz\u201D i tylko z adresem, kt\xF3ry podasz."
    });
    if (!this.plugin.settings.sheet.rolls) return;
    new import_obsidian13.Setting(el).setName("Tryb rzut\xF3w k20").addDropdown(
      (d) => d.addOption("normal", "Zwyk\u0142y rzut").addOption("adv", "U\u0142atwienie").addOption("dis", "Utrudnienie").setValue(this.plugin.settings.rollMode).onChange(async (v) => {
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
    new import_obsidian13.Setting(el).setName("Karta postaci").setHeading();
    const sections = new import_obsidian13.Setting(el).setName("Domy\u015Blne sekcje").setDesc(`Kolejno\u015B\u0107 sekcji pe\u0142nej karty (blok character bez pola sheet.show i panel boczny). Dost\u0119pne: ${SECTION_IDS.join(", ")}, custom.<id> oraz nazwy zestaw\xF3w.`).addTextArea((t) => {
      t.setValue(sh.defaultSections.join(", ")).onChange(async (v) => {
        const list2 = toList(v);
        const check = resolveView({ show: list2 }, [], sh.presets);
        sections.descEl.toggleClass("cs-error-text", check.errors.length > 0);
        if (check.errors.length) return;
        sh.defaultSections = list2;
        await save();
      });
      t.inputEl.rows = 3;
      t.inputEl.addClass("cs-import-urls");
    });
    const presets = new import_obsidian13.Setting(el).setName("Zestawy sekcji").setDesc("Jeden zestaw w linii: \u201Enazwa: sekcja, sekcja\u201D. U\u017Cyjesz ich w show, np. show: walka. Zestaw \u201Edru\u017Cyna\u201D to domy\u015Blne kolumny tabeli dru\u017Cyny.").addTextArea((t) => {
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
    new import_obsidian13.Setting(el).setName("Domy\u015Blny uk\u0142ad").setDesc("Kompaktowy: ka\u017Cda sekcja w jednej\u2013dw\xF3ch liniach. Blok mo\u017Ce to nadpisa\u0107 polem layout.").addDropdown(
      (d) => d.addOption("full", "Pe\u0142ny").addOption("compact", "Kompaktowy").setValue(sh.layout).onChange(async (v) => {
        sh.layout = v;
        await save();
      })
    );
    new import_obsidian13.Setting(el).setName("Rzuty ko\u015B\u0107mi po klikni\u0119ciu").setDesc("Wy\u0142\u0105czone = karta \u201Epapierowa\u201D: same warto\u015Bci i edycje o\u0142\xF3wkiem (PW, sloty, checkboxy). W\u0142\u0105czone: klikni\u0119cie cechy, umiej\u0119tno\u015Bci lub ataku rzuca k20, przycisk \u201ERzu\u0107\u201D przy czarach, ko\u015Bci obra\u017Ce\u0144.").addToggle(
      (t) => t.setValue(sh.rolls).onChange(async (v) => {
        sh.rolls = v;
        await save();
        this.display();
      })
    );
  }
};

// src/store.ts
var import_obsidian14 = require("obsidian");
var BLOCK_RE = /^```character[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/m;
var STATE_KEY = "cs";
function parseCharacter(source) {
  const parsed = (0, import_obsidian14.parseYaml)(source);
  if (parsed === null || parsed === void 0) return {};
  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("blok musi zawiera\u0107 pola w formacie klucz: warto\u015B\u0107");
  }
  return parsed;
}
var CharacterStore = class {
  constructor(app) {
    this.app = app;
  }
  findBlock(text) {
    const m = BLOCK_RE.exec(text);
    if (!m) return null;
    const start = m.index + m[0].indexOf("\n") + 1;
    return { source: m[1], start, end: start + m[1].length };
  }
  /** Stan z frontmattera (z pamięci podręcznej metadanych — synchronicznie). */
  getState(file) {
    var _a;
    const fm = (_a = this.app.metadataCache.getFileCache(file)) == null ? void 0 : _a.frontmatter;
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
   * Zmienia stałe dane w bloku (np. biegłości). Blok jest zapisywany na nowo
   * przez stringifyYaml, więc formatowanie YAML może się ujednolicić.
   */
  async updateData(file, fn) {
    await this.app.vault.process(file, (text) => {
      const block = this.findBlock(text);
      if (!block) return text;
      const next = fn(parseCharacter(block.source));
      return text.slice(0, block.start) + (0, import_obsidian14.stringifyYaml)(next) + text.slice(block.end);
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
var import_obsidian15 = require("obsidian");
var TemplateSuggest = class extends import_obsidian15.EditorSuggest {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }
  onTrigger(cursor, editor, _file) {
    var _a, _b;
    const line2 = editor.getLine(cursor.line).slice(0, cursor.ch);
    const open = line2.lastIndexOf("{{");
    if (open < 0 || line2.indexOf("}}", open) >= 0 || line2[open - 1] === "\\") return null;
    const inner = line2.slice(open + 2);
    if (inner.includes("@")) return null;
    const name = (_b = (_a = /[a-z_][a-z0-9_.]*$/i.exec(inner)) == null ? void 0 : _a[0]) != null ? _b : "";
    const before = inner.slice(0, inner.length - name.length);
    if (before.trim() && !/[+\-*/(,:\s]$/.test(before)) return null;
    return { start: { line: cursor.line, ch: cursor.ch - name.length }, end: cursor, query: name };
  }
  async getSuggestions(ctx) {
    var _a;
    let vars = null;
    const custom = [];
    if (ctx.file) {
      const loaded = await this.plugin.store.load(ctx.file).catch(() => null);
      if (loaded) {
        vars = templateVars(loaded.data, loaded.state);
        for (const f of (_a = loaded.data.custom) != null ? _a : []) custom.push({ name: `custom.${f.id.toLowerCase()}`, desc: `w\u0142asne pole: ${f.name}` });
      }
    }
    const all = [
      ...VARIABLES.map((v) => ({ ...v, value: vars == null ? void 0 : vars[v.name] })),
      ...custom.map((c) => ({ ...c, value: vars == null ? void 0 : vars[c.name] })),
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
      walka: ["hp", "combat", "attacks"],
      statystyki: ["abilities", "skills"],
      czary: ["spellcasting", "spells"],
      "dru\u017Cyna": ["header", "ac", "hp", "passive", "conditions"]
    },
    layout: "full",
    rolls: false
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
    materials: ["spell", "item"]
  }
};

// src/views/character-view.ts
var import_obsidian16 = require("obsidian");
var VIEW_CHARACTER = "dnd-character-sheet-view";
var CharacterView = class extends import_obsidian16.ItemView {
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
    return this.file ? `Posta\u0107: ${this.file.basename}` : "Karta postaci";
  }
  getIcon() {
    return "user";
  }
  async onOpen() {
    this.registerEvent(this.app.workspace.on("file-open", () => this.refresh()));
    this.registerEvent(
      this.app.metadataCache.on("changed", (f) => {
        var _a;
        if (f.path === ((_a = this.file) == null ? void 0 : _a.path)) this.refresh();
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
      if (f instanceof import_obsidian16.TFile) return f;
    }
    const active = this.app.workspace.getActiveFile();
    if (active && await this.plugin.store.hasCharacter(active)) return active;
    if (this.file && this.app.vault.getAbstractFileByPath(this.file.path)) return this.file;
    return null;
  }
  async refresh() {
    var _a, _b;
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
    this.inner = this.addChild(new import_obsidian16.Component());
    const el = this.contentEl;
    el.empty();
    el.addClass("cs-view");
    const bar = el.createDiv({ cls: "cs-view-bar" });
    const title = bar.createDiv({ cls: "cs-view-title", text: file ? file.basename : "Brak postaci" });
    if (file) {
      title.addClass("cs-clickable");
      this.inner.registerDomEvent(title, "click", () => this.app.workspace.getLeaf(false).openFile(file));
    }
    const isPinned = !!file && this.plugin.settings.pinnedCharacter === file.path;
    const pin = bar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": isPinned ? "Odepnij" : "Przypnij t\u0119 posta\u0107" } });
    (0, import_obsidian16.setIcon)(pin, isPinned ? "pin-off" : "pin");
    pin.toggleClass("is-active", isPinned);
    pin.disabled = !file;
    this.inner.registerDomEvent(pin, "click", () => {
      var _a2;
      return this.plugin.setPinned(isPinned ? null : (_a2 = file == null ? void 0 : file.path) != null ? _a2 : null);
    });
    if (error) {
      el.createDiv({ cls: "cs-error", text: `B\u0142\u0105d w YAML karty postaci: ${error}` });
    } else if (!loaded) {
      el.createDiv({
        cls: "cs-empty",
        text: "Otw\xF3rz notatk\u0119 z blokiem ```character albo przypnij posta\u0107, \u017Ceby zobaczy\u0107 tu jej kart\u0119."
      });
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
    (_b = (_a = this.leaf).updateHeader) == null ? void 0 : _b.call(_a);
  }
};

// src/views/initiative-view.ts
var import_obsidian17 = require("obsidian");
var VIEW_INITIATIVE = "dnd-initiative-tracker";
var InitiativeView = class extends import_obsidian17.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    /** Komponent na jedno narysowanie — zdarzenia DOM sprzątają się przy następnym render(). */
    this.ui = new import_obsidian17.Component();
  }
  getViewType() {
    return VIEW_INITIATIVE;
  }
  getDisplayText() {
    return "Inicjatywa";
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
    (0, import_obsidian17.setIcon)(b, icon);
    this.ui.registerDomEvent(b, "click", onClick);
    return b;
  }
  render() {
    this.removeChild(this.ui);
    this.ui = this.addChild(new import_obsidian17.Component());
    const el = this.contentEl;
    el.empty();
    el.addClass("cs-view", "cs-init-view");
    const state = this.enc.state;
    const tools = el.createDiv({ cls: "cs-init-tools" });
    const add = tools.createDiv({ cls: "cs-init-group" });
    this.iconButton(add, "user-plus", "Dodaj posta\u0107", async () => {
      const files = await this.plugin.store.findCharacters();
      if (!files.length) {
        new import_obsidian17.Notice("W vaulcie nie ma notatek z blokiem ```character.");
        return;
      }
      new CharacterSuggestModal(this.app, files, (f) => this.enc.addCharacter(f)).open();
    });
    this.iconButton(add, "users", "Dodaj dru\u017Cyn\u0119 (postacie z party: true)", () => this.enc.addParty());
    this.iconButton(add, "skull", "Dodaj potwory", () => new MonsterModal(this.app, (m) => this.enc.addMonsters(m)).open());
    this.iconButton(add, "book-open", "Dodaj potwora z kompendium", () => {
      const hits = this.plugin.compendium.list("monster");
      if (!hits.length) {
        new import_obsidian17.Notice("Kompendium nie ma jeszcze potwor\xF3w \u2014 pobierz je w ustawieniach pluginu.");
        return;
      }
      new MonsterSuggestModal(this.app, hits, (hit) => {
        var _a, _b;
        const fm = hit.fm;
        const n = (k) => typeof fm[k] === "number" ? fm[k] : void 0;
        new MonsterModal(this.app, (m) => this.enc.addMonsters(m), {
          name: typeof fm.name === "string" ? fm.name : hit.file.basename,
          initBonus: (_a = n("init_bonus")) != null ? _a : 0,
          hp: typeof fm.hit_dice === "string" ? fm.hit_dice.replace(/\s+/g, "") : String((_b = n("hp")) != null ? _b : 1),
          ac: n("ac"),
          note: hit.file.path
        }).open();
      }).open();
    });
    const flow = tools.createDiv({ cls: "cs-init-group" });
    this.iconButton(flow, "dice", "Rzu\u0107 inicjatyw\u0119 wszystkim (nowa walka)", () => this.enc.rollInitiative(false));
    this.iconButton(flow, "dice-1", "Rzu\u0107 inicjatyw\u0119 tylko brakuj\u0105cym", () => this.enc.rollInitiative(true));
    this.iconButton(flow, "chevron-left", "Poprzednia tura", () => this.enc.previousTurn());
    this.iconButton(flow, "chevron-right", "Nast\u0119pna tura", () => this.enc.nextTurn());
    this.iconButton(flow, "trash-2", "Wyczy\u015B\u0107 walk\u0119", () => {
      if (!state.combatants.length) return;
      if (confirm("Usun\u0105\u0107 wszystkich uczestnik\xF3w walki?")) this.enc.clear();
    });
    el.createDiv({ cls: "cs-init-round", text: `Runda ${state.round}` });
    const list2 = this.enc.sorted();
    if (!list2.length) {
      el.createDiv({
        cls: "cs-empty",
        text: "Dodaj postacie i potwory, potem rzu\u0107 inicjatyw\u0119. Przycisk \u201EDo walki\u201D na karcie postaci te\u017C dodaje j\u0105 tutaj."
      });
      return;
    }
    const table = el.createDiv({ cls: "cs-init-list" });
    for (const c of list2) this.renderCombatant(table, c, c.id === state.activeId);
  }
  renderCombatant(parent, c, active) {
    var _a, _b, _c;
    const hp2 = this.enc.hpOf(c);
    const temp = this.enc.tempOf(c);
    const row = parent.createDiv({ cls: "cs-init-row" });
    if (active) row.addClass("is-active");
    if (hp2 <= 0 && ((_a = c.hpMax) != null ? _a : 0) > 0) row.addClass("is-down");
    const init = row.createEl("input", { cls: "cs-init-value" });
    init.type = "number";
    init.value = c.initiative === null ? "" : String(c.initiative);
    init.placeholder = fmt(c.initBonus);
    init.setAttr("aria-label", "Inicjatywa");
    this.ui.registerDomEvent(init, "change", () => {
      const v = parseInt(init.value, 10);
      this.enc.setInitiative(c.id, Number.isNaN(v) ? null : v);
    });
    const info = row.createDiv({ cls: "cs-init-info" });
    const name = info.createDiv({ cls: "cs-init-name", text: c.name });
    const notePath = (_b = c.file) != null ? _b : c.note;
    if (notePath) {
      name.addClass("cs-clickable");
      if (c.file) name.addClass("is-pc");
      this.ui.registerDomEvent(name, "click", () => {
        const f = this.app.vault.getAbstractFileByPath(notePath);
        if (f instanceof import_obsidian17.TFile) this.app.workspace.getLeaf(false).openFile(f);
      });
    }
    info.createDiv({ cls: "cs-label", text: [c.ac !== void 0 ? `KP ${c.ac}` : null, c.file ? "posta\u0107" : null].filter(Boolean).join(" \xB7 ") });
    const hpEl = row.createDiv({ cls: "cs-init-hp" });
    const hpLine = hpEl.createDiv({ cls: "cs-strong", text: `${hp2}/${(_c = c.hpMax) != null ? _c : "?"}` });
    if (temp) hpLine.createSpan({ text: ` +${temp}`, cls: "cs-init-temp", attr: { title: "PW tymczasowe" } });
    const ctrl = hpEl.createDiv({ cls: "cs-init-hp-ctrl" });
    const minus = ctrl.createEl("button", { text: "\u2212", attr: { "aria-label": "Obra\u017Cenia" } });
    const amount = ctrl.createEl("input", { cls: "cs-init-amount" });
    amount.type = "number";
    amount.min = "1";
    amount.placeholder = "1";
    const plus = ctrl.createEl("button", { text: "+", attr: { "aria-label": "Leczenie" } });
    const value = () => Math.max(1, parseInt(amount.value, 10) || 1);
    this.ui.registerDomEvent(minus, "click", () => this.enc.changeHp(c.id, -value()));
    this.ui.registerDomEvent(plus, "click", () => this.enc.changeHp(c.id, value()));
    this.iconButton(row, "x", "Usu\u0144 z walki", () => this.enc.remove(c.id));
  }
};

// main.ts
var DICE_ROLLER_ID = "obsidian-dice-roller";
var TEMPLATE = `\`\`\`character
name: Mira z Doliny
race: P\xF3\u0142elfka
class: Kleryczka
level: 3
background: Akolitka
party: true
ac: 16
hp: 24
hp_max: 24
speed: 9 m
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
attacks:
  - name: Buzdygan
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
  - name: Ukierunkowanie bosko\u015Bci
    desc: Odp\u0119dzanie nieumar\u0142ych.
    uses: 1
    recharge: short
hit_dice: 3d8
coins: { gp: 15, sp: 4 }
proficiencies:
  armor: [light, medium, shields]
  weapons: simple
  languages: [Common, Elvish]
personality:
  ideals: Mi\u0142osierdzie wobec ka\u017Cdego.
custom:
  - id: laska
    name: \u0141aska bogini
    type: counter
    max: 3
    recharge: long
\`\`\`
`;
var CharacterSheetPlugin = class extends import_obsidian18.Plugin {
  constructor() {
    super(...arguments);
    this.settings = structuredClone(DEFAULT_SETTINGS);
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
        if (file instanceof import_obsidian18.TFile && this.compendium.isCompendiumFile(file)) this.compendium.rebuildSoon();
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
        el.createDiv({ cls: "cs-error", text: `B\u0142\u0105d w YAML karty postaci: ${e.message}` });
        return;
      }
      ctx.addChild(new CharacterBlock(el, this, data, ctx.sourcePath));
    });
    this.registerMarkdownCodeBlockProcessor("cs", (source, el, ctx) => {
      ctx.addChild(new CsViewBlock(el, this, source, ctx.sourcePath));
    });
    this.addRibbonIcon("user", "Panel karty postaci", () => this.openView(VIEW_CHARACTER));
    this.addRibbonIcon("swords", "Tracker inicjatywy", () => this.openView(VIEW_INITIATIVE));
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
    this.addCommand({
      id: "insert-character-sheet",
      name: "Wstaw szablon karty postaci",
      editorCallback: (editor) => editor.replaceSelection(TEMPLATE)
    });
    this.addCommand({ id: "open-character-view", name: "Otw\xF3rz panel karty postaci", callback: () => this.openView(VIEW_CHARACTER) });
    this.addCommand({ id: "open-initiative-view", name: "Otw\xF3rz tracker inicjatywy", callback: () => this.openView(VIEW_INITIATIVE) });
    onActive("pin-character", "Przypnij bie\u017C\u0105c\u0105 posta\u0107 do panelu", (f) => this.pinIfCharacter(f));
    onActive("short-rest", "Kr\xF3tki odpoczynek (bie\u017C\u0105ca posta\u0107)", (f) => this.shortRest(f));
    onActive("long-rest", "D\u0142ugi odpoczynek (bie\u017C\u0105ca posta\u0107)", (f) => this.longRest(f));
    onActive("add-to-encounter", "Dodaj bie\u017C\u0105c\u0105 posta\u0107 do walki", (f) => this.encounter.addCharacter(f));
    this.addCommand({ id: "next-turn", name: "Nast\u0119pna tura", callback: () => this.encounter.nextTurn() });
    this.addCommand({ id: "previous-turn", name: "Poprzednia tura", callback: () => this.encounter.previousTurn() });
    this.addCommand({ id: "import-compendium", name: "Pobierz materia\u0142y do kompendium", callback: () => new ImportModal(this).open() });
    this.addCommand({ id: "homebrew-spell", name: "Kreator homebrew: czar", callback: () => new HomebrewModal(this, "spell").open() });
    this.addCommand({ id: "homebrew-item", name: "Kreator homebrew: przedmiot", callback: () => new HomebrewModal(this, "item").open() });
    this.addCommand({ id: "homebrew-monster", name: "Kreator homebrew: potw\xF3r", callback: () => new HomebrewModal(this, "monster").open() });
    this.addCommand({ id: "cycle-roll-mode", name: "Prze\u0142\u0105cz u\u0142atwienie/utrudnienie", callback: () => this.cycleRollMode() });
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
    var _a, _b, _c, _d, _e, _f, _g;
    const saved = (_a = await this.loadData()) != null ? _a : {};
    const defaults = structuredClone(DEFAULT_SETTINGS);
    const comp = saved.compendium;
    this.settings = {
      ...defaults,
      ...saved,
      sheet: {
        ...defaults.sheet,
        ...(_b = saved.sheet) != null ? _b : {},
        presets: { ...defaults.sheet.presets, ...(_d = (_c = saved.sheet) == null ? void 0 : _c.presets) != null ? _d : {} }
      },
      encounter: { ...defaults.encounter, ...(_e = saved.encounter) != null ? _e : {} },
      compendium: {
        ...defaults.compendium,
        ...comp != null ? comp : {},
        urls: { ...defaults.compendium.urls, ...(_f = comp == null ? void 0 : comp.urls) != null ? _f : {} },
        sources: { ...defaults.compendium.sources, ...(_g = comp == null ? void 0 : comp.sources) != null ? _g : {} }
      }
    };
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  /** Przerysowuje karty (np. po zmianie ustawień kompendium lub karty). */
  refreshSheets() {
    this.compendium.trigger("changed");
  }
  /* ---------- rzuty ---------- */
  roll(label, bonus) {
    const r = d20(this.settings.rollMode);
    const tag = r.value === 20 ? " \u2014 KRYTYK!" : r.value === 1 ? " \u2014 pech!" : "";
    new import_obsidian18.Notice(`${label}: ${r.value + bonus}  (${r.detail} ${fmt(bonus)})${tag}`);
  }
  async cycleRollMode() {
    this.settings.rollMode = nextRollMode(this.settings.rollMode);
    await this.saveSettings();
    this.app.workspace.trigger(EVENT_ROLL_MODE);
    new import_obsidian18.Notice(`Tryb rzut\xF3w: ${ROLL_MODE_LABELS[this.settings.rollMode]}`);
  }
  diceRollerEnabled() {
    var _a;
    const plugins = this.app.plugins;
    return !!((_a = plugins == null ? void 0 : plugins.enabledPlugins) == null ? void 0 : _a.has(DICE_ROLLER_ID));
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
      new import_obsidian18.Notice("Ta notatka nie zawiera bloku ```character.");
      return;
    }
    await this.setPinned(file.path);
    await this.openView(VIEW_CHARACTER);
    new import_obsidian18.Notice(`Przypi\u0119to: ${file.basename}`);
  }
  /* ---------- odpoczynki ---------- */
  /** Wczytuje postać do akcji; przy braku bloku albo błędzie YAML pokazuje komunikat i zwraca null. */
  async loadForAction(file) {
    try {
      const loaded = await this.store.load(file);
      if (!loaded) new import_obsidian18.Notice("Ta notatka nie zawiera bloku ```character.");
      return loaded;
    } catch (e) {
      new import_obsidian18.Notice(`B\u0142\u0105d w YAML karty postaci: ${e.message}`);
      return null;
    }
  }
  /** Krótki odpoczynek: okno z wydanymi kośćmi wytrzymałości i odzyskanymi PW. */
  async shortRest(file) {
    var _a, _b;
    const loaded = await this.loadForAction(file);
    if (!loaded) return;
    const { data, state } = loaded;
    const name = (_a = data.name) != null ? _a : file.basename;
    const total = hitDiceTotal(data);
    new ShortRestModal(
      this.app,
      {
        name,
        hitDiceLeft: Math.max(0, total - ((_b = state.hit_dice_used) != null ? _b : 0)),
        hitDiceTotal: total,
        die: hitDieType(data),
        conMod: abilityMods(data).con,
        rolls: this.settings.sheet.rolls
      },
      async (input) => {
        const spent = await this.store.shortRest(file, data, input);
        const parts = [
          input.healed > 0 && `+${input.healed} PW`,
          spent > 0 && `wydane ko\u015Bci wytrzyma\u0142o\u015Bci: ${spent}`,
          "zdolno\u015Bci \u201Ekr\xF3tki odp.\u201D odnowione"
        ].filter(Boolean);
        new import_obsidian18.Notice(`${name}: kr\xF3tki odpoczynek \u2014 ${parts.join(", ")}.`);
      }
    ).open();
  }
  async longRest(file) {
    var _a;
    const loaded = await this.loadForAction(file);
    if (!loaded) return;
    await this.store.longRest(file, loaded.data);
    new import_obsidian18.Notice(`${(_a = loaded.data.name) != null ? _a : file.basename}: d\u0142ugi odpoczynek \u2014 PW, sloty, u\u017Cycia i ko\u015Bci wytrzyma\u0142o\u015Bci odnowione.`);
  }
};
