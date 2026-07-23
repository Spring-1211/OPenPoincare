import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

// The established research repository is deliberately treated as read-only.
// Ordinary users do not need it: a validated snapshot is committed in public/snapshots.
const sourceRoot = process.env.POINCARE_RESEARCH_ROOT;
if (!sourceRoot) {
  throw new Error(
    "Set POINCARE_RESEARCH_ROOT to the existing formalization/poincare data directory before importing.",
  );
}
const destination = new URL("../public/snapshots/", import.meta.url).pathname;

const assets = [
  ["architecture/coarse_graph.json", "coarse_graph.json"],
  ["architecture/medium_modules.json", "medium_modules.json"],
  ["architecture/fine_statement_module_map.json", "fine_statement_module_map.json"],
  ["architecture/fine/M01.json", "fine/M01.json"],
  ["architecture/fine/M02.json", "fine/M02.json"],
  ["mathlib/M01.json", "mathlib/M01.json"],
  ["mathlib/M02.json", "mathlib/M02.json"],
];

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });

for (const [from, to] of assets) {
  const target = join(destination, to);
  await mkdir(dirname(target), { recursive: true });
  await cp(join(sourceRoot, from), target);
}

const manifest = {
  importedAt: new Date().toISOString(),
  sourceRoot: "Configured by POINCARE_RESEARCH_ROOT (not recorded)",
  policy: "Read-only import from the established Morgan–Tian research dataset.",
  assets: assets.map(([from, to]) => ({ from, to })),
};
await writeFile(join(destination, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);

const medium = JSON.parse(await readFile(join(destination, "medium_modules.json"), "utf8"));
console.log(`Imported ${assets.length} data files: ${medium.modules.length} modules, ${medium.edges.length} dependency edges.`);
