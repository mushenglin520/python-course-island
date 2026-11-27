import * as THREE from 'three';
import { mat, add, B, C, seeded, shade } from './materials.js';
import { makeLabel } from './labels.js';
import { ISLAND_R, GRASS_R, WALK_R, PLAZA_R, BUILDING_DIST, ENTRANCE_DIST } from './layout.js';

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function jitterRadial(geo, rand, amt, minY = -Infinity) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01 || y < minY) continue;
    const k = 1 + (rand() - 0.5) * amt;
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
}

export function createIslands(scene, data, layout, world) {
  const rand = seeded(2024);
  const animated = [];
  const trees = { cone: [], round: [], trunk: [] };
  const rocks = [];
  const bushes = [];
  const flowers = [];
  const dummy = new THREE.Object3D();

  for (const isl of data.islands) {
    const L = layout.islands.get(isl.id);
    const g = new THREE.Group();
    g.position.set(L.cx, 0, L.cz);
    scene.add(g);
    world.addIsland(isl.id, L.cx, L.cz, WALK_R);

    // 沙灘與島基
    const baseGeo = C(ISLAND_R, ISLAND_R - 8, 7, 16);
    jitterRadial(baseGeo, rand, 0.05);
    const base = add(g, baseGeo, '#f1d39a', 0, -3.55, 0, { shadow: false });
    base.receiveShadow = true;
    const cliffGeo = C(ISLAND_R - 7.5, ISLAND_R - 14, 6, 14);
    jitterRadial(cliffGeo, rand, 0.12);
    add(g, cliffGeo, '#b9a07a', 0, -9.5, 0, { shadow: false });

    // 草地
    const grassGeo = C(GRASS_R, GRASS_R + 1.5, 0.6, 16);
    jitterRadial(grassGeo, rand, 0.04);
    const grass = add(g, grassGeo, '#86d16f', 0, -0.3, 0, { shadow: false });
    grass.receiveShadow = true;

    // 中央廣場與島嶼主色環
    add(g, C(PLAZA_R + 0.8, PLAZA_R + 0.8, 0.1, 12), isl.color, 0, 0.05, 0, { shadow: false });
    add(g, C(PLAZA_R, PLAZA_R, 0.14, 12), '#f1ead8', 0, 0.08, 0, { shadow: false });
    add(g, C(PLAZA_R - 3, PLAZA_R - 3, 0.16, 12), '#e6dcc4', 0, 0.09, 0, { shadow: false });

    // 中央紀念柱與旋轉寶石
    add(g, C(1.5, 1.7, 0.6, 8), '#d8d2c2', 0, 0.4, 0);
    add(g, C(0.45, 0.85, 4, 4), isl.color, 0, 2.7, 0, { ry: Math.PI / 4 });
    const gem = add(g, new THREE.OctahedronGeometry(0.9, 0), shade(isl.color, 0.15), 0, 6, 0, {
      mat: { emissive: isl.color, emissiveIntensity: 0.5, roughness: 0.3 },
    });
    animated.push((t) => {
      gem.rotation.y = t * 1.2;
      gem.position.y = 6 + Math.sin(t * 2) * 0.3;
    });
    world.addCircle(L.cx, L.cz, 1.7);

    const label = makeLabel({ text: isl.name, sub: isl.range, color: isl.color, height: 3 });
    label.sprite.position.set(0, 9.5, 0);
    g.add(label.sprite);

    // 步道：廣場 → 各大樓入口、廣場 → 橋頭
    const pathMat = '#ecdcb4';
    const paths = [];
    for (const b of data.buildingsOfIsland(isl.id)) {
      const P = layout.buildings.get(b.id);
      paths.push({ a: P.angle, from: PLAZA_R - 0.5, to: BUILDING_DIST - 5, w: 3.2 });
    }
    for (const a of L.bridgeAngles) paths.push({ a, from: PLAZA_R - 0.5, to: ISLAND_R + 0.2, w: 4.2, bridge: true });
    for (const p of paths) {
      const len = p.to - p.from, mid = (p.to + p.from) / 2;
      const dx = Math.cos(p.a), dz = Math.sin(p.a);
      const m = add(g, B(p.w, 0.08, len), pathMat, dx * mid, 0.04, dz * mid, { shadow: false });
      m.rotation.y = Math.atan2(dx, dz);
      // 步道兩側小石燈
      if (!p.bridge) {
        for (const side of [-1, 1]) {
          const ox = dx * (p.to - 1) + -dz * side * 2.2, oz = dz * (p.to - 1) + dx * side * 2.2;
          add(g, C(0.12, 0.16, 1.1, 6), '#8c8c8c', ox, 0.55, oz);
          add(g, B(0.38, 0.38, 0.38), '#fff6c8', ox, 1.25, oz, { mat: { emissive: '#ffe58a', emissiveIntensity: 0.6 } });
          world.addCircle(L.cx + ox, L.cz + oz, 0.3);
        }
      }
    }

    // 樹木、灌木、花朵與岩石（避開步道與建築）
    const keepOut = (x, z, margin) => {
      const r = Math.hypot(x, z);
      if (r < PLAZA_R + 2) return true;
      for (const p of paths) {
        const ex = Math.cos(p.a) * p.to, ez = Math.sin(p.a) * p.to;
        if (distToSegment(x, z, 0, 0, ex, ez) < p.w / 2 + margin) return true;
      }
      for (const b of data.buildingsOfIsland(isl.id)) {
        const P = layout.buildings.get(b.id);
        if (Math.hypot(x - (P.x - L.cx), z - (P.z - L.cz)) < 8.6 + margin * 0.3) return true;
        const ex = P.entrance.x - L.cx, ez = P.entrance.z - L.cz;
        if (Math.hypot(x - ex, z - ez) < 4.5) return true;
      }
      if (isl.order === 1 && Math.hypot(x, z) < 14) return true;
      return false;
    };
    const placed = [];
    let tries = 0;
    while (placed.length < 46 && tries++ < 900) {
      const a = rand() * Math.PI * 2, r = PLAZA_R + 3 + rand() * (GRASS_R - PLAZA_R - 4.5);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (keepOut(x, z, 1.6)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 2.7)) continue;
      placed.push({ x, z });
      const s = 0.8 + rand() * 0.6, rot = rand() * Math.PI;
      const wx = L.cx + x, wz = L.cz + z;
      trees.trunk.push({ x: wx, z: wz, s, rot });
      (rand() < 0.55 ? trees.cone : trees.round).push({ x: wx, z: wz, s, rot, tint: rand() });
      world.addCircle(wx, wz, 0.55 * s + 0.15);
    }
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2, r = PLAZA_R + 2 + rand() * (GRASS_R - PLAZA_R - 3);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (keepOut(x, z, 0.6)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6)) continue;
      if (i % 2) bushes.push({ x: L.cx + x, z: L.cz + z, s: 0.6 + rand() * 0.6, rot: rand() * 3 });
      else flowers.push({ x: L.cx + x, z: L.cz + z, c: Math.floor(rand() * 4) });
    }
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      if (L.bridgeAngles.some((ba) => Math.abs(Math.atan2(Math.sin(a - ba), Math.cos(a - ba))) < 0.2)) continue;
      const r = GRASS_R + 1.2 + rand() * 3.5;
      const x = L.cx + Math.cos(a) * r, z = L.cz + Math.sin(a) * r;
      const s = 0.6 + rand() * 0.9;
      rocks.push({ x, z, s, rot: rand() * 3 });
      if (r < WALK_R + 0.5) world.addCircle(x, z, 0.65 * s);
    }

    // 入口前的小告示牌底座標示
    for (const b of data.buildingsOfIsland(isl.id)) {
      const P = layout.buildings.get(b.id);
      const ex = P.entrance.x - L.cx, ez = P.entrance.z - L.cz;
      const ring = add(g, new THREE.RingGeometry(1.6, 2.1, 20), isl.color, ex, 0.12, ez, {
        shadow: false,
        mat: { emissive: isl.color, emissiveIntensity: 0.6, side: THREE.DoubleSide },
      });
      ring.rotation.x = -Math.PI / 2;
      animated.push((t) => {
        const k = 1 + Math.sin(t * 3 + P.angle) * 0.06;
        ring.scale.set(k, k, k);
      });
    }
  }

  // 以 InstancedMesh 繪製大量樹木，減少 draw call
  const inst = (geo, material, list, setup) => {
    const m = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((it, i) => {
      setup(it, dummy);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const trunkGeo = C(0.2, 0.3, 1.6, 5); trunkGeo.translate(0, 0.8, 0);
  const coneGeo = new THREE.ConeGeometry(1.35, 3, 6); coneGeo.translate(0, 2.9, 0);
  const roundGeo = new THREE.IcosahedronGeometry(1.45, 0); roundGeo.translate(0, 2.6, 0);
  const place = (it, d) => { d.position.set(it.x, 0, it.z); d.rotation.set(0, it.rot, 0); d.scale.setScalar(it.s); };
  inst(trunkGeo, mat('#8a5a3b'), trees.trunk, place);
  const coneMesh = inst(coneGeo, mat('#ffffff'), trees.cone, place);
  const roundMesh = inst(roundGeo, mat('#ffffff'), trees.round, place);
  const greens = ['#3f9e4d', '#4caf50', '#2e8b57', '#5cbf60'].map((c) => new THREE.Color(c));
  const roundGreens = ['#6cc24a', '#8bd450', '#4fa84a', '#f2a65a'].map((c) => new THREE.Color(c));
  trees.cone.forEach((t, i) => coneMesh.setColorAt(i, greens[Math.floor(t.tint * greens.length)]));
  trees.round.forEach((t, i) => roundMesh.setColorAt(i, roundGreens[Math.floor(t.tint * 3.3)]));
  inst(new THREE.DodecahedronGeometry(0.8, 0), mat('#9aa3a8'), rocks, (it, d) => {
    d.position.set(it.x, 0.1, it.z); d.rotation.set(it.rot, it.rot * 2, 0); d.scale.set(it.s, it.s * 0.75, it.s);
  });
  inst(new THREE.IcosahedronGeometry(0.7, 0), mat('#5fb85a'), bushes, (it, d) => {
    d.position.set(it.x, 0.35 * it.s, it.z); d.rotation.set(0, it.rot, 0); d.scale.set(it.s, it.s * 0.8, it.s);
  });
  const flowerColors = ['#ff6b8b', '#ffd23f', '#ffffff', '#b388ff'];
  flowerColors.forEach((c, ci) => {
    const list = flowers.filter((f) => f.c === ci);
    if (!list.length) return;
    const m = inst(new THREE.OctahedronGeometry(0.2, 0), mat(c, { emissive: c, emissiveIntensity: 0.15 }), list, (it, d) => {
      d.position.set(it.x, 0.3, it.z); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
    });
    m.castShadow = false;
  });

  return {
    update(t) {
      for (const fn of animated) fn(t);
    },
  };
}
