// Testy zapisu bloku character z zachowaniem formatowania: npx tsx test/yaml-patch.test.ts
import assert from "node:assert/strict";
import { parse } from "yaml";
import { patchYaml } from "../src/yaml-patch";

let n = 0;
const test = (name: string, fn: () => void) => {
	fn();
	n++;
	console.log(`ok — ${name}`);
};

const SRC = `# Mira — kleryczka
name: Mira
level: 3 # awans po sesji 5
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
skills: [insight, religion]
inventory:
  - Mace # z kampanii
  - name: Shield
    equipped: true
  - Rope
`;

/** Zmienia dane i sprawdza, że wynik się poprawnie parsuje do oczekiwanych danych. */
const apply = (fn: (d: Record<string, any>) => void) => {
	const data = parse(SRC);
	fn(data);
	const out = patchYaml(SRC, data);
	assert.deepEqual(parse(out), data, "wynik odpowiada danym");
	return out;
};

test("bez zmian — tekst identyczny", () => {
	assert.equal(patchYaml(SRC, parse(SRC)), SRC);
});

test("zmiana liczby zachowuje komentarze i zapis w nawiasach", () => {
	const out = apply((d) => (d.level = 4));
	assert.match(out, /^# Mira — kleryczka$/m);
	assert.match(out, /^level: 4 # awans po sesji 5$/m);
	assert.match(out, /^stats: \{ str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 \}$/m);
});

test("zmiana w mapie w nawiasach zostaje w nawiasach", () => {
	const out = apply((d) => (d.stats.str = 12));
	assert.match(out, /^stats: \{ str: 12, dex: 12/m);
});

test("dodanie do listy w nawiasach", () => {
	const out = apply((d) => d.skills.push("medicine"));
	assert.match(out, /^skills: \[ insight, religion, medicine \]$|^skills: \[insight, religion, medicine\]$/m);
});

test("dodanie przedmiotu na końcu listy blokowej", () => {
	const out = apply((d) => d.inventory.push("Potion of Healing"));
	assert.match(out, /- Rope\n {2}- Potion of Healing\n$/);
	assert.match(out, /- Mace # z kampanii/);
});

test("usunięcie elementu ze środka nie przesuwa komentarzy innych", () => {
	const out = apply((d) => d.inventory.splice(1, 1));
	assert.match(out, /- Mace # z kampanii\n {2}- Rope\n$/);
});

test("napis → obiekt (ilość przedmiotu) w miejscu", () => {
	const out = apply((d) => (d.inventory[2] = { name: "Rope", qty: 2 }));
	assert.match(out, /- Mace # z kampanii/);
	assert.match(out, /name: Rope/);
});

test("nowe pole i usunięte pole", () => {
	const out = apply((d) => {
		d.background = "Acolyte";
		delete d.skills;
	});
	assert.match(out, /^background: Acolyte$/m);
	assert.doesNotMatch(out, /skills/);
	assert.match(out, /^level: 3 # awans po sesji 5$/m);
});

test("długie teksty nie są łamane", () => {
	const long = "x ".repeat(120).trim();
	const out = apply((d) => (d.notes = long));
	assert.match(out, new RegExp(`^notes: ${long}$`, "m"));
});

test("pusta lista w nawiasach + obiekt → zwykła lista z myślnikami", () => {
	const src = "name: Thorin\nattacks: []\nskills: [athletics]\n";
	const out = patchYaml(src, { name: "Thorin", attacks: [{ name: "Longsword", damage: "1d8" }], skills: ["athletics", "perception"] });
	assert.match(out, /^attacks:\n {2}- name: Longsword\n {4}damage: 1d8$/m);
	assert.match(out, /^skills: \[athletics, perception\]$/m, "lista samych nazw zostaje w nawiasach");
});

test("błędny YAML → wyjątek (plugin zapisze wtedy zwykłym stringifyYaml)", () => {
	assert.throws(() => patchYaml("a: [1, 2\nb: 3", { a: 1 }));
});

console.log(`\n${n} testów OK`);
