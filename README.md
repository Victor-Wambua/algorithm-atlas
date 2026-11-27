# Algorithm Atlas

**Live demo: <https://victor-wambua.github.io/algorithm-atlas/>**

Step through the algorithms from your CS course and your next interview, one move at a time. Play, pause, step back, scrub, race two sorts. Works offline. No sign-up.

[![CI](https://github.com/Victor-Wambua/algorithm-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/Victor-Wambua/algorithm-atlas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Vite](https://img.shields.io/badge/built%20with-Vite-646cff)
![No runtime dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen)

![Quick sort mid-run: bars, pseudo-code with the current line lit, counters and a plain-language caption](docs/screenshots/quick-sort.png)

> **Status:** portfolio build. Everything runs in your browser; all inputs are generated locally from a seed. No data leaves the page.

## The problem

Most algorithm teaching is a static slide and a block of pseudo-code. You are asked to imagine the array changing. Students preparing for exams and interviews, often on shared laptops and slow connections, need to _see_ the state change, go backwards when they miss a step, and do it without installing anything or creating an account.

## What it does

- **14 algorithms**: bubble, insertion, selection, merge, quick and heap sort; linear and binary search; BFS, DFS, Dijkstra and A\* on a drawable grid; LCS and 0/1 knapsack table filling.
- **A real player**: play, pause, step forward and back, scrub the timeline, speed from 1 to about 1000 steps a second, reset. Keys: <kbd>Space</kbd>, <kbd>←</kbd> <kbd>→</kbd>, <kbd>↑</kbd> <kbd>↓</kbd>, <kbd>Home</kbd>, <kbd>End</kbd>.
- **Live panel**: pseudo-code with the executing line highlighted, counters (comparisons, swaps, writes, visited cells, cells filled), Big-O badges (best, average, worst, space, stable or not) and a plain-language caption of the current step.
- **Race mode**: two sorts on the same input, side by side, on a shared clock that counts compares, swaps and writes. Try quick sort against bubble sort, then switch the input to "Already sorted".
- **Draw your own maps**: paint walls and costly ground, drag the start and goal, generate a random maze or hills. Walls cost nothing to cross, hills cost 2 to 9. BFS ignores the cost, Dijkstra and A\* do not, and you can watch the difference.
- **DP with the dependencies shown**: every table cell lights up the cells it is computed from, with arrows. Then the walk back through the table recovers the answer.
- **Shareable**: algorithm, size, seed, shape and hand-drawn maps live in the URL hash. "Copy link" reopens the exact setup.
- **Offline**: a service worker precaches the whole app. After one visit it works with no connection. The page makes no network requests at runtime (a Content-Security-Policy enforces it).
- **Accessible**: keyboard operable (including the map editor), a polite live region for the caption, `prefers-reduced-motion` respected, colour-blind-safe palette where every role also has a shape or pattern, light and dark themes. 12 automated axe-core checks (6 routes, light and dark) pass with zero WCAG A/AA violations.

| Pathfinding on a hand-made map                                         | Dynamic programming                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ![A* with costly hills and a maze](docs/screenshots/astar-terrain.png) | ![LCS table with dependency cells and arrows](docs/screenshots/lcs-table.png) |

| Race mode (dark theme)                                           | Dijkstra (dark theme)                                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![Quick sort racing bubble sort](docs/screenshots/race-dark.png) | ![Dijkstra on a map with hills, dark theme](docs/screenshots/dijkstra-dark.png) |

## Quick start

Needs Node 22 or newer.

```bash
git clone https://github.com/Victor-Wambua/algorithm-atlas.git
cd algorithm-atlas
npm ci
npm run dev          # http://localhost:5173
```

```bash
npm test             # unit and property tests (Vitest)
npm run test:e2e     # Playwright end-to-end; builds and serves the production bundle itself
npm run build        # type-check, bundle, generate the service worker into dist/
npm run preview      # serve dist/ locally
npm run bench        # step-recording and time-travel timings on large inputs
```

First time running the e2e tests: `npx playwright install chromium`. No sample data to load: every input is generated from a seed.

## How it works

Each algorithm is a plain generator function that yields typed step events. It knows nothing about the screen.

```mermaid
flowchart LR
  A["Algorithm<br/>generator function"] -- "yields steps" --> R["record()<br/>step array"]
  R --> T["Timeline<br/>keyframes every N steps"]
  T -- "state at step k" --> V["Renderer<br/>canvas + panel"]
  P["Player<br/>position, speed"] -- "seek(k)" --> T
  U["URL hash<br/>algo, size, seed"] --> A
```

- **Steps are the single source of truth.** `compare`, `swap`, `write`, `visit`, `discover`, `relax`, `fill`, `trace`. The counters, the highlighted bars, the pseudo-code line and the caption are all derived from the step stream, so they cannot disagree with each other.
- **Time travel is replay.** A `Timeline` stores a state snapshot every 128 steps. Jumping to any step clones the nearest earlier snapshot and replays a few steps. Stepping back costs the same as stepping forward.
- **Three small domains** (array, graph, table) each define a state and a pure `apply(state, step)`. Algorithms of the same kind share a renderer.
- **Dijkstra and A\* are one engine.** A\* is the same loop with a heuristic. Graph algorithms run on an abstract `Graph`, and the grid is just one implementation. That is what lets the tests run them on random graphs.
- **Race mode** records both runs, then moves one clock counted in operations. Annotation steps are free, so neither algorithm is penalised for a chatty step stream.

Design decisions and trade-offs are written up in [docs/CASE-STUDY.md](docs/CASE-STUDY.md).

## Testing

```
npm test            115 unit and property tests, 7 files, under a second
npm run test:e2e    30 Playwright tests (Chromium): 14 flow tests, 12 axe-core audits, 4 keyboard, heading and reduced-motion checks
```

What the unit tests cover:

- **Every sort equals `Array.prototype.sort`** on 250+ random arrays each, including empty, single, duplicate-heavy and every input shape.
- **Stability claims are tested**, not assumed: stable sorts keep equal keys in order on 300 inputs, and each unstable sort is shown unstable by a counter-example.
- **Dijkstra equals Bellman-Ford** on 300 random graphs (directed and undirected, disconnected, parallel edges), from several sources, with and without early stop.
- **A\* path cost equals Dijkstra** on 300 random weighted grids, and equals BFS on unweighted ones. Replacing the heuristic with an overestimating one makes these tests fail, which I checked.
- **LCS and knapsack equal brute force** (all subsequences, all subsets) on 400 random instances each.
- **Step-stream invariants**: replaying the steps reproduces the final state and every counter; a node is visited once and only after it was discovered; no step touches a wall; every step points at a real pseudo-code line.
- **Time travel**: any jump order gives the same state as a replay from scratch; stepping back retraces the forward run exactly.
- **URL hash**: round trips, clamping of every parameter, malformed and hostile input.

Coverage of the logic modules (`core`, `algos`, `domains`, `ui/hash`, `ui/captions`, `ui/gridConfig`): 98.5% of lines, 93.5% of branches. The canvas drawing code is covered by the Playwright tests and by looking at it, not by line coverage.

The e2e tests run against the production build and include: load with no console errors or CSP violations, pick an algorithm and play to the end then assert the result is sorted, step forward and back, shareable URLs, race winner, A\* and Dijkstra agreeing on cost, map editing with the keyboard, offline reload through the service worker, and "no request leaves the origin".

## Accessibility notes

- One `h1` per view (the algorithm or race title), then `h2` for the live-panel sections; the left menu groups are labelled lists, not headings. A test checks this on six routes and that the document title differs per view.
- Playback keys are ignored while the Shortcuts dialog is open, so arrows and Space no longer move the run behind it.
- On phones and touch screens buttons, sliders, selects and menu links are at least 44 px tall, and the menu strip scrolls to the current algorithm and fades at its right edge.
- Race counters reflow to two columns when the lane is narrow, so labels such as "Comparisons" are not cut off.

## Performance

From `npm run bench` on an Apple-silicon laptop, Node 26. These are timings of the algorithm and recording layer, not of painting.

| Input                            | Steps recorded |  Record | Keyframes | One random seek |
| -------------------------------- | -------------: | ------: | --------: | --------------: |
| Bubble sort, 200 values          |         30,313 |  2.1 ms |    0.3 ms |      about 1 µs |
| Quick sort, 5,000 values         |        118,992 |  5.9 ms |    5.3 ms |      about 9 µs |
| Bubble sort, 1,000 values        |        751,671 | 26.9 ms |    8.8 ms |      about 2 µs |
| A\* on the largest map (48 × 29) |            620 |  0.2 ms |    0.1 ms |             n/a |

The UI caps arrays at 200 values (a bar needs to stay readable). Production bundle: 81 KB of JavaScript (28.7 KB gzipped) and 18 KB of CSS (4.7 KB gzipped), no runtime dependencies.

## Project layout

```
src/
  algos/       sorting/ search/ graph/ dp/   pure generators, one file per algorithm
  core/        rng, heap, timeline (time travel), race clock, input generators
  domains/     array / graph / table: step types, state, pure apply()
  ui/          app shell, player, panels, sessions per view, canvas views, URL hash
  catalog.ts   names, Big-O facts, blurbs, pseudo-code
  styles/      tokens.css (design tokens), base.css, app.css
tests/         Vitest unit and property tests
e2e/           Playwright tests (flows, axe-core, keyboard, reduced motion)
scripts/       bench.ts, service-worker template
docs/          CASE-STUDY.md, screenshots/
```

## Status and roadmap

Portfolio build. It runs, it is tested, and it is deployed as a static demo. It has not been through real classroom use, and there are no usage numbers because it collects none.

Known limits:

- Tested in Chromium only. Firefox and Safari are untested.
- No Union-Find or topological sort. I would rather ship 14 finished algorithms than 16 with two half-done.
- Arrays are capped at 200 values in the UI, and the DP tables at 14 characters and 10 items.
- Bars jump between states; there is no tweening of swaps.
- A screen reader hears the caption and a text summary of the canvas, not a full spatial model of the map.
- The "slow connection and old laptop" goal is a design target (small bundle, offline, no framework). I did not test on throttled networks or real low-end hardware.

Next steps: Union-Find and topological sort, a "predict the next step" quiz mode, weighted edges on a drawable graph (not just a grid), swap animation that respects reduced motion, and a Firefox and WebKit run in CI.

## Author

Built by Victor Wambua — [portfolio](https://victor-wambua.github.io/victor-portfolio/) · [case studies](https://github.com/Victor-Wambua/case-studies)

License: MIT. See [LICENSE](LICENSE).
