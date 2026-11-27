import * as THREE from 'three';
import { h } from './dom.js';
import { openModal } from './modal.js';
import { createAvatar, disposeAvatar, DEFAULT_AVATAR, BODY_TYPES, HAIR_STYLES, HAIR_COLORS, SKIN_TONES, OUTFITS, BACKPACK_COLORS } from '../character/avatar.js';
import { animateAvatar } from '../character/animation.js';
import { unlockedOutfits } from '../learning/progress.js';

// 人物創作：暱稱、體型、髮型、髮色、膚色、服裝（含任務解鎖服裝）、眼鏡、背包、帽子
export function openAvatarEditor({ initial, required = false, onSave }) {
  const cfg = { ...DEFAULT_AVATAR, ...initial };
  let renderer, scene, camera, avatar, raf, clock, cheer = 0;

  const modal = openModal({
    title: required ? '建立你的冒險角色' : '我的角色',
    subtitle: required ? '輸入暱稱並打造專屬造型，再出發探索 Python 島嶼！' : '隨時可以更換造型；完成島嶼可解鎖特殊服裝',
    size: 'lg',
    closable: !required,
    className: 'avatar-modal',
    icon: '🧑‍🎓',
    onClose: () => {
      cancelAnimationFrame(raf);
      if (avatar) disposeAvatar(avatar);
      renderer?.dispose();
      renderer?.forceContextLoss();
    },
    body: (el) => {
      const canvas = h('canvas', { class: 'avatar-preview' });
      const nameInput = h('input', { class: 'input', maxlength: 16, placeholder: '輸入暱稱（必填）', value: cfg.nickname, 'aria-label': '暱稱' });
      nameInput.addEventListener('keydown', (e) => e.stopPropagation());
      nameInput.addEventListener('input', () => { cfg.nickname = nameInput.value; err.textContent = ''; });
      const err = h('div', { class: 'field-error' });

      const group = (title, items) => h('div', { class: 'opt-group' }, h('div', { class: 'opt-title' }, title), h('div', { class: 'opt-items' }, items));
      const choice = (key, list, labelOf, extra = () => ({})) => list.map((it) => {
        const val = typeof it === 'string' ? it : it.id;
        const ex = extra(it);
        const btn = h('button', { class: `opt ${cfg[key] === val ? 'active' : ''} ${ex.locked ? 'locked' : ''}`, title: ex.title || '', disabled: ex.locked ? true : null, onclick: () => {
          cfg[key] = val;
          btn.parentElement.querySelectorAll('.opt').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          rebuild();
        } }, labelOf(it));
        return btn;
      });
      const swatch = (key, list) => list.map((c) => {
        const b = h('button', { class: `swatch ${cfg[key] === c ? 'active' : ''}`, style: { background: c }, 'aria-label': c, onclick: () => {
          cfg[key] = c;
          b.parentElement.querySelectorAll('.swatch').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          rebuild();
        } });
        return b;
      });
      const toggle = (key, label) => {
        const b = h('button', { class: `opt ${cfg[key] ? 'active' : ''}`, onclick: () => { cfg[key] = !cfg[key]; b.classList.toggle('active', cfg[key]); rebuild(); } }, label);
        return b;
      };
      const unlocked = new Set(unlockedOutfits());

      const form = h('div', { class: 'avatar-form' },
        h('label', { class: 'field-label' }, '暱稱'), nameInput, err,
        group('人物模型', choice('body', BODY_TYPES, (b) => b.name)),
        group('髮型', choice('hair', HAIR_STYLES, (s) => s.name)),
        group('髮色', swatch('hairColor', HAIR_COLORS)),
        group('膚色', swatch('skin', SKIN_TONES)),
        group('服裝', choice('outfit', OUTFITS, (o) => (o.badge && !unlocked.has(o.id) ? '🔒 ' : '') + o.name, (o) => (o.badge && !unlocked.has(o.id) ? { locked: true, title: `取得「${o.badge}」徽章後解鎖` } : {}))),
        group('配件', [toggle('glasses', '👓 眼鏡'), toggle('backpack', '🎒 背包'), toggle('hat', '🧢 帽子')]),
        group('背包顏色', swatch('backpackColor', BACKPACK_COLORS)),
      );
      const saveBtn = h('button', { class: 'btn primary big', onclick: save }, required ? '開始冒險 →' : '儲存角色');
      el.append(h('div', { class: 'avatar-layout' }, h('div', { class: 'avatar-stage' }, canvas, h('div', { class: 'muted small center' }, '拖曳預覽可旋轉角色')), h('div', {}, form, h('div', { class: 'btn-row right' }, saveBtn))));

      // 預覽場景
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      camera.position.set(0, 1.4, 5.2);
      camera.lookAt(0, 1.05, 0);
      scene.add(new THREE.HemisphereLight('#ffffff', '#88aa77', 1.8));
      const dl = new THREE.DirectionalLight('#ffffff', 2);
      dl.position.set(2, 4, 3);
      scene.add(dl);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.15, 16), new THREE.MeshStandardMaterial({ color: '#86d16f', flatShading: true }));
      disc.position.y = -0.08;
      scene.add(disc);
      clock = new THREE.Clock();
      let rotY = 0.4, dragging = null;
      canvas.addEventListener('pointerdown', (e) => { dragging = e.clientX; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', (e) => { if (dragging !== null) { rotY += (e.clientX - dragging) * 0.01; dragging = e.clientX; } });
      canvas.addEventListener('pointerup', () => (dragging = null));

      function rebuild() {
        if (avatar) disposeAvatar(avatar);
        avatar = createAvatar(cfg);
        scene.add(avatar.root);
        cheer = 1.2;
      }
      rebuild();
      cheer = 0;

      function loop() {
        const dt = Math.min(clock.getDelta(), 0.05);
        const w = canvas.clientWidth, hgt = canvas.clientHeight;
        if (w && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(hgt * renderer.getPixelRatio()))) {
          renderer.setSize(w, hgt, false);
          camera.aspect = w / hgt;
          camera.updateProjectionMatrix();
        }
        if (dragging === null) rotY += dt * 0.4;
        avatar.root.rotation.y = rotY;
        cheer -= dt;
        animateAvatar(avatar, cheer > 0 ? 'cheer' : 'idle', dt);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(loop);
      }
      loop();

      function save() {
        const name = cfg.nickname.trim();
        if (!name) {
          err.textContent = '請輸入暱稱';
          nameInput.focus();
          return;
        }
        cfg.nickname = name;
        onSave({ ...cfg });
        modal.close(true);
      }
    },
  });
  return modal;
}
