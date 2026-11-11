// Testy przycisków „Dodaj czar / przedmiot” i pustej karty (bez Obsidiana): npx tsx test/new-character.test.ts
import assert from "node:assert/strict";
import { blankCharacterYaml, classInfo, spellSlots } from "../src/new-character";
import { addItem, addSpell, cleanCharacter, weaponAttack } from "../src/rules";

let n = 0;
const test = (name: string, fn: () => void) => {
	fn();
	n++;
	console.log(`ok — ${name}`);
};

test("addSpell: dopisuje, nie dubluje (także po linku do notatki)", () => {
	const d = { spells: ["Bless", { name: "Shield", prepared: true }] };
	assert.deepEqual(addSpell(d, "Fireball").data.spells, ["Bless", { name: "Shield", prepared: true }, "Fireball"]);
	assert.equal(addSpell(d, "bless").added, false);
	assert.equal(addSpell({ spells: ["[[Fireball (XPHB)|Fireball]]"] }, "[[Fireball (XPHB)|Fireball]]").added, false);
	assert.deepEqual(addSpell({}, "Light").data.spells, ["Light"]);
});

test("addItem: nowy przedmiot albo ilość +1", () => {
	assert.deepEqual(addItem({}, "Rope").data.inventory, ["Rope"]);
	const once = addItem({ inventory: ["Potion of Healing"] }, "Potion of Healing");
	assert.equal(once.qty, 2);
	assert.deepEqual(once.data.inventory, [{ name: "Potion of Healing", qty: 2 }]);
	const twice = addItem(once.data, "Potion of Healing");
	assert.deepEqual(twice.data.inventory, [{ name: "Potion of Healing", qty: 3 }]);
	const flags = addItem({ inventory: [{ name: "Shield", equipped: true }] }, "Shield");
	assert.deepEqual(flags.data.inventory, [{ name: "Shield", equipped: true, qty: 2 }], "flagi zostają");
});

test("classInfo: polskie i angielskie nazwy klas", () => {
	assert.deepEqual(classInfo("Kleryczka"), { die: 8, caster: "full", ability: "wis" });
	assert.equal(classInfo("Wizard").ability, "int");
	assert.equal(classInfo("Barbarzyńca").die, 12);
	assert.equal(classInfo("Czarnoksiężnik").caster, "pact");
	assert.deepEqual(classInfo("Coś własnego"), { die: 8, caster: "none" });
});

test("spellSlots: pełny, pół- i czarnoksiężnik", () => {
	assert.deepEqual(spellSlots(classInfo("Cleric"), 1), { 1: 2 });
	assert.deepEqual(spellSlots(classInfo("Cleric"), 5), { 1: 4, 2: 3, 3: 2 });
	assert.deepEqual(spellSlots(classInfo("Paladin"), 1), { 1: 2 });
	assert.deepEqual(spellSlots(classInfo("Paladin"), 5), { 1: 4, 2: 2 });
	assert.deepEqual(spellSlots(classInfo("Warlock"), 1), { 1: 1 });
	assert.deepEqual(spellSlots(classInfo("Warlock"), 5), { 3: 2 });
	assert.deepEqual(spellSlots(classInfo("Warlock"), 11), { 5: 3 });
});

test("blankCharacterYaml: pusta karta z kością, PW i slotami", () => {
	const y = blankCharacterYaml({ name: "Mira", className: "Kleryk", level: 3 });
	assert.match(y, /^name: Mira$/m);
	assert.match(y, /^hit_dice: 3d8$/m);
	assert.match(y, /^hp_max: 18$/m, "8 + 2 × 5");
	assert.match(y, /^ {2}ability: wis$/m);
	assert.match(y, /^ {2}slots: \{ 1: 4, 2: 2 \}$/m);
	assert.match(y, /^spells: \[\]$/m);
	const fighter = blankCharacterYaml({ name: "Thorin: Dąb", className: "Fighter" });
	assert.match(fighter, /^name: "Thorin: Dąb"$/m, "dwukropek w imieniu w cudzysłowie");
	assert.doesNotMatch(fighter, /spellcasting/);
	assert.match(blankCharacterYaml({ name: "W", className: "Warlock" }), /recharge: short/);
	assert.match(blankCharacterYaml({ name: "" }), /^name: New character$/m);
	assert.ok(!blankCharacterYaml({ name: "W" }).includes("sheet:"));
	assert.ok(blankCharacterYaml({ name: "W", dataOnly: true }).includes("sheet: { show: [] }"));
});

test("cleanCharacter: puste wiersze znikają, nazwy i id zostają", () => {
	const out = cleanCharacter({
		name: "Mira",
		race: "",
		attacks: [{ name: "Mace", damage: "1d6" }, { name: "" }],
		features: ["Darkvision", { name: "  " }],
		inventory: ["Rope", { name: "" }],
		custom: [{ id: "", name: "Łaska bogini", type: "counter", max: 3 }, { id: "x", name: "", type: "text" }],
		proficiencies: { armor: [], languages: ["Common"] },
		personality: { ideals: "" },
	});
	assert.deepEqual(out.attacks, [{ name: "Mace", damage: "1d6" }]);
	assert.deepEqual(out.features, ["Darkvision"]);
	assert.deepEqual(out.inventory, ["Rope"]);
	assert.deepEqual(out.custom, [{ id: "laska_bogini", name: "Łaska bogini", type: "counter", max: 3 }]);
	assert.deepEqual(out.proficiencies, { languages: ["Common"] });
	assert.equal("personality" in out, false);
	assert.equal("race" in out, false, "puste pole tekstowe usunięte");
	assert.equal(out.name, "Mira");
});

test("weaponAttack: cecha z właściwości i obrażenia jako formuła", () => {
	const mods = { str: 3, dex: 1, con: 0, int: 0, wis: 0, cha: 0 };
	assert.deepEqual(weaponAttack("Longsword", { damage: "1d8 slashing", properties: "Versatile (1d10)", category: "Martial Melee Weapon" }, mods), {
		name: "Longsword", ability: "str", damage: "1d8{{+mod.str}} slashing", notes: "Versatile (1d10)",
	});
	assert.equal(weaponAttack("Rapier", { damage: "1d8 piercing", properties: "Finesse" }, { ...mods, dex: 4 }).ability, "dex");
	assert.equal(weaponAttack("Longbow", { damage: "1d8 piercing", category: "Martial Ranged Weapon" }, mods).ability, "dex");
	assert.deepEqual(weaponAttack("Club", undefined, mods), { name: "Club", ability: "str" });
});

console.log(`\n${n} testów OK`);
