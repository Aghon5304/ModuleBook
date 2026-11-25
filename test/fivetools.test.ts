// Testy konwersji 5etools i Biblioteki 5etools (bez Obsidiana): npx tsx test/fivetools.test.ts
// Opcjonalnie na prawdziwych danych: FIVETOOLS_DATA=<folder data/> albo FIVETOOLS_ZIP=<plik .zip>
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GEN_END, GEN_START, findGenerated, hasUserContent } from "../src/compendium/common";
import { migratePresets, resolveView } from "../src/view-config";
import { alignmentText, convertTags, fivetoolsItem, fivetoolsMonster, fivetoolsSpell, magicVariantToItem, renderEntries } from "../src/compendium/fivetools";
import { resolveCopy } from "../src/compendium/fivetools-copy";
import { DataSource, FiveToolsLibrary, findDataPrefix, resolveImageBase } from "../src/compendium/fivetools-library";
import { zipSource } from "../src/compendium/fivetools-zip";

let n = 0;
const tests: [string, () => void | Promise<void>][] = [];
const test = (name: string, fn: () => void | Promise<void>) => tests.push([name, fn]);

/* ---------------- znaczniki ---------------- */

test("znaczniki 2024: rzuty obronne, wynik, atak", () => {
	assert.equal(
		convertTags("{@actSave dex} {@dc 15}. {@actSaveFail} 28 damage. {@actSaveSuccess} Half."),
		"*Dexterity Saving Throw:* DC 15. *Failure:* 28 damage. *Success:* Half."
	);
	assert.equal(convertTags("{@atkr m,r} {@hit 6}"), "*Melee or Ranged Attack Roll:* +6");
	assert.equal(convertTags("{@atk mw,rw} {@hit 4} to hit. {@h}5"), "*Melee or Ranged Weapon Attack:* +4 to hit. *Hit:* 5");
	assert.equal(convertTags("{@atk ms}"), "*Melee Spell Attack:*");
});

test("znaczniki: recharge, filter, chance, d20, variantrule", () => {
	assert.equal(convertTags("{@recharge}"), "(Recharge 6)");
	assert.equal(convertTags("{@recharge 5}"), "(Recharge 5–6)");
	assert.equal(convertTags("{@filter the spell list|spells|level=1}"), "the spell list");
	assert.equal(convertTags("{@chance 50}"), "50 percent");
	assert.equal(convertTags("{@d20 5}"), "+5");
	assert.equal(convertTags("{@variantrule Sphere [Area of Effect]|XPHB|Sphere}"), "Sphere");
	assert.equal(convertTags("{@variantrule Advantage|XPHB}"), "Advantage");
	assert.equal(convertTags("{@spell Fireball|XPHB}"), "[[Fireball]]");
});

test("wpisy inline nie są dzielone na akapity", () => {
	assert.equal(renderEntries([{ type: "inline", entries: ["one ", "{@b two}", " three"] }]), "one **two** three");
});

/* ---------------- czary ---------------- */

test("czar: akcja dodatkowa, „up to”, klasy z osobnego pliku", () => {
	const s = fivetoolsSpell(
		{ name: "X", source: "PHB", level: 1, school: "A", time: [{ number: 1, unit: "bonus" }], duration: [{ type: "timed", duration: { type: "hour", amount: 8, upTo: true } }], entries: [] },
		["Wizard"]
	);
	assert.equal(s.castingTime, "1 bonus action");
	assert.equal(s.duration, "Up to 8 hours");
	assert.deepEqual(s.classes, ["Wizard"]);
	const p = fivetoolsSpell({ name: "Y", level: 1, school: "A", duration: [{ type: "permanent", ends: ["dispel", "trigger"] }], entries: [] });
	assert.equal(p.duration, "Until dispelled or triggered");
});

/* ---------------- przedmioty ---------------- */

test("broń: typ obrażeń, właściwości, mistrzostwo", () => {
	const it = fivetoolsItem({ name: "Longsword", source: "XPHB", type: "M|XPHB", weaponCategory: "martial", dmg1: "1d8", dmgType: "S", dmg2: "1d10", property: ["V|XPHB"], mastery: ["Sap|XPHB"], weight: 3, value: 1500 });
	assert.equal(it.damage, "1d8 slashing");
	assert.equal(it.category, "Martial Melee Weapon");
	assert.equal(it.properties, "Versatile (1d10)");
	assert.equal(it.mastery, "Sap");
	assert.equal(it.cost, "15 gp");
});

test("zbroja i tarcza: KP i wymagania", () => {
	const plate = fivetoolsItem({ name: "Plate", type: "HA", ac: 18, strength: "15", stealth: true });
	assert.equal(plate.ac, "18");
	assert.equal(plate.requirements, "Strength 15, Stealth Disadvantage");
	assert.equal(fivetoolsItem({ name: "Shield", type: "S|XPHB", ac: 2 }).ac, "+2");
	assert.equal(fivetoolsItem({ name: "Leather", type: "LA", ac: 11 }).ac, "11 + Dex");
});

test("wariant ogólny: zmienne {=…} w tekście", () => {
	const it = fivetoolsItem(
		magicVariantToItem({
			name: "Arrow of Slaying", requires: [{ arrow: true }, { bolt: true }],
			inherits: { source: "DMG", bonusWeapon: "+1", entries: ["{=baseName/at} {=baseName/l} of slaying. You gain a {=bonusWeapon} bonus. Extra 7 {=dmgType} damage."] },
		})
	);
	assert.equal(it.desc, "An arrow or bolt of slaying. You gain a +1 bonus. Extra 7 damage.");
});

test("wariant ogólny z magicvariants.json", () => {
	const it = fivetoolsItem(
		magicVariantToItem({ name: "Flame Tongue", type: "GV|DMG", requires: [{ sword: true }], inherits: { source: "DMG", rarity: "rare", reqAttune: true, entries: ["Flames."] } })
	);
	assert.equal(it.name, "Flame Tongue");
	assert.equal(it.category, "Weapon (any sword)");
	assert.equal(it.rarity, "rare");
	assert.equal(it.attunement, true);
	assert.equal(it.desc, "Flames.");
});

/* ---------------- potwory ---------------- */

test("charakter: kody NX/NY i szanse", () => {
	assert.equal(alignmentText(["L", "G"]), "lawful good");
	assert.equal(alignmentText(["N"]), "neutral");
	assert.equal(alignmentText(["L", "NX", "C", "NY", "E"]), "any non-good alignment");
	assert.equal(alignmentText(["NX", "C", "G", "NY", "E"]), "any non-lawful alignment");
	assert.equal(alignmentText(["C", "G", "NY", "E"]), "any chaotic alignment");
	assert.equal(alignmentText([{ alignment: ["N", "G"], chance: 50 }, { alignment: ["N", "E"], chance: 50 }]), "neutral good (50%) or neutral evil (50%)");
});

test("potwór: czarowanie 2014 jako cecha, 2024 według displayAs", () => {
	const lich = fivetoolsMonster({
		name: "Lich", source: "MM", cr: "21",
		spellcasting: [{ name: "Spellcasting", headerEntries: ["The lich is an 18th-level spellcaster."], spells: { "0": { spells: ["{@spell mage hand}"] }, "1": { slots: 4, spells: ["{@spell shield}"] } } }],
	});
	assert.equal(lich.traits.length, 1);
	assert.match(lich.traits[0].desc, /Cantrips \(at will\): \[\[mage hand\]\]/);
	assert.match(lich.traits[0].desc, /1st level \(4 slots\): \[\[shield\]\]/);

	const mage = fivetoolsMonster({
		name: "Mage", source: "XMM", cr: "6",
		spellcasting: [
			{ name: "Spellcasting", headerEntries: ["The mage casts:"], will: ["{@spell Light|XPHB}"], daily: { "2e": ["{@spell Fireball|XPHB}"] }, displayAs: "action" },
			{ name: "Misty Step (3/Day)", headerEntries: ["The mage casts {@spell Misty Step|XPHB}."], daily: { "3": ["{@spell Misty Step|XPHB}"] }, displayAs: "bonus", hidden: ["daily"] },
		],
	});
	assert.equal(mage.actions[0].name, "Spellcasting");
	assert.match(mage.actions[0].desc, /At will: \[\[Light\]\]\n2\/day each: \[\[Fireball\]\]/);
	assert.equal(mage.bonusActions[0].desc, "The mage casts [[Misty Step]].");
});

test("potwór: odporności z notą, niewrażliwość na stany, hover, KP specjalne, inicjatywa 2024", () => {
	const m = fivetoolsMonster({
		name: "V", source: "MM", dex: 14, cr: "17",
		resist: ["necrotic", { resist: ["bludgeoning", "piercing", "slashing"], note: "from nonmagical attacks", cond: true }],
		conditionImmune: [{ conditionImmune: ["charmed"], note: "(with Mind Blank)", cond: true }],
		speed: { walk: 10, fly: { number: 60, condition: "(hover)" }, canHover: true },
		ac: [12, { ac: 15, condition: "with {@spell mage armor}", braces: true }],
		initiative: { proficiency: 2 },
		type: { type: "beast", swarmSize: "T" },
	});
	assert.equal(m.resistances, "necrotic; bludgeoning, piercing, slashing from nonmagical attacks");
	assert.equal(m.conditionImmunities, "charmed (with Mind Blank)");
	assert.equal(m.speed, "10 ft., fly 60 ft. (hover)");
	assert.equal(m.ac, 12);
	assert.equal(m.acNote, "15 with [[mage armor]]");
	assert.equal(m.initBonus, 2 + 6 * 2);
	assert.equal(m.type, "swarm of Tiny beasts");
});

/* ---------------- _copy ---------------- */

test("_copy: kopiowanie, nadpisywanie, tryby _mod", () => {
	const base = {
		name: "Zariel", source: "MTF", page: 180, cr: "26", str: 27, int: 26, hasToken: true,
		action: [{ name: "Multiattack", entries: ["x"] }, { name: "Longsword", entries: ["the devil hits"] }, { name: "Javelin", entries: ["y"] }],
		trait: [{ name: "Bound", entries: ["z"] }],
		languages: ["Common"],
		spellcasting: [{ name: "Innate", will: ["{@spell fireball}"], spells: { "7": { spells: ["{@spell teleport}"] } } }],
	};
	const copy = {
		name: "Archduke Zariel", source: "BGDIA",
		_copy: {
			name: "Zariel", source: "MTF",
			_mod: {
				"*": { mode: "replaceTxt", replace: "the devil", with: "Zariel", flags: "i" },
				_: [{ mode: "addSkills", skills: { investigation: 1 } }, { mode: "replaceSpells", spells: { "7": [{ replace: "{@spell teleport}", with: "{@spell plane shift}" }] } }],
				action: [{ mode: "replaceArr", replace: "Longsword", items: { name: "Flail", entries: ["new"] } }, { mode: "removeArr", names: "Javelin" }],
				trait: [{ mode: "prependArr", items: { name: "First", entries: [] } }],
				languages: { mode: "appendIfNotExistsArr", items: ["Common", "Infernal"] },
			},
		},
	};
	const lookup = (n: string, s: string) => (n === "Zariel" && s === "MTF" ? base : undefined);
	const out = resolveCopy(copy, lookup) as Record<string, any>;
	assert.equal(out.name, "Archduke Zariel");
	assert.equal(out.source, "BGDIA");
	assert.equal(out.page, undefined, "page nie jest kopiowany");
	assert.equal(out.hasToken, undefined, "hasToken nie jest kopiowany");
	assert.deepEqual(out.action.map((a: any) => a.name), ["Multiattack", "Flail"]);
	assert.deepEqual(out.trait.map((a: any) => a.name), ["First", "Bound"]);
	assert.deepEqual(out.languages, ["Common", "Infernal"]);
	assert.equal(out.skill.investigation, "+16", "INT 26 (+8) + PB 8");
	assert.deepEqual(out.spellcasting[0].spells["7"].spells, ["{@spell plane shift}"]);
	assert.equal(base.action[1].entries[0], "the devil hits", "baza bez zmian");
	assert.throws(() => resolveCopy({ name: "x", _copy: { name: "brak", source: "?" } }, () => undefined), /base entry .* not found/);
});

test("replaceTxt nie zmienia wnętrza znaczników", () => {
	const out = resolveCopy(
		{ name: "B", source: "S", _copy: { name: "A", source: "S", _mod: { "*": { mode: "replaceTxt", replace: "goblin", with: "kobold" } } } },
		() => ({ name: "A", source: "S", trait: [{ name: "T", entries: ["The goblin uses {@item goblin sword}."] }] })
	) as Record<string, any>;
	assert.equal(out.trait[0].entries[0], "The kobold uses {@item goblin sword}.");
});

/* ---------------- biblioteka ---------------- */

test("findDataPrefix: folder data/ w ZIP", () => {
	assert.equal(findDataPrefix(["plutonium/data/spells/index.json", "plutonium/data/bestiary/index.json", "plutonium/js/x.js"]), "plutonium/data/");
	assert.equal(findDataPrefix(["spells/index.json", "bestiary/index.json"]), "");
	assert.equal(findDataPrefix(["a/spells/index.json"]), undefined);
});

test("resolveImageBase: adres strony → img/, puste pole przy źródle online", () => {
	assert.equal(resolveImageBase("https://5e.tools/"), "https://5e.tools/img/");
	assert.equal(resolveImageBase("https://5e.tools"), "https://5e.tools/img/");
	assert.equal(resolveImageBase("https://5e.tools/img"), "https://5e.tools/img/");
	assert.equal(resolveImageBase("https://cdn.example/2024/img/"), "https://cdn.example/2024/img/");
	assert.equal(resolveImageBase("", "https://5e.tools/data/"), "https://5e.tools/img/");
	assert.equal(resolveImageBase("", "Dane/5etools.zip"), undefined);
	assert.equal(resolveImageBase("Assets/5etools-img"), "Assets/5etools-img/");
});

test("hasUserContent: pusta sekcja „Moje notatki” to brak dopisków", () => {
	const gen = "---\na: 1\n---\n%% kompendium:start %%\nx\n%% kompendium:end %%\n\n## Moje notatki\n\n";
	assert.equal(hasUserContent(gen), false);
	assert.equal(hasUserContent(gen + "Mój dopisek"), true);
	assert.equal(hasUserContent("bez znaczników"), true);
	// Obecny, angielski format
	const en = "---\na: 1\n---\n%% compendium:start — this part is replaced on update %%\nx\n%% compendium:end %%\n\n## My notes\n\n";
	assert.equal(hasUserContent(en), false);
	assert.equal(hasUserContent(en + "My own note"), true);
});

test("findGenerated: nowe i dawne (polskie) znaczniki", () => {
	const old = "%% kompendium:start — ta część zostanie nadpisana przy aktualizacji %%\nbody\n%% kompendium:end %%\nrest";
	const g = findGenerated(old)!;
	assert.equal(old.slice(g.bodyStart, g.bodyEnd).trim(), "body");
	assert.equal(old.slice(g.end), "\nrest");
	const now = `${GEN_START}\nnew\n${GEN_END}`;
	assert.equal(now.slice(findGenerated(now)!.bodyStart, findGenerated(now)!.bodyEnd).trim(), "new");
	assert.equal(findGenerated("no markers"), null);
});

test("migratePresets: dawne nazwy zestawów → nowe, zmiany użytkownika zostają", () => {
	const out = migratePresets({ "drużyna": ["header", "hp"], walka: ["hp"], moj: ["skills"] }, { fight: ["combat"], stats: [], magic: [], party: ["ac"] });
	assert.deepEqual(out.party, ["header", "hp"]);
	assert.deepEqual(out.fight, ["hp"]);
	assert.deepEqual(out.moj, ["skills"]);
	assert.equal("drużyna" in out, false);
	// stara nazwa w `show` dalej działa
	assert.deepEqual(resolveView({ show: ["drużyna"] }, [], out).ids, ["header", "hp"]);
});

/** Mały, sztuczny folder data/ w pamięci. */
function fakeData(): DataSource {
	const files: Record<string, unknown> = {
		"books.json": { book: [{ id: "PHB", name: "Player's Handbook (2014)", group: "core", published: "2014-08-19" }, { id: "XPHB", name: "Player's Handbook (2024)", group: "core", published: "2024-09-17" }] },
		"adventures.json": { adventure: [{ id: "LMoP", name: "Lost Mine of Phandelver", published: "2014-07-15" }] },
		"changelog.json": [{ ver: "1.0.0" }, { ver: "1.1.0" }],
		"spells/index.json": { PHB: "spells-phb.json", XPHB: "spells-xphb.json" },
		"spells/spells-phb.json": { spell: [{ name: "Fireball", source: "PHB", level: 3, school: "V", reprintedAs: ["Fireball|XPHB"], entries: ["old"] }, { name: "Old Only", source: "PHB", level: 1, school: "V", entries: [] }] },
		"spells/spells-xphb.json": { spell: [{ name: "Fireball", source: "XPHB", level: 3, school: "V", entries: ["{@damage 8d6}"] }] },
		"spells/sources.json": { XPHB: { Fireball: { class: [{ name: "Wizard", source: "XPHB" }, { name: "Mage", source: "WoW" }] } } },
		"bestiary/index.json": { LMoP: "bestiary-lmop.json", MM: "bestiary-mm.json" },
		"bestiary/bestiary-lmop.json": { monster: [{ name: "Glasstaff", source: "LMoP", _copy: { name: "Evil Mage", source: "MM" }, hasToken: true }] },
		"bestiary/bestiary-mm.json": { monster: [{ name: "Evil Mage", source: "MM", cr: "1", str: 9, dex: 14, action: [{ name: "Staff", entries: ["hit"] }] }] },
		"items.json": { item: [{ name: "Wand", source: "XPHB", type: "WD", rarity: "rare" }] },
	};
	return { label: "test", read: async (rel) => { if (!(rel in files)) throw new Error(`brak ${rel}`); return JSON.stringify(files[rel]); } };
}

test("katalog: pełne nazwy, grupy, edycje, wersja danych", async () => {
	const cat = await new FiveToolsLibrary(fakeData()).catalog();
	assert.equal(cat.version, "1.1.0");
	const xphb = cat.books.find((b) => b.id === "XPHB")!;
	assert.equal(xphb.name, "Player's Handbook (2024)");
	assert.equal(xphb.edition, "2024");
	assert.deepEqual(xphb.kinds, ["spell", "item"]);
	assert.equal(xphb.items, 1);
	assert.equal(cat.books.find((b) => b.id === "LMoP")!.group, "adventure");
	assert.equal(cat.books.find((b) => b.id === "MM")!.group, "other", "książka bez wpisu w books.json");
});

test("plan: przedruki, klasy, kopie z niezaznaczonej książki, obrazy", async () => {
	const lib = new FiveToolsLibrary(fakeData());
	const base = { kinds: ["spell", "item", "monster"] as const, images: "tokens" as const, imageBase: "https://img.example/5etools/", statblocks: false, onProgress: () => {}, isCancelled: () => false };
	const newest = await lib.plan({ ...base, kinds: [...base.kinds], books: ["PHB", "XPHB", "LMoP"], reprints: "newest" });
	const names = newest.entries.map((e) => `${e.name}|${e.source}`).sort();
	assert.deepEqual(names, ["Fireball|XPHB", "Glasstaff|LMoP", "Old Only|PHB", "Wand|XPHB"]);
	assert.equal(newest.reprintsSkipped, 1);
	const fb = newest.entries.find((e) => e.name === "Fireball")!;
	assert.deepEqual(fb.fm.classes, ["Wizard"], "klasa z cudzego dodatku (WoW) pominięta");
	assert.equal(fb.fm.source_name, "Player's Handbook (2024)");
	const glass = newest.entries.find((e) => e.name === "Glasstaff")!;
	assert.match(glass.body, /Staff/, "kopia z MM, choć MM nie zaznaczono");
	assert.deepEqual(glass.images, ["https://img.example/5etools/bestiary/tokens/LMoP/Glasstaff.webp"]);
	const all = await lib.plan({ ...base, kinds: ["spell"], books: ["PHB", "XPHB"], reprints: "all", images: "none" });
	assert.equal(all.entries.length, 3);
	assert.equal(all.entries.every((e) => !e.images.length), true);
});

/* ---------------- prawdziwe dane (opcjonalnie) ---------------- */

const DATA = process.env.FIVETOOLS_DATA;
const ZIP = process.env.FIVETOOLS_ZIP;
if ((DATA && existsSync(DATA)) || (ZIP && existsSync(ZIP))) {
	test(`prawdziwe dane: ${DATA ?? ZIP}`, async () => {
		const src: DataSource = ZIP && existsSync(ZIP) ? zipSource(readFileSync(ZIP), "zip") : { label: "data", read: async (rel) => readFileSync(`${DATA}/${rel}`, "utf8") };
		const lib = new FiveToolsLibrary(src);
		const cat = await lib.catalog();
		assert.ok(cat.books.length > 50, "dużo książek");
		const plan = await lib.plan({ books: ["XPHB", "XDMG", "XMM", "PHB", "DMG", "MM"], kinds: ["spell", "item", "monster"], reprints: "newest", images: "none", statblocks: false, onProgress: () => {}, isCancelled: () => false });
		const find = (name: string, source: string) => plan.entries.find((e) => e.name === name && e.source === source);
		assert.ok(find("Flame Tongue", "XDMG"), "warianty ogólne z magicvariants.json");
		assert.match(find("Mage", "XMM")!.body, /Spellcasting\.\*\*\* The mage casts/);
		assert.deepEqual(find("Fireball", "XPHB")!.fm.classes, ["Sorcerer", "Wizard"]);
		assert.equal(find("Longsword", "XPHB")!.fm.damage, "1d8 slashing");
		assert.equal(find("Fireball", "PHB"), undefined, "starsza wersja pominięta");
		const leftoverTags = plan.entries.filter((e) => /\{[@=]/.test(e.body)).map((e) => e.name);
		assert.deepEqual(leftoverTags.slice(0, 5), [], "brak nieprzetworzonych znaczników {@…} i zmiennych {=…}");
		assert.match(find("+1 Weapon", "XDMG")?.body ?? find("+1 Weapon", "DMG")!.body, /\+1 bonus/, "zmienne wariantu wypełnione");
		console.log(`   ${cat.books.length} książek, ${plan.entries.length} notatek, uwagi: ${plan.warnings.length}`);

		// Import pojedynczych wpisów: opcje postaci z prawdziwych plików
		for (const kind of ["background", "species", "feat", "class"] as const) assert.ok((await lib.browse(kind)).entries.length > 10, `lista: ${kind}`);
		const one = await lib.plan({
			books: [], kinds: [], reprints: "all", images: "none", statblocks: false, subclassBooks: ["XPHB"],
			pick: [
				{ kind: "background", name: "Acolyte", source: "XPHB" },
				{ kind: "species", name: "Elf", source: "XPHB" },
				{ kind: "feat", name: "Alert", source: "XPHB" },
				{ kind: "class", name: "Wizard", source: "XPHB" },
			],
			onProgress: () => {}, isCancelled: () => false,
		});
		assert.equal(one.entries.length, 4, one.warnings.join("; "));
		const wiz = one.entries.find((e) => e.kind === "class")!;
		assert.ok((wiz.fm.subclasses as string[]).length >= 4, "podklasy XPHB");
		assert.match(wiz.body, /### Level 1: Spellcasting/);
		assert.deepEqual(one.entries.filter((e) => /\{[@=]/.test(e.body)).map((e) => e.name), [], "brak znaczników {@…} w opcjach postaci");
	});
} else console.log("(pominięto test na prawdziwych danych — ustaw FIVETOOLS_DATA albo FIVETOOLS_ZIP)");

(async () => {
	for (const [name, fn] of tests) {
		await fn();
		n++;
		console.log(`ok — ${name}`);
	}
	console.log(`\n${n} testów OK`);
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
