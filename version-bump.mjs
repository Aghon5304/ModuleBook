// Uruchamiane przez `npm version …` (skrypt "version" w package.json): nowa wersja z package.json
// trafia do manifest.json i versions.json, zanim npm zrobi commit i tag.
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
