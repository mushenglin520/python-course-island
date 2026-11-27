// 點擊地面自動尋路：在可行走格網上執行 A*，再以視線檢查平滑路徑。
export class Pathfinder {
  constructor(world, { min = -112, max = 112, cell = 1 } = {}) {
    this.world = world;
    this.min = min;
    this.cell = cell;
    this.n = Math.ceil((max - min) / cell);
    const N = this.n * this.n;
    this.grid = new Uint8Array(N);
    this.g = new Float32Array(N);
    this.f = new Float32Array(N);
    this.came = new Int32Array(N);
    this.state = new Uint8Array(N);
    this.dirty = true;
  }

  rebuild() {
    const { n, min, cell, world } = this;
    for (let j = 0; j < n; j++) {
      const z = min + (j + 0.5) * cell;
      for (let i = 0; i < n; i++) {
        const x = min + (i + 0.5) * cell;
        this.grid[j * n + i] = world.isWalkable(x, z, 0.5) ? 1 : 0;
      }
    }
    this.dirty = false;
  }

  toCell(x, z) {
    const i = Math.floor((x - this.min) / this.cell), j = Math.floor((z - this.min) / this.cell);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }

  toWorld(idx) {
    const i = idx % this.n, j = Math.floor(idx / this.n);
    return { x: this.min + (i + 0.5) * this.cell, z: this.min + (j + 0.5) * this.cell };
  }

  nearestWalkable(idx, maxR = 6) {
    if (idx < 0) return -1;
    if (this.grid[idx]) return idx;
    const n = this.n, ci = idx % n, cj = Math.floor(idx / n);
    for (let r = 1; r <= maxR; r++) {
      let best = -1, bestD = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          const k = j * n + i;
          const d = di * di + dj * dj;
          if (this.grid[k] && d < bestD) { best = k; bestD = d; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  find(sx, sz, tx, tz) {
    if (this.dirty) this.rebuild();
    const n = this.n;
    const start = this.nearestWalkable(this.toCell(sx, sz), 3);
    const goal = this.nearestWalkable(this.toCell(tx, tz), 6);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [this.toWorld(goal)];

    const { g, f, came, state, grid } = this;
    g.fill(Infinity);
    state.fill(0);
    const gi = goal % n, gj = Math.floor(goal / n);
    const h = (k) => {
      const dx = Math.abs((k % n) - gi), dz = Math.abs(Math.floor(k / n) - gj);
      return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };
    // 二元堆積
    const heap = [];
    const push = (k) => {
      heap.push(k);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (f[heap[p]] <= f[heap[i]]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l;
          if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };

    g[start] = 0;
    f[start] = h(start);
    came[start] = -1;
    push(start);
    state[start] = 1;
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    let iter = 0;
    while (heap.length && iter++ < 60000) {
      const cur = pop();
      if (state[cur] === 2) continue;
      if (cur === goal) break;
      state[cur] = 2;
      const ci = cur % n, cj = Math.floor(cur / n);
      for (const [di, dj, cost] of dirs) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const k = j * n + i;
        if (!grid[k] || state[k] === 2) continue;
        if (di && dj && (!grid[cj * n + i] || !grid[j * n + ci])) continue; // 不切角
        const ng = g[cur] + cost;
        if (ng < g[k]) {
          g[k] = ng;
          f[k] = ng + h(k);
          came[k] = cur;
          state[k] = 1;
          push(k);
        }
      }
    }
    if (g[goal] === Infinity) return null;

    const cells = [];
    for (let k = goal; k !== -1; k = came[k]) cells.push(k);
    cells.reverse();
    const pts = cells.map((k) => this.toWorld(k));
    pts[0] = { x: sx, z: sz };
    const end = this.grid[this.toCell(tx, tz)] ? { x: tx, z: tz } : pts[pts.length - 1];
    pts[pts.length - 1] = end;
    return this.smooth(pts);
  }

  lineOfSight(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(d / 0.4);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.world.isWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.45)) return false;
    }
    return true;
  }

  smooth(pts) {
    if (pts.length <= 2) return pts.slice(1);
    const out = [];
    let anchor = pts[0];
    let i = 1;
    while (i < pts.length) {
      let j = i;
      while (j + 1 < pts.length && this.lineOfSight(anchor, pts[j + 1])) j++;
      out.push(pts[j]);
      anchor = pts[j];
      i = j + 1;
    }
    return out;
  }
}
