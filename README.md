# ◈ DSA Visualizer Pro

An interactive, **zero-dependency** web app for watching classic data-structure
& algorithm ideas think — step by step, forwards *and* backwards, with live
counters and pseudocode highlighting synced to every step.

![Stack](https://img.shields.io/badge/stack-vanilla_HTML%2FCSS%2FJS-orange)
![Dependencies](https://img.shields.io/badge/dependencies-none-brightgreen)
![Tests](https://img.shields.io/badge/tests-Node_logic_tests-blue)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

## ✨ Features

| Mode | What's inside |
|---|---|
| **Sorting** | Bubble, Insertion, Merge, Quick — animated bars (comparing / swapping / pivot / in-place colours), array size slider, custom array input |
| **Pathfinding** | BFS, Dijkstra, A\* on a drawable 16×28 grid — paint walls, weight-5 cells, move start/end, random maze, visited sweep + shortest-path trace |
| **Graph** | BFS / DFS on a random (guaranteed-connected) graph — click to set start, add nodes, add-edge mode (click two nodes), visit-order badges |
| **BST** | Insert / search / delete / inorder walk with comparison-path highlighting, size + height, duplicate handling |

Every mode shares one **player**: ▶ play/pause, ⏮ step back, step forward ⏭,
⟲ reset, speed slider, progress bar — plus keyboard shortcuts
(`Space`, `←`, `→`). The sidebar always shows **time/space complexity,
stability, live counters** (comparisons, swaps/writes, visited), a plain-English
message for the current step, and **pseudocode with the executing line lit up**.

## 🚀 Run it

No build step, no install. Either:

```bash
# option 1 — just open it
open index.html            # or double-click the file

# option 2 — tiny local server (nicer for sharing on your network)
python3 -m http.server 8000
# then visit http://localhost:8000
```

## 🧪 Test the logic (headless)

The algorithms are pure functions with no DOM access, so they run in Node:

```bash
node tests/run_tests.js
```

Sample output:

```
Sorting
  ✓ bubble: sorts random / reversed / duplicate / tiny inputs
  ✓ insertion: sorts random / reversed / duplicate / tiny inputs
  ✓ merge: sorts random / reversed / duplicate / tiny inputs
  ✓ quick: sorts random / reversed / duplicate / tiny inputs
  ✓ bubble: already-sorted input exits early (fewer comparisons)
Pathfinding
  ✓ BFS finds shortest path on open grid
  ✓ all algorithms route around a wall with a gap
  ...
All 19 tests passed ✓
```

Tests cover sortedness + multiset preservation, wall avoidance, path
contiguity, weighted detours, A\* vs Dijkstra optimality/exploration, graph
connectivity & traversal completeness, and BST insert/search/delete
(leaf / one-child / two-children / root) with inorder correctness.

## 🏗 Architecture

```
dsa-visualizer-pro/
├── index.html          # layout: tabs, shared player, 4 panels, sidebar
├── css/styles.css      # dark polished theme, responsive (grid → stack)
├── js/
│   ├── logic.js        # PURE logic — sorting step generators, grid
│   │                   # pathfinding, graph traversal, BST class,
│   │                   # complexity + pseudocode metadata.
│   │                   # UMD-style: window.DSALogic in browser,
│   │                   # module.exports in Node → same code is tested.
│   └── app.js          # UI only: player state machine, DOM bars/grid,
│                       # canvas graph + BST rendering, event wiring.
└── tests/run_tests.js  # Node assertions against logic.js (no framework)
```

**Key idea — steps as data.** Each algorithm pre-computes an array of
snapshots (`{ array, comparing, swapping, line, message, comparisons, swaps }`
for sorting; visited/path prefixes for pathfinding; visit order for graphs;
comparison path for BST). The player just walks an index forwards/backwards
through that array, so stepping, scrubbing speed, counters and pseudocode
highlight all stay perfectly in sync — and the generators are trivially
unit-testable.

Design notes worth stealing:

- **Merge sort** counts *writes* instead of swaps (it doesn't swap).
- **Weighted cells** (cost 5) make Dijkstra/A\* visibly smarter than BFS;
  A\*'s Manhattan heuristic explores far fewer cells on open grids — try both.
- **BST layout** uses inorder rank for x and depth for y, so nodes never overlap.
- **Random graphs** start from a spanning tree, so they're always connected.

## ⌨️ Shortcuts

`Space` play/pause · `←` step back · `→` step forward

## 📄 License

MIT © 2026 Abhishek Pradhan G — see [LICENSE](LICENSE).
