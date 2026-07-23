const emptyBreakdown = () => ({
  exact: 0,
  sourceAvailable: 0,
  foundations: 0,
  partial: 0,
  auditedGap: 0,
  projectLocal: 0,
  unaudited: 0,
});

const auditStatusMap = {
  exact_verified: "exact",
  available: "sourceAvailable",
  foundations_only: "foundations",
  adaptable: "partial",
  partial: "partial",
  upstream_needed: "auditedGap",
  missing: "auditedGap",
  absent: "auditedGap",
  project_local: "projectLocal",
};

export function auditBreakdown(findings = []) {
  const result = emptyBreakdown();
  for (const finding of findings) {
    const key = auditStatusMap[finding.status] ?? "unaudited";
    result[key] += 1;
  }
  return result;
}

export function nodeFocusState(id, selected, edges) {
  if (!selected) return "normal";
  if (id === selected) return "selected";
  if (edges.some((edge) => edge.from === id && edge.to === selected)) return "prerequisite";
  if (edges.some((edge) => edge.from === selected && edge.to === id)) return "dependent";
  return "unrelated";
}

export function edgeFocusState(edge, selected) {
  if (!selected) return "normal";
  if (edge.to === selected) return "incoming";
  if (edge.from === selected) return "outgoing";
  return "unrelated";
}

export function shortestPath(start, target, edges) {
  if (start === target) return [start];
  const outgoing = new Map();
  for (const edge of edges) {
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, []);
    outgoing.get(edge.from).push(edge.to);
  }
  const queue = [[start]];
  const visited = new Set([start]);
  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    for (const next of outgoing.get(current) ?? []) {
      const candidate = [...path, next];
      if (next === target) return candidate;
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(candidate);
      }
    }
  }
  return [];
}

export function topologicalRanks(nodeIds, edges) {
  const ranks = Object.fromEntries(nodeIds.map((id) => [id, 0]));
  const incoming = Object.fromEntries(nodeIds.map((id) => [id, 0]));
  const outgoing = new Map(nodeIds.map((id) => [id, []]));
  for (const edge of edges) {
    incoming[edge.to] += 1;
    outgoing.get(edge.from)?.push(edge.to);
  }
  const queue = nodeIds.filter((id) => incoming[id] === 0);
  while (queue.length) {
    const current = queue.shift();
    for (const next of outgoing.get(current) ?? []) {
      ranks[next] = Math.max(ranks[next], ranks[current] + 1);
      incoming[next] -= 1;
      if (incoming[next] === 0) queue.push(next);
    }
  }
  return ranks;
}
