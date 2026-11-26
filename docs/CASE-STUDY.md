# Algorithm Atlas: case study

## The problem

Algorithms are taught with slides and pseudo-code, and examined with a pen. A student has to hold the whole state of an array or a graph in their head while following the code. When they lose the thread, there is no "go back one step". The tools that do animate algorithms tend to be either video (you cannot change the input), or sites that want an account, a good connection, or both.

I wanted something I would have wanted as a student in Nairobi: open a link, see the algorithm run, pause it, step it backwards, change the input, share the exact setup with a classmate, and have it still work on the bus with no data.

## Goals and non-goals

Goals: every state change visible; fully reversible playback; the _same_ numbers on the screen as in the theory (comparisons, swaps, visited cells); works offline; keyboard and screen-reader usable; small enough to load fast on a poor connection.

Non-goals: a course, a quiz engine, accounts, analytics, or a framework. No server at all. I also chose not to chase algorithm count: 14 finished beats 20 half-done, so Union-Find and topological sort are on the roadmap, not in the app.

## What I built

A TypeScript (strict) and Vite app with no runtime dependencies. 14 algorithms across sorting, searching, grid pathfinding and dynamic programming, a player with history and a scrubber, a live panel (pseudo-code with the current line lit, counters, Big-O badges, a plain-language caption), a two-sort race mode, a drawable map with maze and hills, shareable URLs, a service worker, and light and dark themes.

![Dijkstra on a map with hills in the dark theme](screenshots/dijkstra-dark.png)

## Design decisions and trade-offs

**1. Algorithms are generators that yield typed steps.**
Each algorithm is a normal-looking function that does `yield { t: 'compare', i, j, line }` where a textbook would do the comparison. It has no idea a screen exists. The alternative was to have the algorithm call a render function, or to write each visualisation as its own state machine. Both mix two jobs. With generators the algorithm reads like the pseudo-code, and the visual layer is replaceable: the same step stream feeds the canvas, the counters, the caption, the tests and the race clock.

**2. Record everything, then time-travel by replay.**
I drain the generator into an array once, then answer "show me step _k_" from keyframes: a cloned state every 128 steps, plus a replay of at most 127 steps. The alternative was to make algorithms reversible (undo each step), which is different code per algorithm and easy to get wrong, or to snapshot every step, which costs memory. Replay needs one pure `apply(state, step)` per domain, and going backwards is as cheap as going forwards. Measured cost: 751,671 recorded steps (bubble sort on 1,000 values) take about 27 ms to record and 9 ms to lay keyframes, and a random seek takes a couple of microseconds. The price is memory proportional to the number of steps. That is why the UI caps arrays at 200 values, far below the point where it hurts.

**3. State is derived, never kept in two places.**
Counters, highlights, the "sorted" flags and the caption all come from `apply` over the step stream. The tempting alternative is to increment counters inside the algorithms, but then a stepped-back view can disagree with a stepped-forward one. Deriving them removes that class of bug, and gives a strong test: replay the steps and the counters must equal a direct count of the steps.

**4. One engine for Dijkstra and A\*, running on an abstract graph.**
A\* is Dijkstra with a priority of `g + h`. Sharing the loop means they cannot drift apart. Running on a `Graph` interface (nodes and weighted edges) instead of a grid means the tests can use random graphs, which is what lets "Dijkstra equals Bellman-Ford" be a meaningful test and not a grid-only one. The cost is that the grid has to build edge lists on demand; at 48 by 29 cells that is invisible.

**5. Race mode counts operations, not steps.**
The obvious race advances both algorithms by the same number of steps. That is wrong in a quiet way: merge sort emits range markers and quick sort emits pivot highlights, so whoever emits more annotation steps would look slower. The race clock instead counts only compares, swaps and writes, found by a binary search over a prefix-sum array, and annotation steps are free. One operation is one comparison, a swap or a write, and the UI says so. It is still a simplification: a swap is two writes in memory terms.

**6. Canvas, not DOM nodes or SVG.**
Two hundred bars at 60 frames a second, and a 48 by 29 grid, are cheap in canvas. The cost is accessibility: a canvas is opaque. I compensated with a text caption in a polite live region, a text readout of the array, a canvas label that is rewritten on every frame, and shape and pattern markers drawn next to colour.

## How it's kept correct and safe

**Correctness.** The core is tested against slow, obviously-correct references, using many seeded random inputs rather than hand-picked ones: every sort against `Array.prototype.sort`; Dijkstra against Bellman-Ford on 300 random graphs; A\* cost against Dijkstra and BFS on 300 grids; LCS and knapsack against brute force over all subsequences and subsets. Then invariants on the step stream: replay reproduces the result, a node is visited once and only after discovery, nothing steps onto a wall. 115 unit tests in total, plus 28 Playwright tests against the production build.

These tests found real bugs. The "few unique values" input generator produced values larger than the array size for tiny arrays; a property test on value ranges caught it. The offline test caught that my service worker never served the JavaScript while offline: the dev server sends `Vary: Origin`, module scripts are CORS requests, and the cached copy was stored without an `Origin` header, so the cache lookup missed. The fix is `ignoreVary` on the lookup.

I also checked that the tests can fail. Making the A\* heuristic overestimate (multiplying by three) makes four of the graph tests fail, as it should: an inadmissible heuristic is exactly what the property tests exist to catch.

**Stability is a claim, so it is tested.** Equal keys are given distinct identities (key × 1000 + index). Stable sorts must keep them in order on 300 inputs. Unstable sorts must produce at least one counter-example, so the "not stable" badge cannot be wrong in either direction.

**Privacy and safety.** There is no backend, no analytics and no third-party request. A strict Content-Security-Policy (`connect-src 'none'`, scripts and styles from self only) is added at build time, and an e2e test fails if any request leaves the origin. Everything read from the URL hash is untrusted: it is parsed, clamped and defaulted in one module, and the DOM is built with `textContent`, never `innerHTML` on user data. Hand-edited map data is validated (length, run format) and falls back to a valid map.

**Accessibility.** The caption is announced only when playback stops or you step, never on every frame, which would flood a screen reader. Global shortcuts yield to form controls and to the map editor, where arrows move a cursor instead. `prefers-reduced-motion` removes the CSS animations (tested). Twelve axe-core audits (six views, both themes) report no WCAG A or AA violations. Axe cannot judge whether a screen reader session is _pleasant_; I have not tested with a real screen reader.

## What I'd do differently, and what's next

- Add Union-Find and topological sort, and a "predict the next step" mode, which is where the recorded history becomes a teaching tool and not only a replay tool.
- Animate swaps. I skipped tweening because it complicates time travel (what does it mean to scrub mid-animation?). The likely answer is to render interpolated frames from two adjacent keyframes, and to turn it off under reduced motion.
- Draw arbitrary weighted graphs, not just grids. The algorithms already run on a `Graph`; the missing piece is an editor.
- Run Firefox and WebKit in CI. Today it is Chromium only.
- Measure it on a throttled connection and an old phone. "Small and offline" is a design target here, not a verified result.

## Status

A portfolio build. It runs locally and as a static demo at <https://victor-wambua.github.io/algorithm-atlas/>. All data is generated in the browser from a seed. Nothing is mocked, because there is nothing to connect to. It has had no classroom use and collects no usage data, so there are no usage numbers. Tests and builds are green in CI at the time of writing.
