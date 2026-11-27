import { h, formatDuration, formatTime } from './dom.js';
import { openModal } from './modal.js';
import { renderLessonContent, codeBlock, videoBlock } from '../learning/lessons.js';
import { createEditor, runner } from '../learning/python-editor.js';
import { evaluateMission, difficultyStars } from '../learning/missions.js';
import { renderQuiz } from '../learning/quizzes.js';
import { renderAssistant } from './ai-assistant.js';
import * as P from '../learning/progress.js';

const TABS = [
  { id: 'lesson', name: '學習目標與教材', icon: '📖' },
  { id: 'example', name: '程式範例', icon: '🧩' },
  { id: 'editor', name: '線上編輯器', icon: '⌨️' },
  { id: 'mission', name: '闖關任務', icon: '🎯' },
  { id: 'ai', name: 'AI 助教', icon: '🤖' },
  { id: 'quiz', name: '章節測驗', icon: '📝' },
  { id: 'record', name: '學習紀錄', icon: '📊' },
];

function statusChip(ok, text) {
  return h('span', { class: `status-chip ${ok ? 'ok' : ''}` }, ok ? '✓ ' : '○ ', text);
}

// 程式工作台：編輯器 + 輸入資料 + 執行結果
function workbench({ code, stdin = '', stdinEditable = true, onChange, onStdin, actions, ctx }) {
  const status = h('span', { class: 'run-status' });
  const output = h('pre', { class: 'console', 'aria-live': 'polite' }, h('span', { class: 'muted' }, '執行結果會顯示在這裡。'));
  let editor;
  const runBtn = h('button', { class: 'btn primary', onclick: () => actions.run() }, '▶ 執行');
  const stopBtn = h('button', { class: 'btn ghost', onclick: () => runner.stop(), disabled: true }, '■ 停止');
  editor = createEditor({ value: code, onChange, onRun: () => actions.run() });
  const stdinBox = h('textarea', { class: 'stdin', rows: 3, placeholder: '每一行對應一次 input()', readonly: stdinEditable ? null : true, 'aria-label': '輸入資料' });
  stdinBox.value = stdin;
  stdinBox.addEventListener('keydown', (e) => e.stopPropagation());
  stdinBox.addEventListener('input', () => onStdin?.(stdinBox.value));

  const off = runner.onStatus((s) => {
    const map = { idle: '', loading: '⏳ 正在載入 Python 執行環境（首次約 10–30 秒）…', ready: '● Python 就緒', running: '⚙️ 執行中…（逾時 6 秒自動終止）' };
    status.textContent = map[s] || '';
    status.className = `run-status ${s}`;
    runBtn.disabled = s === 'running' || s === 'loading';
    stopBtn.disabled = s !== 'running';
  });

  async function exec(stdinOverride) {
    output.textContent = '';
    const res = await runner.run(editor.getValue(), stdinOverride ?? stdinBox.value, {
      onStream: (m) => {
        if (m.kind === 'stdout') output.append(m.text);
      },
    });
    output.textContent = res.stdout || '';
    if (res.error) {
      output.append(h('span', { class: 'err' }, (res.stdout ? '\n' : '') + res.error));
      ctx.lastError = res.error;
    } else if (!res.stdout) output.append(h('span', { class: 'muted' }, '（程式沒有輸出）'));
    if (res.ok) ctx.lastError = '';
    return res;
  }

  const el = h(
    'div',
    { class: 'workbench' },
    editor.el,
    h('div', { class: 'wb-side' },
      h('label', { class: 'field-label' }, '輸入資料（stdin）'),
      stdinBox,
      h('div', { class: 'btn-row' }, runBtn, stopBtn, ...(actions.extra || [])),
      status,
      h('label', { class: 'field-label' }, '執行結果'),
      output),
  );
  return { el, editor, exec, output, stdinBox, dispose: off };
}

export function openBuildingPanel(id, data) {
  const b = data.buildingById[id];
  const isl = data.islandById[b.island];
  const weeks = data.weeksOfBuilding(id);
  const opened = Date.now();
  const ctx = { lastError: '', building: b };
  let tab = 'lesson';
  let weekNo = weeks.find((w) => !P.getState().missions[w.week]?.passed)?.week ?? weeks[0]?.week;
  let disposers = [];
  P.addVisit(id);

  const modal = openModal({
    title: `${b.id} ${b.name}`,
    subtitle: `${isl.name}・${b.chapter} ${b.chapterTitle}`,
    accent: isl.color,
    size: 'xl',
    className: 'building-modal',
    icon: '🏢',
    onClose: () => {
      disposers.forEach((d) => d());
      runner.stop();
      P.addTime(id, Date.now() - opened);
    },
    body: (el) => build(el),
  });

  function build(el) {
    if (!P.canAccessBuilding(id)) {
      const prev = data.islands.find((i) => i.order === isl.order - 1);
      el.append(
        h('div', { class: 'locked-box' },
          h('div', { class: 'locked-icon' }, '🔒'),
          h('h3', {}, `${isl.name} 尚未解鎖`),
          h('p', {}, `完成「${prev?.name}」三棟大樓的全部章節學習後，就能進入本島的大樓。`),
          h('p', { class: 'muted' }, '提示：第 9 週「學習評量與榮耀館」不受解鎖限制，可隨時從全島地圖傳送。')),
      );
      return;
    }
    const head = h('div', { class: 'panel-head' });
    const tabsEl = h('div', { class: 'tabs', role: 'tablist' });
    const body = h('div', { class: 'tab-body' });
    el.append(head, tabsEl, body);

    const renderHead = () => {
      head.innerHTML = '';
      const st = P.getState();
      head.append(
        h('div', { class: 'teacher-line' }, h('span', { class: 'teacher-avatar' }, '🧑‍🏫'), h('div', {}, h('b', {}, b.teacher.name), h('div', { class: 'muted' }, b.intro))),
        weeks.length > 1
          ? h('div', { class: 'week-switch' }, ...weeks.map((w) => h('button', { class: `week-btn ${w.week === weekNo ? 'active' : ''}`, onclick: () => { weekNo = w.week; renderHead(); render(); } }, `第 ${w.week} 週`, st.missions[w.week]?.passed ? ' ✓' : '')))
          : h('div', { class: 'week-switch' }, h('span', { class: 'week-btn active' }, `第 ${weeks[0].week} 週`)),
      );
      const w = data.weekByNo[weekNo];
      head.append(h('div', { class: 'status-row' }, statusChip(st.lessons[w.week], '章節學習 +10'), statusChip(st.practice[w.week], '程式實作 +30'), statusChip(st.missions[w.week]?.passed, '任務闖關 +50')));
    };
    const renderTabs = () => {
      tabsEl.innerHTML = '';
      for (const t of TABS) {
        tabsEl.append(h('button', { class: `tab ${t.id === tab ? 'active' : ''}`, role: 'tab', 'aria-selected': t.id === tab ? 'true' : 'false', onclick: () => { tab = t.id; renderTabs(); render(); } }, h('span', { class: 'tab-icon' }, t.icon), h('span', { class: 'tab-name' }, t.name)));
      }
    };
    const render = () => {
      disposers.forEach((d) => d());
      disposers = [];
      body.innerHTML = '';
      body.scrollTop = 0;
      const w = data.weekByNo[weekNo];
      body.append(TAB_RENDER[tab](w));
    };

    const goEditor = (code, stdin) => {
      P.saveCode(`practice:${weekNo}`, code);
      P.saveCode(`practice-stdin:${weekNo}`, stdin);
      tab = 'editor';
      renderTabs();
      render();
    };

    const TAB_RENDER = {
      lesson(w) {
        const done = P.getState().lessons[w.week];
        const btn = h('button', { class: `btn ${done ? 'ghost' : 'primary'}`, disabled: done ? true : null, onclick: () => { P.completeLesson(w.week); renderHead(); render(); } }, done ? '✓ 已完成本週章節學習' : '✓ 完成閱讀（+10 XP）');
        return h('div', { class: 'lesson' },
          h('div', { class: 'lesson-title' }, h('span', { class: 'week-tag' }, `第 ${w.week} 週・${w.chapter}`), h('h3', {}, w.title)),
          h('div', { class: 'objectives' }, h('div', { class: 'obj-title' }, '🎯 學習目標'), h('ol', {}, ...w.objectives.map((o) => h('li', {}, o)))),
          h('div', { class: 'lesson-grid' }, renderLessonContent(w.content), h('div', { class: 'lesson-aside' }, videoBlock(w.video), h('div', { class: 'aside-card' }, h('b', {}, `本週任務：${w.mission.title}`), h('p', {}, w.mission.description), h('button', { class: 'btn ghost small', onclick: () => { tab = 'mission'; renderTabs(); render(); } }, '前往闖關 →')))),
          h('div', { class: 'btn-row' }, btn));
      },
      example(w) {
        return h('div', {},
          h('p', { class: 'muted' }, '閱讀範例後，可以載入到線上編輯器修改並執行。'),
          codeBlock(w.example),
          w.exampleStdin ? h('p', { class: 'muted small' }, `範例輸入資料：${w.exampleStdin.replace(/\n/g, '、')}`) : null,
          h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => goEditor(w.example, w.exampleStdin || '') }, '在線上編輯器開啟 →')));
      },
      editor(w) {
        const st = P.getState();
        const wb = workbench({
          ctx,
          code: st.codes[`practice:${w.week}`] ?? w.example,
          stdin: st.codes[`practice-stdin:${w.week}`] ?? w.exampleStdin ?? '',
          onChange: (v) => P.saveCode(`practice:${w.week}`, v),
          onStdin: (v) => P.saveCode(`practice-stdin:${w.week}`, v),
          actions: {
            run: async () => {
              const res = await wb.exec();
              if (res.ok && !P.getState().practice[w.week]) {
                P.completePractice(w.week);
                renderHead();
              }
            },
            extra: [h('button', { class: 'btn ghost', onclick: () => { wb.editor.setValue(w.example); wb.stdinBox.value = w.exampleStdin || ''; } }, '↺ 載入範例')],
          },
        });
        disposers.push(wb.dispose);
        return h('div', {}, h('p', { class: 'muted' }, '自由練習區：程式第一次成功執行可獲得「程式實作 +30 XP」。快捷鍵 Ctrl + Enter 執行；Tab 縮排、Enter 自動縮排。'), wb.el);
      },
      mission(w) {
        const m = w.mission;
        const st = P.getState();
        const passed = st.missions[w.week]?.passed;
        const resultBox = h('div', { class: 'check-list' });
        const hint = h('div', { class: 'hint hidden' }, '💡 ', m.hint);
        const showChecks = (details) => {
          resultBox.innerHTML = '';
          for (const d of details) resultBox.append(h('div', { class: `check ${d.ok ? 'ok' : 'bad'}` }, d.ok ? '✓ ' : '✗ ', d.label));
        };
        const wb = workbench({
          ctx,
          code: st.codes[`mission:${w.week}`] ?? m.starter,
          stdin: m.stdin,
          stdinEditable: false,
          onChange: (v) => P.saveCode(`mission:${w.week}`, v),
          actions: {
            run: () => wb.exec(m.stdin),
            extra: [
              h('button', { class: 'btn success', onclick: async () => {
                const res = await wb.exec(m.stdin);
                const ev = evaluateMission(m, res);
                showChecks(ev.details);
                P.recordSubmission(w.week, wb.editor.getValue(), ev);
                renderHead();
                if (ev.passed) resultBox.prepend(h('div', { class: 'pass-banner' }, '🎉 任務完成！'));
              } }, '✓ 提交驗證'),
              h('button', { class: 'btn ghost', onclick: () => wb.editor.setValue(m.starter) }, '↺ 重設'),
              h('button', { class: 'btn ghost', onclick: () => hint.classList.toggle('hidden') }, '💡 提示'),
            ],
          },
        });
        disposers.push(wb.dispose);
        return h('div', { class: 'mission' },
          h('div', { class: 'mission-card' },
            h('div', { class: 'mission-top' }, h('h3', {}, `🎯 ${m.title}`), h('span', { class: 'stars', title: '難度' }, difficultyStars(m.difficulty)), h('span', { class: 'xp-tag' }, '+50 XP'), passed ? h('span', { class: 'status-chip ok' }, '✓ 已通過') : null),
            h('p', {}, m.description),
            m.stdin ? h('p', { class: 'muted small' }, `測試資料（自動帶入）：${m.stdin.replace(/\n/g, '、')}`) : null,
            h('div', { class: 'expect' }, h('b', {}, '驗證項目：'), ...m.checks.map((c) => h('span', { class: 'expect-item' }, c.label))),
            hint),
          wb.el,
          resultBox);
      },
      ai(w) {
        return renderAssistant({ building: b, week: w, getLastError: () => ctx.lastError });
      },
      quiz() {
        return h('div', {}, h('h3', {}, `📝 ${b.chapter} 章節測驗`), renderQuiz(id, data.quizzes[id]));
      },
      record() {
        const st = P.getState();
        const q = st.quizzes[id];
        const rows = weeks.map((w) => h('tr', {},
          h('td', {}, `第 ${w.week} 週`),
          h('td', {}, w.mission.title),
          h('td', {}, st.lessons[w.week] ? `✓ ${formatTime(st.lessons[w.week])}` : '—'),
          h('td', {}, st.practice[w.week] ? `✓ ${formatTime(st.practice[w.week])}` : '—'),
          h('td', {}, st.missions[w.week]?.passed ? `✓ ${formatTime(st.missions[w.week].at)}` : '—'),
          h('td', {}, String(st.submissions[w.week]?.length || 0))));
        return h('div', { class: 'record' },
          h('div', { class: 'stat-cards' },
            h('div', { class: 'stat-card' }, h('small', {}, '停留時間'), h('b', {}, formatDuration((st.timeSpent[id] || 0) + (Date.now() - opened)))),
            h('div', { class: 'stat-card' }, h('small', {}, '造訪次數'), h('b', {}, String(st.visits[id] || 0))),
            h('div', { class: 'stat-card' }, h('small', {}, '章節測驗最佳'), h('b', {}, q ? `${q.best} / ${q.total}` : '未作答')),
            h('div', { class: 'stat-card' }, h('small', {}, '大樓狀態'), h('b', {}, P.isBuildingComplete(id) ? '✓ 已完成' : '進行中'))),
          h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
            h('thead', {}, h('tr', {}, h('th', {}, '週次'), h('th', {}, '任務'), h('th', {}, '章節學習'), h('th', {}, '程式實作'), h('th', {}, '任務闖關'), h('th', {}, '提交次數'))),
            h('tbody', {}, rows))),
          h('p', { class: 'muted small' }, '學習紀錄目前儲存在本機瀏覽器（localStorage）；第五階段會同步到 Supabase，讓教師查詢成果。'));
      },
    };

    renderHead();
    renderTabs();
    render();
  }

  return modal;
}
