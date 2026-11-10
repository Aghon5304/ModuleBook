import { strFromU8, unzipSync } from "fflate";
import { DataSource, findDataPrefix } from "./fivetools-library";

/*
 * ZIP z danymi 5etools (wydanie źródeł 5etools, ZIP Plutonium…) trzymany w pamięci.
 * Pliki rozpakowujemy pojedynczo, dopiero gdy są potrzebne — cały ZIP nie jest rozpakowywany.
 * Ten moduł NIE importuje „obsidian”.
 */
export function zipSource(data: ArrayBuffer | Uint8Array, label: string): DataSource {
	const buf = data instanceof Uint8Array ? data : new Uint8Array(data);
	const names: string[] = [];
	unzipSync(buf, {
		filter: (f) => {
			names.push(f.name);
			return false; // tylko lista — bez rozpakowywania
		},
	});
	const prefix = findDataPrefix(names);
	if (prefix === undefined) throw new Error("this ZIP file has no 5etools data/ folder");
	return {
		label,
		async read(rel) {
			const name = prefix + rel;
			const out = unzipSync(buf, { filter: (f) => f.name === name });
			if (!out[name]) throw new Error(`file ${rel} is not in the ZIP`);
			return strFromU8(out[name]);
		},
	};
}
