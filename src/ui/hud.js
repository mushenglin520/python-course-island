import { h } from './dom.js';
import { openModal, confirmDialog } from './modal.js';
import * as P from '../learning/progress.js';

const $ = (id) => document.getElementById(id);

export function toast(text, { icon = '✨', color = '#2f80ed', duration = 2800 } = {}) {
  const el = h('div', { class: 'toast', style: { '--accent': color } }, h('span', { class: 'toast-icon' }, icon), h('span', {}, text));
  const box = $('toasts');
  box.append(el);
  while (box.children.length > 4) box.firstElementChild.remove();
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, duration);
}

export function updateStats(data) {
  const st = P.getState();
  $('stat-buildings').textContent = `${P.completedBuildingCount()}/${data.buildings.length}`;
  $('stat-xp').textContent = String(st.xp);
  $('stat-badges').textContent = `${Object.keys(st.badges).length}/${data.islands.length}`;
}

let promptAction = null;
export function setPrompt(text, action) {
  const el = $('prompt');
  if (!text) {
    el.classList.add('hidden');
    promptAction = null;
    $('btn-interact')?.classList.remove('pulse');
    return;
  }
  const key = document.body.classList.contains('touch') ? '點我' : '按 E';
  const html = `<kbd>${key}</kbd> ${text}`;
  if (el.dataset.html !== html) {
    el.innerHTML = html;
    el.dataset.html = html;
  }
  el.classList.remove('hidden');
  promptAction = action;
  $('btn-interact')?.classList.add('pulse');
}
export function initPrompt() {
  $('prompt').addEventListener('click', () => promptAction?.());
}

export function setLocation(text, color) {
  const el = $('location-chip');
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  el.innerHTML = '';
  el.style.setProperty('--accent', color || '#2f80ed');
  if (text) el.append(h('span', { class: 'loc-dot' }), text);
  el.classList.toggle('hidden', !text);
}

// NPC 對話框
let dialogState = null;
export function showDialog({ name, color, lines, actions = [], onClose }) {
  const el = $('dialog');
  let i = 0;
  const render = () => {
    el.innerHTML = '';
    el.style.setProperty('--accent', color);
    const last = i >= lines.length - 1;
    el.append(
      h('div', { class: 'dlg-name' }, name),
      h('div', { class: 'dlg-text' }, lines[i]),
      h('div', { class: 'dlg-actions' },
        h('span', { class: 'dlg-count' }, `${i + 1} / ${lines.length}`),
        ...(last ? actions.map((a) => h('button', { class: 'btn small primary', onclick: () => { hideDialog(); a.run(); } }, a.label)) : []),
        h('button', { class: 'btn small ' + (last ? 'ghost' : 'primary'), onclick: () => { if (last) hideDialog(); else { i++; render(); } } }, last ? '結束' : '下一句 ▶')),
    );
  };
  dialogState = { onClose, next: () => { if (i >= lines.length - 1) hideDialog(); else { i++; render(); } } };
  render();
  el.classList.remove('hidden');
}
export function hideDialog() {
  if (!dialogState) return;
  const cb = dialogState.onClose;
  dialogState = null;
  $('dialog').classList.add('hidden');
  cb?.();
}
export const dialogOpen = () => !!dialogState;
export const dialogNext = () => dialogState?.next();

export function setTourCaption(step) {
  const el = $('tour-caption');
  if (!step) {
    el.classList.add('hidden');
    return;
  }
  el.innerHTML = '';
  el.style.setProperty('--accent', step.color || '#2f80ed');
  el.append(
    h('div', { class: 'tour-step' }, `導覽 ${step.index + 1} / ${step.total}`),
    h('div', { class: 'tour-title' }, step.title),
    h('div', { class: 'tour-text' }, step.text),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn ghost small', onclick: step.onSkip }, '結束導覽'),
      h('button', { class: 'btn primary small', onclick: step.onNext }, step.index + 1 >= step.total ? '開始探索！' : '下一站 ▶')),
  );
  el.classList.remove('hidden');
}

export function openMenu({ data, onReset, onShadows }) {
  return openModal({
    title: '☰ 選單',
    size: 'md',
    body: (el) => {
      const st = P.getState();
      const unlock = h('input', { type: 'checkbox', checked: st.settings.unlockAll ? true : null, onchange: (e) => { P.setSetting('unlockAll', e.target.checked); } });
      const shadows = h('input', { type: 'checkbox', checked: st.settings.shadows ? true : null, onchange: (e) => { P.setSetting('shadows', e.target.checked); onShadows(e.target.checked); } });
      el.append(
        h('h4', {}, '操作說明'),
        h('table', { class: 'table keys' }, h('tbody', {},
          ...[['WASD／方向鍵', '人物移動'], ['Shift', '跑步'], ['Space', '跳躍'], ['E', '互動（進入大樓、與 NPC 對話）'], ['滑鼠拖曳／滾輪', '旋轉與縮放視角'], ['點擊地面或大樓', '自動尋路'], ['M', '全島地圖'], ['Esc', '關閉視窗'], ['手機', '左下虛擬搖桿移動、右下按鈕跳躍與互動、雙指縮放']].map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v))))),
        h('h4', {}, '設定'),
        h('label', { class: 'switch-row' }, unlock, h('span', {}, '教師展示模式：解鎖全部島嶼')),
        h('label', { class: 'switch-row' }, shadows, h('span', {}, '即時陰影（較舊的手機可關閉以提升流暢度）')),
        h('h4', {}, '學習資料'),
        h('p', { class: 'muted small' }, 'MVP 版本將角色與進度儲存在這台裝置的瀏覽器（localStorage）。更換裝置或清除瀏覽資料會遺失進度，可先匯出備份。'),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost', onclick: () => {
            const blob = new Blob([P.exportJSON()], { type: 'application/json' });
            const a = h('a', { href: URL.createObjectURL(blob), download: `python-island-progress-${new Date().toISOString().slice(0, 10)}.json` });
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          } }, '⬇ 匯出進度 JSON'),
          h('button', { class: 'btn danger', onclick: async () => {
            const ok = await confirmDialog({ title: '重設學習進度？', message: '將清除所有 XP、任務、測驗與程式碼紀錄（保留角色造型），而且無法復原。', okText: '確定重設', danger: true });
            if (ok) onReset();
          } }, '重設進度')),
        h('h4', {}, '關於'),
        h('p', { class: 'muted small' }, `${data.course.name}｜一門課程、四座島嶼、十二棟主題大樓、十七週學習任務。V1.0 MVP（第一至三階段：3D 島嶼、教材與 Python 編輯器、任務與徽章）。`),
      );
    },
  });
}
