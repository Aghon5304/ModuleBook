// Testy opcji postaci (pochodzenia, rasy, atuty, klasy), importu pojedynczych wpisów i filtrów
// przeglądarki czarów — bez Obsidiana: npx tsx test/options.test.ts
import assert from "node:assert/strict";
import { classEntry, featEntry, isEntryKind } from "../src/compendium/common";
import { DataSource, FiveToolsLibrary } from "../src/compendium/fivetools-library";
import { abilityText, fivetoolsBackground, fivetoolsFeat, fivetoolsSpecies, mergeSubrace, prerequisiteText, proficiencyText } from "../src/compendium/fivetools-options";
import { open5eBackground, open5eClass, open5eFeat, open5eSpecies } from "../src/compendium/open5e";
import { EMPTY_FILTER, MatchContext, SpellFilter, castTimeBucket, characterClasses, matchSpell, maxSlotLevel, spellFacts } from "../src/spell-filter";

let n = 0;
const tests: [string, () => void | Promise<void>][] = [];
const test = (name: string, fn: () => void | Promise<void>) => tests.push([name, fn]);

/* ---------------- pola wspólne ---------------- */

test("premie do cech: stałe, wybór, ważone (2024)", () => {
	assert.equal(abilityText([{ dex: 2, wis: 1 }]), "Dexterity +2; Wisdom +1");
	assert.equal(abilityText([{ choose: { from: ["str", "dex", "con", "int", "wis", "cha"], count: 1 } }]), "one ability score of your choice +1");
	assert.equal(abilityText([{ choose: { weighted: { from: ["int", "wis", "cha"], weights: [2, 1] } } }]), "Intelligence, Wisdom, Charisma");
});

test("biegłości: nazwy, „dowolne”, wybór", () => {
	assert.equal(proficiencyText([{ "calligrapher's supplies": true }]), "Calligrapher's Supplies");
	assert.equal(proficiencyText([{ anyStandard: 2 }]), "any 2 standard languages");
	assert.equal(proficiencyText([{ anyArtisansTool: 1 }]), "any one artisan's tool");
	assert.equal(proficiencyText([{ choose: { from: ["dwarvish", "elvish"], count: 1 } }]), "choose 1 of Dwarvish, Elvish");
});

test("wymagania atutu: poziom, cecha, rasa, czarowanie, alternatywy", () => {
	assert.equal(prerequisiteText([{ level: 4 }]), "Level 4");
	assert.equal(prerequisiteText([{ ability: [{ str: 13 }] }, { ability: [{ dex: 13 }] }]), "Strength 13+; or Dexterity 13+");
	assert.equal(prerequisiteText([{ race: [{ name: "elf" }, { name: "half-elf" }] }]), "Elf or Half-Elf");
	assert.equal(prerequisiteText([{ level: 4, spellcasting2020: true }]), "Level 4, Spellcasting or Pact Magic feature");
	assert.equal(prerequisiteText([{ proficiency: [{ armor: "medium" }] }]), "Proficiency with medium armor");
});

/* ---------------- 5etools ---------------- */

test("pochodzenie 2024: cechy, atut, umiejętności; treść z listą", () => {
	const b = fivetoolsBackground({
		name: "Acolyte",
		source: "XPHB",
		ability: [{ choose: { weighted: { from: ["int", "wis", "cha"], weights: [2, 1] } } }],
		feats: [{ "magic initiate; cleric|xphb": true }],
		skillProficiencies: [{ insight: true, religion: true }],
		entries: [{ type: "list", items: [{ type: "item", name: "Skill Proficiencies:", entry: "{@skill Insight} and {@skill Religion}" }] }],
	});
	assert.equal(b.feat, "Magic Initiate; Cleric");
	assert.deepEqual(b.skills, ["Insight", "Religion"]);
	assert.match(b.desc, /\*\*Skill Proficiencies:\*\* Insight and Religion/);
});

test("rasa + podrasa: nadpisanie cechy, połączone premie, alias", () => {
	const race = {
		name: "Elf", source: "PHB", size: ["M"], speed: 30, darkvision: 60, ability: [{ dex: 2 }],
		entries: [{ type: "entries", name: "Darkvision", entries: ["60 ft."] }, { type: "entries", name: "Trance", entries: ["4 hours."] }],
	};
	const sub = { name: "Drow", source: "PHB", raceName: "Elf", raceSource: "PHB", darkvision: 120, ability: [{ cha: 1 }], entries: [{ type: "entries", name: "Superior Darkvision", data: { overwrite: "Darkvision" }, entries: ["120 ft."] }] };
	const m = mergeSubrace(race, sub);
	assert.equal(m.name, "Elf (Drow)");
	const sp = fivetoolsSpecies(m);
	assert.equal(sp.parent, "Elf");
	assert.equal(sp.darkvision, 120);
	assert.equal(sp.abilities, "Dexterity +2; Charisma +1");
	assert.match(sp.desc, /Superior Darkvision/);
	assert.doesNotMatch(sp.desc, /60 ft\./);
	assert.match(sp.desc, /Trance/);
});

test("atut: kategoria, wymagania, powtarzalny; notatka", () => {
	const f = fivetoolsFeat({ name: "Ability Score Improvement", source: "XPHB", category: "G", prerequisite: [{ level: 4 }], repeatable: true, entries: ["Increase one score by 2."] });
	assert.equal(f.category, "General");
	const e = featEntry(f, "XPHB", "Player's Handbook (2024)");
	assert.equal(e.fm.compendium, "feat");
	assert.deepEqual(e.fm.tags, ["compendium/feat"]);
	assert.equal(e.fm.repeatable, true);
	assert.match(e.body, /\*General feat · repeatable\*/);
	assert.ok(isEntryKind("class") && !isEntryKind("subclass"));
});

/** Mały folder data/ w pamięci: czar, pochodzenie, rasa z podrasą, atut i klasa z podklasą. */
function fakeData(): DataSource {
	const files: Record<string, unknown> = {
		"spells/index.json": { XPHB: "spells-xphb.json" },
		"bestiary/index.json": { XMM: "bestiary-xmm.json" },
		"spells/spells-xphb.json": { spell: [{ name: "Bless", source: "XPHB", level: 1, school: "E", time: [{ number: 1, unit: "action" }], entries: ["Bless."] }] },
		"bestiary/bestiary-xmm.json": { monster: [] },
		"books.json": { book: [{ id: "XPHB", name: "Player's Handbook (2024)", group: "core", published: "2024-09-17" }, { id: "PHB", name: "Player's Handbook", group: "core", published: "2014-08-19" }] },
		"backgrounds.json": { background: [{ name: "Sage", source: "XPHB", skillProficiencies: [{ arcana: true, history: true }], entries: ["A scholar."] }] },
		"races.json": {
			race: [{ name: "Elf", source: "PHB", size: ["M"], speed: 30, entries: ["Elves."], reprintedAs: ["Elf|XPHB"] }, { name: "Elf", source: "XPHB", size: ["M"], speed: 30, entries: ["Elves 2024."] }],
			subrace: [{ name: "High", source: "PHB", raceName: "Elf", raceSource: "PHB", entries: [{ type: "entries", name: "Cantrip", entries: ["One wizard cantrip."] }] }, { source: "PHB", raceName: "Elf", raceSource: "PHB" }],
		},
		"feats.json": { feat: [{ name: "Alert", source: "XPHB", category: "O", entries: ["Initiative."] }] },
		"class/index.json": { wizard: "class-wizard.json" },
		"class/class-wizard.json": {
			class: [{
				name: "Wizard", source: "XPHB", hd: { number: 1, faces: 6 }, proficiency: ["int", "wis"], primaryAbility: [{ int: true }],
				spellcastingAbility: "int", subclassTitle: "Wizard Subclass",
				startingProficiencies: { skills: [{ choose: { from: ["arcana", "history"], count: 2 } }] },
				classTableGroups: [{ title: "Spell Slots", colLabels: ["1st", "2nd"], rowsSpellProgression: Array.from({ length: 20 }, (_, i) => [i === 0 ? 2 : 3, i < 2 ? 0 : 2]) }],
				classFeatures: ["Spellcasting|Wizard|XPHB|1", { classFeature: "Wizard Subclass|Wizard|XPHB|3", gainSubclassFeature: true }],
			}],
			classFeature: [
				{ name: "Spellcasting", source: "XPHB", className: "Wizard", classSource: "XPHB", level: 1, entries: ["You cast {@spell Bless|XPHB}."] },
				{ name: "Wizard Subclass", source: "XPHB", className: "Wizard", classSource: "XPHB", level: 3, entries: ["Choose a subclass."] },
			],
			subclass: [
				{ name: "Evoker", shortName: "Evoker", source: "XPHB", className: "Wizard", classSource: "XPHB", subclassFeatures: ["Evoker|Wizard|XPHB|Evoker|XPHB|3"] },
				{ name: "Chronurgy", shortName: "Chronurgy", source: "EGW", className: "Wizard", classSource: "XPHB", subclassFeatures: [] },
			],
			subclassFeature: [
				{ name: "Evoker", source: "XPHB", className: "Wizard", classSource: "XPHB", subclassShortName: "Evoker", subclassSource: "XPHB", level: 3, entries: ["Intro.", { type: "refSubclassFeature", subclassFeature: "Potent Cantrip|Wizard|XPHB|Evoker|XPHB|3" }] },
				{ name: "Potent Cantrip", source: "XPHB", className: "Wizard", classSource: "XPHB", subclassShortName: "Evoker", subclassSource: "XPHB", level: 3, entries: ["Half damage."] },
			],
		},
	};
	return { label: "fake", read: async (rel) => (rel in files ? JSON.stringify(files[rel]) : Promise.reject(new Error(`no ${rel}`))) };
}

test("biblioteka: lista wpisów do wyszukiwania (podrasy, starsze wersje, szczegóły)", async () => {
	const lib = new FiveToolsLibrary(fakeData());
	const species = (await lib.browse("species")).entries;
	assert.deepEqual(species.map((e) => `${e.name}|${e.source}`), ["Elf|PHB", "Elf|XPHB", "Elf (High)|PHB"], "podrasa bez nazwy pominięta");
	assert.equal(species.find((e) => e.source === "PHB" && e.name === "Elf")!.reprinted, true);
	assert.equal(species.find((e) => e.source === "XPHB")!.edition, "2024");
	const spells = (await lib.browse("spell")).entries;
	assert.equal(spells[0].detail, "Level 1 · Enchantment");
	assert.equal((await lib.browse("class")).entries[0].detail, "d6");
});

test("biblioteka: import tylko wybranych wpisów (pick)", async () => {
	const lib = new FiveToolsLibrary(fakeData());
	const plan = await lib.plan({
		books: [], kinds: [], reprints: "newest", images: "none", statblocks: false,
		pick: [{ kind: "species", name: "Elf (High)", source: "PHB" }, { kind: "background", name: "Sage", source: "XPHB" }, { kind: "feat", name: "Alert", source: "XPHB" }],
		onProgress: () => {}, isCancelled: () => false,
	});
	assert.deepEqual(plan.entries.map((e) => `${e.kind}:${e.name}`).sort(), ["background:Sage", "feat:Alert", "species:Elf (High)"]);
	const elf = plan.entries.find((e) => e.kind === "species")!;
	assert.deepEqual(elf.fm.aliases, ["Elf (High)", "High Elf"]);
	assert.match(elf.body, /subrace of \[\[Elf\]\]/);
	assert.equal(plan.entries.find((e) => e.kind === "background")!.fm.source_name, "Player's Handbook (2024)");
});

test("biblioteka: klasa z cechami, tabelą i podklasami z moich książek", async () => {
	const lib = new FiveToolsLibrary(fakeData());
	const run = (subclassBooks: string[] | "all") =>
		lib.plan({ books: [], kinds: [], reprints: "all", images: "none", statblocks: false, pick: [{ kind: "class", name: "Wizard", source: "XPHB" }], subclassBooks, onProgress: () => {}, isCancelled: () => false });
	const e = (await run([])).entries[0];
	assert.equal(e.kind, "class");
	assert.equal(e.fm.hit_die, "d6");
	assert.deepEqual(e.fm.saves, ["Intelligence", "Wisdom"]);
	assert.deepEqual(e.fm.subclasses, ["Evoker"], "podklasa z cudzej książki (EGW) pominięta");
	assert.match(e.body, /### Level 1: Spellcasting\n\nYou cast \[\[Bless\]\]\./);
	assert.match(e.body, /## Wizard Subclass\n\n### Evoker/);
	assert.match(e.body, /#### Level 3: Evoker\n\nIntro\.\n\n\*\*\*Potent Cantrip\.\*\*\* Half damage\./, "odnośnik do cechy podklasy rozwinięty");
	assert.match(e.body, /\| 1 \| \+2 \| Spellcasting \| 2 \| — \|/);
	assert.match(e.body, /\| 3 \| \+2 \| Wizard Subclass \| 3 \| 2 \|/);
	assert.match(e.body, /\*\*Skills:\*\* Choose 2: Arcana, History/);
	assert.deepEqual((await run("all")).entries[0].fm.subclasses, ["Chronurgy", "Evoker"]);
});

/* ---------------- Open5e ---------------- */

test("Open5e: pochodzenie, rasa, atut, klasa z tabelą", () => {
	const doc = { key: "srd-2024", display_name: "5e 2024 Rules" };
	const b = open5eBackground({ name: "Acolyte", document: doc, benefits: [{ name: "Skill Proficiencies", type: "skill_proficiency", desc: "Insight and Religion" }, { name: "Feat", type: "feat", desc: "Magic Initiate (Cleric)" }] });
	assert.deepEqual(b.skills, ["Insight", "Religion"]);
	assert.equal(b.feat, "Magic Initiate (Cleric)");
	const s = open5eSpecies({ name: "Stoor Halfling", subspecies_of: "srd_halfling", traits: [{ name: "Size", type: "SIZE", desc: "Small" }, { name: "Hardy", desc: "Resist poison." }] });
	assert.equal(s.parent, "Halfling");
	assert.equal(s.size, "Small");
	assert.match(s.desc, /\*\*\*Hardy\.\*\*\* Resist poison\./);
	assert.match(open5eFeat({ name: "Alert", type: "ORIGIN", desc: "Benefits:", benefits: [{ desc: "Add PB." }] }).desc, /- Add PB\./);
	const c = open5eClass(
		{
			name: "Cleric", hit_dice: "D8", document: doc, saving_throws: [{ name: "Wisdom" }],
			features: [
				{ name: "Spellcasting", feature_type: "CLASS_LEVEL_FEATURE", desc: "Cast.", gained_at: [{ level: 1 }] },
				{ name: "ASI", feature_type: "CLASS_LEVEL_FEATURE", desc: "+2.", gained_at: [{ level: 8 }, { level: 4 }] },
				{ name: "1st", feature_type: "SPELL_SLOTS", desc: "[Column data]", gained_at: [], data_for_class_table: [{ level: 1, column_value: "2" }] },
			],
		},
		[{ name: "Life Domain", document: doc, features: [{ name: "Disciple of Life", feature_type: "CLASS_LEVEL_FEATURE", desc: "Heal more.", gained_at: [{ level: 3 }] }] }]
	);
	assert.deepEqual(c.features.map((f) => `${f.level}:${f.name}`), ["1:Spellcasting", "4:ASI"]);
	const e = classEntry(c, "srd-2024", "5e 2024 Rules");
	assert.match(e.body, /\| 1 \| \+2 \| Spellcasting \| 2 \|/);
	assert.match(e.body, /\| 8 \| \+3 \| ASI \| — \|/);
	assert.match(e.body, /### Life Domain\n\n#### Level 3: Disciple of Life/);
});

/* ---------------- przeglądarka czarów ---------------- */

test("klasy postaci z pola class", () => {
	assert.deepEqual(characterClasses("Cleric"), ["Cleric"]);
	assert.deepEqual(characterClasses("Fighter 3 / Wizard 2"), ["Fighter", "Wizard"]);
	assert.deepEqual(characterClasses("[[Cleric (XPHB)|Cleric]] (Life Domain)"), ["Cleric"]);
	assert.deepEqual(characterClasses(undefined), []);
	assert.equal(maxSlotLevel({ 1: 4, 2: 3, 3: 0 }), 2);
});

test("czas rzucania", () => {
	assert.equal(castTimeBucket("1 bonus action"), "bonus");
	assert.equal(castTimeBucket("1 reaction, which you take when…"), "reaction");
	assert.equal(castTimeBucket("10 minutes"), "longer");
	assert.equal(castTimeBucket("action"), "action");
});

test("filtry czarów", () => {
	const fire = spellFacts({ name: "Fireball", level: 3, school: "Evocation", classes: ["Sorcerer", "Wizard"], casting_time: "1 action", components: "V, S, M (bat guano)", source: "XPHB" });
	const det = spellFacts({ name: "Detect Magic", level: 1, school: "Divination", classes: ["Cleric", "Wizard"], ritual: true, concentration: true, casting_time: "1 action", components: "V, S" });
	const f = (p: Partial<SpellFilter>): SpellFilter => ({ ...EMPTY_FILTER, ...p });
	const ctx: MatchContext = { characterClasses: ["Cleric"], maxLevel: 2, onList: false };
	const ok = (s: typeof fire, p: Partial<SpellFilter>, c = ctx) => matchSpell(s, f(p), c);
	assert.ok(ok(fire, { query: "ball" }));
	assert.ok(!ok(fire, { query: "guano" }), "bez szukania w treści");
	assert.ok(ok(fire, { query: "guano", text: true }, { ...ctx, text: "…bat guano…" }));
	assert.ok(ok(det, { useCharacter: true }) && !ok(fire, { useCharacter: true }), "klasa postaci");
	assert.ok(ok(fire, { classes: ["wizard"] }), "klasa bez rozróżniania wielkości liter");
	assert.ok(ok(det, { ritual: "yes", concentration: "yes" }) && !ok(fire, { ritual: "yes" }));
	assert.ok(ok(fire, { material: "yes" }) && !ok(det, { material: "yes" }));
	assert.ok(!ok(fire, { castable: true }) && ok(det, { castable: true }), "poziom powyżej slotów postaci");
	assert.ok(ok(fire, { levels: [3], schools: ["evocation"], sources: ["XPHB"], times: ["action"] }));
	assert.ok(!ok(fire, { onList: "yes" }) && ok(fire, { onList: "no" }));
});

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
