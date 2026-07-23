# Morgan–Tian Poincaré Dependency Graph Studio

An interactive blueprint for reading and formalizing the proof of the
Poincaré conjecture through the architecture of Morgan–Tian's book.

The interface is organized by mathematical dependency rather than chapter
order. It exposes:

- a 17-node proof-spine overview;
- a 35-module medium-grain directed acyclic graph;
- 683 mapped fine-grain statements;
- direct prerequisites, direct dependents, and shortest routes to the main
  theorem;
- conservative Mathlib evidence states that distinguish exact support,
  reusable foundations, partial support, audited gaps, and project-local work;
- a readable mobile focus view instead of a compressed full graph.

The original research materials are never modified. This project consumes a
small, committed, validated snapshot of that work.

## Run locally

Prerequisite: Node.js `>=22.13.0`.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

If port 3000 is already occupied:

```bash
npm run dev -- --port 3001
```

## Verify

```bash
npm run lint
npm run data:validate
npm test
```

`npm test` performs a production build and runs the graph-model and rendered
HTML tests. `npm run data:validate` checks inventory counts, edge endpoints,
and acyclicity.

## Data provenance

The application reads only from `public/snapshots/`. These files are sufficient
to build and run the site.

Maintainers who have access to the established research dataset can refresh the
snapshot without writing to the source repository:

```bash
POINCARE_RESEARCH_ROOT=/absolute/path/to/formalization/poincare \
  npm run data:import
npm run data:validate
```

The import script copies a narrow allowlist of architecture and Mathlib audit
files. It does not record the maintainer's local path.

## Project structure

- `app/` — React interface, graph rendering, layout, and interaction
- `app/graph-model.mjs` — dependency algorithms used by both UI and tests
- `public/snapshots/` — committed read-only data snapshot
- `scripts/` — snapshot import and structural validation
- `tests/` — model and rendered-output regression tests
- `DEPENDENCY_GRAPH_SPEC.md` — graph semantics and visual design contract
- `design-qa.md` — visual and interaction QA record

## Semantics

Every edge points from a prerequisite to a dependent result. Mathlib support
is an evidence assessment, not a claim that the corresponding Morgan–Tian
theorem has already been compiled in Lean. Lane color identifies mathematical
domain; card status, dot, label, and segmented strip encode formalization
support independently.
