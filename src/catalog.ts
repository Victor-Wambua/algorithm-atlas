import {
  astarPseudo,
  bfsPseudo,
  binaryPseudo,
  bubblePseudo,
  dfsPseudo,
  dijkstraPseudo,
  heapPseudo,
  insertionPseudo,
  knapsackPseudo,
  lcsPseudo,
  linearPseudo,
  mergePseudo,
  quickPseudo,
  selectionPseudo,
} from './algos/pseudocode';

export type Kind = 'sort' | 'search' | 'grid' | 'lcs' | 'knapsack';
export type Group = 'Sorting' | 'Searching' | 'Pathfinding' | 'Dynamic programming';

export interface Fact {
  label: string;
  value: string;
  /** Plain-language tooltip. */
  hint: string;
}

export interface AlgoInfo {
  id: string;
  name: string;
  group: Group;
  kind: Kind;
  pseudo: readonly string[];
  facts: readonly Fact[];
  /** One or two sentences: what the algorithm does. */
  blurb: string;
  /** A "worth remembering" line, often the interview angle. */
  tip: string;
}

const best = (v: string): Fact => ({ label: 'Best', value: v, hint: 'Time in the best case' });
const avg = (v: string): Fact => ({ label: 'Average', value: v, hint: 'Time on typical input' });
const worst = (v: string): Fact => ({ label: 'Worst', value: v, hint: 'Time in the worst case' });
const space = (v: string, hint = 'Extra memory beyond the input'): Fact => ({
  label: 'Space',
  value: v,
  hint,
});
const stable = (yes: boolean): Fact => ({
  label: yes ? 'Stable' : 'Not stable',
  value: yes ? 'yes' : 'no',
  hint: 'A stable sort keeps equal items in their original order',
});

export const ALGOS: readonly AlgoInfo[] = [
  {
    id: 'bubble',
    name: 'Bubble sort',
    group: 'Sorting',
    kind: 'sort',
    pseudo: bubblePseudo,
    facts: [best('O(n)'), avg('O(n²)'), worst('O(n²)'), space('O(1)'), stable(true)],
    blurb:
      'Walks along the list swapping neighbours that are out of order. After each pass the largest remaining value has bubbled to the end.',
    tip: 'It stops early when a pass makes no swaps, so already-sorted input costs a single pass. Try "Already sorted".',
  },
  {
    id: 'insertion',
    name: 'Insertion sort',
    group: 'Sorting',
    kind: 'sort',
    pseudo: insertionPseudo,
    facts: [best('O(n)'), avg('O(n²)'), worst('O(n²)'), space('O(1)'), stable(true)],
    blurb:
      'Grows a sorted block on the left. Each new item slides left until it meets something smaller or equal.',
    tip: 'Excellent on small or nearly-sorted data, which is why real library sorts use it for short runs. Try "Nearly sorted".',
  },
  {
    id: 'selection',
    name: 'Selection sort',
    group: 'Sorting',
    kind: 'sort',
    pseudo: selectionPseudo,
    facts: [best('O(n²)'), avg('O(n²)'), worst('O(n²)'), space('O(1)'), stable(false)],
    blurb:
      'Finds the smallest value in the unsorted part and swaps it into the next slot on the left.',
    tip: 'At most n − 1 swaps, so it suits situations where writing is expensive. It still compares about n²/2 times whatever the input.',
  },
  {
    id: 'merge',
    name: 'Merge sort',
    group: 'Sorting',
    kind: 'sort',
    pseudo: mergePseudo,
    facts: [
      best('O(n log n)'),
      avg('O(n log n)'),
      worst('O(n log n)'),
      space('O(n)'),
      stable(true),
    ],
    blurb:
      'Splits the list in half, sorts each half, then merges the two sorted halves by repeatedly taking the smaller front item.',
    tip: 'Predictable O(n log n) on every input and stable. The price is O(n) extra memory for the merge buffer.',
  },
  {
    id: 'quick',
    name: 'Quick sort',
    group: 'Sorting',
    kind: 'sort',
    pseudo: quickPseudo,
    facts: [
      best('O(n log n)'),
      avg('O(n log n)'),
      worst('O(n²)'),
      space('O(log n)', 'Stack depth on typical input'),
      stable(false),
    ],
    blurb:
      'Picks the last item as a pivot, moves smaller items before it and bigger ones after it, then sorts each side the same way.',
    tip: 'Fastest in practice for random data. With this pivot rule, sorted or reversed input is the worst case: try "Already sorted" and watch the comparisons explode.',
  },
  {
    id: 'heap',
    name: 'Heap sort',
    group: 'Sorting',
    kind: 'sort',
    pseudo: heapPseudo,
    facts: [
      best('O(n log n)'),
      avg('O(n log n)'),
      worst('O(n log n)'),
      space('O(1)'),
      stable(false),
    ],
    blurb:
      'Arranges the array into a max-heap, then repeatedly swaps the biggest value to the end and repairs the heap.',
    tip: 'In-place with a guaranteed O(n log n) bound, but not stable and unfriendly to CPU caches, so quick sort usually wins.',
  },
  {
    id: 'linear',
    name: 'Linear search',
    group: 'Searching',
    kind: 'search',
    pseudo: linearPseudo,
    facts: [best('O(1)'), avg('O(n)'), worst('O(n)'), space('O(1)')],
    blurb: 'Looks at every position from the left until it finds the target or runs out of list.',
    tip: 'Works on any list, sorted or not. For small lists it is often faster than anything cleverer.',
  },
  {
    id: 'binary',
    name: 'Binary search',
    group: 'Searching',
    kind: 'search',
    pseudo: binaryPseudo,
    facts: [best('O(1)'), avg('O(log n)'), worst('O(log n)'), space('O(1)')],
    blurb:
      'On a sorted list, looks at the middle and throws away the half that cannot contain the target.',
    tip: 'Needs sorted input. 1,000,000 items take at most 20 probes. Beware off-by-one errors in lo, hi and mid, a classic interview trap.',
  },
  {
    id: 'bfs',
    name: 'Breadth-first search',
    group: 'Pathfinding',
    kind: 'grid',
    pseudo: bfsPseudo,
    facts: [
      { label: 'Time', value: 'O(V + E)', hint: 'Every cell and every move is looked at once' },
      space('O(V)', 'The queue and the seen-set'),
      { label: 'Shortest', value: 'by steps', hint: 'Fewest moves; ignores cell costs' },
    ],
    blurb:
      'Explores outward in rings: everything one step from the start, then two steps, and so on, using a queue.',
    tip: 'Guarantees the fewest steps, but it ignores cell costs. Add terrain and compare it with Dijkstra.',
  },
  {
    id: 'dfs',
    name: 'Depth-first search',
    group: 'Pathfinding',
    kind: 'grid',
    pseudo: dfsPseudo,
    facts: [
      { label: 'Time', value: 'O(V + E)', hint: 'Every cell and every move is looked at once' },
      space('O(V)', 'The stack and the visited-set'),
      { label: 'Shortest', value: 'no', hint: 'Finds a path, usually a long one' },
    ],
    blurb:
      'Dives down one corridor as far as it can, then backs up to the last junction and tries another way, using a stack.',
    tip: 'Great for "is there any route?" and for exploring every option, poor for shortest routes.',
  },
  {
    id: 'dijkstra',
    name: "Dijkstra's algorithm",
    group: 'Pathfinding',
    kind: 'grid',
    pseudo: dijkstraPseudo,
    facts: [
      {
        label: 'Time',
        value: 'O((V + E) log V)',
        hint: 'With a binary heap as the priority queue',
      },
      space('O(V)', 'Distances, parents and the heap'),
      { label: 'Shortest', value: 'by cost', hint: 'Cheapest route, if no cost is negative' },
    ],
    blurb:
      'Always expands the cheapest cell reached so far, so the first time it settles the goal it has the cheapest possible route.',
    tip: 'The workhorse for weighted shortest paths. Draw heavy terrain and watch it flow around it. Breaks with negative weights.',
  },
  {
    id: 'astar',
    name: 'A* search',
    group: 'Pathfinding',
    kind: 'grid',
    pseudo: astarPseudo,
    facts: [
      {
        label: 'Time',
        value: 'O(E log V)',
        hint: 'Worst case; a good heuristic usually explores far fewer cells',
      },
      space('O(V)', 'Open set and costs'),
      {
        label: 'Shortest',
        value: 'by cost',
        hint: 'Cheapest route when the heuristic never overestimates',
      },
    ],
    blurb:
      'Dijkstra with a compass: it ranks cells by cost so far plus the straight-line (Manhattan) distance still to go, so it heads for the goal.',
    tip: 'Same answer as Dijkstra with far fewer cells explored. Compare the visited counters on an open field.',
  },
  {
    id: 'lcs',
    name: 'Longest common subsequence',
    group: 'Dynamic programming',
    kind: 'lcs',
    pseudo: lcsPseudo,
    facts: [
      { label: 'Time', value: 'O(m · n)', hint: 'One table cell per pair of positions' },
      space('O(m · n)', 'The full table (a row-only version needs O(min(m, n)))'),
    ],
    blurb:
      'Fills a table where each cell holds the best answer for a pair of prefixes, built from its neighbours above, left and diagonal.',
    tip: 'The pattern behind diff tools and DNA comparison. Note how each cell reuses answers already computed: that is dynamic programming.',
  },
  {
    id: 'knapsack',
    name: '0/1 knapsack',
    group: 'Dynamic programming',
    kind: 'knapsack',
    pseudo: knapsackPseudo,
    facts: [
      { label: 'Time', value: 'O(n · W)', hint: 'Items times capacity (pseudo-polynomial)' },
      space('O(n · W)', 'The full table (a single row also works)'),
    ],
    blurb:
      'For every item and every capacity, decides whether taking the item beats skipping it, reusing the best answers for smaller problems.',
    tip: 'Greedy by value-per-weight can fail here, which is the point. "Pseudo-polynomial" is the phrase interviewers listen for.',
  },
];

export const RACE_ID = 'race';

export function findAlgo(id: string): AlgoInfo | undefined {
  return ALGOS.find((a) => a.id === id);
}

export const SORTERS: readonly AlgoInfo[] = ALGOS.filter((a) => a.kind === 'sort');

export const GROUPS: readonly Group[] = [
  'Sorting',
  'Searching',
  'Pathfinding',
  'Dynamic programming',
];
