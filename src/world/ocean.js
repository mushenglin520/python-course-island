import * as THREE from 'three';
import { ISLAND_R } from './layout.js';

// 低多邊形海面：每幀位移頂點高度產生海浪（flatShading 不需重算法向量）
export function createOcean(scene, layout) {
  const geo = new THREE.PlaneGeometry(900, 900, 90, 90);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);
  const material = new THREE.MeshStandardMaterial({
    color: '#27a7d8',
    roughness: 0.35,
    metalness: 0.05,
    flatShading: true,
    transparent: true,
    opacity: 0.94,
  });
  const ocean = new THREE.Mesh(geo, material);
  ocean.position.y = -0.75;
  ocean.receiveShadow = true;
  scene.add(ocean);

  // 島嶼周圍的淺水區
  const shallowMat = new THREE.MeshStandardMaterial({ color: '#69d8ea', roughness: 0.4, flatShading: true, transparent: true, opacity: 0.82 });
  for (const isl of layout.islands.values()) {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(ISLAND_R + 7.5, 20), shallowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(isl.cx, -0.32, isl.cz);
    ring.receiveShadow = true;
    scene.add(ring);
  }

  let frame = 0;
  function update(t) {
    // 每兩幀更新一次即可，降低行動裝置負擔
    if (frame++ % 2) return;
    const arr = pos.array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i], z = base[i + 2];
      arr[i + 1] = Math.sin(x * 0.06 + t * 1.1) * 0.18 + Math.cos(z * 0.05 + t * 0.8) * 0.15 + Math.sin((x + z) * 0.11 + t * 1.7) * 0.06;
    }
    pos.needsUpdate = true;
  }

  return { mesh: ocean, update };
}
