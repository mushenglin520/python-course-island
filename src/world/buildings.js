import * as THREE from 'three';
import { mat, add, B, C, shade } from './materials.js';
import { makeLabel, FONT } from './labels.js';
import { tryLoadGLB } from './models.js';

// 十二棟主題大樓：初期以幾何物件建模，每棟可用 public/models/buildings/{id}.glb 替換
const GLASS = { transparent: true, opacity: 0.72, roughness: 0.15, metalness: 0.1 };
const LIGHT = (c, i = 0.6) => ({ emissive: c, emissiveIntensity: i });

function prism(w, h, depth) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

function base(g) {
  add(g, B(11, 0.3, 10), '#d9dde3', 0, 0.15, 0);
  add(g, B(4.2, 0.16, 1.4), '#cfd4da', 0, 0.08, 5.6);
}

function door(g, z, color, x = 0, y0 = 0.3, w = 1.8) {
  add(g, B(w, 2.6, 0.22), '#33465a', x, y0 + 1.3, z + 0.08);
  add(g, B(w * 0.08, 2.3, 0.05), '#9fd8ff', x, y0 + 1.3, z + 0.2, { mat: LIGHT('#9fd8ff', 0.3) });
  add(g, B(w + 1, 0.25, 1.1), color, x, y0 + 2.85, z + 0.5);
}

function windows(g, z, xs, ys, c = '#bfe6ff') {
  for (const x of xs) for (const y of ys) add(g, B(1, 1.1, 0.1), c, x, y, z + 0.06, { mat: LIGHT('#7cc8ff', 0.25), shadow: false });
}

function textPanel(text, color, w = 3, h = 1.5) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#ffffff'; ctx.font = `bold 72px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

// 每種造型回傳 { height, anim(t) }
const STYLES = {
  '01'(g, c) {
    add(g, B(9, 5.5, 7), '#f4f7fb', 0, 3.05, -0.8);
    add(g, B(9.1, 0.6, 7.1), c, 0, 5.4, -0.8);
    add(g, new THREE.SphereGeometry(3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#9fd8ff', 0, 5.7, -0.8, { mat: GLASS });
    add(g, C(0.08, 0.08, 1.6, 4), '#888888', 0, 9.3, -0.8);
    const orb = add(g, new THREE.IcosahedronGeometry(0.35, 0), c, 0, 10.2, -0.8, { mat: LIGHT(c, 0.8) });
    for (const x of [-3.5, -1.7, 1.7, 3.5]) add(g, C(0.28, 0.32, 4.6, 6), '#ffffff', x, 2.6, 3.6);
    add(g, B(8.4, 0.4, 1.8), c, 0, 5.05, 3.4);
    door(g, 2.7, c);
    windows(g, -4.3, [], []);
    return { height: 10.5, anim: (t) => { orb.position.y = 10.2 + Math.sin(t * 2) * 0.2; } };
  },
  '02'(g, c) {
    add(g, B(9, 4.5, 7), '#eef6ff', 0, 2.55, -0.8);
    add(g, B(9.1, 0.4, 7.1), c, 0, 4.6, -0.8);
    add(g, B(5.5, 2.6, 5), '#ffffff', -1.4, 6.1, -1.3);
    add(g, C(0.95, 0.95, 2.2, 8), '#7be0a8', 2.6, 5.9, -1, { mat: { ...GLASS, ...LIGHT('#3ddc84', 0.3) } });
    add(g, C(0.35, 0.35, 1, 8), '#d9f7e6', 2.6, 7.5, -1, { mat: GLASS });
    const bubbles = [];
    for (let i = 0; i < 3; i++) bubbles.push(add(g, new THREE.IcosahedronGeometry(0.18, 0), '#c8ffe0', 2.6, 8, -1, { mat: LIGHT('#c8ffe0', 0.5), shadow: false }));
    windows(g, 2.7, [-3, 3], [2.2, 3.7]);
    door(g, 2.7, c);
    return {
      height: 8.6,
      anim: (t) => bubbles.forEach((b, i) => {
        const k = (t * 0.6 + i / 3) % 1;
        b.position.set(2.6 + Math.sin(t * 3 + i) * 0.2, 8 + k * 2, -1);
        b.scale.setScalar(1 - k);
      }),
    };
  },
  '03'(g, c) {
    add(g, C(2.8, 3.2, 9, 8), '#f7f9fc', -1.8, 4.8, -1.2);
    add(g, C(1.6, 2.4, 1.2, 8), '#f2c94c', -1.8, 9.9, -1.2, { mat: LIGHT('#f2c94c', 0.3) });
    const ring = add(g, new THREE.TorusGeometry(3.8, 0.28, 6, 18), c, -1.8, 6.5, -1.2, { rx: Math.PI / 2, mat: LIGHT(c, 0.4) });
    add(g, B(5, 3.6, 6), '#eef3fb', 2.5, 2.1, 0.2);
    add(g, B(5.1, 0.4, 6.1), c, 2.5, 4, 0.2);
    const bolt = add(g, B(0.5, 1.8, 0.2), '#f2c94c', -1.8, 4.5, 1.95, { rz: 0.4, mat: LIGHT('#f2c94c', 0.8) });
    door(g, 3.2, c, 2.5);
    return { height: 11, anim: (t) => { ring.rotation.z = t; ring.position.y = 6.5 + Math.sin(t * 1.5) * 0.4; bolt.material.emissiveIntensity = 0.5 + Math.sin(t * 6) * 0.4; } };
  },
  '04'(g, c) {
    add(g, B(10, 4.8, 8), '#fff6ea', 0, 2.7, -0.6);
    add(g, B(10.1, 0.4, 8.1), c, 0, 4.9, -0.6);
    for (let x = -4.5; x <= 4.5; x += 1.8) {
      add(g, B(0.9, 0.8, 0.9), c, x, 5.5, 3.0);
      add(g, B(0.9, 0.8, 0.9), c, x, 5.5, -4.2);
    }
    add(g, B(3.4, 3.6, 0.6), shade(c, -0.1), 0, 2.1, 3.5);
    for (const x of [-4.3, 4.3]) {
      add(g, B(1.4, 1.1, 1.4), '#4e9a4b', x, 0.85, 4.1);
      add(g, B(1.4, 1.1, 1.4), '#4e9a4b', x, 0.85, 2.6);
    }
    windows(g, 3.4, [-3, 3], [3.2]);
    door(g, 3.6, c);
    return { height: 6.5 };
  },
  '05'(g, c) {
    const body = add(g, C(4.4, 4.4, 5.5, 8), '#fff3e6', 0, 3.05, -0.6);
    body.rotation.y = Math.PI / 8;
    const band = add(g, C(4.5, 4.5, 0.5, 8), c, 0, 5.3, -0.6);
    band.rotation.y = Math.PI / 8;
    const roof = add(g, new THREE.ConeGeometry(5, 3.4, 8), shade(c, -0.08), 0, 7.5, -0.6);
    roof.rotation.y = Math.PI / 8;
    const key = add(g, new THREE.TorusGeometry(0.45, 0.14, 6, 12), '#ffd56b', 0, 10.1, -0.6, { mat: LIGHT('#ffd56b', 0.6) });
    add(g, B(0.2, 0.9, 0.2), '#ffd56b', 0, 9.3, -0.6, { mat: LIGHT('#ffd56b', 0.6) });
    door(g, 3.5, c);
    windows(g, 3.3, [-2.3, 2.3], [3.6]);
    return { height: 10.6, anim: (t) => { key.rotation.y = t * 1.5; } };
  },
  '06'(g, c) {
    add(g, B(10.4, 4.4, 7.5), '#fff4e8', 0, 2.5, -0.8);
    add(g, prism(11, 2.6, 8), shade(c, -0.05), 0, 4.7, -0.8);
    add(g, B(4.2, 3.2, 0.2), '#9aa5b1', 0, 1.9, 2.95);
    for (let y = 0.6; y < 3.4; y += 0.5) add(g, B(4.2, 0.06, 0.05), '#7c8794', 0, y, 3.08, { shadow: false });
    for (const [x, y, z] of [[4.4, 0.9, 3.9], [3.2, 0.9, 4.2], [4.0, 2.1, 4.0]]) add(g, B(1.2, 1.2, 1.2), '#c58b4e', x, y, z);
    add(g, B(4.6, 0.25, 1.2), c, 0, 3.75, 3.4);
    return { height: 8.2 };
  },
  '07'(g, c) {
    add(g, B(10, 4.8, 7.5), '#f6efff', 0, 2.7, -0.8);
    for (const x of [-3.3, 0, 3.3]) add(g, prism(3.3, 1.6, 7.5), shade(c, 0.1), x, 5.1, -0.8);
    const chims = [[-3.4, -2.8], [-1.6, -3.2]];
    for (const [x, z] of chims) add(g, C(0.6, 0.75, 4.5, 8), '#b8a7cf', x, 7.1, z);
    const gear = add(g, C(1.3, 1.3, 0.3, 10), c, 3, 3.6, 3.05, { rx: Math.PI / 2, mat: LIGHT(c, 0.3) });
    const smoke = [];
    for (let i = 0; i < 6; i++) smoke.push(add(g, new THREE.IcosahedronGeometry(0.5, 0), '#f1f1f1', 0, 0, 0, { shadow: false, mat: { transparent: true, opacity: 0.85 } }));
    windows(g, 2.95, [-3.2, -1.6], [3.2]);
    door(g, 2.95, c, 0.6);
    return {
      height: 9.8,
      anim: (t) => {
        gear.rotation.y = t * 1.5;
        smoke.forEach((s, i) => {
          const [x, z] = chims[i % 2];
          const k = (t * 0.35 + i / 6) % 1;
          s.position.set(x + k * 1.2, 9.4 + k * 3, z);
          s.scale.setScalar(0.5 + k * 1.2);
        });
      },
    };
  },
  '08'(g, c) {
    add(g, B(8.5, 3, 7), '#f4ecff', 0, 1.8, -0.8);
    add(g, B(8.6, 0.5, 7.1), '#c9b3ff', 0, 3.4, -0.8, { mat: GLASS });
    add(g, B(7, 2.8, 6), '#ece0ff', 0, 5.0, -0.9, { ry: 0.25 });
    add(g, B(7.1, 0.4, 6.1), c, 0, 6.6, -0.9, { ry: 0.25 });
    add(g, B(5.5, 2.4, 4.6), '#c9b3ff', 0, 8.0, -1, { ry: 0.5, mat: GLASS });
    add(g, C(0.08, 0.08, 2, 4), '#777777', 0, 10.2, -1);
    const dish = add(g, new THREE.SphereGeometry(0.7, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', 0, 11.2, -1, { rx: Math.PI });
    door(g, 2.7, c);
    windows(g, 2.7, [-2.8, 2.8], [1.9]);
    return { height: 11.8, anim: (t) => { dish.rotation.z = Math.sin(t) * 0.4; } };
  },
  '09'(g, c) {
    add(g, B(10, 4, 7.5), '#eef0f5', 0, 2.3, -0.8);
    for (let i = 0; i < 10; i++) add(g, B(1, 0.45, 7.6), i % 2 ? '#2d2d2d' : '#f2c94c', -4.5 + i, 4.5, -0.8);
    add(g, B(3.8, 3, 0.2), '#7f8c9a', -2.2, 1.8, 2.95);
    add(g, C(0.12, 0.12, 3, 5), '#666666', 3.2, 6, -2.5);
    const dish = add(g, new THREE.SphereGeometry(1.4, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', 3.2, 7.3, -2.5, { rx: Math.PI * 0.75 });
    const beacon = add(g, new THREE.IcosahedronGeometry(0.25, 0), '#ff4d4d', -3.8, 5.3, -3.8, { mat: LIGHT('#ff4d4d', 1) });
    add(g, C(0.06, 0.06, 0.6, 4), '#444444', -3.8, 4.9, -3.8);
    door(g, 2.95, c, 2.2);
    return { height: 9, anim: (t) => { dish.rotation.y = t * 0.8; beacon.material.emissiveIntensity = Math.sin(t * 6) > 0 ? 1.2 : 0.1; } };
  },
  '10'(g, c) {
    add(g, B(8, 10, 7), '#2d3e50', 0, 5.3, -0.8);
    for (const x of [-4.05, 4.05]) add(g, B(0.3, 10, 0.3), c, x, 5.3, 2.75, { mat: LIGHT(c, 0.4) });
    const leds = [];
    for (let y = 4; y < 10; y += 0.9) {
      for (let x = -3; x <= 3; x += 1.2) {
        leds.push(add(g, B(0.7, 0.12, 0.08), Math.random() < 0.5 ? '#3ddc84' : '#56ccf2', x, y, 2.76, { mat: LIGHT(Math.random() < 0.5 ? '#3ddc84' : '#56ccf2', 0.8), shadow: false }));
      }
    }
    for (const x of [-2, 2]) add(g, C(0.9, 0.9, 0.5, 10), '#95a5a6', x, 10.55, -0.8);
    door(g, 2.7, c);
    return { height: 11.5, anim: (t) => leds.forEach((l, i) => { l.visible = Math.sin(t * 3 + i * 1.7) > -0.6; }) };
  },
  '11'(g, c) {
    add(g, C(5, 5, 4.5, 14), '#f2fbf5', 0, 2.55, -0.8);
    add(g, C(5.4, 5.4, 0.6, 14), c, 0, 4.9, -0.8);
    add(g, C(3.4, 4, 2.4, 14), '#e3f6ea', 0, 6.4, -0.8);
    const panel = textPanel('</>', c, 3.2, 1.6);
    panel.position.set(0, 9.1, -0.8);
    g.add(panel);
    const back = panel.clone();
    back.rotation.y = Math.PI;
    g.add(back);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(g, C(0.06, 0.06, 1.4, 4), '#666666', Math.sin(a) * 3.4, 8.3, -0.8 + Math.cos(a) * 3.4);
    }
    door(g, 4.1, c);
    return { height: 10.6, anim: (t) => { panel.rotation.y = Math.sin(t * 0.8) * 0.5; back.rotation.y = Math.PI + panel.rotation.y; } };
  },
  '12'(g, c) {
    add(g, B(10.4, 0.6, 9.4), '#efe9d8', 0, 0.6, -0.4);
    add(g, B(9.4, 0.6, 8.4), '#f7f2e4', 0, 1.2, -0.6);
    add(g, B(7, 4.4, 5.4), '#fffdf5', 0, 3.7, -1.4);
    for (let i = 0; i < 6; i++) add(g, C(0.32, 0.38, 4.6, 8), '#ffffff', -3.75 + i * 1.5, 3.8, 2.4);
    add(g, B(9, 0.6, 8), '#f1ead2', 0, 6.4, -0.6);
    add(g, prism(9.4, 1.8, 8.2), c, 0, 6.7, -0.6);
    add(g, C(0.5, 0.7, 0.4, 8), '#d4ac0d', 0, 8.7, -0.6, { mat: LIGHT('#f1c40f', 0.2) });
    add(g, C(0.15, 0.15, 0.6, 6), '#f1c40f', 0, 9.2, -0.6, { mat: LIGHT('#f1c40f', 0.3) });
    add(g, C(0.8, 0.35, 1, 8), '#f1c40f', 0, 9.9, -0.6, { mat: LIGHT('#f1c40f', 0.4) });
    const star = add(g, new THREE.OctahedronGeometry(0.55, 0), '#ffe066', 0, 11.3, -0.6, { mat: LIGHT('#ffd23f', 0.9) });
    door(g, 1.3, c, 0, 1.5);
    return { height: 12, anim: (t) => { star.rotation.y = t * 2; star.position.y = 11.3 + Math.sin(t * 2) * 0.25; } };
  },
};

function makeFlag(g, color, x, y, z) {
  add(g, C(0.06, 0.06, 3, 4), '#666666', x, y + 1.5, z);
  const geo = new THREE.PlaneGeometry(1.6, 1, 8, 2);
  geo.translate(0.8, 0, 0);
  const m = new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide }));
  m.position.set(x, y + 2.5, z);
  m.castShadow = true;
  g.add(m);
  return { mesh: m, base: Float32Array.from(geo.attributes.position.array), phase: Math.random() * 6 };
}

export function createBuildings(scene, data, layout, world) {
  const entries = new Map();
  const anims = [];
  const flags = [];

  for (const b of data.buildings) {
    const P = layout.buildings.get(b.id);
    const isl = data.islandById[b.island];
    const g = new THREE.Group();
    g.position.set(P.x, 0, P.z);
    g.rotation.y = P.rotY;
    g.userData = { buildingId: b.id };
    scene.add(g);

    const model = new THREE.Group();
    g.add(model);
    base(model);
    const style = (STYLES[b.id] || STYLES['01'])(model, isl.color);
    if (style.anim) anims.push(style.anim);
    flags.push(makeFlag(model, isl.color, -4.9, 0.3, 4.2));

    // 預留 GLB 替換：若存在 public/models/buildings/{id}.glb 就取代幾何模型
    tryLoadGLB(`models/buildings/${b.id}.glb`).then((glb) => {
      if (!glb) return;
      g.remove(model);
      g.add(glb);
    });

    world.addBox(P.x, P.z, 5.5, 5, P.rotY);

    const label = makeLabel({ text: `${b.id} ${b.name}`, sub: b.chapter, color: isl.color, height: 2.5 });
    label.sprite.position.set(0, style.height + 3.2, 0);
    g.add(label.sprite);

    entries.set(b.id, { group: g, label, height: style.height, def: b, island: isl });
  }

  return {
    entries,
    refresh({ isComplete, canAccess, isUnlocked }) {
      for (const [id, e] of entries) {
        let sub = e.def.chapter;
        let color = e.island.color;
        if (isComplete(id)) sub = '✓ 完成';
        else if (!isUnlocked(e.def.island)) {
          if (canAccess(id)) sub = '可傳送';
          else { sub = '🔒'; color = '#8a94a3'; }
        }
        e.label.update({ sub, color });
      }
    },
    update(t) {
      for (const a of anims) a(t);
      for (const [, e] of entries) e.label.sprite.position.y = e.height + 3.2 + Math.sin(t * 1.6 + Number(e.def.id)) * 0.15;
      for (const f of flags) {
        const p = f.mesh.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = f.base[i * 3];
          p.setZ(i, Math.sin(t * 5 + x * 3 + f.phase) * 0.12 * x);
        }
        p.needsUpdate = true;
      }
    },
  };
}
