import { App, FuzzySuggestModal, Modal, Notice, Setting, TFile } from "obsidian";
import type { TextComponent } from "obsidian";
import type { CompendiumHit } from "./compendium/index";
import type { MonsterInput } from "./encounter";
import { fmt } from "./rules";
import type { ShortRestInput } from "./types";

/** Pytanie tak/nie w oknie Obsidiana (zamiast systemowego confirm()). */
export class ConfirmModal extends Modal {
	constructor(app: App, private question: string, private confirmText: string, private onConfirm: () => unknown) {
		super(app);
	}

	onOpen() {
		this.setTitle(this.question);
		new Setting(this.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText(this.confirmText)
					.setWarning()
					.onClick(() => {
						this.close();
						void this.onConfirm();
					})
			);
	}

	onClose() {
		this.contentEl.empty();
	}
}

/** Wybór notatki z kartą postaci. */
export class CharacterSuggestModal extends FuzzySuggestModal<TFile> {
	constructor(app: App, private files: TFile[], private onChoose: (file: TFile) => void) {
		super(app);
		this.setPlaceholder("Choose a character…");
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

/** Wybór zestawu sekcji (nazwa → lista sekcji) do wstawienia w bloku `cs`. */
export class PresetSuggestModal extends FuzzySuggestModal<string> {
	constructor(app: App, private presets: Record<string, string[]>, private onChoose: (name: string) => void) {
		super(app);
		this.setPlaceholder("Choose a section preset…");
	}

	getItems(): string[] {
		return Object.keys(this.presets);
	}

	getItemText(name: string): string {
		const list = this.presets[name] ?? [];
		return list.length ? `${name} — ${list.join(", ")}` : name;
	}

	onChooseItem(name: string): void {
		this.onChoose(name);
	}
}

/** Wybór potwora z kompendium. */
export class MonsterSuggestModal extends FuzzySuggestModal<CompendiumHit> {
	constructor(app: App, private hits: CompendiumHit[], private onChoose: (hit: CompendiumHit) => void) {
		super(app);
		this.setPlaceholder("Choose a monster from the compendium…");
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
		this.setTitle("Add monsters");
		const num = (v: string, fallback: number) => {
			const n = parseInt(v, 10);
			return Number.isNaN(n) ? fallback : n;
		};

		new Setting(contentEl).setName("Name").addText((t) =>
			t.setPlaceholder("Goblin").setValue(this.input.name).onChange((v) => (this.input.name = v.trim()))
		);
		new Setting(contentEl).setName("Count").addText((t) => {
			t.inputEl.type = "number";
			t.setValue("1").onChange((v) => (this.input.count = num(v, 1)));
		});
		new Setting(contentEl)
			.setName("Initiative bonus")
			.addText((t) => {
				t.inputEl.type = "number";
				t.setValue(String(this.input.initBonus)).onChange((v) => (this.input.initBonus = num(v, 0)));
			});
		new Setting(contentEl)
			.setName("HP")
			.setDesc("A number or a formula, e.g. 2d6 — each monster gets its own roll.")
			.addText((t) => t.setValue(this.input.hp).onChange((v) => (this.input.hp = v.trim())));
		new Setting(contentEl).setName("AC").addText((t) => {
			t.inputEl.type = "number";
			t.setValue(this.input.ac !== undefined ? String(this.input.ac) : "").onChange((v) => (this.input.ac = v ? num(v, 10) : undefined));
		});
		new Setting(contentEl).addButton((b) =>
			b
				.setButtonText("Add")
				.setCta()
				.onClick(() => {
					if (!this.input.name) {
						new Notice("Enter the monster name.");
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
		this.setTitle(`Short rest — ${info.name}`);
		contentEl.createDiv({
			cls: "cs-settings-info",
			text: info.die
				? `For each die you spend, roll d${info.die} ${fmt(info.conMod)} (CON) and enter the total as HP regained.`
				: "Enter how many Hit Dice you spend and how many HP the character regained.",
		});

		const toInt = (v: string) => {
			const n = parseInt(v, 10);
			return Number.isNaN(n) ? 0 : n;
		};
		let healedText: TextComponent | null = null;

		new Setting(contentEl)
			.setName("Hit Dice spent")
			.setDesc(`${info.hitDiceLeft} of ${info.hitDiceTotal} left.`)
			.addText((t) => {
				t.inputEl.type = "number";
				t.inputEl.min = "0";
				t.inputEl.max = String(info.hitDiceLeft);
				t.setPlaceholder("0").onChange((v) => (this.input.hitDice = Math.max(0, Math.min(info.hitDiceLeft, toInt(v)))));
			});

		const healed = new Setting(contentEl)
			.setName("HP regained")
			.setDesc("Capped at your maximum. Leave empty for no healing.")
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
					.setTooltip("Roll the spent dice for me")
					.onClick(() => {
						if (!this.input.hitDice) return void new Notice("First enter how many dice you spend.");
						const rolls = Array.from({ length: this.input.hitDice }, () => 1 + Math.floor(Math.random() * die));
						const total = rolls.reduce((s, r) => s + Math.max(0, r + info.conMod), 0);
						this.input.healed = total;
						healedText?.setValue(String(total));
						new Notice(`Hit Dice: [${rolls.join(", ")}] ${fmt(info.conMod)} per die = ${total} HP`);
					})
			);
		}

		contentEl.createDiv({
			cls: "cs-settings-info",
			text: "Recharges: features and feats with recharge: short, custom counters with recharge: short, and spell slots with spellcasting.recharge: short.",
		});

		new Setting(contentEl).addButton((b) =>
			b
				.setButtonText("Rest")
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

/** „Nowa postać”: imię, klasa i poziom — reszta pustej karty dobiera się sama (kość wytrzymałości, sloty). */
export class NewCharacterModal extends Modal {
	private input = { name: "", className: "", level: 1 };

	constructor(app: App, private onSubmit: (input: { name: string; className: string; level: number }) => void) {
		super(app);
	}

	onOpen() {
		this.setTitle("New character");
		const el = this.contentEl;
		const submit = () => {
			if (!this.input.name.trim()) return void new Notice("Enter the character name.");
			this.close();
			this.onSubmit({ ...this.input, name: this.input.name.trim() });
		};
		new Setting(el).setName("Name").setDesc("The note will be named after it.").addText((t) => {
			t.setPlaceholder("e.g. Mira of the Vale").onChange((v) => (this.input.name = v));
			t.inputEl.addEventListener("keydown", (e) => e.key === "Enter" && submit());
			window.setTimeout(() => t.inputEl.focus(), 0);
		});
		new Setting(el)
			.setName("Class")
			.setDesc("e.g. Cleric, Wizard. Used to pick the Hit Die, spellcasting ability and spell slots.")
			.addText((t) => t.setPlaceholder("e.g. Cleric").onChange((v) => (this.input.className = v)));
		new Setting(el).setName("Level").addText((t) => {
			t.inputEl.type = "number";
			t.inputEl.min = "1";
			t.inputEl.max = "20";
			t.setValue("1").onChange((v) => (this.input.level = Math.max(1, Math.min(20, parseInt(v, 10) || 1))));
		});
		new Setting(el).addButton((b) => b.setButtonText("Create").setCta().onClick(submit));
	}

	onClose() {
		this.contentEl.empty();
	}
}
