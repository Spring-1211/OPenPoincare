import assert from "node:assert/strict";
import test from "node:test";
import {
  auditBreakdown,
  edgeFocusState,
  nodeFocusState,
  shortestPath,
  topologicalRanks,
} from "../app/graph-model.mjs";

test("auditBreakdown preserves evidence distinctions instead of claiming exact Lean support", () => {
  const result = auditBreakdown([
    { status: "available" },
    { status: "available" },
    { status: "foundations_only" },
    { status: "adaptable" },
    { status: "upstream_needed" },
    { status: "project_local" },
  ]);

  assert.deepEqual(result, {
    exact: 0,
    sourceAvailable: 2,
    foundations: 1,
    partial: 1,
    auditedGap: 1,
    projectLocal: 1,
    unaudited: 0,
  });
});

test("topologicalRanks places prerequisites before every dependent", () => {
  const nodes = ["A", "B", "C", "D"];
  const edges = [
    { from: "A", to: "B" },
    { from: "A", to: "C" },
    { from: "B", to: "D" },
    { from: "C", to: "D" },
  ];

  const ranks = topologicalRanks(nodes, edges);
  assert.equal(ranks.A, 0);
  assert.equal(ranks.B, 1);
  assert.equal(ranks.C, 1);
  assert.equal(ranks.D, 2);
});

test("nodeFocusState separates a selected theorem from its prerequisites and dependents", () => {
  const edges = [
    { from: "A", to: "B" },
    { from: "B", to: "C" },
    { from: "D", to: "C" },
  ];

  assert.equal(nodeFocusState("B", "B", edges), "selected");
  assert.equal(nodeFocusState("A", "B", edges), "prerequisite");
  assert.equal(nodeFocusState("C", "B", edges), "dependent");
  assert.equal(nodeFocusState("D", "B", edges), "unrelated");
});

test("edgeFocusState highlights only direct edges around the selected theorem", () => {
  const selected = "B";
  assert.equal(edgeFocusState({ from: "A", to: "B" }, selected), "incoming");
  assert.equal(edgeFocusState({ from: "B", to: "C" }, selected), "outgoing");
  assert.equal(edgeFocusState({ from: "D", to: "C" }, selected), "unrelated");
});

test("shortestPath follows prerequisite-to-dependent direction", () => {
  const edges = [
    { from: "A", to: "B" },
    { from: "B", to: "C" },
    { from: "A", to: "D" },
    { from: "D", to: "E" },
    { from: "E", to: "C" },
  ];

  assert.deepEqual(shortestPath("A", "C", edges), ["A", "B", "C"]);
  assert.deepEqual(shortestPath("C", "A", edges), []);
});
