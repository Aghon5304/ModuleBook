// Testy reguł odpoczynków i maksimum PW (bez Obsidiana): npx tsx test/rest.test.ts
import assert from "node:assert/strict";
import { applyHpChange, applyLongRest, applyShortRest, currentHp, hitDiceTotal, hitDieType, maxHp, recharges } from "../src/rules";
import type { CharacterData, CharacterState } from "../src/types";

const mira: CharacterData = {
	level: 3,
	hp: 24,
	hp_max: 24,
	hit_dice: "3d8",
	features: [
		{ name: "Ukierunkowanie boskości", uses: 1, recharge: "short" },
		{ name: "Raz dziennie", uses: 1, recharge: "long" },
		{ name: "Bez odnawiania", uses: 2 },
	],
	feats: [{ name: "Szczęściarz", uses: 3, recharge: "long" }],
	custom: [
		{ id: "laska", name: "Łaska bogini", type: "counter", max: 3, recharge: "long" },
		{ id: "kampania", name: "Punkty kampanii", type: "counter", max: 5 },
		{ id: "zryw", name: "Zryw", type: "counter", max: 1, recharge: "short" },
	],
	spellcasting: { slots: { 1: 4 } },
};

let n = 0;
const test = (name: string, fn: () => void) => {
	fn();
	n++;
	console.log(`ok — ${name}`);
};

test("recharges: krótki tylko short, długi oba", () => {
	assert.equal(recharges("short", "short"), true);
	assert.equal(recharges("long", "short"), false);
	assert.equal(recharges(undefined, "short"), false);
	assert.equal(recharges("short", "long"), true);
	assert.equal(recharges("long", "long"), true);
	assert.equal(recharges(undefined, "long"), false);
});

test("kości wytrzymałości z hit_dice i z poziomu", () => {
	assert.equal(hitDiceTotal(mira), 3);
	assert.equal(hitDieType(mira), 8);
	assert.equal(hitDiceTotal({ level: 5 }), 5);
	assert.equal(hitDieType({ level: 5 }), undefined);
	assert.equal(hitDieType({ hit_dice: "2k10" }), 10);
});

test("tymczasowe maksimum PW: Aid +5 i wyssanie −7", () => {
	assert.equal(maxHp(mira), 24);
	assert.equal(maxHp(mira, { temp_max_hp: 5 }), 29);
	assert.equal(maxHp(mira, { temp_max_hp: -7 }), 17);
	assert.equal(maxHp(mira, { temp_max_hp: -100 }), 0);
	// PW przycięte do obniżonego maksimum
	assert.equal(currentHp(mira, { hp: 24, temp_max_hp: -7 }), 17);
	assert.equal(currentHp(mira, { hp: 29, temp_max_hp: 5 }), 29);
});

test("krótki odpoczynek: kości, leczenie, odnowienia tylko short", () => {
	const s: CharacterState = {
		hp: 10,
		hit_dice_used: 1,
		uses: { "Ukierunkowanie boskości": 1, "Raz dziennie": 1, "Bez odnawiania": 2, "Szczęściarz": 2 },
		custom: { laska: 2, kampania: 4, zryw: 1 },
		slots_used: { "1": 3 },
	};
	const spent = applyShortRest(s, mira, { hitDice: 5, healed: 9 });
	assert.equal(spent, 2, "nie więcej kości, niż zostało");
	assert.equal(s.hit_dice_used, 3);
	assert.equal(s.hp, 19);
	assert.deepEqual(s.uses, { "Raz dziennie": 1, "Bez odnawiania": 2, "Szczęściarz": 2 });
	assert.deepEqual(s.custom, { laska: 2, kampania: 4 });
	assert.deepEqual(s.slots_used, { "1": 3 }, "zwykłe sloty wracają dopiero po długim");
});

test("krótki odpoczynek: leczenie nie przekracza maksimum (z Aid)", () => {
	const s: CharacterState = { hp: 25, temp_max_hp: 5 };
	applyShortRest(s, mira, { hitDice: 0, healed: 50 });
	assert.equal(s.hp, 29);
	assert.equal(s.hit_dice_used, undefined);
});

test("krótki odpoczynek: sloty czarnoksiężnika", () => {
	const warlock: CharacterData = { ...mira, spellcasting: { slots: { 2: 2 }, recharge: "short" } };
	const s: CharacterState = { slots_used: { "2": 2 } };
	applyShortRest(s, warlock, { hitDice: 0, healed: 0 });
	assert.equal(s.slots_used, undefined);
});

test("długi odpoczynek: wszystko poza licznikami bez recharge", () => {
	const s: CharacterState = {
		hp: 3,
		temp_hp: 4,
		temp_max_hp: 5,
		hit_dice_used: 3,
		death: { fail: 2 },
		uses: { "Bez odnawiania": 2, "Szczęściarz": 3 },
		custom: { laska: 3, kampania: 4, zryw: 1 },
		slots_used: { "1": 4 },
		conditions: ["prone"],
	};
	applyLongRest(s, mira);
	assert.equal(s.hp, 24, "pełne PW bez tymczasowej premii (Aid się kończy)");
	assert.equal(s.temp_max_hp, undefined);
	assert.equal(s.temp_hp, undefined);
	assert.equal(s.death, undefined);
	assert.equal(s.uses, undefined);
	assert.equal(s.slots_used, undefined);
	assert.equal(s.hit_dice_used, 2, "odzyskuje połowę (min. 1) z 3 → 1");
	assert.deepEqual(s.custom, { kampania: 4 });
	assert.deepEqual(s.conditions, ["prone"], "stanów odpoczynek nie rusza");
});

test("długi odpoczynek: kości wytrzymałości do zera usuwają pole", () => {
	const s: CharacterState = { hit_dice_used: 1 };
	applyLongRest(s, { level: 4, hp: 30 });
	assert.equal(s.hit_dice_used, undefined);
});

test("obrażenia najpierw zbijają PW tymczasowe", () => {
	const s: CharacterState = { hp: 20, temp_hp: 5 };
	applyHpChange(s, -3, 20, 24);
	assert.deepEqual(s, { hp: 20, temp_hp: 2 });
	applyHpChange(s, -6, 20, 24);
	assert.deepEqual(s, { hp: 16 });
	applyHpChange(s, 50, 16, 24);
	assert.deepEqual(s, { hp: 24 }, "leczenie do maksimum, bez PW tymczasowych");
	applyHpChange(s, -100, 24, 24);
	assert.equal(s.hp, 0);
});

console.log(`\n${n} testów przeszło`);
