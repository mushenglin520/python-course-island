import { h } from '../ui/dom.js';
import { getState, recordQuiz } from './progress.js';

// 章節測驗：作答後顯示分數與解析；最佳成績記錄於學習紀錄（不發放 XP，與成績分開）
export function renderQuiz(buildingId, questions, { onDone } = {}) {
  const root = h('div', { class: 'quiz' });
  const prev = getState().quizzes[buildingId];
  if (prev) root.append(h('div', { class: 'note' }, `最佳成績：${prev.best} / ${prev.total}，已作答 ${prev.attempts} 次。`));
  if (!questions?.length) {
    root.append(h('p', {}, '本章尚未建立題庫。'));
    return root;
  }
  const answers = new Array(questions.length).fill(-1);
  const items = questions.map((q, qi) => {
    const opts = q.options.map((o, oi) =>
      h('label', { class: 'quiz-opt' },
        h('input', { type: 'radio', name: `q-${buildingId}-${qi}`, value: oi, onchange: () => (answers[qi] = oi) }),
        h('span', {}, o)),
    );
    const feedback = h('div', { class: 'quiz-feedback' });
    const el = h('div', { class: 'quiz-item' }, h('div', { class: 'quiz-q' }, `${qi + 1}. ${q.q}`), h('div', { class: 'quiz-opts' }, opts), feedback);
    return { el, feedback, opts };
  });
  root.append(...items.map((i) => i.el));
  const result = h('div', { class: 'quiz-result' });
  const submit = h('button', { class: 'btn primary', onclick: grade }, '提交測驗');
  const retry = h('button', { class: 'btn ghost hidden', onclick: reset }, '重新作答');
  root.append(h('div', { class: 'btn-row' }, submit, retry), result);

  function grade() {
    if (answers.includes(-1)) {
      result.textContent = '還有題目沒有作答喔！';
      result.className = 'quiz-result warn';
      return;
    }
    let score = 0;
    questions.forEach((q, i) => {
      const ok = answers[i] === q.answer;
      if (ok) score++;
      items[i].el.classList.toggle('correct', ok);
      items[i].el.classList.toggle('wrong', !ok);
      items[i].feedback.textContent = (ok ? '✓ 正確。' : `✗ 正確答案：${q.options[q.answer]}。`) + (q.explain || '');
      items[i].opts.forEach((o) => (o.querySelector('input').disabled = true));
    });
    recordQuiz(buildingId, score, questions.length);
    result.textContent = `得分：${score} / ${questions.length}` + (score === questions.length ? '　全對，太厲害了！' : '');
    result.className = 'quiz-result ' + (score === questions.length ? 'good' : '');
    submit.classList.add('hidden');
    retry.classList.remove('hidden');
    onDone?.(score, questions.length);
  }

  function reset() {
    answers.fill(-1);
    items.forEach((it) => {
      it.el.classList.remove('correct', 'wrong');
      it.feedback.textContent = '';
      it.opts.forEach((o) => {
        const input = o.querySelector('input');
        input.disabled = false;
        input.checked = false;
      });
    });
    result.textContent = '';
    submit.classList.remove('hidden');
    retry.classList.add('hidden');
  }
  return root;
}
