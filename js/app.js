/* DSA Visualizer Pro — UI layer. All algorithm logic lives in logic.js. */
(function () {
  'use strict';
  const L = window.DSALogic;
  const $ = id => document.getElementById(id);
  const state = { mode: 'sorting', steps: [], index: 0, timer: null, playing: false, render: () => {} };

  /* ---------- shared player ---------- */
  function delayMs() { return Math.round(650 - ($('speed').value / 100) * 610); } // 650ms .. 40ms
  function updateSpeedLabel() { $('speedLabel').textContent = (650 / delayMs()).toFixed(1) + '×'; }
  function setSteps(steps, render) {
    stop(); state.steps = steps; state.index = 0; state.render = render; show();
  }
  function show() {
    const step = state.steps[state.index];
    $('stepLabel').textContent = `Step ${state.steps.length ? state.index + 1 : 0} / ${state.steps.length}`;
    $('progressBar').style.width = state.steps.length > 1 ? (state.index / (state.steps.length - 1)) * 100 + '%' : '0%';
    $('btnPrev').disabled = state.index <= 0;
    $('btnNext').disabled = state.index >= state.steps.length - 1;
    if (step) {
      if (step.message) $('message').textContent = step.message;
      if (step.comparisons != null) $('cntComparisons').textContent = step.comparisons;
      if (step.swaps != null) $('cntSwaps').textContent = step.swaps;
      if (step.visitedCount != null) $('cntVisited').textContent = step.visitedCount;
      highlightPseudo(step.line);
    }
    state.render(step);
  }
  function stop() { state.playing = false; clearInterval(state.timer); $('btnPlay').textContent = '▶ Play'; }
  function play() {
    if (state.playing) { stop(); return; }
    if (state.index >= state.steps.length - 1) state.index = 0;
    state.playing = true; $('btnPlay').textContent = '⏸ Pause';
    clearInterval(state.timer);
    state.timer = setInterval(() => {
      if (state.index >= state.steps.length - 1) { stop(); return; }
      state.index++; show();
    }, delayMs());
  }
  $('btnPlay').onclick = play;
  $('btnNext').onclick = () => { stop(); if (state.index < state.steps.length - 1) { state.index++; show(); } };
  $('btnPrev').onclick = () => { stop(); if (state.index > 0) { state.index--; show(); } };
  $('btnReset').onclick = () => { stop(); state.index = 0; show(); };
  $('speed').oninput = () => { updateSpeedLabel(); if (state.playing) { stop(); play(); } };
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); play(); }
    if (e.key === 'ArrowRight') $('btnNext').click();
    if (e.key === 'ArrowLeft') $('btnPrev').click();
  });

  /* ---------- sidebar ---------- */
  function setMeta(algoKey) {
    const c = L.COMPLEXITY[algoKey];
    $('algoName').textContent = c.name; $('cxTime').textContent = c.time;
    $('cxSpace').textContent = c.space; $('cxStable').textContent = c.stable;
    $('pseudocode').innerHTML = (L.PSEUDOCODE[algoKey] || []).map(l => `<li>${l.replace(/</g, '&lt;')}</li>`).join('');
    $('cntComparisons').textContent = 0; $('cntSwaps').textContent = 0; $('cntVisited').textContent = 0;
  }
  function highlightPseudo(line) {
    [...$('pseudocode').children].forEach((li, i) => li.classList.toggle('active', i === line));
  }

  /* ---------- tabs ---------- */
  document.querySelectorAll('.tab').forEach(tab => tab.onclick = () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    state.mode = tab.dataset.mode;
    $('panel-' + state.mode).classList.add('active');
    ({ sorting: initSorting, pathfinding: initPath, graph: initGraph, bst: initBST })[state.mode]();
  });

  /* ================= SORTING ================= */
  let sortArray = L.randomArray(28, 5, 100);
  function initSorting() {
    const algo = $('sortAlgo').value; setMeta(algo);
    $('cntSwapsLabel').textContent = algo === 'merge' ? 'writes' : 'swaps / writes';
    setSteps(L.SORTING[algo](sortArray), step => {
      if (!step) return;
      const max = Math.max(...step.array, 1);
      $('bars').innerHTML = step.array.map((v, i) => {
        let cls = 'bar';
        if (step.sorted.includes(i)) cls += ' sorted';
        if (step.comparing.includes(i)) cls += ' compare';
        if (step.swapping && step.swapping.includes(i)) cls += ' swap';
        if (step.pivot === i) cls += ' pivot';
        return `<div class="${cls}" style="height:${(v / max) * 100}%"><span>${step.array.length <= 34 ? v : ''}</span></div>`;
      }).join('');
      $('cntVisited').textContent = step.sorted.length;
    });
  }
  $('sortAlgo').onchange = initSorting;
  $('sortSize').oninput = e => { $('sortSizeLabel').textContent = e.target.value; sortArray = L.randomArray(+e.target.value, 5, 100); initSorting(); };
  $('btnNewArray').onclick = () => { sortArray = L.randomArray(+$('sortSize').value, 5, 100); initSorting(); };
  $('btnCustomArray').onclick = () => {
    const vals = $('customArray').value.split(/[\s,]+/).map(Number).filter(v => Number.isFinite(v) && v > 0).slice(0, 60);
    if (vals.length < 2) { $('message').textContent = 'Enter at least 2 positive numbers, e.g. 42, 7, 19, 3'; return; }
    sortArray = vals; initSorting();
  };

  /* ================= PATHFINDING ================= */
  const ROWS = 16, COLS = 28;
  const grid = { walls: new Set(), weights: new Set(), start: [8, 3], end: [8, 24], drawing: false };
  const gkey = (r, c) => r + ',' + c;
  function buildGrid() {
    const el = $('grid'); el.style.gridTemplateColumns = `repeat(${COLS},1fr)`; el.innerHTML = '';
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const d = document.createElement('div');
      d.className = 'cell'; d.dataset.r = r; d.dataset.c = c;
      d.onmousedown = e => { e.preventDefault(); grid.drawing = true; paint(r, c); };
      d.onmouseenter = () => { if (grid.drawing) paint(r, c); };
      d.ontouchstart = e => { e.preventDefault(); paint(r, c); };
      el.appendChild(d);
    }
    paintGrid(new Set(), new Set());
  }
  document.addEventListener('mouseup', () => grid.drawing = false);
  function paint(r, c) {
    const mode = $('drawMode').value, k = gkey(r, c);
    const isStart = r === grid.start[0] && c === grid.start[1], isEnd = r === grid.end[0] && c === grid.end[1];
    if (mode === 'start' && !isEnd) { grid.start = [r, c]; grid.walls.delete(k); grid.weights.delete(k); }
    else if (mode === 'end' && !isStart) { grid.end = [r, c]; grid.walls.delete(k); grid.weights.delete(k); }
    else if (mode === 'wall' && !isStart && !isEnd) { grid.walls.add(k); grid.weights.delete(k); }
    else if (mode === 'weight' && !isStart && !isEnd) { grid.weights.add(k); grid.walls.delete(k); }
    else if (mode === 'erase') { grid.walls.delete(k); grid.weights.delete(k); }
    stop();
    state.steps = [{ message: 'Grid edited — press Run.', line: 0, visitedCount: 0, comparisons: 0, swaps: 0 }];
    state.index = 0; state.render = () => paintGrid(new Set(), new Set()); show();
  }
  function paintGrid(visitedSet, pathSet) {
    [...$('grid').children].forEach(cell => {
      const r = +cell.dataset.r, c = +cell.dataset.c, k = gkey(r, c);
      cell.className = 'cell' + (grid.walls.has(k) ? ' wall' : '') + (grid.weights.has(k) ? ' weight' : '')
        + (visitedSet.has(k) ? ' visited' : '') + (pathSet.has(k) ? ' path' : '')
        + (r === grid.start[0] && c === grid.start[1] ? ' start' : '')
        + (r === grid.end[0] && c === grid.end[1] ? ' end' : '');
      cell.textContent = r === grid.start[0] && c === grid.start[1] ? 'S'
        : r === grid.end[0] && c === grid.end[1] ? 'E' : grid.weights.has(k) ? '5' : '';
    });
  }
  function initPath() {
    setMeta($('pathAlgo').value); buildGrid();
    setSteps([{ message: 'Draw walls/weights, then press Run.', line: 0, visitedCount: 0, comparisons: 0, swaps: 0 }], () => paintGrid(new Set(), new Set()));
  }
  function runPath() {
    const algo = $('pathAlgo').value; setMeta(algo);
    const res = L.pathfind(algo, ROWS, COLS, grid.walls, grid.start, grid.end, grid.weights);
    const steps = res.visited.map(([r, c], i) => ({
      visitedUpTo: i + 1, pathUpTo: 0, visitedCount: i + 1, comparisons: i + 1, swaps: 0,
      line: algo === 'bfs' ? 2 : 3, message: `Exploring (${r}, ${c}) — ${i + 1} cells visited`
    }));
    res.path.forEach(([r, c], i) => steps.push({
      visitedUpTo: res.visited.length, pathUpTo: i + 1, visitedCount: res.visited.length,
      comparisons: res.explored, swaps: i + 1, line: 4,
      message: i === res.path.length - 1
        ? `Path found ✓ length ${res.path.length} cells · cost ${res.cost} · explored ${res.explored}`
        : `Tracing shortest path… ${i + 1}/${res.path.length}`
    }));
    if (!res.path.length) steps.push({ visitedUpTo: res.visited.length, pathUpTo: 0, visitedCount: res.visited.length, comparisons: res.explored, swaps: 0, line: 1, message: 'No path exists — the end is walled off. Erase some walls and retry.' });
    setSteps(steps.length ? steps : [{ message: 'Nothing to explore.', line: 0 }], step => {
      if (!step) return;
      paintGrid(new Set(res.visited.slice(0, step.visitedUpTo).map(([r, c]) => gkey(r, c))),
                new Set(res.path.slice(0, step.pathUpTo).map(([r, c]) => gkey(r, c))));
    });
    $('cntSwapsLabel').textContent = 'path cells';
  }
  $('pathAlgo').onchange = () => { setMeta($('pathAlgo').value); };
  $('btnRunPath').onclick = runPath;
  $('btnClearWalls').onclick = () => { grid.walls.clear(); grid.weights.clear(); initPath(); };
  $('btnMaze').onclick = () => {
    grid.walls.clear(); grid.weights.clear();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const k = gkey(r, c);
      if ((r === grid.start[0] && c === grid.start[1]) || (r === grid.end[0] && c === grid.end[1])) continue;
      if (Math.random() < 0.24) grid.walls.add(k); else if (Math.random() < 0.05) grid.weights.add(k);
    }
    initPath(); $('message').textContent = 'Random maze ready — press Run.';
  };

  /* ================= GRAPH ================= */
  let adj = L.generateRandomGraph(9, 0.18), graphStart = 0, edgePick = null;
  function nodePos(i, n, w, h) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [w / 2 + Math.cos(a) * Math.min(w, h) * 0.38, h / 2 + Math.sin(a) * Math.min(w, h) * 0.38];
  }
  function drawGraph(visitedOrder, current) {
    const cv = $('graphCanvas'), ctx = cv.getContext('2d'), n = adj.length;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const pos = adj.map((_, i) => nodePos(i, n, cv.width, cv.height));
    ctx.lineWidth = 2;
    adj.forEach((nbrs, u) => nbrs.forEach(v => {
      if (v <= u) return;
      const hot = visitedOrder.includes(u) && visitedOrder.includes(v);
      ctx.strokeStyle = hot ? '#2ee6a8' : '#33406e';
      ctx.beginPath(); ctx.moveTo(...pos[u]); ctx.lineTo(...pos[v]); ctx.stroke();
    }));
    pos.forEach(([x, y], i) => {
      ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.fillStyle = i === current ? '#ff5d7a' : visitedOrder.includes(i) ? '#2ee6a8' : i === graphStart ? '#ffb020' : '#222c55';
      ctx.fill(); ctx.strokeStyle = edgePick === i ? '#fff' : '#6c8cff'; ctx.lineWidth = edgePick === i ? 4 : 2; ctx.stroke();
      ctx.fillStyle = visitedOrder.includes(i) || i === graphStart || i === current ? '#0b1020' : '#e8ecff';
      ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(i, x, y);
      const ord = visitedOrder.indexOf(i);
      if (ord >= 0) { ctx.fillStyle = '#9aa7d4'; ctx.font = '12px system-ui'; ctx.fillText('#' + (ord + 1), x, y - 38); }
    });
  }
  function initGraph() {
    setMeta($('graphAlgo').value); $('cntSwapsLabel').textContent = 'frontier size';
    $('graphOrder').textContent = '—';
    setSteps([{ message: `Graph with ${adj.length} nodes. Start = ${graphStart}. Press Run.`, line: 0, visitedCount: 0, comparisons: 0, swaps: 0 }],
      () => drawGraph([], -1));
  }
  function runGraph() {
    const algo = $('graphAlgo').value; setMeta(algo);
    const { order, steps: raw } = L.traverseGraph(algo, adj, graphStart);
    const steps = raw.map((s, i) => ({
      order: s.order, node: s.node, visitedCount: s.order.length, comparisons: i + 1,
      swaps: s.frontier.length, line: algo === 'bfs' ? 2 : 3,
      message: s.message + (i === raw.length - 1 ? ` — done, visited ${order.length}/${adj.length}` : '')
    }));
    setSteps(steps, step => { if (step) { drawGraph(step.order, step.node); $('graphOrder').textContent = step.order.join(' → '); } });
  }
  $('graphAlgo').onchange = initGraph;
  $('graphSize').oninput = e => { $('graphSizeLabel').textContent = e.target.value; adj = L.generateRandomGraph(+e.target.value, 0.18); graphStart = 0; initGraph(); };
  $('btnRandomGraph').onclick = () => { adj = L.generateRandomGraph(+$('graphSize').value, 0.18); graphStart = 0; edgePick = null; initGraph(); };
  $('btnAddNode').onclick = () => {
    if (adj.length >= 18) { $('message').textContent = 'Max 18 nodes for readability.'; return; }
    adj.push([]); const v = adj.length - 1, u = Math.floor(Math.random() * v);
    adj[u].push(v); adj[v].push(u); initGraph();
  };
  $('btnRunGraph').onclick = runGraph;
  $('graphCanvas').onclick = e => {
    const cv = $('graphCanvas'), rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) * cv.width / rect.width, y = (e.clientY - rect.top) * cv.height / rect.height;
    const hit = adj.findIndex((_, i) => { const [nx, ny] = nodePos(i, adj.length, cv.width, cv.height); return Math.hypot(nx - x, ny - y) <= 30; });
    if (hit < 0) return;
    if ($('edgeMode').checked) {
      if (edgePick === null) { edgePick = hit; $('message').textContent = `Node ${hit} picked — click another node to connect.`; drawGraph([], -1); }
      else if (edgePick !== hit) {
        if (!adj[edgePick].includes(hit)) { adj[edgePick].push(hit); adj[hit].push(edgePick); adj.forEach(l => l.sort((a, b) => a - b)); }
        $('message').textContent = `Edge ${edgePick}—${hit} added.`; edgePick = null; initGraph();
      }
    } else { graphStart = hit; initGraph(); }
  };

  /* ================= BST ================= */
  let bst = L.BST.from([50, 30, 70, 20, 40, 60, 80, 35]);
  function drawBST(root, highlight, foundValue) {
    const cv = $('bstCanvas'), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!root) { ctx.fillStyle = '#9aa7d4'; ctx.font = '18px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Empty tree — insert a value.', cv.width / 2, cv.height / 2); return; }
    // x from inorder rank, y from depth ⇒ never overlaps
    const pos = new Map(); let rank = 0, total = 0;
    (function count(n) { if (n) { total++; count(n.left); count(n.right); } })(root);
    (function layout(n, depth) { if (!n) return; layout(n.left, depth + 1); pos.set(n, [(rank++ + 0.5) / total * cv.width, 55 + depth * 82]); layout(n.right, depth + 1); })(root, 0);
    ctx.lineWidth = 2; ctx.strokeStyle = '#33406e';
    (function edges(n) { if (!n) return; [n.left, n.right].forEach(ch => { if (ch) { ctx.beginPath(); ctx.moveTo(...pos.get(n)); ctx.lineTo(...pos.get(ch)); ctx.stroke(); edges(ch); } }); })(root);
    pos.forEach(([x, y], n) => {
      ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2);
      ctx.fillStyle = n.value === foundValue ? '#2ee6a8' : highlight.includes(n.value) ? '#ffd166' : '#222c55';
      ctx.fill(); ctx.strokeStyle = '#6c8cff'; ctx.stroke();
      ctx.fillStyle = highlight.includes(n.value) || n.value === foundValue ? '#0b1020' : '#e8ecff';
      ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.value, x, y);
    });
  }
  function bstSteps(rootSnapshot, path, finalMessage, foundValue) {
    const steps = path.map((v, i) => ({
      highlight: path.slice(0, i + 1), found: null, visitedCount: i + 1, comparisons: i + 1, swaps: bst.size,
      line: 0, message: `Compare with ${v}…`
    }));
    steps.push({ highlight: path, found: foundValue, visitedCount: path.length, comparisons: path.length, swaps: bst.size, line: 3, message: finalMessage });
    setSteps(steps, step => { if (step) drawBST(rootSnapshot, step.highlight, step.found); });
    $('bstInorder').textContent = bst.inorder().join(', ') || '—';
  }
  function initBST() {
    setMeta('bst'); $('cntSwapsLabel').textContent = 'tree size';
    $('bstInorder').textContent = bst.inorder().join(', ') || '—';
    const snapRoot = bst.clone();
    setSteps([{ message: `BST with ${bst.size} nodes, height ${bst.height()}. Insert / search / delete a value.`, line: 0, visitedCount: 0, comparisons: 0, swaps: bst.size }],
      () => drawBST(snapRoot, [], null));
  }
  function bstValue() { const v = parseInt($('bstValue').value, 10); return Number.isFinite(v) ? v : null; }
  $('btnBstInsert').onclick = () => { const v = bstValue(); if (v === null) return;
    const r = bst.insert(v);
    bstSteps(bst.clone(), r.path, r.inserted ? `Inserted ${v} ✓ (size ${bst.size}, height ${bst.height()})` : `${v} already exists — duplicates are ignored.`, r.inserted ? v : null); };
  $('btnBstSearch').onclick = () => { const v = bstValue(); if (v === null) return;
    const r = bst.search(v);
    bstSteps(bst.clone(), r.path, r.found ? `Found ${v} in ${r.path.length} comparison(s) ✓` : `${v} not in the tree (searched ${r.path.length} node(s)).`, r.found ? v : null); };
  $('btnBstDelete').onclick = () => { const v = bstValue(); if (v === null) return;
    const before = bst.clone(); const r = bst.delete(v);
    if (!r.deleted) { bstSteps(before, r.path, `${v} not found — nothing deleted.`, null); return; }
    bstSteps(bst.clone(), r.path.filter(x => x !== v), `Deleted ${v} ✓ (size ${bst.size}, height ${bst.height()})`, null); };
  $('btnBstRandom').onclick = () => { bst = L.BST.from(L.randomArray(9, 5, 99)); initBST(); };
  $('btnBstClear').onclick = () => { bst = new L.BST(); initBST(); };
  $('btnBstInorder').onclick = () => {
    const order = bst.inorder(), snapRoot = bst.clone(); setMeta('bst');
    const steps = order.map((v, i) => ({ highlight: order.slice(0, i + 1), found: v, visitedCount: i + 1, comparisons: i + 1, swaps: bst.size, line: 0, message: `Inorder visit ${v} — output so far: ${order.slice(0, i + 1).join(', ')}` }));
    setSteps(steps.length ? steps : [{ message: 'Tree is empty.', line: 0 }], step => { if (step) drawBST(snapRoot, step.highlight, step.found); });
  };

  updateSpeedLabel();
  initSorting();
})();
