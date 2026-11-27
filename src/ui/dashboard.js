import { h, formatTime } from './dom.js';
import { openModal } from './modal.js';
import * as P from '../learning/progress.js';

const BADGE_ICON = { 'Python 初學者': '🌱', '邏輯冒險家': '🧭', '程式工程師': '⚙️', 'Python 達人': '👑' };

// 任務清單：十七週任務與完成狀態，可直接傳送到對應大樓
export function openMissions({ data, teleport }) {
  return openModal({
    title: '📜 十七週學習任務',
    subtitle: '完成章節學習、程式實作與任務闖關可取得 XP；點「前往」傳送到大樓',
    size: 'lg',
    body: (el) => {
      const st = P.getState();
      const done = data.weeks.filter((w) => st.missions[w.week]?.passed).length;
      el.append(
        h('div', { class: 'progress-line' }, h('div', { class: 'bar' }, h('i', { style: { width: `${(done / data.weeks.length) * 100}%` } })), h('span', {}, `${done} / ${data.weeks.length} 項任務完成`)),
      );
      const rows = data.weeks.map((w) => {
        const b = data.buildingById[w.building];
        const isl = data.islandById[b.island];
        const can = P.canAccessBuilding(b.id);
        const mark = (v) => h('span', { class: `dot ${v ? 'on' : ''}` });
        return h('tr', { class: st.missions[w.week]?.passed ? 'row-done' : '' },
          h('td', {}, h('b', {}, w.week)),
          h('td', {}, h('div', { class: 'cell-title' }, w.title), h('div', { class: 'muted small' }, `🎯 ${w.mission.title}`)),
          h('td', {}, h('span', { class: 'bld-pill', style: { background: isl.color } }, b.id), ' ', h('span', { class: 'small' }, b.name)),
          h('td', { class: 'center' }, mark(st.lessons[w.week]), mark(st.practice[w.week]), mark(st.missions[w.week]?.passed)),
          h('td', {}, h('button', { class: 'btn small ' + (can ? 'primary' : 'ghost'), disabled: can ? null : true, onclick: () => { teleport(b.id); } }, can ? '前往' : '🔒')));
      });
      el.append(
        h('div', { class: 'table-wrap' }, h('table', { class: 'table missions-table' },
          h('thead', {}, h('tr', {}, h('th', {}, '週'), h('th', {}, '課程內容／任務'), h('th', {}, '大樓'), h('th', { class: 'center', title: '章節學習／程式實作／任務闖關' }, '學・練・闖'), h('th', {}, ''))),
          h('tbody', {}, rows))),
        h('p', { class: 'muted small' }, '第 9 週為期中考，評量館不受島嶼解鎖限制，隨時可以傳送。'),
      );
    },
  });
}

// 成就：XP、等級、徽章、島嶼進度與 XP 紀錄
export function openAchievements({ data }) {
  return openModal({
    title: '🏆 我的成就',
    subtitle: 'XP 為學習歷程獎勵，與正式課程成績分開計算',
    size: 'lg',
    body: (el) => {
      const st = P.getState();
      const lvl = P.level();
      const inLevel = st.xp % 200;
      el.append(
        h('div', { class: 'ach-top' },
          h('div', { class: 'level-badge' }, h('small', {}, 'Lv.'), h('b', {}, lvl)),
          h('div', { class: 'ach-xp' },
            h('div', {}, h('b', { class: 'big-num' }, st.xp), ' XP', h('span', { class: 'muted' }, `　${st.avatar?.nickname || ''}`)),
            h('div', { class: 'bar' }, h('i', { style: { width: `${(inLevel / 200) * 100}%` } })),
            h('div', { class: 'muted small' }, `距離下一級還差 ${200 - inLevel} XP`)),
          h('div', { class: 'ach-rules' }, h('div', {}, '章節學習 +10'), h('div', {}, '程式實作 +30'), h('div', {}, '任務闖關 +50'), h('div', {}, '島嶼通關 +100'))),
      );
      el.append(h('h4', {}, '徽章'));
      el.append(h('div', { class: 'badges' }, ...data.islands.map((isl) => {
        const got = st.badges[isl.badge];
        return h('div', { class: `badge-card ${got ? 'got' : ''}`, style: { '--accent': isl.color } },
          h('div', { class: 'badge-icon' }, BADGE_ICON[isl.badge] || '🏅'),
          h('b', {}, isl.badge),
          h('small', {}, got ? `取得於 ${formatTime(got)}` : `完成「${isl.name}」全部任務`));
      })));
      el.append(h('h4', {}, '島嶼進度'));
      el.append(h('div', { class: 'island-progress' }, ...data.islands.map((isl) => {
        const ws = data.weeksOfIsland(isl.id);
        const n = ws.filter((w) => st.missions[w.week]?.passed).length;
        return h('div', { class: 'ip-row' },
          h('span', { class: 'ip-name', style: { color: isl.color } }, (P.isIslandUnlocked(isl.id) ? '' : '🔒 ') + isl.name),
          h('div', { class: 'bar' }, h('i', { style: { width: `${(n / ws.length) * 100}%`, background: isl.color } })),
          h('span', { class: 'small' }, `${n}/${ws.length}`));
      })));
      const logs = Object.entries(st.xpLog).sort((a, b) => b[1].at - a[1].at).slice(0, 12);
      el.append(h('h4', {}, '最近獲得'));
      el.append(logs.length
        ? h('ul', { class: 'xp-log' }, ...logs.map(([, v]) => h('li', {}, h('span', {}, v.label), h('b', {}, `+${v.amount}`), h('small', {}, formatTime(v.at)))))
        : h('p', { class: 'muted' }, '還沒有獲得 XP，先去啟航島的大樓看看吧！'));
    },
  });
}
