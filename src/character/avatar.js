import * as THREE from 'three';
import { mat } from '../world/materials.js';

export const BODY_TYPES = [
  { id: 'standard', name: '標準型', scale: [1, 1, 1] },
  { id: 'petite', name: '嬌小型', scale: [0.94, 0.88, 0.94] },
  { id: 'tall', name: '高挑型', scale: [0.96, 1.1, 0.96] },
];
export const HAIR_STYLES = [
  { id: 'short', name: '俐落短髮' },
  { id: 'spiky', name: '刺蝟頭' },
  { id: 'long', name: '飄逸長髮' },
  { id: 'ponytail', name: '活力馬尾' },
  { id: 'buns', name: '雙丸子頭' },
  { id: 'curly', name: '蓬鬆捲髮' },
  { id: 'buzz', name: '清爽平頭' },
];
export const HAIR_COLORS = ['#1f1a17', '#5b3a29', '#a0522d', '#d8b26e', '#e8e3da', '#c0392b', '#2e86de', '#8e44ad'];
export const SKIN_TONES = ['#ffe0c7', '#f6c9a4', '#e8b38a', '#c98e62', '#9c6644', '#6b4429'];
export const OUTFITS = [
  { id: 'student', name: '學生服' },
  { id: 'engineer', name: '工程師服' },
  { id: 'casual', name: '休閒服' },
  { id: 'starter', name: '啟航學院外套', badge: 'Python 初學者' },
  { id: 'adventurer', name: '冒險家夾克', badge: '邏輯冒險家' },
  { id: 'tech', name: '紫晶科技裝', badge: '程式工程師' },
  { id: 'master', name: 'Python 達人袍', badge: 'Python 達人' },
];
export const BACKPACK_COLORS = ['#e74c3c', '#2f80ed', '#27ae60', '#f2994a', '#9b51e0', '#34495e'];

export const DEFAULT_AVATAR = {
  nickname: '',
  body: 'standard',
  hair: 'short',
  hairColor: '#1f1a17',
  skin: '#f6c9a4',
  outfit: 'student',
  glasses: false,
  backpack: true,
  backpackColor: '#e74c3c',
  hat: false,
};

const OUTFIT_COLORS = {
  student: { top: '#f7f7f7', bottom: '#2c3e70', accent: '#c0392b' },
  engineer: { top: '#f39c12', bottom: '#c0661b', accent: '#2c3e50' },
  casual: { top: '#4caf50', bottom: '#3b6ea5', accent: '#ffffff' },
  starter: { top: '#2f80ed', bottom: '#1b3a6b', accent: '#f2c94c' },
  adventurer: { top: '#8e5a2b', bottom: '#4e342e', accent: '#e74c3c' },
  tech: { top: '#9b51e0', bottom: '#3d2466', accent: '#56ccf2' },
  master: { top: '#f2c94c', bottom: '#7d3c98', accent: '#ffffff' },
};

function part(parent, geo, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(geo, mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function addHair(head, style, color) {
  const cap = () => {
    part(head, box(0.56, 0.16, 0.54), color, 0, 0.58, -0.01);
    part(head, box(0.56, 0.32, 0.12), color, 0, 0.4, -0.22);
    part(head, box(0.56, 0.08, 0.1), color, 0, 0.5, 0.23);
  };
  switch (style) {
    case 'spiky':
      cap();
      for (const [x, z, rz, rx] of [[0, 0.05, 0, -0.2], [-0.17, 0, 0.5, 0], [0.17, 0, -0.5, 0], [0, -0.17, 0, 0.5], [-0.12, -0.15, 0.4, 0.4], [0.12, -0.15, -0.4, 0.4]]) {
        const s = part(head, new THREE.ConeGeometry(0.1, 0.28, 4), color, x, 0.74, z);
        s.rotation.set(rx, 0, rz);
      }
      break;
    case 'long':
      cap();
      part(head, box(0.58, 0.62, 0.14), color, 0, 0.22, -0.25);
      part(head, box(0.08, 0.46, 0.4), color, -0.29, 0.32, -0.04);
      part(head, box(0.08, 0.46, 0.4), color, 0.29, 0.32, -0.04);
      break;
    case 'ponytail': {
      cap();
      const tail = part(head, new THREE.CylinderGeometry(0.09, 0.05, 0.5, 6), color, 0, 0.36, -0.38);
      tail.rotation.x = 0.45;
      part(head, new THREE.IcosahedronGeometry(0.08, 0), '#e74c3c', 0, 0.56, -0.3);
      break;
    }
    case 'buns':
      cap();
      part(head, new THREE.IcosahedronGeometry(0.14, 0), color, -0.21, 0.66, -0.06);
      part(head, new THREE.IcosahedronGeometry(0.14, 0), color, 0.21, 0.66, -0.06);
      break;
    case 'curly':
      for (const [x, y, z] of [[-0.18, 0.6, 0.12], [0, 0.64, 0.14], [0.18, 0.6, 0.12], [-0.22, 0.6, -0.08], [0, 0.66, -0.06], [0.22, 0.6, -0.08], [-0.18, 0.5, -0.24], [0, 0.52, -0.26], [0.18, 0.5, -0.24], [-0.27, 0.42, 0.05], [0.27, 0.42, 0.05]]) {
        part(head, new THREE.IcosahedronGeometry(0.13, 0), color, x, y, z);
      }
      break;
    case 'buzz':
      part(head, box(0.54, 0.06, 0.52), color, 0, 0.54, -0.01);
      part(head, box(0.54, 0.2, 0.06), color, 0, 0.43, -0.25);
      break;
    default:
      cap();
  }
}

// 以幾何物件組成的 Low Poly 人物；保留 group 階層方便程序化動畫
export function createAvatar(cfgIn) {
  const cfg = { ...DEFAULT_AVATAR, ...cfgIn };
  const oc = OUTFIT_COLORS[cfg.outfit] || OUTFIT_COLORS.student;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hips = new THREE.Group();
  hips.position.y = 0.82;
  body.add(hips);

  const limb = (x, y, w, h, d, color, end, endColor) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    part(pivot, box(w, h, d), color, 0, -h / 2, 0);
    if (end === 'shoe') part(pivot, box(w + 0.04, 0.14, d + 0.14), endColor, 0, -h + 0.05, 0.05);
    if (end === 'hand') part(pivot, box(w - 0.02, 0.15, d - 0.02), endColor, 0, -h - 0.05, 0);
    return pivot;
  };

  const legL = limb(-0.15, 0, 0.22, 0.8, 0.24, oc.bottom, 'shoe', '#2d2d2d');
  const legR = limb(0.15, 0, 0.22, 0.8, 0.24, oc.bottom, 'shoe', '#2d2d2d');
  hips.add(legL, legR);

  const torso = new THREE.Group();
  hips.add(torso);
  part(torso, box(0.62, 0.72, 0.36), oc.top, 0, 0.36, 0);
  part(torso, box(0.64, 0.1, 0.38), oc.bottom, 0, 0.03, 0);

  // 服裝細節
  switch (cfg.outfit) {
    case 'student':
      part(torso, box(0.1, 0.42, 0.02), oc.accent, 0, 0.42, 0.19);
      part(torso, box(0.3, 0.08, 0.04), '#ffffff', 0, 0.68, 0.17);
      break;
    case 'engineer':
      part(torso, box(0.18, 0.14, 0.02), oc.accent, 0.14, 0.5, 0.19);
      part(torso, box(0.64, 0.06, 0.38), '#7f8c8d', 0, 0.12, 0);
      break;
    case 'casual':
      part(torso, box(0.5, 0.22, 0.14), oc.top, 0, 0.66, -0.22);
      part(torso, box(0.3, 0.16, 0.02), oc.accent, 0, 0.3, 0.19);
      break;
    case 'starter':
      part(torso, box(0.08, 0.7, 0.02), oc.accent, -0.12, 0.37, 0.19);
      part(torso, box(0.08, 0.7, 0.02), oc.accent, 0.12, 0.37, 0.19);
      break;
    case 'adventurer':
      part(torso, box(0.66, 0.14, 0.4), oc.accent, 0, 0.7, 0);
      part(torso, box(0.12, 0.3, 0.06), oc.accent, 0.18, 0.5, 0.2);
      break;
    case 'tech':
      part(torso, box(0.04, 0.6, 0.02), oc.accent, 0, 0.38, 0.19, { emissive: oc.accent, emissiveIntensity: 0.8 });
      part(torso, box(0.5, 0.04, 0.02), oc.accent, 0, 0.55, 0.19, { emissive: oc.accent, emissiveIntensity: 0.8 });
      break;
    case 'master': {
      const cape = part(torso, box(0.6, 0.95, 0.04), oc.bottom, 0, 0.25, -0.21);
      cape.rotation.x = 0.12;
      part(torso, box(0.66, 0.08, 0.4), oc.accent, 0, 0.72, 0);
      part(torso, new THREE.OctahedronGeometry(0.06, 0), '#3ddc84', 0, 0.55, 0.2, { emissive: '#3ddc84', emissiveIntensity: 0.6 });
      break;
    }
  }

  if (cfg.backpack) {
    part(torso, box(0.46, 0.5, 0.2), cfg.backpackColor, 0, 0.38, -0.28);
    part(torso, box(0.36, 0.18, 0.06), cfg.backpackColor, 0, 0.25, -0.41);
  }

  const armL = limb(-0.42, 0.66, 0.17, 0.62, 0.18, oc.top, 'hand', cfg.skin);
  const armR = limb(0.42, 0.66, 0.17, 0.62, 0.18, oc.top, 'hand', cfg.skin);
  torso.add(armL, armR);

  const head = new THREE.Group();
  head.position.y = 0.74;
  torso.add(head);
  part(head, box(0.14, 0.1, 0.14), cfg.skin, 0, 0.03, 0);
  part(head, box(0.52, 0.5, 0.5), cfg.skin, 0, 0.3, 0);
  part(head, box(0.07, 0.1, 0.02), '#1f1f1f', -0.11, 0.32, 0.255);
  part(head, box(0.07, 0.1, 0.02), '#1f1f1f', 0.11, 0.32, 0.255);
  part(head, box(0.12, 0.03, 0.02), '#a0503c', 0, 0.17, 0.255);
  part(head, box(0.07, 0.04, 0.02), '#ff9a9a', -0.18, 0.22, 0.255);
  part(head, box(0.07, 0.04, 0.02), '#ff9a9a', 0.18, 0.22, 0.255);
  addHair(head, cfg.hair, cfg.hairColor);

  if (cfg.glasses) {
    for (const x of [-0.11, 0.11]) {
      const ring = part(head, new THREE.TorusGeometry(0.075, 0.016, 4, 10), '#222222', x, 0.32, 0.27);
      ring.castShadow = false;
    }
    part(head, box(0.08, 0.02, 0.02), '#222222', 0, 0.33, 0.27);
  }
  if (cfg.hat) {
    const hatColor = cfg.outfit === 'engineer' ? '#f1c40f' : oc.accent === '#ffffff' ? '#e74c3c' : oc.accent;
    part(head, new THREE.CylinderGeometry(0.3, 0.31, 0.18, 10), hatColor, 0, 0.64, -0.01);
    part(head, box(0.42, 0.04, 0.24), hatColor, 0, 0.56, 0.3);
  }

  const bt = BODY_TYPES.find((b) => b.id === cfg.body) || BODY_TYPES[0];
  root.scale.set(...bt.scale);

  return { root, body, hips, torso, head, armL, armR, legL, legR, cfg, anim: { t: Math.random() * 10 } };
}

export function disposeAvatar(av) {
  av.root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
  av.root.removeFromParent();
}
