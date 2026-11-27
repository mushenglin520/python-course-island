import * as THREE from 'three';
import { animateAvatar } from './animation.js';

const WALK = 6, RUN = 11, AUTO = 7.5, GRAVITY = 24, JUMP_V = 8.5;
const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

// 第三人稱角色控制：WASD／方向鍵、Shift 跑步、Space 跳躍、滑鼠拖曳旋轉、滾輪縮放、點擊地面尋路、手機搖桿
export class PlayerController {
  constructor({ camera, dom, world, pathfinder, scene }) {
    this.camera = camera;
    this.dom = dom;
    this.world = world;
    this.pathfinder = pathfinder;
    this.avatar = null;
    this.pos = new THREE.Vector3();
    this.vy = 0;
    this.onGround = true;
    this.facing = 0;
    this.yaw = 0;
    this.pitch = 0.42;
    this.dist = 13;
    this.camTarget = new THREE.Vector3();
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.keys = new Set();
    this.joy = { x: 0, y: 0, active: false };
    this.enabled = true;
    this.path = null;
    this.stuck = 0;
    this.jumpQueued = false;
    this.cheerTime = 0;
    this.override = null;
    this.speed = 0;
    this.clickTargets = [];
    this.handlers = { interact() {}, map() {}, escape() {} };

    this.raycaster = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const markerGeo = new THREE.RingGeometry(0.45, 0.7, 24);
    markerGeo.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    this.marker.visible = false;
    scene.add(this.marker);

    this._bind();
  }

  setAvatar(av) {
    if (this.avatar) this.avatar.root.removeFromParent();
    this.avatar = av;
  }

  on(name, fn) {
    this.handlers[name] = fn;
  }

  teleport(x, z, facing) {
    this.pos.set(x, 0, z);
    this.vy = 0;
    if (facing !== undefined) {
      this.facing = facing;
      this.yaw = facing + Math.PI;
    }
    this.clearPath();
    this.camTarget.set(x, 1.5, z);
    this._snapCamera = true;
  }

  cheer(seconds = 2) {
    this.cheerTime = seconds;
  }

  clearPath() {
    this.path = null;
    this.marker.visible = false;
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (isTyping(e.target)) return;
      if (e.code === 'Escape') return this.handlers.escape();
      if (!this.enabled) return;
      if (e.code === 'KeyE') return this.handlers.interact();
      if (e.code === 'KeyM') return this.handlers.map();
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.jumpQueued = true;
      }
      if (e.code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    const dom = this.dom;
    const pointers = new Map();
    let drag = null;
    let pinch = null;
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('pointerdown', (e) => {
      dom.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, button: e.button };
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: this.dist };
        drag = null;
      }
    });
    dom.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.dist = THREE.MathUtils.clamp(pinch.dist * (pinch.d / Math.max(d, 1)), 5, 34);
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
      if (drag.moved) {
        this.yaw -= dx * 0.006;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, 0.08, 1.25);
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
    });
    const end = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (drag && !drag.moved && drag.button === 0 && pointers.size === 0 && this.enabled) this._click(e);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) drag = null;
    };
    dom.addEventListener('pointerup', end);
    dom.addEventListener('pointercancel', end);
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.dist = THREE.MathUtils.clamp(this.dist * (1 + e.deltaY * 0.001), 5, 34);
    }, { passive: false });
  }

  _click(e) {
    const rect = this.dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    let target = null;
    // 點擊大樓或 NPC：走到入口
    const hits = this.raycaster.intersectObjects(this.clickTargets, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.walkTo) o = o.parent;
      if (o) {
        target = o.userData.walkTo;
        break;
      }
      if (h.object.isSprite) continue;
      break;
    }
    if (!target) {
      const p = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.plane, p)) return;
      target = { x: p.x, z: p.z };
    }
    const path = this.pathfinder.find(this.pos.x, this.pos.z, target.x, target.z);
    if (path && path.length) {
      this.path = path;
      this.stuck = 0;
      const last = path[path.length - 1];
      this.marker.position.set(last.x, 0.15, last.z);
      this.marker.visible = true;
    }
  }

  update(dt, t) {
    let ix = 0, iz = 0, run = false;
    if (this.enabled) {
      const k = this.keys;
      if (k.has('KeyW') || k.has('ArrowUp')) iz += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
      if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
      run = k.has('ShiftLeft') || k.has('ShiftRight');
      if (this.joy.active) {
        ix += this.joy.x;
        iz += this.joy.y;
        if (Math.hypot(this.joy.x, this.joy.y) > 0.88) run = true;
      }
    } else {
      this.jumpQueued = false;
    }

    let mx = 0, mz = 0, speed = 0;
    const mag = Math.hypot(ix, iz);
    if (mag > 0.08) {
      this.clearPath();
      const n = Math.min(1, mag);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      mx = (fx * iz + rx * ix) / mag;
      mz = (fz * iz + rz * ix) / mag;
      speed = (run ? RUN : WALK) * n;
    } else if (this.path && this.enabled) {
      const next = this.path[0];
      const dx = next.x - this.pos.x, dz = next.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) {
        this.path.shift();
        if (!this.path.length) this.clearPath();
      } else {
        mx = dx / d;
        mz = dz / d;
        speed = run ? RUN : AUTO;
      }
    }

    if (speed > 0) {
      const step = Math.min(speed * dt, 1);
      const before = this.pos.clone();
      this.world.move(this.pos, mx * step, mz * step);
      const moved = before.distanceTo(this.pos);
      this.speed = moved / Math.max(dt, 1e-4);
      if (this.path && moved < step * 0.2) {
        this.stuck += dt;
        if (this.stuck > 0.6) this.clearPath();
      } else this.stuck = 0;
      const want = Math.atan2(mx, mz);
      let diff = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
      this.facing += diff * Math.min(1, dt * 14);
    } else {
      this.speed = 0;
    }

    if (this.jumpQueued && this.onGround) {
      this.vy = JUMP_V;
      this.onGround = false;
    }
    this.jumpQueued = false;
    this.vy -= GRAVITY * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= 0) {
      this.pos.y = 0;
      this.vy = 0;
      this.onGround = true;
    }

    if (this.cheerTime > 0) this.cheerTime -= dt;
    let state = 'idle';
    if (!this.onGround) state = 'jump';
    else if (this.speed > 8.5) state = 'run';
    else if (this.speed > 0.3) state = 'walk';
    else if (this.cheerTime > 0) state = 'cheer';

    if (this.avatar) {
      this.avatar.root.position.copy(this.pos);
      this.avatar.root.rotation.y = this.facing;
      animateAvatar(this.avatar, state, dt);
    }
    if (this.marker.visible) this.marker.material.opacity = 0.55 + Math.sin(t * 6) * 0.35;
    this._updateCamera(dt);
  }

  _updateCamera(dt) {
    const tgt = new THREE.Vector3(this.pos.x, this.pos.y * 0.4 + 1.5, this.pos.z);
    this.camTarget.lerp(tgt, 1 - Math.exp(-dt * 12));
    let desiredPos, desiredLook, rate;
    if (this.override) {
      desiredPos = this.override.pos;
      desiredLook = this.override.look;
      rate = 2.2;
    } else {
      const cp = Math.cos(this.pitch);
      desiredPos = new THREE.Vector3(
        this.camTarget.x + Math.sin(this.yaw) * cp * this.dist,
        this.camTarget.y + Math.sin(this.pitch) * this.dist,
        this.camTarget.z + Math.cos(this.yaw) * cp * this.dist,
      );
      desiredLook = this.camTarget;
      rate = this._returning ? 3 : 40;
      if (this._returning && this.camPos.distanceTo(desiredPos) < 0.5) this._returning = false;
    }
    if (this._snapCamera) {
      this.camPos.copy(desiredPos);
      this.camLook.copy(desiredLook);
      this._snapCamera = false;
    } else {
      const f = 1 - Math.exp(-dt * rate);
      this.camPos.lerp(desiredPos, f);
      this.camLook.lerp(desiredLook, f);
    }
    if (this.camPos.y < 0.8) this.camPos.y = 0.8;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  setOverride(o) {
    this.override = o;
    if (!o) this._returning = true;
  }
}

// 手機虛擬搖桿與觸控按鈕
export function setupTouchControls(controller) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const joyEl = document.getElementById('joystick');
  const btns = document.getElementById('touch-buttons');
  if (!isTouch) return false;
  joyEl.classList.remove('hidden');
  btns.classList.remove('hidden');
  document.body.classList.add('touch');

  const baseEl = joyEl.querySelector('.joy-base');
  const knob = joyEl.querySelector('.joy-knob');
  let id = null;
  const R = 46;
  const setKnob = (x, y) => (knob.style.transform = `translate(${x}px, ${y}px)`);
  baseEl.addEventListener('pointerdown', (e) => {
    id = e.pointerId;
    baseEl.setPointerCapture(id);
    move(e);
  });
  const move = (e) => {
    if (e.pointerId !== id) return;
    const r = baseEl.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    setKnob(dx, dy);
    controller.joy = { x: dx / R, y: -dy / R, active: true };
  };
  baseEl.addEventListener('pointermove', move);
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    setKnob(0, 0);
    controller.joy = { x: 0, y: 0, active: false };
  };
  baseEl.addEventListener('pointerup', end);
  baseEl.addEventListener('pointercancel', end);

  document.getElementById('btn-jump').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (controller.enabled) controller.jumpQueued = true;
  });
  document.getElementById('btn-interact').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (controller.enabled) controller.handlers.interact();
  });
  return true;
}
