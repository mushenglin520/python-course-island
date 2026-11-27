// 世界配置：由 islands.json 的島嶼座標推算大樓、入口、橋樑與出生點位置。
export const ISLAND_R = 40; // 沙灘外緣
export const GRASS_R = 34; // 草地外緣
export const WALK_R = 38.6; // 可行走半徑（海岸碰撞）
export const PLAZA_R = 9; // 中央廣場
export const BUILDING_DIST = 21; // 大樓中心距島心
export const ENTRANCE_DIST = 13.2; // 入口觸發點距島心
export const BRIDGE_INSET = 37; // 橋面起點距島心
export const BRIDGE_HALF_W = 2.6;

const DEG = Math.PI / 180;

export function computeLayout(data) {
  const islands = new Map();
  const ordered = data.islands;
  ordered.forEach((isl, i) => {
    const [cx, cz] = isl.position;
    const out = Math.atan2(cz, cx); // 由世界中心指向島嶼的方向
    const prev = ordered[(i - 1 + ordered.length) % ordered.length];
    const next = ordered[(i + 1) % ordered.length];
    const bridgeAngles = [prev, next].map((n) => Math.atan2(n.position[1] - cz, n.position[0] - cx));
    islands.set(isl.id, { id: isl.id, cx, cz, out, inward: out + Math.PI, bridgeAngles, color: isl.color });
  });

  const buildings = new Map();
  for (const isl of ordered) {
    const L = islands.get(isl.id);
    const list = data.buildingsOfIsland(isl.id);
    const angles = [L.out - 80 * DEG, L.out, L.out + 80 * DEG];
    list.forEach((b, i) => {
      const a = angles[i];
      const c = Math.cos(a), s = Math.sin(a);
      buildings.set(b.id, {
        id: b.id,
        islandId: isl.id,
        angle: a,
        x: L.cx + c * BUILDING_DIST,
        z: L.cz + s * BUILDING_DIST,
        rotY: Math.atan2(-c, -s), // 讓大樓正面（local +z）朝向廣場
        entrance: { x: L.cx + c * ENTRANCE_DIST, z: L.cz + s * ENTRANCE_DIST },
        arrive: { x: L.cx + c * (ENTRANCE_DIST - 2.2), z: L.cz + s * (ENTRANCE_DIST - 2.2) },
        faceToBuilding: Math.atan2(c, s),
      });
    });
  }

  const bridges = [];
  for (let i = 0; i < ordered.length; i++) {
    const a = islands.get(ordered[i].id);
    const b = islands.get(ordered[(i + 1) % ordered.length].id);
    const dx = b.cx - a.cx, dz = b.cz - a.cz;
    const dist = Math.hypot(dx, dz);
    const ux = dx / dist, uz = dz / dist;
    bridges.push({
      a: a.id,
      b: b.id,
      ux, uz,
      sx: a.cx + ux * BRIDGE_INSET,
      sz: a.cz + uz * BRIDGE_INSET,
      len: dist - BRIDGE_INSET * 2,
      halfW: BRIDGE_HALF_W,
    });
  }

  const A = islands.get(ordered[0].id);
  const spawnDir = A.inward;
  const spawn = {
    x: A.cx + Math.cos(spawnDir) * 5,
    z: A.cz + Math.sin(spawnDir) * 5,
    facing: Math.atan2(Math.cos(A.out), Math.sin(A.out)),
  };

  return { islands, buildings, bridges, spawn };
}

export function polar(cx, cz, angle, r) {
  return { x: cx + Math.cos(angle) * r, z: cz + Math.sin(angle) * r };
}
