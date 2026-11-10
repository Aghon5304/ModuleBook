import { App, normalizePath, requestUrl } from "obsidian";
import type { Io, Provider, ProviderId } from "./common";
import { createDnd5eApi } from "./dnd5eapi";
import { createFiveTools } from "./fivetools";
import { createOpen5e } from "./open5e";

const isUrl = (s: string) => /^https?:\/\//i.test(s);

export async function get(url: string) {
	try {
		return await requestUrl({ url, method: "GET", headers: { Accept: "application/json" } });
	} catch (e) {
		const status = (e as { status?: number }).status;
		throw new Error(status ? `HTTP ${status} — ${url}` : `cannot connect to ${new URL(url).host}`);
	}
}

/** Sieć przez requestUrl (działa też na telefonie i omija CORS), pliki lokalne przez vault. */
export function createIo(app: App): Io {
	const adapter = app.vault.adapter;
	return {
		async getJson(url) {
			return (await get(url)).json;
		},
		async readText(pathOrUrl) {
			if (isUrl(pathOrUrl)) return (await get(pathOrUrl)).text;
			const path = normalizePath(pathOrUrl);
			if (!(await adapter.exists(path))) throw new Error(`File "${path}" is not in the vault`);
			return adapter.read(path);
		},
		async expand(input) {
			if (isUrl(input)) return [input];
			const path = normalizePath(input);
			const stat = await adapter.stat(path);
			if (!stat) throw new Error(`"${path}" is not in the vault`);
			if (stat.type === "file") return [path];
			const files: string[] = [];
			const walk = async (dir: string) => {
				const list = await adapter.list(dir);
				files.push(...list.files.filter((f) => f.toLowerCase().endsWith(".json")));
				for (const sub of list.folders) await walk(sub);
			};
			await walk(path);
			if (!files.length) throw new Error(`The folder "${path}" has no .json files`);
			return files.sort();
		},
	};
}

export interface ImageData {
	data: ArrayBuffer;
	contentType?: string;
}

/** Pobiera obraz (binarnie). */
export async function fetchImage(url: string): Promise<ImageData> {
	const res = await requestUrl({ url, method: "GET" });
	return { data: res.arrayBuffer, contentType: res.headers["content-type"] ?? res.headers["Content-Type"] };
}

export function createProviders(io: Io): Record<ProviderId, Provider> {
	return {
		open5e: createOpen5e(io),
		dnd5eapi: createDnd5eApi(io),
		"5etools": createFiveTools(io),
	};
}
