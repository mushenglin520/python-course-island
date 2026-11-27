import * as THREE from 'three';
import { createAvatar } from '../character/avatar.js';
import { animateAvatar } from '../character/animation.js';
import { mat, add, B, C } from './materials.js';
import { makeLabel } from './labels.js';
import { polar } from './layout.js';

function createRobot(color) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  add(body, C(0.35, 0.45, 0.3, 8), '#5b6b7c', 0, 0.25, 0);
  add(body, B(0.8, 0.8, 0.6), '#dfe6ee', 0, 0.85, 0);
  add(body, B(0.5, 0.3, 0.05), color, 0, 0.9, 0.31, { mat: { emissive: color, emissiveIntensity: 0.5 } });
  const head = new THREE.Group();
  head.position.y = 1.35;
  body.add(head);
  add(head, B(0.7, 0.5, 0.55), '#f4f7fa', 0, 0.2, 0);
  add(head, B(0.56, 0.2, 0.05), '#1f2d3d', 0, 0.22, 0.28);
  const eyes = [-0.13, 0.13].map((x) => add(head, B(0.1, 0.08, 0.02), '#56ccf2', x, 0.22, 0.31, { mat: { emissive: '#56ccf2', emissiveIntensity: 1 } }));
  add(head, C(0.03, 0.03, 0.35, 4), '#777777', 0, 0.62, 0);
  const tip = add(head, new THREE.IcosahedronGeometry(0.08, 0), '#ff6b6b', 0, 0.82, 0, { mat: { emissive: '#ff6b6b', emissiveIntensity: 0.8 } });
  const arms = [-0.52, 0.52].map((x) => {
    const p = new THREE.Group();
    p.position.set(x, 1.1, 0);
    add(p, B(0.16, 0.5, 0.16), '#9fb0c2', 0, -0.25, 0);
    add(p, new THREE.TorusGeometry(0.09, 0.03, 4, 8, Math.PI * 1.4), '#5b6b7c', 0, -0.55, 0);
    body.add(p);
    return p;
  });
  return {
    root, head, isRobot: true,
    update(dt, t, state) {
      body.position.y = 0.15 + Math.sin(t * 2.5) * 0.08;
      arms[0].rotation.z = Math.sin(t * 2) * 0.2 - (state === 'wave' ? 0 : 0);
      arms[1].rotation.z = state === 'wave' ? 2.4 + Math.sin(t * 8) * 0.3 : -Math.sin(t * 2) * 0.2;
      tip.material.emissiveIntensity = 0.5 + Math.sin(t * 5) * 0.4;
      eyes.forEach((e) => (e.scale.y = Math.sin(t * 1.3) > 0.97 ? 0.2 : 1));
    },
  };
}

// NPC：啟航島 AI 導覽員、各大樓虛擬教師、邏輯工程師、除錯機器人、專題指導員、評量管理員
export function createNPCs(scene, data, layout, world) {
  const list = [];

  const spawnNPC = ({ id, name, kind, look, color, x, z, facing, lines, interact, buildingId }) => {
    let model;
    if (kind === 'robot') model = createRobot(color);
    else {
      const av = createAvatar({ ...look, backpack: look.backpack ?? false });
      model = { root: av.root, head: av.head, av, update: (dt, t, state) => animateAvatar(av, state, dt) };
    }
    model.root.position.set(x, 0, z);
    model.root.rotation.y = facing;
    scene.add(model.root);
    const tag = makeLabel({ text: name, color, height: 0.75, pointer: false });
    tag.sprite.position.set(0, kind === 'robot' ? 2.75 : 2.65, 0);
    model.root.add(tag.sprite);
    world.addCircle(x, z, 0.55);
    const npc = { id, name, color, kind, x, z, facing, baseFacing: facing, lines, interact, buildingId, model, state: 'idle' };
    list.push(npc);
    return npc;
  };

  for (const isl of data.islands) {
    const L = layout.islands.get(isl.id);
    // 廣場 NPC
    const p = polar(L.cx, L.cz, L.inward + 0.75, 5.5);
    const toCenter = Math.atan2(L.cx - p.x, L.cz - p.z);
    spawnNPC({
      id: isl.npc.id,
      name: isl.npc.name,
      kind: isl.npc.kind,
      look: isl.npc.look || {},
      color: isl.color,
      x: p.x, z: p.z,
      facing: toCenter + Math.PI * 0.6,
      lines: isl.npc.lines,
      interact: true,
    });

    // 各大樓虛擬教師（站在入口旁）
    for (const b of data.buildingsOfIsland(isl.id)) {
      const P = layout.buildings.get(b.id);
      const cos = Math.cos(P.rotY), sin = Math.sin(P.rotY);
      const lx = 3.3, lz = 6.4;
      const x = P.x + lx * cos + lz * sin;
      const z = P.z - lx * sin + lz * cos;
      spawnNPC({
        id: `teacher-${b.id}`,
        name: b.teacher.name,
        kind: 'human',
        look: { ...b.teacher, hat: false },
        color: isl.color,
        x, z,
        facing: P.rotY,
        lines: [],
        interact: false,
        buildingId: b.id,
      });
    }
  }

  return {
    list,
    update(dt, t, player) {
      for (const n of list) {
        const d = Math.hypot(player.x - n.x, player.z - n.z);
        const near = d < 6;
        n.state = near ? (d < 3.5 && !n.interact ? 'wave' : 'idle') : 'idle';
        const want = near ? Math.atan2(player.x - n.x, player.z - n.z) : n.baseFacing;
        let diff = want - n.model.root.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        n.model.root.rotation.y += diff * Math.min(1, dt * 4);
        n.model.update(dt, t, n.state);
      }
    },
  };
}
