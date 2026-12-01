// Uruchamiane przez `npm version …` (skrypt "version" w package.json): nowa wersja z package.json
// trafia do manifest.json, versions.json i stopki wiki/README.md, zanim npm zrobi commit i tag.
import { readFileSync, writeFileSync } from "node:fs";

const version = process.env.npm_package_version;
if (!version) throw new Error("Run through `npm version <patch|minor|major>`.");

const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
manifest.version = version;
writeFileSync("manifest.json", JSON.stringify(manifest, null, "\t") + "\n");

// Obsidian: która minimalna wersja aplikacji jest potrzebna dla danej wersji pluginu
const versions = JSON.parse(readFileSync("versions.json", "utf8"));
versions[version] = manifest.minAppVersion;
writeFileSync("versions.json", JSON.stringify(versions, null, "\t") + "\n");

const home = "wiki/README.md";
const text = readFileSync(home, "utf8");
const updated = text.replace(/describes version [0-9][0-9A-Za-z.-]*/, `describes version ${version}`);
if (updated === text) console.warn(`${home}: version footer not found — update it by hand.`);
writeFileSync(home, updated);
