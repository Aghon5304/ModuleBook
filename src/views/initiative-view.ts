import { Component, ItemView, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { EVENT_ENCOUNTER } from "../encounter";
import { CharacterSuggestModal, ConfirmModal, MonsterModal, MonsterSuggestModal } from "../modals";
import { fmt } from "../rules";
import type { Combatant } from "../types";

export const VIEW_INITIATIVE = "dnd-initiative-tracker";

/** Panel boczny z trackerem inicjatywy. */
export class InitiativeView extends ItemView {
	/** Komponent na jedno narysowanie — zdarzenia DOM sprzątają się przy następnym render(). */
	private ui: Component = new Component();

	constructor(leaf: WorkspaceLeaf, private plugin: CharacterSheetPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_INITIATIVE;
	}

	getDisplayText() {
		return "Initiative";
	}

	getIcon() {
		return "swords";
	}

	private get enc() {
		return this.plugin.encounter;
	}

	async onOpen() {
		this.registerEvent(this.app.workspace.on(EVENT_ENCOUNTER as "quit", () => this.render()));
		// HP postaci zmienione w ich notatkach (np. na karcie) → odśwież tracker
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

	private iconButton(parent: HTMLElement, icon: string, label: string, onClick: () => unknown) {
		const b = parent.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label } });
		setIcon(b, icon);
		this.ui.registerDomEvent(b, "click", onClick);
		return b;
	}

	render() {
		this.removeChild(this.ui);
		this.ui = this.addChild(new Component());
		const el = this.contentEl;
		el.empty();
		el.addClass("cs-view", "cs-init-view");
		const state = this.enc.state;

		// Pasek narzędzi
		const tools = el.createDiv({ cls: "cs-init-tools" });
		const add = tools.createDiv({ cls: "cs-init-group" });
		this.iconButton(add, "user-plus", "Add character", async () => {
			const files = await this.plugin.store.findCharacters();
			if (!files.length) {
				new Notice("There are no notes with a ```character block in the vault.");
				return;
			}
			new CharacterSuggestModal(this.app, files, (f) => this.enc.addCharacter(f)).open();
		});
		this.iconButton(add, "users", "Add party (characters with party: true)", () => this.enc.addParty());
		this.iconButton(add, "skull", "Add monsters", () => new MonsterModal(this.app, (m) => this.enc.addMonsters(m)).open());
		this.iconButton(add, "book-open", "Add monster from compendium", () => {
			const hits = this.plugin.compendium.list("monster");
			if (!hits.length) {
				new Notice("The compendium has no monsters yet — import them in the plugin settings.");
				return;
			}
			new MonsterSuggestModal(this.app, hits, (hit) => {
				const fm = hit.fm;
				const n = (k: string) => (typeof fm[k] === "number" ? (fm[k] as number) : undefined);
				new MonsterModal(this.app, (m) => this.enc.addMonsters(m), {
					name: typeof fm.name === "string" ? fm.name : hit.file.basename,
					initBonus: n("init_bonus") ?? 0,
					hp: typeof fm.hit_dice === "string" ? fm.hit_dice.replace(/\s+/g, "") : String(n("hp") ?? 1),
					ac: n("ac"),
					note: hit.file.path,
				}).open();
			}).open();
		});

		const flow = tools.createDiv({ cls: "cs-init-group" });
		this.iconButton(flow, "dice", "Roll initiative for everyone (new encounter)", () => this.enc.rollInitiative(false));
		this.iconButton(flow, "dice-1", "Roll initiative only for those missing it", () => this.enc.rollInitiative(true));
		this.iconButton(flow, "chevron-left", "Previous turn", () => this.enc.previousTurn());
		this.iconButton(flow, "chevron-right", "Next turn", () => this.enc.nextTurn());
		this.iconButton(flow, "trash-2", "Clear encounter", () => {
			if (!state.combatants.length) return;
			new ConfirmModal(this.app, "Remove everyone from the encounter?", "Clear encounter", () => this.enc.clear()).open();
		});

		el.createDiv({ cls: "cs-init-round", text: `Round ${state.round}` });

		const list = this.enc.sorted();
		if (!list.length) {
			el.createDiv({
				cls: "cs-empty",
				text: "Add characters and monsters, then roll initiative. \"Add to combat\" in a character sheet's menu adds it here too.",
			});
			return;
		}

		const table = el.createDiv({ cls: "cs-init-list" });
		for (const c of list) this.renderCombatant(table, c, c.id === state.activeId);
	}

	private renderCombatant(parent: HTMLElement, c: Combatant, active: boolean) {
		const hp = this.enc.hpOf(c);
		const temp = this.enc.tempOf(c);
		const row = parent.createDiv({ cls: "cs-init-row" });
		if (active) row.addClass("is-active");
		if (hp <= 0 && (c.hpMax ?? 0) > 0) row.addClass("is-down");

		// Inicjatywa (edytowalna)
		const init = row.createEl("input", { cls: "cs-init-value" });
		init.type = "number";
		init.value = c.initiative === null ? "" : String(c.initiative);
		init.placeholder = fmt(c.initBonus);
		init.setAttr("aria-label", "Initiative");
		this.ui.registerDomEvent(init, "change", () => {
			const v = parseInt(init.value, 10);
			this.enc.setInitiative(c.id, Number.isNaN(v) ? null : v);
		});

		// Nazwa i KP
		const info = row.createDiv({ cls: "cs-init-info" });
		const name = info.createDiv({ cls: "cs-init-name", text: c.name });
		const notePath = c.file ?? c.note;
		if (notePath) {
			name.addClass("cs-clickable");
			if (c.file) name.addClass("is-pc");
			this.ui.registerDomEvent(name, "click", () => {
				const f = this.app.vault.getAbstractFileByPath(notePath);
				if (f instanceof TFile) this.app.workspace.getLeaf(false).openFile(f);
			});
		}
		info.createDiv({ cls: "cs-label", text: [c.ac !== undefined ? `AC ${c.ac}` : null, c.file ? "character" : null].filter(Boolean).join(" · ") });

		// HP: wpisz wartość i kliknij − (obrażenia; najpierw schodzą PW tymczasowe) albo + (leczenie)
		const hpEl = row.createDiv({ cls: "cs-init-hp" });
		const hpLine = hpEl.createDiv({ cls: "cs-strong", text: `${hp}/${c.hpMax ?? "?"}` });
		if (temp) hpLine.createSpan({ text: ` +${temp}`, cls: "cs-init-temp", attr: { title: "Temporary HP" } });
		const ctrl = hpEl.createDiv({ cls: "cs-init-hp-ctrl" });
		const minus = ctrl.createEl("button", { text: "−", attr: { "aria-label": "Damage" } });
		const amount = ctrl.createEl("input", { cls: "cs-init-amount" });
		amount.type = "number";
		amount.min = "1";
		amount.placeholder = "1";
		const plus = ctrl.createEl("button", { text: "+", attr: { "aria-label": "Healing" } });
		const value = () => Math.max(1, parseInt(amount.value, 10) || 1);
		this.ui.registerDomEvent(minus, "click", () => this.enc.changeHp(c.id, -value()));
		this.ui.registerDomEvent(plus, "click", () => this.enc.changeHp(c.id, value()));

		this.iconButton(row, "x", "Remove from encounter", () => this.enc.remove(c.id));
	}
}
