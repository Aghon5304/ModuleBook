import { App, FuzzySuggestModal, Modal, Notice, Setting, TFile } from "obsidian";
import type { TextComponent } from "obsidian";
import type { CompendiumHit } from "./compendium/index";
import type { MonsterInput } from "./encounter";
import { fmt } from "./rules";
import type { ShortRestInput } from "./types";

/** Wybór notatki z kartą postaci. */
export class CharacterSuggestModal extends FuzzySuggestModal<TFile> {
	constructor(app: App, private files: TFile[], private onChoose: (file: TFile) => void) {
		super(app);
		this.setPlaceholder("Wybierz postać…");
	}

	getItems(): TFile[] {
		return this.files;
	}

	getItemText(file: TFile): string {
		return file.basename;
	}

	onChooseItem(file: TFile): void {
		this.onChoose(file);
	}
}

/** Wybór potwora z kompendium. */
export class MonsterSuggestModal extends FuzzySuggestModal<CompendiumHit> {
	constructor(app: App, private hits: CompendiumHit[], private onChoose: (hit: CompendiumHit) => void) {
		super(app);
		this.setPlaceholder("Wybierz potwora z kompendium…");
	}

	getItems(): CompendiumHit[] {
		return this.hits;
	}

	getItemText(hit: CompendiumHit): string {
		const cr = hit.fm.cr !== undefined ? ` — CR ${hit.fm.cr}` : "";
		return `${hit.file.basename}${cr}`;
	}

	onChooseItem(hit: CompendiumHit): void {
		this.onChoose(hit);
	}
}

/** Formularz dodawania potworów do walki. */
export class MonsterModal extends Modal {
	private input: MonsterInput;

	constructor(app: App, private onSubmit: (m: MonsterInput) => void, initial?: Partial<MonsterInput>) {
		super(app);
		this.input = { name: "", count: 1, initBonus: 0, hp: "7", ac: undefined, ...initial };
	}

	onOpen() {
		const { contentEl } = this;
		this.setTitle("Dodaj potwory");
		const num = (v: string, fallback: number) => {
			const n = parseInt(v, 10);
			return Number.isNaN(n) ? fallback : n;
		};

		new Setting(contentEl).setName("Nazwa").addText((t) =>
			t.setPlaceholder("Goblin").setValue(this.input.name).onChange((v) => (this.input.name = v.trim()))
		);
		new Setting(contentEl).setName("Liczba").addText((t) => {
			t.inputEl.type = "number";
			t.setValue("1").onChange((v) => (this.input.count = num(v, 1)));
		});
		new Setting(contentEl)
			.setName("Premia do inicjatywy")
			.addText((t) => {
				t.inputEl.type = "number";
				t.setValue(String(this.input.initBonus)).onChange((v) => (this.input.initBonus = num(v, 0)));
			});
		new Setting(contentEl)
			.setName("HP")
			.setDesc("Liczba albo formuła, np. 2d6 — każdy potwór dostaje osobny rzut.")
			.addText((t) => t.setValue(this.input.hp).onChange((v) => (this.input.hp = v.trim())));
		new Setting(contentEl).setName("KP").addText((t) => {
			t.inputEl.type = "number";
			t.setValue(this.input.ac !== undefined ? String(this.input.ac) : "").onChange((v) => (this.input.ac = v ? num(v, 10) : undefined));
		});
		new Setting(contentEl).addButton((b) =>
			b
				.setButtonText("Dodaj")
				.setCta()
				.onClick(() => {
					if (!this.input.name) {
						new Notice("Podaj nazwę potwora.");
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
}

export interface ShortRestInfo {
	name: string;
	hitDiceLeft: number;
	hitDiceTotal: number;
	die?: number; // rodzaj kości wytrzymałości (8 dla k8)
	conMod: number;
	rolls: boolean; // włączone rzuty kośćmi — wtedy jest przycisk „Rzuć za mnie”
}

/**
 * Krótki odpoczynek „na papierze”: gracz mówi, ile kości wytrzymałości wydaje, rzuca przy stole
 * i wpisuje, ile PW odzyskał. Plugin odhacza kości, dodaje PW i odnawia zdolności z `recharge: short`.
 */
export class ShortRestModal extends Modal {
	private input: ShortRestInput = { hitDice: 0, healed: 0 };

	constructor(app: App, private info: ShortRestInfo, private onSubmit: (r: ShortRestInput) => void) {
		super(app);
	}

	onOpen() {
		const { contentEl } = this;
		const { info } = this;
		this.setTitle(`Krótki odpoczynek — ${info.name}`);
		contentEl.createDiv({
			cls: "cs-settings-info",
			text: info.die
				? `Za każdą wydaną kość rzuć k${info.die} ${fmt(info.conMod)} (KON) i wpisz sumę jako odzyskane PW.`
				: "Wpisz, ile kości wytrzymałości wydajesz i ile PW postać odzyskała.",
		});

		const toInt = (v: string) => {
			const n = parseInt(v, 10);
			return Number.isNaN(n) ? 0 : n;
		};
		let healedText: TextComponent | null = null;

		new Setting(contentEl)
			.setName("Wydane kości wytrzymałości")
			.setDesc(`Zostało ${info.hitDiceLeft} z ${info.hitDiceTotal}.`)
			.addText((t) => {
				t.inputEl.type = "number";
				t.inputEl.min = "0";
				t.inputEl.max = String(info.hitDiceLeft);
				t.setPlaceholder("0").onChange((v) => (this.input.hitDice = Math.max(0, Math.min(info.hitDiceLeft, toInt(v)))));
			});

		const healed = new Setting(contentEl)
			.setName("Odzyskane PW")
			.setDesc("Nie więcej niż do maksimum. Puste pole — bez leczenia.")
			.addText((t) => {
				healedText = t;
				t.inputEl.type = "number";
				t.inputEl.min = "0";
				t.setPlaceholder("0").onChange((v) => (this.input.healed = Math.max(0, toInt(v))));
			});
		if (info.rolls && info.die) {
			const die = info.die;
			healed.addExtraButton((b) =>
				b
					.setIcon("dice")
					.setTooltip("Rzuć za mnie wydane kości")
					.onClick(() => {
						if (!this.input.hitDice) return void new Notice("Najpierw wpisz, ile kości wydajesz.");
						const rolls = Array.from({ length: this.input.hitDice }, () => 1 + Math.floor(Math.random() * die));
						const total = rolls.reduce((s, r) => s + Math.max(0, r + info.conMod), 0);
						this.input.healed = total;
						healedText?.setValue(String(total));
						new Notice(`Kości wytrzymałości: [${rolls.join(", ")}] ${fmt(info.conMod)} za kość = ${total} PW`);
					})
			);
		}

		contentEl.createDiv({
			cls: "cs-settings-info",
			text: "Odnowią się: zdolności i atuty z recharge: short, własne liczniki z recharge: short oraz sloty z spellcasting.recharge: short.",
		});

		new Setting(contentEl).addButton((b) =>
			b
				.setButtonText("Odpocznij")
				.setCta()
				.onClick(() => {
					this.onSubmit(this.input);
					this.close();
				})
		);
	}

	onClose() {
		this.contentEl.empty();
	}
}
