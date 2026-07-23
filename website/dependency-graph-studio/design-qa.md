# Dependency Graph Studio — Design QA

- source visual truth: user-supplied reference image (retained outside this repository)
- implementation screenshot: `qa-module-desktop-final.png`
- focused interaction screenshot: `qa-module-selected.png`
- mobile screenshot: `qa-mobile-focus-after.png`
- combined comparison: `qa-reference-comparison.jpg`
- comparison state: medium-grain module map, complete graph; M12 selected for focused interaction evidence

## Normalization

- Source pixels: 2342 × 1068, density metadata 144 dpi.
- Browser CSS viewport override: 2048 × 934.
- Browser capture pixels: 1678 × 934, capture-backend constrained width.
- Comparison normalization: both artifacts placed into 1678 × 934 contain frames, then composited side by side at 3356 × 934. No crop was used.

## Full-view comparison evidence

The implementation preserves the reference's essential visual grammar: stable vertical mathematical lanes, fixed-size theorem/work-package cards, left-to-right arrows, compact card metadata, neutral canvas, and status-driven card color. It intentionally extends the reference with six Morgan–Tian lanes, an evidence legend, status strips, a persistent focus toolbar, and a details panel.

## Focused-region evidence

The M12 selected-state capture verifies the high-value interaction that is absent from the static reference: unrelated modules are faded, four direct prerequisites use blue emphasis, the single direct dependent uses copper emphasis, and the side panel exposes reasons plus the shortest path to M33. The focused region was necessary because these connection semantics cannot be judged from the complete graph alone.

## Required fidelity surfaces

- Fonts and typography: restrained serif display headings plus compact sans-serif card text preserve the scholarly tone. Node IDs use a monospaced face. Card titles remain readable at the final default zoom; secondary English and book anchors are subordinate.
- Spacing and layout rhythm: six equal-width lanes, consistent 132 px vertical card cadence, 8 px card radius, and restrained elevation match the reference's orderly grid. The graph now starts higher on the page and uses a larger default zoom.
- Colors and tokens: lane identity is expressed through headers and pale lane surfaces. Card borders, dots, labels, and segmented strips encode Mathlib evidence. Selection uses an outer ring so it does not overwrite status color. Incoming and outgoing relations have independent blue/copper colors.
- Image quality and assets: the graph is native interactive UI; no photographic or illustrative assets are present in the reference or implementation. The supplied reference image is retained only as QA evidence and is not rasterized into the product.
- Copy and content: labels use the real Morgan–Tian module inventory, real chapter anchors, verified node/edge counts, and conservative Mathlib evidence language. “Source audited” is not promoted to “Lean compiled.”

## Comparison history

### Iteration 1

- [P1] Cards were too small at desktop default zoom, weakening the reference's scanability.
  - Fix: increased overview zoom from 0.62 to 0.78 and module zoom from 0.68 to 0.86.
  - Post-fix evidence: `qa-module-desktop-final.png`.
- [P2] Mobile used a full-graph presentation that pushed the meaningful interaction below an unreadably dense canvas.
  - Fix: mobile now replaces the canvas with a node selector, current-node summary, and direct prerequisite/dependent lists; hero and metrics were compacted.
  - Post-fix evidence: `qa-mobile-focus-after.png`.
- [P2] The legend omitted the distinct “foundations only” evidence class used in source audits.
  - Fix: added “基础可用” as an explicit seventh legend state.
  - Post-fix evidence: `qa-module-desktop-final.png`.

### Final pass

- No remaining P0/P1/P2 visual or interaction findings.
- P3 follow-up: the introductory title and metric strip intentionally add project context and place the graph lower than the reference; this can later become a collapsible compact header if mathematician testing favors an even more graph-first entry.
- Browser interaction checks: switched between overview/module views; selected M12; verified 4 incoming and 1 outgoing relations; activated the path-to-main-theorem mode; verified the mobile selector and relation lists.
- Browser console: no error-level messages. One development-only React Flow hot-reload warning was observed during HMR; it did not reproduce as a runtime error.

## Implementation checklist

- [x] Mathlib status is independent from mathematical lane.
- [x] Status meaning is redundant: color, dot, text, and segmented strip.
- [x] Direct prerequisites and dependents are visually distinct.
- [x] Unrelated nodes fade during focus.
- [x] Shortest route to the module-level main target is exposed.
- [x] Mobile uses a readable focus view instead of shrinking the full DAG.
- [x] Reference and implementation were compared in one combined artifact.

final result: passed
