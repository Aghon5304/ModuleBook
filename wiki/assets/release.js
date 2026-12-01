// Karta „Latest release” na stronie głównej: pobiera najnowsze wydanie z API GitHuba
// (w przeglądarce czytelnika). Bez JS albo bez wydań zostaje zwykły link z pliku Markdown.
(function () {
	const API = "https://api.github.com/repos/Aghon5304/ModuleBook/releases/latest";
	const FILES = ["main.js", "manifest.json", "styles.css"];
	// Napisy karty po angielsku i po polsku (język strony z <html lang>)
	const TEXT = {
		en: {
			label: "Latest release",
			notes: "Release notes",
			hint: "Install: put the three files in .obsidian/plugins/dnd-character-sheet/ and enable the plugin. Update: replace the old files and turn the plugin off and on.",
		},
		pl: {
			label: "Najnowsza wersja",
			notes: "Opis wydania",
			hint: "Instalacja: wrzuć trzy pliki do .obsidian/plugins/dnd-character-sheet/ i włącz plugin. Aktualizacja: podmień stare pliki i wyłącz oraz włącz plugin.",
		},
	};
	let cached = null;

	async function latest() {
		if (cached) return cached;
		const saved = sessionStorage.getItem("cs-latest-release");
		if (saved) return (cached = JSON.parse(saved));
		const res = await fetch(API, { headers: { Accept: "application/vnd.github+json" } });
		if (!res.ok) throw new Error(String(res.status));
		const r = await res.json();
		cached = {
			tag: r.tag_name,
			name: r.name || r.tag_name,
			url: r.html_url,
			date: r.published_at,
			assets: (r.assets || []).map((a) => ({ name: a.name, url: a.browser_download_url })),
		};
		sessionStorage.setItem("cs-latest-release", JSON.stringify(cached));
		return cached;
	}

	function el(tag, attrs, text) {
		const e = document.createElement(tag);
		Object.assign(e, attrs || {});
		if (text) e.textContent = text;
		return e;
	}

	async function render() {
		const box = document.querySelector("[data-latest-release]");
		if (!box || box.dataset.loaded) return;
		box.dataset.loaded = "1";
		const t = TEXT[document.documentElement.lang] || TEXT.en;
		try {
			const r = await latest();
			box.replaceChildren();
			const head = el("div", { className: "cs-release-head" });
			head.append(el("span", { className: "cs-release-label" }, t.label), el("strong", {}, r.name));
			if (r.date) head.append(el("span", { className: "cs-release-date" }, new Date(r.date).toLocaleDateString()));
			box.append(head);
			const files = el("div", { className: "cs-release-files" });
			const wanted = r.assets.filter((a) => FILES.includes(a.name));
			for (const a of wanted.length ? wanted : r.assets) {
				files.append(el("a", { href: a.url, className: "md-button md-button--primary" }, "⬇ " + a.name));
			}
			files.append(el("a", { href: r.url, className: "md-button" }, t.notes));
			box.append(files);
			box.append(el("p", { className: "cs-release-hint" }, t.hint));
		} catch (e) {
			// 404 = brak wydań, 403 = limit API — zostaje link z Markdowna
			box.dataset.loaded = "";
		}
	}

	// Material ładuje strony bez przeładowania (navigation.instant) — document$ daje znać o każdej
	if (window.document$) window.document$.subscribe(render);
	else document.addEventListener("DOMContentLoaded", render);
})();
