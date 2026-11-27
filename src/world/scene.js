import * as THREE from 'three';
import { mat, seeded } from './materials.js';

export function createScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8fd6ff');
  scene.fog = new THREE.Fog('#b4e4ff', 140, 420);

  const camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 1200);
  camera.position.set(0, 60, 120);

  const hemi = new THREE.HemisphereLight('#ffffff', '#6aa35a', 1.5);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff3d6', 2.3);
  sun.position.set(40, 70, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 200;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // 雲朵：數個低多邊形球體組合，緩慢飄移
  const clouds = [];
  const rand = seeded(7);
  const cloudMat = mat('#ffffff', { roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.15 });
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rand() * 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + rand() * 3, 0), cloudMat);
      m.position.set(j * 4 - n * 2 + rand() * 2, rand() * 2, rand() * 3);
      m.scale.y = 0.65;
      g.add(m);
    }
    g.position.set(rand() * 500 - 250, 38 + rand() * 18, rand() * 500 - 250);
    g.userData.speed = 1.5 + rand() * 2;
    scene.add(g);
    clouds.push(g);
  }

  function updateSun(target) {
    sun.position.set(target.x + 40, 70, target.z + 25);
    sun.target.position.set(target.x, 0, target.z);
  }

  function updateClouds(dt) {
    for (const c of clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 280) c.position.x = -280;
    }
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  function setShadows(on) {
    renderer.shadowMap.enabled = on;
    sun.castShadow = on;
    scene.traverse((o) => {
      if (o.material) o.material.needsUpdate = true;
    });
  }

  return { renderer, scene, camera, sun, updateSun, updateClouds, setShadows };
}
