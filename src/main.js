import * as THREE from 'three';
import { loadData } from './data/index.js';
import { computeLayout } from './world/layout.js';
import { createScene } from './world/scene.js';
import { createOcean } from './world/ocean.js';
import { createIslands } from './world/islands.js';
import { createBuildings } from './world/buildings.js';
import { createBridges } from './world/bridges.js';
import { createNPCs } from './world/npcs.js';
import { makeLabel } from './world/labels.js';
import { CollisionWorld } from './character/collision.js';
import { Pathfinder } from './character/pathfinding.js';
import { createAvatar, disposeAvatar, OUTFITS } from './character/avatar.js';
import { PlayerController, setupTouchControls } from './character/movement.js';
import * as P from './learning/progress.js';
import { runner } from './learning/python-editor.js';
import { setModalHooks, closeTopModal, closeAllModals, modalOpen } from './ui/modal.js';
import { openBuildingPanel } from './ui/panel.js';
import { openMap } from './ui/map.js';
import { openAvatarEditor } from './ui/avatar-editor.js';
import { openMissions, openAchievements } from './ui/dashboard.js';
import * as HUD from './ui/hud.js';

const loadingEl = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');

async function main() {
  const data = await loadData();
  P.initProgress(data);
  document.getElementById('course-name').textContent = data.course.name;
  loadingText.textContent = '正在建造四座島嶼與十二棟大樓…';
  await new Promise((r) => setTimeout(r, 30)); // 讓載入文字先繪製（背景分頁也不會卡住）

  // ---------- 世界 ----------
  const layout = computeLayout(data);
  const { renderer, scene, camera, updateSun, updateClouds, setShadows } = createScene(document.getElementById('canvas-root'));
  const world = new CollisionWorld();
  world.isLocked = (id) => !P.isIslandUnlocked(id);
  const ocean = createOcean(scene, layout);
  const islands = createIslands(scene, data, layout, world);
  const bridges = createBridges(scene, data, layout, world);
  const buildings = createBuildings(scene, data, layout, world);
  const npcs = createNPCs(scene, data, layout, world);
  const pathfinder = new Pathfinder(world);
  pathfinder.rebuild();

  // ---------- 角色 ----------
  const controller = new PlayerController({ camera, dom: renderer.domElement, world, pathfinder, scene });
  setupTouchControls(controller);
  if (window.innerWidth / window.innerHeight < 0.8) controller.dist = 19; // 直式手機拉遠鏡頭
  for (const [id, e] of buildings.entries) {
    e.group.userData.walkTo = layout.buildings.get(id).arrive;
    controller.clickTargets.push(e.group);
  }
  for (const n of npcs.list) {
    n.model.root.userData.walkTo = { x: n.x + Math.sin(n.baseFacing) * 1.6, z: n.z + Math.cos(n.baseFacing) * 1.6 };
    controller.clickTargets.push(n.model.root);
  }

  let player = null;
  let nameTag = null;
  function buildPlayer(cfg) {
    if (player) disposeAvatar(player);
    player = createAvatar(cfg || {});
    scene.add(player.root);
    controller.setAvatar(player);
    if (cfg?.nickname) {
      nameTag = makeLabel({ text: cfg.nickname, color: 'rgba(31,45,61,0.78)', height: 0.6, pointer: false });
      nameTag.sprite.position.set(0, 2.55, 0);
      player.root.add(nameTag.sprite);
    }
  }
  buildPlayer(P.getState().avatar);

  const st0 = P.getState();
  const last = st0.lastPos;
  if (last && world.isWalkable(last.x, last.z)) controller.teleport(last.x, last.z, last.facing);
  else controller.teleport(layout.spawn.x, layout.spawn.z, layout.spawn.facing);
  setShadows(st0.settings.shadows !== false);

  // ---------- 狀態同步 ----------
  const refreshWorld = () => {
    bridges.updateGates((id) => !P.isIslandUnlocked(id));
    buildings.refresh({ isComplete: P.isBuildingComplete, canAccess: P.canAccessBuilding, isUnlocked: P.isIslandUnlocked });
    pathfinder.dirty = true;
    HUD.updateStats(data);
  };
  refreshWorld();

  P.onChange((evt) => {
    switch (evt.type) {
      case 'xp':
        HUD.toast(`+${evt.amount} XP　${evt.label}`, { icon: '⭐', color: '#f2994a' });
        if (evt.amount >= 50) controller.cheer(2.2);
        break;
      case 'badge': {
        HUD.toast(`獲得徽章「${evt.badge}」！`, { icon: '🏅', color: evt.island.color, duration: 4500 });
        const outfit = OUTFITS.find((o) => o.badge === evt.badge);
        if (outfit) setTimeout(() => HUD.toast(`解鎖新服裝：${outfit.name}（到「我的角色」更換）`, { icon: '👕', color: evt.island.color, duration: 4500 }), 600);
        controller.cheer(3);
        break;
      }
      case 'unlock':
        HUD.toast(`${evt.island.name} 已解鎖！橋頭閘門已開啟`, { icon: '🔓', color: evt.island.color, duration: 4500 });
        controller.cheer(2.5);
        break;
      case 'avatar':
        buildPlayer(P.getState().avatar);
        break;
      default:
        refreshWorld();
    }
  });

  // ---------- 互動 ----------
  const interactables = [];
  for (const b of data.buildings) {
    const B = layout.buildings.get(b.id);
    interactables.push({ x: B.entrance.x, z: B.entrance.z, r: 3.4, text: `進入 ${b.id} ${b.name}`, action: () => enterBuilding(b.id) });
  }
  for (const n of npcs.list.filter((x) => x.interact)) {
    interactables.push({ x: n.x, z: n.z, r: 3.2, text: `與 ${n.name} 對話`, action: () => talk(n) });
  }
  let current = null;

  function enterBuilding(id) {
    HUD.hideDialog();
    controller.clearPath();
    if (P.canAccessBuilding(id)) runner.preload().catch(() => {});
    openBuildingPanel(id, data);
  }

  function talk(n) {
    const actions = [{ label: '🗺️ 開啟地圖', run: showMap }];
    if (n.id === 'guide') actions.unshift({ label: '🧭 開始導覽', run: startTour });
    HUD.showDialog({ name: n.name, color: n.color, lines: n.lines, actions });
  }

  function teleportToBuilding(id) {
    closeAllModals();
    HUD.hideDialog();
    if (!P.canAccessBuilding(id)) {
      HUD.toast('這座島嶼尚未解鎖', { icon: '🔒', color: '#8a94a3' });
      return;
    }
    const B = layout.buildings.get(id);
    controller.teleport(B.arrive.x, B.arrive.z, B.faceToBuilding);
    HUD.toast(`已傳送到 ${id} ${data.buildingById[id].name}`, { icon: '✨', color: data.islandById[B.islandId].color });
  }

  function goHome() {
    closeAllModals();
    HUD.hideDialog();
    controller.teleport(layout.spawn.x, layout.spawn.z, layout.spawn.facing);
    HUD.toast('回到 Python 啟航島起點', { icon: '🏠' });
  }

  const showMap = () => {
    closeAllModals();
    HUD.hideDialog();
    openMap({ data, layout, getPlayer: () => ({ x: controller.pos.x, z: controller.pos.z, facing: controller.facing }), teleport: teleportToBuilding });
  };

  function editAvatar(required = false) {
    return new Promise((resolve) => {
      openAvatarEditor({
        initial: P.getState().avatar || {},
        required,
        onSave: (cfg) => {
          P.setAvatar(cfg);
          controller.cheer(2);
          resolve(cfg);
        },
      });
    });
  }

  // ---------- 開始導覽（鏡頭巡覽四島）----------
  let tour = null;
  function startTour() {
    closeAllModals();
    HUD.hideDialog();
    controller.clearPath();
    const steps = [
      { title: '歡迎來到 Python 程式設計冒險島', text: '一門課程、四座島嶼、十二棟主題大樓、十七週學習任務。四座小島環狀排列，以四座雙向橋樑相連。', pos: new THREE.Vector3(0, 160, 165), look: new THREE.Vector3(0, 0, 0), color: '#2f80ed' },
      ...data.islands.map((isl) => {
        const L = layout.islands.get(isl.id);
        const bs = data.buildingsOfIsland(isl.id);
        const ws = data.weeksOfIsland(isl.id).map((w) => w.week);
        return {
          title: `${isl.name}（${isl.colorName}）`,
          text: `${bs.map((b) => `${b.id} ${b.name}`).join('、')}，對應第 ${ws.join('、')} 週。` + (isl.order === 1 ? '冒險從這裡出發！' : '讀完上一座島的章節後解鎖。') + (isl.id === data.buildingById['12'].island ? '其中評量館可隨時傳送。' : ''),
          pos: new THREE.Vector3(L.cx + Math.cos(L.inward) * 48, 40, L.cz + Math.sin(L.inward) * 48),
          look: new THREE.Vector3(L.cx + Math.cos(L.out) * 6, 2, L.cz + Math.sin(L.out) * 6),
          color: isl.color,
        };
      }),
      { title: '準備出發！', text: 'WASD／方向鍵移動、Shift 跑步、Space 跳躍、E 互動、M 開地圖；也可以直接點擊地面或大樓自動前往。手機請使用左下搖桿。', pos: null, color: '#27ae60' },
    ];
    let i = 0;
    controller.enabled = false;
    const end = () => {
      tour = null;
      controller.setOverride(null);
      controller.enabled = !modalOpen();
      HUD.setTourCaption(null);
      P.markTourDone();
    };
    const show = () => {
      const s = steps[i];
      controller.setOverride(s.pos ? { pos: s.pos, look: s.look } : null);
      HUD.setTourCaption({ ...s, index: i, total: steps.length, onNext: () => { i++; if (i >= steps.length) end(); else show(); }, onSkip: end });
    };
    tour = { end };
    show();
  }

  // ---------- 按鈕與快捷鍵 ----------
  setModalHooks({
    onOpen: () => {
      controller.enabled = false;
      controller.keys.clear();
      controller.joy = { x: 0, y: 0, active: false };
      HUD.setPrompt(null);
    },
    onCloseAll: () => {
      controller.enabled = !tour;
    },
  });
  controller.on('interact', () => {
    if (HUD.dialogOpen()) return HUD.dialogNext();
    if (current) current.action();
  });
  controller.on('map', showMap);
  controller.on('escape', () => {
    if (HUD.dialogOpen()) HUD.hideDialog();
    else if (modalOpen()) closeTopModal();
    else if (tour) tour.end();
  });
  HUD.initPrompt();
  document.getElementById('btn-home').addEventListener('click', goHome);
  document.getElementById('btn-menu').addEventListener('click', () => HUD.openMenu({
    data,
    onShadows: setShadows,
    onReset: () => {
      P.resetAll();
      closeAllModals();
      goHome();
    },
  }));
  document.getElementById('bottombar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act !== 'tour') closeAllModals();
    if (act === 'tour') startTour();
    else if (act === 'avatar') editAvatar(false);
    else if (act === 'missions') openMissions({ data, teleport: teleportToBuilding });
    else if (act === 'achievements') openAchievements({ data });
    else if (act === 'map') showMap();
  });

  // ---------- 主迴圈 ----------
  const clock = new THREE.Clock();
  let saveTimer = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    controller.update(dt, t);
    ocean.update(t);
    islands.update(t);
    buildings.update(t);
    bridges.update(t);
    updateClouds(dt);
    npcs.update(dt, t, controller.pos);
    updateSun(controller.pos);

    // 最近的可互動目標
    current = null;
    if (controller.enabled && !tour) {
      let best = Infinity;
      for (const it of interactables) {
        const d = Math.hypot(it.x - controller.pos.x, it.z - controller.pos.z);
        if (d < it.r && d < best) {
          best = d;
          current = it;
        }
      }
    }
    HUD.setPrompt(current?.text, current?.action);

    // 所在位置
    const islId = world.islandAt(controller.pos.x, controller.pos.z);
    if (islId) HUD.setLocation(data.islandById[islId].name, data.islandById[islId].color);
    else {
      const br = layout.bridges.find((b) => {
        const dx = controller.pos.x - b.sx, dz = controller.pos.z - b.sz;
        const tt = dx * b.ux + dz * b.uz;
        return tt > -2 && tt < b.len + 2 && Math.abs(-dx * b.uz + dz * b.ux) < 5;
      });
      if (br) HUD.setLocation(`${data.islandById[br.a].name} ↔ ${data.islandById[br.b].name}`, '#b07a48');
    }

    saveTimer += dt;
    if (saveTimer > 3) {
      saveTimer = 0;
      P.setLastPos({ x: +controller.pos.x.toFixed(2), z: +controller.pos.z.toFixed(2), facing: +controller.facing.toFixed(3) });
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();
  loadingEl.classList.add('done');
  setTimeout(() => loadingEl.remove(), 600);

  // ---------- 首次進入 ----------
  if (!P.getState().avatar) {
    await editAvatar(true);
    const guide = npcs.list.find((n) => n.id === 'guide');
    HUD.showDialog({
      name: guide.name,
      color: guide.color,
      lines: [`${P.getState().avatar.nickname}，歡迎來到 Python 程式設計冒險島！`, '要不要先跟著我搭乘鏡頭導覽，認識四座島嶼與十二棟大樓？'],
      actions: [{ label: '🧭 開始導覽', run: startTour }],
    });
  } else {
    HUD.toast(`歡迎回來，${P.getState().avatar.nickname}！`, { icon: '👋' });
  }

  // 除錯與自動化測試用
  window.__island = { data, layout, controller, world, pathfinder, progress: P, teleport: teleportToBuilding, startTour };
}

main().catch((err) => {
  console.error(err);
  loadingText.textContent = `載入失敗：${err.message}`;
  loadingEl.classList.add('error');
});
