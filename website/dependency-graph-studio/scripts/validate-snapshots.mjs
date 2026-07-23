import { readFile } from "node:fs/promises";
import { join } from "node:path";

const root = new URL("../public/snapshots/", import.meta.url).pathname;
const read = (name) => readFile(join(root, name), "utf8").then(JSON.parse);
const [coarse, medium, mapping] = await Promise.all([
  read("coarse_graph.json"),
  read("medium_modules.json"),
  read("fine_statement_module_map.json"),
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function validateDag(nodes, edges, label) {
  const ids = new Set(nodes.map(({ id }) => id));
  const outgoing = new Map([...ids].map((id) => [id, []]));
  const incoming = new Map([...ids].map((id) => [id, 0]));
  for (const edge of edges) {
    const source = edge.from ?? edge.source;
    const target = edge.to ?? edge.target;
    assert(ids.has(source) && ids.has(target), `${label}: edge endpoint is missing`);
    outgoing.get(source).push(target);
    incoming.set(target, incoming.get(target) + 1);
  }
  const queue = [...ids].filter((id) => incoming.get(id) === 0);
  let visited = 0;
  while (queue.length) {
    const current = queue.shift();
    visited += 1;
    for (const target of outgoing.get(current)) {
      incoming.set(target, incoming.get(target) - 1);
      if (incoming.get(target) === 0) queue.push(target);
    }
  }
  assert(visited === ids.size, `${label}: directed cycle detected`);
}

assert(coarse.nodes.length === 17, "coarse graph must retain 17 nodes");
assert(coarse.edges.length === 28, "coarse graph must retain 28 edges");
assert(medium.modules.length === 35, "module graph must retain 35 modules");
assert(medium.edges.length === 91, "module graph must retain 91 edges");
assert(mapping.mappings.length === 683, "statement map must retain 683 statements");
assert(coarse.nodes.some((node) => node.id === "C00"), "C00 is missing");
assert(medium.modules.some((module) => module.id === "M33"), "M33 is missing");
validateDag(coarse.nodes, coarse.edges, "coarse graph");
validateDag(medium.modules, medium.edges, "module graph");
console.log("Snapshot validation passed: 17 coarse nodes, 35 modules, 683 mapped statements; both graphs are DAGs.");
