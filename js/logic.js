/**
 * DSA Visualizer Pro — pure logic (no DOM).
 * Works in the browser (window.DSALogic) and in Node (module.exports),
 * so the same code that powers the UI is unit-tested headlessly.
 */
(function (global) {
  'use strict';

  /* ---------------- helpers ---------------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randomArray(n, min, max, seed) {
    const rnd = seed == null ? Math.random : mulberry32(seed);
    const out = [];
    for (let i = 0; i < n; i++) out.push(min + Math.floor(rnd() * (max - min + 1)));
    return out;
  }
  const key = (r, c) => r + ',' + c;

  /* ---------------- sorting step generators ----------------
   * Each returns an array of immutable-ish snapshots:
   * { array, comparing:[i,j], swapping:[i,j]|null, pivot, sorted:[idx],
   *   line, message, comparisons, swaps }
   * `line` indexes into PSEUDOCODE[algo] for highlight sync.
   */
  function snap(a, o) {
    return Object.assign({
      array: a.slice(), comparing: [], swapping: null, pivot: -1,
      sorted: [], line: 0, message: '', comparisons: 0, swaps: 0
    }, o);
  }

  function bubbleSortSteps(input) {
    const a = input.slice(), steps = []; let cmp = 0, sw = 0;
    const sorted = [];
    steps.push(snap(a, { line: 0, message: 'Start bubble sort' }));
    for (let i = 0; i < a.length - 1; i++) {
      let swapped = false;
      for (let j = 0; j < a.length - 1 - i; j++) {
        cmp++;
        steps.push(snap(a, { comparing: [j, j + 1], sorted: sorted.slice(), line: 2, comparisons: cmp, swaps: sw, message: `Compare ${a[j]} and ${a[j + 1]}` }));
        if (a[j] > a[j + 1]) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]]; sw++; swapped = true;
          steps.push(snap(a, { comparing: [j, j + 1], swapping: [j, j + 1], sorted: sorted.slice(), line: 3, comparisons: cmp, swaps: sw, message: `Swap → ${a[j]}, ${a[j + 1]}` }));
        }
      }
      sorted.unshift(a.length - 1 - i);
      steps.push(snap(a, { sorted: sorted.slice(), line: 1, comparisons: cmp, swaps: sw, message: `${a[a.length - 1 - i]} bubbled into place` }));
      if (!swapped) break;
    }
    steps.push(snap(a, { sorted: a.map((_, i) => i), line: 4, comparisons: cmp, swaps: sw, message: 'Sorted ✓' }));
    return steps;
  }

  function insertionSortSteps(input) {
    const a = input.slice(), steps = []; let cmp = 0, sw = 0;
    steps.push(snap(a, { line: 0, message: 'Start insertion sort' }));
    for (let i = 1; i < a.length; i++) {
      const k = a[i]; let j = i - 1;
      steps.push(snap(a, { comparing: [i], pivot: i, line: 1, comparisons: cmp, swaps: sw, message: `Key = ${k}, insert into sorted left part` }));
      while (j >= 0) {
        cmp++;
        steps.push(snap(a, { comparing: [j, j + 1], pivot: j + 1, line: 2, comparisons: cmp, swaps: sw, message: `Compare ${a[j]} with key ${k}` }));
        if (a[j] > k) {
          a[j + 1] = a[j]; sw++; j--;
          steps.push(snap(a, { comparing: [j + 1, j + 2], swapping: [j + 1, j + 2], line: 3, comparisons: cmp, swaps: sw, message: `Shift ${a[j + 2]} right` }));
        } else break;
      }
      a[j + 1] = k;
      steps.push(snap(a, { comparing: [j + 1], sorted: Array.from({ length: i + 1 }, (_, x) => x), line: 4, comparisons: cmp, swaps: sw, message: `Insert ${k} at index ${j + 1}` }));
    }
    steps.push(snap(a, { sorted: a.map((_, i) => i), line: 5, comparisons: cmp, swaps: sw, message: 'Sorted ✓' }));
    return steps;
  }

  function mergeSortSteps(input) {
    const a = input.slice(), steps = []; let cmp = 0, writes = 0;
    steps.push(snap(a, { line: 0, message: 'Start merge sort (divide & conquer)' }));
    function merge(l, m, r) {
      const L = a.slice(l, m + 1), R = a.slice(m + 1, r + 1);
      let i = 0, j = 0, k = l;
      steps.push(snap(a, { comparing: [l, r], line: 3, comparisons: cmp, swaps: writes, message: `Merge [${L}] + [${R}]` }));
      while (i < L.length && j < R.length) {
        cmp++;
        steps.push(snap(a, { comparing: [l + i, m + 1 + j], line: 4, comparisons: cmp, swaps: writes, message: `Compare ${L[i]} and ${R[j]}` }));
        a[k++] = L[i] <= R[j] ? L[i++] : R[j++]; writes++;
        steps.push(snap(a, { comparing: [k - 1], swapping: [k - 1], line: 5, comparisons: cmp, swaps: writes, message: `Write ${a[k - 1]} at index ${k - 1}` }));
      }
      while (i < L.length) { a[k++] = L[i++]; writes++; steps.push(snap(a, { comparing: [k - 1], line: 6, comparisons: cmp, swaps: writes, message: `Copy leftover ${a[k - 1]}` })); }
      while (j < R.length) { a[k++] = R[j++]; writes++; steps.push(snap(a, { comparing: [k - 1], line: 6, comparisons: cmp, swaps: writes, message: `Copy leftover ${a[k - 1]}` })); }
    }
    (function sort(l, r) {
      if (l >= r) return;
      const m = Math.floor((l + r) / 2);
      steps.push(snap(a, { comparing: [l, r], line: 1, comparisons: cmp, swaps: writes, message: `Split [${l}..${r}] at ${m}` }));
      sort(l, m); sort(m + 1, r); merge(l, m, r);
    })(0, a.length - 1);
    steps.push(snap(a, { sorted: a.map((_, i) => i), line: 7, comparisons: cmp, swaps: writes, message: 'Sorted ✓' }));
    return steps;
  }

  function quickSortSteps(input) {
    const a = input.slice(), steps = []; let cmp = 0, sw = 0;
    const sorted = new Set();
    steps.push(snap(a, { line: 0, message: 'Start quick sort (Lomuto partition)' }));
    function partition(lo, hi) {
      const pivot = a[hi]; let i = lo - 1;
      steps.push(snap(a, { pivot: hi, sorted: [...sorted], line: 2, comparisons: cmp, swaps: sw, message: `Pivot = ${pivot}` }));
      for (let j = lo; j < hi; j++) {
        cmp++;
        steps.push(snap(a, { comparing: [j, hi], pivot: hi, sorted: [...sorted], line: 3, comparisons: cmp, swaps: sw, message: `Is ${a[j]} < pivot ${pivot}?` }));
        if (a[j] < pivot) {
          i++;
          if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; sw++; }
          steps.push(snap(a, { comparing: [i, j], swapping: i !== j ? [i, j] : null, pivot: hi, sorted: [...sorted], line: 4, comparisons: cmp, swaps: sw, message: `${a[i]} belongs left of pivot` }));
        }
      }
      [a[i + 1], a[hi]] = [a[hi], a[i + 1]]; if (i + 1 !== hi) sw++;
      sorted.add(i + 1);
      steps.push(snap(a, { comparing: [i + 1], pivot: i + 1, sorted: [...sorted], line: 5, comparisons: cmp, swaps: sw, message: `Pivot ${pivot} locked at index ${i + 1}` }));
      return i + 1;
    }
    (function sort(lo, hi) {
      if (lo > hi) return;
      if (lo === hi) { sorted.add(lo); return; }
      steps.push(snap(a, { comparing: [lo, hi], sorted: [...sorted], line: 1, comparisons: cmp, swaps: sw, message: `Sort range [${lo}..${hi}]` }));
      const p = partition(lo, hi);
      sort(lo, p - 1); sort(p + 1, hi);
    })(0, a.length - 1);
    steps.push(snap(a, { sorted: a.map((_, i) => i), line: 6, comparisons: cmp, swaps: sw, message: 'Sorted ✓' }));
    return steps;
  }

  const SORTING = { bubble: bubbleSortSteps, insertion: insertionSortSteps, merge: mergeSortSteps, quick: quickSortSteps };

  /* ---------------- grid pathfinding ----------------
   * walls / weighted: Set of "r,c" (or arrays). Weighted cells cost 5 to enter
   * (Dijkstra/A* respect it; BFS counts steps). Returns visited order + path.
   */
  function pathfind(algo, rows, cols, walls, start, end, weighted) {
    const wallSet = walls instanceof Set ? walls : new Set(walls || []);
    const weightSet = weighted instanceof Set ? weighted : new Set(weighted || []);
    const costOf = (r, c) => (weightSet.has(key(r, c)) ? 5 : 1);
    const h = (r, c) => Math.abs(r - end[0]) + Math.abs(c - end[1]); // Manhattan
    const dist = new Map(), parent = new Map(), visited = [], done = new Set();
    const open = [{ r: start[0], c: start[1], g: 0, f: algo === 'astar' ? h(start[0], start[1]) : 0 }];
    dist.set(key(start[0], start[1]), 0);
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    while (open.length) {
      // BFS = FIFO queue; Dijkstra/A* = smallest f first (small grid: linear scan is fine & clear)
      let idx = 0;
      if (algo !== 'bfs') for (let i = 1; i < open.length; i++) if (open[i].f < open[idx].f) idx = i;
      const cur = open.splice(idx, 1)[0];
      const ck = key(cur.r, cur.c);
      if (done.has(ck)) continue;
      if (algo !== 'bfs' && cur.g > (dist.get(ck) ?? Infinity)) continue;
      done.add(ck); visited.push([cur.r, cur.c]);
      if (cur.r === end[0] && cur.c === end[1]) break;
      for (const [dr, dc] of dirs) {
        const nr = cur.r + dr, nc = cur.c + dc, nk = key(nr, nc);
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || wallSet.has(nk) || done.has(nk)) continue;
        const g = cur.g + (algo === 'bfs' ? 1 : costOf(nr, nc));
        if (g < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, g); parent.set(nk, ck);
          open.push({ r: nr, c: nc, g, f: algo === 'astar' ? g + h(nr, nc) : g });
        }
      }
    }
    const path = [];
    if (done.has(key(end[0], end[1]))) {
      let k = key(end[0], end[1]);
      while (k) { const [r, c] = k.split(',').map(Number); path.unshift([r, c]); k = parent.get(k); }
    }
    return { visited, path, cost: path.length ? dist.get(key(end[0], end[1])) : Infinity, explored: visited.length };
  }

  /* ---------------- graph traversal ---------------- */
  function generateRandomGraph(n, extraEdgeProb, seed) {
    const rnd = seed == null ? Math.random : mulberry32(seed);
    const adj = Array.from({ length: n }, () => []);
    const add = (u, v) => { if (u !== v && !adj[u].includes(v)) { adj[u].push(v); adj[v].push(u); } };
    for (let i = 1; i < n; i++) add(i, Math.floor(rnd() * i)); // spanning tree ⇒ connected
    for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++)
      if (rnd() < (extraEdgeProb == null ? 0.18 : extraEdgeProb)) add(u, v);
    adj.forEach(list => list.sort((x, y) => x - y));
    return adj;
  }
  function traverseGraph(algo, adj, start) {
    const seen = new Set([start]), order = [], steps = [];
    if (algo === 'bfs') {
      const q = [start];
      while (q.length) {
        const u = q.shift(); order.push(u);
        steps.push({ node: u, order: order.slice(), frontier: q.slice(), message: `Visit ${u}, queue: [${q}]` });
        for (const v of adj[u] || []) if (!seen.has(v)) { seen.add(v); q.push(v); }
      }
    } else { // iterative DFS, neighbours pushed reversed so order reads naturally
      const stack = [start];
      while (stack.length) {
        const u = stack.pop();
        if (order.includes(u)) continue;
        order.push(u);
        const nbrs = (adj[u] || []).filter(v => !seen.has(v));
        nbrs.forEach(v => seen.add(v));
        for (let i = nbrs.length - 1; i >= 0; i--) stack.push(nbrs[i]);
        steps.push({ node: u, order: order.slice(), frontier: stack.slice(), message: `Visit ${u}, stack: [${stack}]` });
      }
    }
    return { order, steps };
  }

  /* ---------------- BST ---------------- */
  class BST {
    constructor() { this.root = null; this.size = 0; }
    insert(value) {
      const path = [];
      if (!this.root) { this.root = { value, left: null, right: null }; this.size++; return { inserted: true, path }; }
      let cur = this.root;
      while (true) {
        path.push(cur.value);
        if (value === cur.value) return { inserted: false, path, reason: 'duplicate' };
        const side = value < cur.value ? 'left' : 'right';
        if (!cur[side]) { cur[side] = { value, left: null, right: null }; this.size++; return { inserted: true, path }; }
        cur = cur[side];
      }
    }
    search(value) {
      const path = []; let cur = this.root;
      while (cur) {
        path.push(cur.value);
        if (value === cur.value) return { found: true, path };
        cur = value < cur.value ? cur.left : cur.right;
      }
      return { found: false, path };
    }
    delete(value) {
      const path = []; let deleted = false;
      const remove = (node, v) => {
        if (!node) return null;
        path.push(node.value);
        if (v < node.value) node.left = remove(node.left, v);
        else if (v > node.value) node.right = remove(node.right, v);
        else {
          deleted = true;
          if (!node.left) return node.right;
          if (!node.right) return node.left;
          let succ = node.right; while (succ.left) succ = succ.left; // inorder successor
          node.value = succ.value;
          node.right = remove(node.right, succ.value);
        }
        return node;
      };
      this.root = remove(this.root, value);
      if (deleted) this.size--;
      return { deleted, path };
    }
    inorder(node, out) {
      out = out || []; node = node === undefined ? this.root : node;
      if (!node) return out;
      this.inorder(node.left, out); out.push(node.value); this.inorder(node.right, out);
      return out;
    }
    height(node) {
      node = node === undefined ? this.root : node;
      return node ? 1 + Math.max(this.height(node.left), this.height(node.right)) : 0;
    }
    clone() { return this.root ? JSON.parse(JSON.stringify(this.root)) : null; }
    static from(values) { const t = new BST(); values.forEach(v => t.insert(v)); return t; }
  }

  /* ---------------- metadata for UI ---------------- */
  const COMPLEXITY = {
    bubble:    { name: 'Bubble Sort',    time: 'O(n²) avg/worst · O(n) best', space: 'O(1)', stable: 'Yes' },
    insertion: { name: 'Insertion Sort', time: 'O(n²) avg/worst · O(n) best', space: 'O(1)', stable: 'Yes' },
    merge:     { name: 'Merge Sort',     time: 'O(n log n) all cases',        space: 'O(n)', stable: 'Yes' },
    quick:     { name: 'Quick Sort',     time: 'O(n log n) avg · O(n²) worst', space: 'O(log n)', stable: 'No' },
    bfs:       { name: 'Breadth-First Search', time: 'O(V + E)', space: 'O(V)', stable: '—' },
    dijkstra:  { name: 'Dijkstra',       time: 'O(E log V)', space: 'O(V)', stable: '—' },
    astar:     { name: 'A* Search',      time: 'O(E) with good heuristic', space: 'O(V)', stable: '—' },
    dfs:       { name: 'Depth-First Search', time: 'O(V + E)', space: 'O(V)', stable: '—' },
    bst:       { name: 'Binary Search Tree', time: 'O(log n) avg · O(n) worst', space: 'O(n)', stable: '—' }
  };
  const PSEUDOCODE = {
    bubble: ['for i = 0 .. n-2:', '  swapped = false', '  for j = 0 .. n-2-i: compare a[j], a[j+1]', '    if a[j] > a[j+1]: swap them', 'done — largest values bubbled right'],
    insertion: ['for i = 1 .. n-1:', '  key = a[i]; j = i - 1', '  while j >= 0 and a[j] > key:', '    a[j+1] = a[j]; j--   // shift right', '  a[j+1] = key', 'done'],
    merge: ['mergeSort(l, r):', '  mid = (l + r) / 2; split', '  mergeSort(l, mid); mergeSort(mid+1, r)', '  merge the two halves:', '    compare heads of L and R', '    write smaller one next', '    copy any leftovers', 'done'],
    quick: ['quickSort(lo, hi):', '  if lo < hi:', '  pivot = a[hi]', '  for j = lo .. hi-1: if a[j] < pivot', '    swap a[j] into the left zone', '  swap pivot into its final index p', '  quickSort(lo, p-1); quickSort(p+1, hi)'],
    bfs: ['queue = [start]; mark visited', 'while queue not empty:', '  u = dequeue()', '  for each neighbour v of u:', '    if v unvisited: mark + enqueue(v)'],
    dijkstra: ['dist[start] = 0; priority queue = [start]', 'while pq not empty:', '  u = pop smallest dist', '  for each neighbour v:', '    if dist[u] + w(u,v) < dist[v]: relax'],
    astar: ['f(n) = g(n) + h(n)   // h = Manhattan', 'open = [start]', 'while open not empty:', '  u = pop smallest f', '  relax neighbours, update g and f'],
    dfs: ['stack = [start]; mark visited', 'while stack not empty:', '  u = pop()', '  visit u', '  push unvisited neighbours'],
    bst: ['insert/search(v): start at root', '  v < node → go left', '  v > node → go right', '  v == node → found / duplicate', 'delete: leaf / one child / successor']
  };

  const api = { mulberry32, randomArray, SORTING, bubbleSortSteps, insertionSortSteps, mergeSortSteps, quickSortSteps, pathfind, generateRandomGraph, traverseGraph, BST, COMPLEXITY, PSEUDOCODE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.DSALogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
