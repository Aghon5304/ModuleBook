// Testy szablonów {{ }} (bez Obsidiana): npx tsx test/template.test.ts
import assert from "node:assert/strict";
import { LITERAL_OPEN, checkFormula, evaluate, renderTemplate, splitTemplate, templateNumber, templateVars } from "../src/template";
import type { CharacterData } from "../src/types";

// Mira: poziom 3 (biegłość +2), MDR 16 (+3), CHA 13 (+1), czary z MDR
const mira: CharacterData = {
	level: 3,
	ac: 16,
	hp_max: 24,
	hit_dice: "3d8",
	stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 },
	saves: ["wis", "cha"],
	skills: ["insight", "perception"],
	expertise: ["perception"],
	spellcasting: { ability: "wis" },
	custom: [{ id: "laska", name: "Łaska", type: "counter", max: 3 }],
};
const v = templateVars(mira, { custom: { laska: 2 }, temp_max_hp: 5 });

let n = 0;
const test = (name: string, fn: () => void) => {
	fn();
	n++;
	console.log(`ok — ${name}`);
};
const r = (text: string) => renderTemplate(text, v).text;

test("zmienne postaci", () => {
	assert.equal(v.level, 3);
	assert.equal(v.prof, 2);
	assert.equal(v.wis, 16);
	assert.equal(v["mod.wis"], 3);
	assert.equal(v["save.wis"], 5);
	assert.equal(v["save.str"], 0);
	assert.equal(v["skill.insight"], 5);
	assert.equal(v["skill.perception"], 7, "expertise");
	assert.equal(v.passive, 17);
	assert.equal(v.spell_dc, 13);
	assert.equal(v.spell_attack, 5);
	assert.equal(v["mod.spell"], 3);
	assert.equal(v.hp_max, 29, "z tymczasowym maksimum");
	assert.equal(v.hit_dice, 3);
	assert.equal(v["custom.laska"], 2);
});

test("działania i kolejność", () => {
	assert.equal(evaluate("1 + 2 * 3", v), 7);
	assert.equal(evaluate("(1 + 2) * 3", v), 9);
	assert.equal(evaluate("level / 2", v), 1, "dzielenie w dół");
	assert.equal(evaluate("-mod.str - 1", v), -1);
	assert.equal(evaluate("5 * prof", v), 10);
	assert.equal(evaluate("MOD.WIS", v), 3, "wielkość liter bez znaczenia");
	assert.equal(evaluate("0,5 * 7", v), 3, "przecinek dziesiętny, wynik w dół");
});

test("funkcje max, min, scale", () => {
	assert.equal(evaluate("max(1, mod.str)", v), 1);
	assert.equal(evaluate("min(prof, mod.wis, 9)", v), 2);
	assert.equal(evaluate("scale(level, 1:1, 5:2, 11:3, 17:4)", v), 1);
	assert.equal(evaluate("scale(11, 1:1, 5:2, 11:3, 17:4)", v), 3);
	assert.equal(evaluate("scale(0, 1:1, 5:2)", v), 0, "poniżej progów");
	assert.equal(evaluate("scale(20, 17:4, 1:1)", v), 4, "kolejność progów bez znaczenia");
});

test("tekst: zwykły, ze znakiem, kości", () => {
	assert.equal(r("ST {{spell_dc}} na MDR"), "ST 13 na MDR");
	assert.equal(r("Premia {{+mod.wis}}"), "Premia +3");
	assert.equal(r("1k8{{+mod.spell}}"), "1k8+3");
	assert.equal(renderTemplate("1k6{{+mod.str - 1}}", v).text, "1k6-1");
	assert.equal(r("{{scale(level, 1:1, 5:2, 11:3, 17:4)}}k10"), "1k10");
	assert.equal(r("bez formuł"), "bez formuł");
});

test("escape i @Postać zostają", () => {
	assert.equal(r("\\{{spell_dc}}"), `${LITERAL_OPEN}spell_dc}}`);
	assert.equal(r("PP {{passive @Mira z Doliny}}"), "PP {{passive @Mira z Doliny}}");
	const parts = splitTemplate("{{+passive @[[Thorin|T]]}}");
	assert.deepEqual(parts, [{ raw: "{{+passive @[[Thorin|T]]}}", expr: "passive", signed: true, at: "Thorin" }]);
});

test("błędy nie psują reszty tekstu", () => {
	const out = renderTemplate("A {{mod.foo}} B {{level}}", v);
	assert.equal(out.text, `A ${LITERAL_OPEN}?mod.foo}} B 3`);
	assert.equal(out.errors.length, 1);
	assert.match(out.errors[0], /Nieznana zmienna/);
	assert.match(renderTemplate("{{spell_dc}}", templateVars({ level: 1 })).errors[0], /spellcasting/);
	assert.match(renderTemplate("{{1/0}}", v).errors[0], /zero/);
	assert.match(renderTemplate("{{max(}}", v).errors[0], /Niedokończona/);
	assert.match(renderTemplate("{{evil()}}", v).errors[0], /Nieznana funkcja/);
	assert.match(renderTemplate("{{level; alert(1)}}", v).errors[0], /Nieoczekiwany znak/);
});

test("pola liczbowe: liczba, formuła w nawiasach i bez", () => {
	assert.deepEqual(templateNumber(3, v), { value: 3 });
	assert.deepEqual(templateNumber("{{max(1, mod.cha)}}", v), { value: 1 });
	assert.deepEqual(templateNumber("prof", v), { value: 2 });
	assert.deepEqual(templateNumber(undefined, v), {});
	assert.ok(templateNumber("{{nope}}", v).error);
});

test("checkFormula bez postaci", () => {
	assert.equal(checkFormula("spell_dc + custom.laska"), null);
	assert.match(checkFormula("mod.foo") ?? "", /Nieznana/);
	assert.match(checkFormula("max(1,") ?? "", /Niedokończona/);
});

console.log(`\n${n} testów przeszło`);
