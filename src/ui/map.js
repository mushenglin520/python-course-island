import { h } from './dom.js';
import { openModal } from './modal.js';
import { FONT } from '../world/labels.js';
import { ISLAND_R, GRASS_R } from '../world/layout.js';
import * as P from '../learning/progress.js';

const BOUND = 112;

// 全島地圖：四島十二棟大樓、所在位置、完成狀態與快速傳送
export function openMap({ data, layout, getPlayer, teleport }) {
  let raf = 0;
  const modal = openModal({
    title: '🗺️ 全島地圖',
    subtitle: '點擊大樓即可快速傳送（未解鎖的島嶼無法傳送，第 9 週評量館除外）',
    size: 'lg',
    className: 'map-modal',
    onClose: () => cancelAnimationFrame(raf),
    body: (el) => {
      const canvas = h('canvas', { class: 'map-canvas', 'aria-label': '全島地圖' });
      const list = h('div', { class: 'map-list' });
      el.append(h('div', { class: 'map-layout' }, h('div', { class: 'map-canvas-wrap' }, canvas, legend()), list));

      const hotspots = [];
      const ctx = canvas.getContext('2d');
      let size = 0;
      const toMap = (x, z) => [((x + BOUND) / (BOUND * 2)) * size, ((z + BOUND) / (BOUND * 2)) * size];
      const scale = (v) => (v / (BOUND * 2)) * size;

      function draw() {
        const css = canvas.clientWidth || 520;
        const dpr = Math.min(window.devicePixelRatio, 2);
        if (canvas.width !== Math.round(css * dpr)) {
          canvas.width = canvas.height = Math.round(css * dpr);
        }
        size = canvas.width;
        const k = size / 520;
        ctx.clearRect(0, 0, size, size);
        const grd = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.75);
        grd.addColorStop(0, '#5fd0ee');
        grd.addColorStop(1, '#2399c9');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, size, size);

        // 橋樑
        ctx.lineCap = 'round';
        for (const br of layout.bridges) {
          const [x1, y1] = toMap(br.sx, br.sz);
          const [x2, y2] = toMap(br.sx + br.ux * br.len, br.sz + br.uz * br.len);
          ctx.strokeStyle = '#8a5a34';
          ctx.lineWidth = 14 * k;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.strokeStyle = '#c99561';
          ctx.lineWidth = 9 * k;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }

        hotspots.length = 0;
        for (const isl of data.islands) {
          const L = layout.islands.get(isl.id);
          const [cx, cy] = toMap(L.cx, L.cz);
          const unlocked = P.isIslandUnlocked(isl.id);
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.beginPath(); ctx.arc(cx, cy, scale(ISLAND_R + 6), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f1d39a';
          ctx.beginPath(); ctx.arc(cx, cy, scale(ISLAND_R), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = unlocked ? '#86d16f' : '#a9b4a6';
          ctx.beginPath(); ctx.arc(cx, cy, scale(GRASS_R), 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = isl.color;
          ctx.lineWidth = 4 * k;
          ctx.beginPath(); ctx.arc(cx, cy, scale(GRASS_R), 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#f1ead8';
          ctx.beginPath(); ctx.arc(cx, cy, scale(9), 0, Math.PI * 2); ctx.fill();

          // 島名
          const [nx, ny] = toMap(L.cx + Math.cos(L.inward) * 17, L.cz + Math.sin(L.inward) * 17);
          ctx.font = `bold ${15 * k}px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          const label = (unlocked ? '' : '🔒 ') + isl.name;
          const tw = ctx.measureText(label).width + 14 * k;
          ctx.beginPath();
          ctx.roundRect(nx - tw / 2, ny - 12 * k, tw, 24 * k, 12 * k);
          ctx.fill();
          ctx.fillStyle = unlocked ? isl.color : '#6b7380';
          ctx.fillText(label, nx, ny + 1);

          for (const b of data.buildingsOfIsland(isl.id)) {
            const B = layout.buildings.get(b.id);
            const [bx, by] = toMap(B.x, B.z);
            const can = P.canAccessBuilding(b.id);
            const done = P.isBuildingComplete(b.id);
            const r = 14 * k;
            ctx.fillStyle = can ? isl.color : '#8a94a3';
            ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
            ctx.lineWidth = 3 * k;
            ctx.strokeStyle = done ? '#ffd23f' : '#ffffff';
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${13 * k}px ${FONT}`;
            ctx.fillText(b.id, bx, by + 1);
            if (done) {
              ctx.fillStyle = '#ffd23f';
              ctx.beginPath(); ctx.arc(bx + r * 0.8, by - r * 0.8, 6 * k, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#5a4500';
              ctx.font = `bold ${9 * k}px ${FONT}`;
              ctx.fillText('✓', bx + r * 0.8, by - r * 0.8 + 1);
            }
            hotspots.push({ id: b.id, x: bx, y: by, r: r * 1.4 });
          }
        }

        // 玩家位置
        const pl = getPlayer();
        const [px, py] = toMap(pl.x, pl.z);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-pl.facing + Math.PI);
        ctx.fillStyle = '#ff3b6b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5 * k;
        ctx.beginPath();
        ctx.moveTo(0, -11 * k); ctx.lineTo(8 * k, 9 * k); ctx.lineTo(0, 4 * k); ctx.lineTo(-8 * k, 9 * k);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
        const pulse = (performance.now() / 600) % 1;
        ctx.strokeStyle = `rgba(255,59,107,${1 - pulse})`;
        ctx.lineWidth = 2 * k;
        ctx.beginPath(); ctx.arc(px, py, (10 + pulse * 14) * k, 0, Math.PI * 2); ctx.stroke();

        raf = requestAnimationFrame(draw);
      }
      draw();

      canvas.addEventListener('click', (e) => {
        const r = canvas.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * canvas.width;
        const y = ((e.clientY - r.top) / r.height) * canvas.height;
        const hit = hotspots.find((s) => Math.hypot(s.x - x, s.y - y) < s.r);
        if (hit) go(hit.id);
      });

      const go = (id) => {
        if (!P.canAccessBuilding(id)) return;
        modal.close();
        teleport(id);
      };

      for (const isl of data.islands) {
        const unlocked = P.isIslandUnlocked(isl.id);
        list.append(
          h('div', { class: 'map-island', style: { '--accent': isl.color } },
            h('div', { class: 'map-island-title' }, unlocked ? '' : '🔒 ', isl.name, h('small', {}, isl.colorName)),
            ...data.buildingsOfIsland(isl.id).map((b) => {
              const can = P.canAccessBuilding(b.id);
              const done = P.isBuildingComplete(b.id);
              return h('button', { class: `map-bld ${done ? 'done' : ''}`, disabled: can ? null : true, onclick: () => go(b.id) },
                h('span', { class: 'map-bld-no' }, b.id),
                h('span', { class: 'map-bld-name' }, b.name),
                h('span', { class: 'map-bld-state' }, done ? '✓' : can ? '傳送' : '🔒'));
            })),
        );
      }
    },
  });
  return modal;
}

function legend() {
  return h('div', { class: 'map-legend' },
    h('span', {}, h('i', { class: 'lg-dot me' }), '我的位置'),
    h('span', {}, h('i', { class: 'lg-dot done' }), '已完成'),
    h('span', {}, h('i', { class: 'lg-dot lock' }), '未解鎖'));
}
