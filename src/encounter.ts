import { Notice, TFile } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { applyHpChange, initiativeBonus, maxHp, rollFormula, sortCombatants } from "./rules";
import type { Combatant, Encounter } from "./types";

export const EVENT_ENCOUNTER = "dnd-cs:encounter";

const newId = () => Math.random().toString(36).slice(2, 10);

export interface MonsterInput {
	name: string;
	count: number;
	initBonus: number;
	hp: string; // liczba albo formuła, np. "2d6"
	ac?: number;
	note?: string; // notatka potwora w kompendium
}

/** Logika trackera inicjatywy. Stan walki zapisuje się w ustawieniach pluginu. */
export class EncounterController {
	constructor(private plugin: CharacterSheetPlugin) {}

	get state(): Encounter {
		return this.plugin.settings.encounter;
	}

	sorted(): Combatant[] {
		return sortCombatants(this.state.combatants);
	}

	private async commit() {
		await this.plugin.saveSettings();
		this.plugin.app.workspace.trigger(EVENT_ENCOUNTER);
	}

	async addCharacter(file: TFile, quiet = false): Promise<boolean> {
		if (this.state.combatants.some((c) => c.file === file.path)) {
			if (!quiet) new Notice(`${file.basename} is already in the encounter.`);
			return false;
		}
		let loaded;
		try {
			loaded = await this.plugin.store.load(file);
		} catch (e) {
			new Notice(`Error in the sheet ${file.basename}: ${(e as Error).message}`);
			return false;
		}
		if (!loaded) {
			new Notice(`${file.basename} has no character sheet.`);
			return false;
		}
		const { data, state } = loaded;
		this.state.combatants.push({
			id: newId(),
			name: data.name ?? file.basename,
			initiative: null,
			initBonus: initiativeBonus(data),
			ac: data.ac,
			hp: data.hp,
			hpMax: maxHp(data, state),
			file: file.path,
		});
		await this.commit();
		if (!quiet) new Notice(`Added to the encounter: ${data.name ?? file.basename}`);
		return true;
	}

	async addParty() {
		const files = await this.plugin.store.findCharacters();
		let added = 0;
		for (const f of files) {
			const loaded = await this.plugin.store.load(f).catch(() => null);
			if (loaded?.data.party && (await this.addCharacter(f, true))) added++;
		}
		new Notice(added ? `Party members added: ${added}` : "No new characters with `party: true`.");
	}

	async addMonsters(m: MonsterInput) {
		const count = Math.max(1, Math.min(30, m.count));
		for (let i = 1; i <= count; i++) {
			const hp = rollFormula(m.hp)?.total ?? 0;
			this.state.combatants.push({
				id: newId(),
				name: count > 1 ? `${m.name} ${i}` : m.name,
				initiative: null,
				initBonus: m.initBonus,
				ac: m.ac,
				hp,
				hpMax: hp,
				note: m.note,
			});
		}
		await this.commit();
	}

	/** Rzuca inicjatywę: wszystkim albo tylko tym, którzy jej jeszcze nie mają. */
	async rollInitiative(onlyMissing: boolean) {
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

	async setInitiative(id: string, value: number | null) {
		const c = this.state.combatants.find((x) => x.id === id);
		if (!c) return;
		c.initiative = value;
		await this.commit();
	}

	async nextTurn() {
		const list = this.sorted();
		if (!list.length) return;
		const idx = list.findIndex((c) => c.id === this.state.activeId);
		if (idx === -1) {
			this.state.activeId = list[0].id;
		} else if (idx === list.length - 1) {
			this.state.activeId = list[0].id;
			this.state.round++;
		} else {
			this.state.activeId = list[idx + 1].id;
		}
		await this.commit();
		const active = list.find((c) => c.id === this.state.activeId);
		if (active) new Notice(`Round ${this.state.round}: ${active.name}'s turn`);
	}

	async previousTurn() {
		const list = this.sorted();
		if (!list.length) return;
		const idx = list.findIndex((c) => c.id === this.state.activeId);
		if (idx <= 0) {
			if (this.state.round > 1) this.state.round--;
			this.state.activeId = list[list.length - 1].id;
		} else {
			this.state.activeId = list[idx - 1].id;
		}
		await this.commit();
	}

	async remove(id: string) {
		if (this.state.activeId === id) {
			const list = this.sorted();
			const idx = list.findIndex((c) => c.id === id);
			const next = list[idx + 1] ?? list[0];
			this.state.activeId = next && next.id !== id ? next.id : null;
		}
		this.state.combatants = this.state.combatants.filter((c) => c.id !== id);
		await this.commit();
	}

	async clear() {
		this.plugin.settings.encounter = { round: 1, activeId: null, combatants: [] };
		await this.commit();
	}

	private characterFile(c: Combatant): TFile | null {
		if (!c.file) return null;
		const file = this.plugin.app.vault.getAbstractFileByPath(c.file);
		return file instanceof TFile ? file : null;
	}

	/** Aktualne HP: postać — z jej notatki (przycięte do maksimum), potwór — z trackera. */
	hpOf(c: Combatant): number {
		const file = this.characterFile(c);
		if (!file) return c.hp ?? 0;
		const hp = this.plugin.store.getState(file).hp ?? c.hp ?? c.hpMax ?? 0;
		return c.hpMax ? Math.min(hp, c.hpMax) : hp;
	}

	/** PW tymczasowe postaci (potwory ich nie mają). */
	tempOf(c: Combatant): number {
		const file = this.characterFile(c);
		return file ? this.plugin.store.getState(file).temp_hp ?? 0 : 0;
	}

	/** Zmiana HP o `delta` (ujemne = obrażenia). Postaciom zapisuje do ich notatki, najpierw zbijając PW tymczasowe. */
	async changeHp(id: string, delta: number) {
		const c = this.state.combatants.find((x) => x.id === id);
		if (!c) return;
		const max = c.hpMax ?? Infinity;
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
	async syncCharacter(file: TFile) {
		const c = this.state.combatants.find((x) => x.file === file.path);
		if (!c) return;
		const loaded = await this.plugin.store.load(file).catch(() => null);
		if (loaded) {
			c.name = loaded.data.name ?? file.basename;
			c.ac = loaded.data.ac;
			c.hp = loaded.data.hp;
			c.hpMax = maxHp(loaded.data, loaded.state);
			c.initBonus = initiativeBonus(loaded.data);
		}
		await this.commit();
	}

	async renameFile(oldPath: string, newPath: string) {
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
}
