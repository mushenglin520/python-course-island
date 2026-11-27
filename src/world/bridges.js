import * as THREE from 'three';
import { mat, add, B, C } from './materials.js';
import { makeLabel } from './labels.js';

// 四座雙向橋樑；通往未解鎖島嶼的橋頭會出現閘門
export function createBridges(scene, data, layout, world) {
  const gates = [];
  const flags = [];
  const dummy = new THREE.Object3D();
  const planks = [];

  for (const br of layout.bridges) {
    world.addBridge(br);
    const g = new THREE.Group();
    g.position.set(br.sx, 0, br.sz);
    g.rotation.y = Math.atan2(br.ux, br.uz); // local +z 沿橋面方向
    scene.add(g);

    const len = br.len;
    for (let z = 0.5; z < len; z += 1.05) planks.push({ g, z, alt: Math.round(z) % 2 });

    add(g, B(0.35, 0.45, len), '#7b4f2c', -2.95, -0.05, len / 2);
    add(g, B(0.35, 0.45, len), '#7b4f2c', 2.95, -0.05, len / 2);
    for (let z = 0; z <= len + 0.01; z += len / 12) {
      for (const x of [-2.95, 2.95]) {
        add(g, C(0.11, 0.13, 1.3, 5), '#6b4226', x, 0.65, z);
      }
    }
    add(g, B(0.14, 0.14, len), '#a87445', -2.95, 1.25, len / 2);
    add(g, B(0.14, 0.14, len), '#a87445', 2.95, 1.25, len / 2);
    for (let z = 4; z < len - 2; z += 8) {
      for (const x of [-2.4, 2.4]) add(g, C(0.35, 0.45, 3.4, 6), '#8c6a4f', x, -1.8, z, { shadow: false });
    }

    // 兩端拱門（使用通往島嶼的主色）
    for (const end of ['a', 'b']) {
      const isl = data.islandById[br[end]];
      const z = end === 'a' ? 0.4 : len - 0.4;
      for (const x of [-3.3, 3.3]) {
        add(g, C(0.32, 0.38, 3.6, 6), isl.color, x, 1.8, z);
        const wx = br.sx + br.ux * z + br.uz * x;
        const wz = br.sz + br.uz * z - br.ux * x;
        world.addCircle(wx, wz, 0.45);
      }
      add(g, B(7.4, 0.5, 0.6), isl.color, 0, 3.7, z);
      // 旗幟
      const flagGeo = new THREE.PlaneGeometry(1.4, 0.8, 6, 2);
      flagGeo.translate(0.7, 0, 0);
      const flag = new THREE.Mesh(flagGeo, mat(isl.color, { side: THREE.DoubleSide }));
      flag.position.set(3.3, 4.7, z);
      add(g, C(0.05, 0.05, 1.6, 4), '#555555', 3.3, 4.4, z);
      g.add(flag);
      flags.push({ mesh: flag, base: Float32Array.from(flagGeo.attributes.position.array), phase: Math.random() * 6 });

      // 閘門（未解鎖時顯示）
      const gate = new THREE.Group();
      const gz = end === 'a' ? 1.4 : len - 1.4;
      gate.position.set(0, 0, gz);
      add(gate, B(5.4, 0.35, 0.25), '#e74c3c', 0, 0.75, 0);
      add(gate, B(5.4, 0.35, 0.25), '#ffffff', 0, 1.25, 0);
      add(gate, B(5.4, 0.35, 0.25), '#e74c3c', 0, 1.75, 0);
      const lock = makeLabel({ text: `🔒 ${isl.name}`, sub: '尚未解鎖', color: '#5b6573', height: 1.6 });
      lock.sprite.position.set(0, 3, 0);
      gate.add(lock.sprite);
      g.add(gate);
      gates.push({ island: isl.id, group: gate });
    }
  }

  const plankGeo = B(5.7, 0.22, 0.92);
  for (const alt of [0, 1]) {
    const list = planks.filter((p) => p.alt === alt);
    const m = new THREE.InstancedMesh(plankGeo, mat(alt ? '#c08a56' : '#b07a48'), list.length);
    list.forEach((p, i) => {
      dummy.position.set(0, 0, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dummy.matrix.premultiply(p.g.matrix.compose(p.g.position, p.g.quaternion, p.g.scale));
      m.setMatrixAt(i, dummy.matrix);
    });
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }

  return {
    updateGates(isLocked) {
      for (const gt of gates) gt.group.visible = isLocked(gt.island);
    },
    update(t) {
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
