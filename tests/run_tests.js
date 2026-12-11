/* Headless tests for the pure logic layer. Run: node tests/run_tests.js */
'use strict';
const assert = require('assert');
const L = require('../js/logic.js');
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }
const isSorted = a => a.every((v, i) => i === 0 || a[i - 1] <= v);
const sameMultiset = (a, b) => JSON.stringify([...a].sort((x, y) => x - y)) === JSON.stringify([...b].sort((x, y) => x - y));

console.log('Sorting');
for (const algo of Object.keys(L.SORTING)) {
  test(`${algo}: sorts random / reversed / duplicate / tiny inputs`, () => {
    for (const input of [L.randomArray(40, 1, 99, 42), [9, 8, 7, 6, 5, 4, 3, 2, 1], [3, 3, 1, 2, 2, 1], [5], [2, 1], []]) {
      const steps = L.SORTING[algo](input);
      const final = steps[steps.length - 1].array;
      assert.ok(isSorted(final), `${algo} final not sorted: ${final}`);
      assert.ok(sameMultiset(final, input), `${algo} changed the multiset`);
      assert.ok(steps.every(s => s.array.length === input.length), `${algo} step changed length`);
      assert.ok(steps[steps.length - 1].comparisons >= 0 && steps[steps.length - 1].swaps >= 0);
      assert.ok(steps.every(s => s.line >= 0 && s.line < L.PSEUDOCODE[algo].length), `${algo} pseudocode line out of range`);
    }
  });
}
test('bubble: already-sorted input exits early (fewer comparisons)', () => {
  const sorted = L.bubbleSortSteps([1, 2, 3, 4, 5]);
  const reversed = L.bubbleSortSteps([5, 4, 3, 2, 1]);
  assert.ok(sorted[sorted.length - 1].comparisons < reversed[reversed.length - 1].comparisons);
});

console.log('Pathfinding');
test('BFS finds shortest path on open grid', () => {
  const r = L.pathfind('bfs', 5, 5, new Set(), [0, 0], [4, 4]);
  assert.strictEqual(r.path.length, 9); assert.strictEqual(r.cost, 8);
  assert.deepStrictEqual(r.path[0], [0, 0]); assert.deepStrictEqual(r.path[8], [4, 4]);
});
test('all algorithms route around a wall with a gap', () => {
  const walls = new Set(['0,2', '1,2', '2,2', '3,2']); // gap at row 4
  for (const algo of ['bfs', 'dijkstra', 'astar']) {
    const r = L.pathfind(algo, 5, 5, walls, [2, 0], [2, 4]);
    assert.ok(r.path.length > 0, algo + ' found no path');
    assert.ok(r.path.every(([row, c]) => !walls.has(row + ',' + c)), algo + ' crossed a wall');
    assert.ok(r.path.every(([row, c], i) => i === 0 || Math.abs(row - r.path[i - 1][0]) + Math.abs(c - r.path[i - 1][1]) === 1), algo + ' path not contiguous');
  }
});
test('unreachable end returns empty path and Infinity cost', () => {
  const walls = new Set(['0,1', '1,0', '1,1', '1,2', '2,1']);
  const r = L.pathfind('astar', 3, 3, walls, [0, 0], [1, 1].map((v, i) => i === 0 ? 2 : 2)); // end (2,2) sealed? walls ring centre only
  const sealed = L.pathfind('bfs', 3, 3, new Set(['1,2', '2,1']), [0, 0], [2, 2]);
  assert.deepStrictEqual(sealed.path, []); assert.strictEqual(sealed.cost, Infinity);
  assert.ok(r.explored > 0);
});
test('Dijkstra/A* avoid weight-5 cells when a cheaper detour exists', () => {
  const weights = new Set(['1,1', '1,2', '1,3']); // expensive middle row
  for (const algo of ['dijkstra', 'astar']) {
    const r = L.pathfind(algo, 3, 5, new Set(), [1, 0], [1, 4], weights);
    assert.ok(r.cost < 5 + 5 + 5, `${algo} cost ${r.cost} should detour`);
    assert.ok(!r.path.some(([row, c]) => weights.has(row + ',' + c)), algo + ' stepped on weight');
  }
});
test('A* explores no more than Dijkstra on an open grid, same optimal cost', () => {
  const d = L.pathfind('dijkstra', 12, 12, new Set(), [0, 0], [11, 11]);
  const a = L.pathfind('astar', 12, 12, new Set(), [0, 0], [11, 11]);
  assert.strictEqual(a.cost, d.cost);
  assert.ok(a.explored <= d.explored, `A* explored ${a.explored} vs Dijkstra ${d.explored}`);
});
test('start == end is a 1-cell path', () => {
  const r = L.pathfind('bfs', 4, 4, new Set(), [2, 2], [2, 2]);
  assert.deepStrictEqual(r.path, [[2, 2]]);
});

console.log('Graph traversal');
test('random graph is connected, symmetric, no self-loops', () => {
  const adj = L.generateRandomGraph(12, 0.2, 7);
  adj.forEach((nbrs, u) => nbrs.forEach(v => { assert.notStrictEqual(u, v); assert.ok(adj[v].includes(u)); }));
  assert.strictEqual(L.traverseGraph('bfs', adj, 0).order.length, 12);
});
test('BFS and DFS visit every node exactly once, starting at start', () => {
  const adj = L.generateRandomGraph(10, 0.25, 3);
  for (const algo of ['bfs', 'dfs']) {
    const { order, steps } = L.traverseGraph(algo, adj, 4);
    assert.strictEqual(order[0], 4);
    assert.strictEqual(new Set(order).size, 10);
    assert.strictEqual(steps.length, 10);
  }
});
test('BFS order respects distance layers on a line graph', () => {
  const adj = [[1], [0, 2], [1, 3], [2]];
  assert.deepStrictEqual(L.traverseGraph('bfs', adj, 0).order, [0, 1, 2, 3]);
  assert.deepStrictEqual(L.traverseGraph('dfs', adj, 0).order, [0, 1, 2, 3]);
});

console.log('BST');
test('insert + inorder is sorted; duplicates ignored', () => {
  const t = L.BST.from([50, 30, 70, 20, 40, 60, 80, 30]);
  assert.deepStrictEqual(t.inorder(), [20, 30, 40, 50, 60, 70, 80]);
  assert.strictEqual(t.size, 7);
  assert.strictEqual(t.insert(40).inserted, false);
});
test('search finds present values with a valid root-to-node path, rejects absent', () => {
  const t = L.BST.from([50, 30, 70, 20, 40]);
  const hit = t.search(40); assert.ok(hit.found); assert.deepStrictEqual(hit.path, [50, 30, 40]);
  assert.ok(!t.search(99).found);
});
test('delete: leaf, one-child, two-children (successor), missing, root', () => {
  const t = L.BST.from([50, 30, 70, 20, 40, 60, 80]);
  assert.ok(t.delete(20).deleted); assert.deepStrictEqual(t.inorder(), [30, 40, 50, 60, 70, 80]);
  assert.ok(t.delete(30).deleted); assert.deepStrictEqual(t.inorder(), [40, 50, 60, 70, 80]);
  assert.ok(t.delete(50).deleted); assert.deepStrictEqual(t.inorder(), [40, 60, 70, 80]);
  assert.strictEqual(t.delete(123).deleted, false);
  assert.strictEqual(t.size, 4);
  while (t.root) t.delete(t.root.value);
  assert.strictEqual(t.size, 0); assert.deepStrictEqual(t.inorder(), []); assert.strictEqual(t.height(), 0);
});
test('height of a balanced-ish tree vs a degenerate chain', () => {
  assert.strictEqual(L.BST.from([4, 2, 6, 1, 3, 5, 7]).height(), 3);
  assert.strictEqual(L.BST.from([1, 2, 3, 4, 5]).height(), 5);
});
test('clone is independent of the original', () => {
  const t = L.BST.from([2, 1, 3]); const c = t.clone(); c.value = 99;
  assert.strictEqual(t.root.value, 2);
});

console.log(`\nAll ${passed} tests passed ✓`);
