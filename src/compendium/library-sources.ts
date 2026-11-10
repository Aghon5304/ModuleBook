import { App, Platform, normalizePath } from "obsidian";
import { DATA_MARKERS, DataSource } from "./fivetools-library";
import { zipSource } from "./fivetools-zip";
import { get } from "./providers";

/*
 * Źródła danych Biblioteki 5etools. Każde wskazuje folder `data/` i czyta pliki po ścieżkach względnych.
 *  - adres URL (strona 5etools albo jej kopia) — przez requestUrl,
 *  - folder albo plik ZIP w vaulcie,
 *  - na komputerze: folder albo ZIP gdziekolwiek na dysku (nie trzeba kopiować 100+ MB do vaulta),
 *  - ZIP wybrany z okna pliku (w pamięci, na czas sesji — działa też na telefonie).
 */

const isUrl = (s: string) => /^https?:\/\//i.test(s);
const isAbsolute = (s: string) => /^([a-zA-Z]:[\\/]|\/|\\\\)/.test(s);
const isZip = (s: string) => /\.zip$/i.test(s);

/** Dostęp do dysku poza vaultem (tylko aplikacja na komputer). */
function nodeFs(): typeof import("fs") | null {
	if (!Platform.isDesktopApp) return null;
	try {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		return require("fs") as typeof import("fs");
	} catch {
		return null;
	}
}

/** Odczyt plików spod podanego korzenia (vault albo dysk). */
interface Files {
	exists(path: string): Promise<boolean>;
	isFolder(path: string): Promise<boolean>;
	list(folder: string): Promise<string[]>; // podfoldery
	readText(path: string): Promise<string>;
	readBinary(path: string): Promise<ArrayBuffer>;
	join(a: string, b: string): string;
}

function vaultFiles(app: App): Files {
	const a = app.vault.adapter;
	return {
		exists: (p) => a.exists(normalizePath(p)),
		isFolder: async (p) => (await a.stat(normalizePath(p)))?.type === "folder",
		list: async (p) => (await a.list(normalizePath(p))).folders,
		readText: (p) => a.read(normalizePath(p)),
		readBinary: (p) => a.readBinary(normalizePath(p)),
		join: (x, y) => normalizePath(`${x}/${y}`),
	};
}

function diskFiles(fs: typeof import("fs")): Files {
	const sep = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "");
	return {
		exists: async (p) => fs.existsSync(p),
		isFolder: async (p) => fs.existsSync(p) && fs.statSync(p).isDirectory(),
		list: async (p) => fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `${sep(p)}/${d.name}`),
		readText: async (p) => fs.promises.readFile(p, "utf8"),
		readBinary: async (p) => {
			const b = await fs.promises.readFile(p);
			return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
		},
		join: (x, y) => `${sep(x)}/${y}`,
	};
}

/** Folder `data/`: wskazany folder, jego podfolder data/ albo (o jeden poziom głębiej) np. 5etools-v2.x/data. */
async function findDataFolder(files: Files, root: string): Promise<string | undefined> {
	const isData = async (dir: string) => (await Promise.all(DATA_MARKERS.slice(0, 2).map((m) => files.exists(files.join(dir, m))))).every(Boolean);
	for (const dir of [root, files.join(root, "data")]) if (await isData(dir)) return dir;
	for (const sub of await files.list(root)) for (const dir of [sub, files.join(sub, "data")]) if (await isData(dir)) return dir;
	return undefined;
}

function urlSource(base: string): DataSource {
	const root = base.replace(/\/+$/, "") + "/";
	return { label: root, read: async (rel) => (await get(root + rel)).text };
}

/** Otwiera źródło ze ścieżki lub adresu i sprawdza, że są w nim dane 5etools. */
export async function openSource(app: App, kind: "url" | "path", location: string): Promise<DataSource> {
	const loc = location.trim();
	if (!loc) throw new Error("enter an address or a path");

	if (kind === "url") {
		if (!isUrl(loc)) throw new Error("the address must start with http:// or https://");
		// Strona 5etools ma dane w podfolderze data/; kopia może wskazywać od razu na data/
		const base = loc.replace(/\/+$/, "").replace(/\/[^/]+\.html?$/i, "");
		const errors: string[] = [];
		for (const candidate of [`${base}/data`, base]) {
			const src = urlSource(candidate);
			try {
				JSON.parse(await src.read("spells/index.json"));
				return src;
			} catch (e) {
				errors.push((e as Error).message);
			}
		}
		throw new Error(`no 5etools data found at this address (${errors[errors.length - 1]})`);
	}

	const onDisk = isAbsolute(loc);
	const fs = onDisk ? nodeFs() : null;
	if (onDisk && !fs) throw new Error("paths outside the vault only work in the desktop app — on mobile, pick a file in the vault");
	const files = fs ? diskFiles(fs) : vaultFiles(app);
	if (!(await files.exists(loc))) throw new Error(`"${loc}" does not exist${onDisk ? "" : " in the vault"}`);

	if (isZip(loc)) return zipSource(await files.readBinary(loc), loc.split(/[\\/]/).pop() ?? loc);
	if (!(await files.isFolder(loc))) throw new Error("pick a folder or a .zip file");
	const dir = await findDataFolder(files, loc);
	if (!dir) throw new Error("this folder has no 5etools data (looked for spells/index.json and bestiary/index.json)");
	return { label: dir, read: (rel) => files.readText(files.join(dir, rel)) };
}

/** Ścieżka pliku wybranego w oknie systemowym (tylko komputer; nowsze Electrony wymagają webUtils). */
export function pickedFilePath(file: File): string | undefined {
	const legacy = (file as File & { path?: string }).path;
	if (legacy) return legacy;
	try {
		// eslint-disable-next-line @typescript-eslint/no-var-requires
		const electron = Platform.isDesktopApp ? (require("electron") as { webUtils?: { getPathForFile(f: File): string } }) : undefined;
		return electron?.webUtils?.getPathForFile(file) || undefined;
	} catch {
		return undefined;
	}
}
