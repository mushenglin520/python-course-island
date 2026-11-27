// 簡易碰撞世界：島嶼圓形地面、橋面矩形、靜態障礙物（圓形／旋轉矩形）與橋頭閘門。
// 之後若改用 Rapier.js，只需替換本模組的 isWalkable / move 介面。
export class CollisionWorld {
  constructor() {
    this.islands = [];
    this.bridges = [];
    this.obstacles = [];
    this.buckets = new Map();
    this.bucket = 8;
    this.isLocked = () => false;
    this.version = 0;
  }

  addIsland(id, cx, cz, r) {
    this.islands.push({ id, cx, cz, r });
  }

  addBridge(b) {
    this.bridges.push(b);
  }

  addCircle(x, z, r) {
    this._insert({ type: 'circle', x, z, r, br: r });
  }

  addBox(x, z, hx, hz, rot = 0) {
    this._insert({ type: 'box', x, z, hx, hz, cos: Math.cos(rot), sin: Math.sin(rot), br: Math.hypot(hx, hz) });
  }

  _insert(o) {
    this.obstacles.push(o);
    const s = this.bucket;
    const r = o.br + 1; // 加上角色半徑的安全邊界
    const x0 = Math.floor((o.x - r) / s), x1 = Math.floor((o.x + r) / s);
    const z0 = Math.floor((o.z - r) / s), z1 = Math.floor((o.z + r) / s);
    for (let i = x0; i <= x1; i++) {
      for (let j = z0; j <= z1; j++) {
        const k = i + ',' + j;
        if (!this.buckets.has(k)) this.buckets.set(k, []);
        this.buckets.get(k).push(o);
      }
    }
  }

  // 島嶼代號（若在島上）
  islandAt(x, z) {
    for (const isl of this.islands) {
      const dx = x - isl.cx, dz = z - isl.cz;
      if (dx * dx + dz * dz < (isl.r + 2) * (isl.r + 2)) return isl.id;
    }
    return null;
  }

  _bridgeLocal(b, x, z) {
    const dx = x - b.sx, dz = z - b.sz;
    return { t: dx * b.ux + dz * b.uz, s: -dx * b.uz + dz * b.ux };
  }

  onGround(x, z, rad) {
    for (const isl of this.islands) {
      const dx = x - isl.cx, dz = z - isl.cz, r = isl.r - rad;
      if (dx * dx + dz * dz < r * r) return true;
    }
    for (const b of this.bridges) {
      const { t, s } = this._bridgeLocal(b, x, z);
      if (t >= -1 && t <= b.len + 1 && Math.abs(s) <= b.halfW - rad) return true;
    }
    return false;
  }

  blockedByGate(x, z, rad) {
    for (const b of this.bridges) {
      const lockA = this.isLocked(b.a), lockB = this.isLocked(b.b);
      if (!lockA && !lockB) continue;
      const { t, s } = this._bridgeLocal(b, x, z);
      if (Math.abs(s) > b.halfW + 1.5 + rad) continue;
      if (lockA && t > -1 - rad && t < 3 + rad) return true;
      if (lockB && t > b.len - 3 - rad && t < b.len + 1 + rad) return true;
    }
    return false;
  }

  hitsObstacle(x, z, rad) {
    const k = Math.floor(x / this.bucket) + ',' + Math.floor(z / this.bucket);
    const list = this.buckets.get(k);
    if (!list) return false;
    for (const o of list) {
      const dx = x - o.x, dz = z - o.z;
      if (o.type === 'circle') {
        const r = o.r + rad;
        if (dx * dx + dz * dz < r * r) return true;
      } else {
        const lx = dx * o.cos - dz * o.sin;
        const lz = dx * o.sin + dz * o.cos;
        const ex = Math.max(Math.abs(lx) - o.hx, 0), ez = Math.max(Math.abs(lz) - o.hz, 0);
        if (ex * ex + ez * ez < rad * rad) return true;
      }
    }
    return false;
  }

  isWalkable(x, z, rad = 0.45) {
    return this.onGround(x, z, rad) && !this.hitsObstacle(x, z, rad) && !this.blockedByGate(x, z, rad);
  }

  // 移動並沿牆滑動
  move(pos, dx, dz, rad = 0.45) {
    if (this.isWalkable(pos.x + dx, pos.z + dz, rad)) {
      pos.x += dx; pos.z += dz;
      return true;
    }
    if (Math.abs(dx) > 1e-5 && this.isWalkable(pos.x + dx, pos.z, rad)) {
      pos.x += dx;
      return true;
    }
    if (Math.abs(dz) > 1e-5 && this.isWalkable(pos.x, pos.z + dz, rad)) {
      pos.z += dz;
      return true;
    }
    return false;
  }
}
