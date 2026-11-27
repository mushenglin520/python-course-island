import { h } from './dom.js';

const stack = [];
let hooks = { onOpen() {}, onCloseAll() {} };

export function setModalHooks(next) {
  hooks = { ...hooks, ...next };
}

export const modalOpen = () => stack.length > 0;

export function closeTopModal() {
  const top = stack[stack.length - 1];
  if (top && top.closable) top.close();
}

export function closeAllModals() {
  [...stack].reverse().forEach((m) => m.close(true));
}

export function openModal({ title, subtitle = '', accent = '#2f80ed', size = 'md', body, closable = true, onClose, className = '', icon = '' }) {
  const overlay = h('div', { class: `modal-overlay ${className}` });
  const card = h('div', { class: `modal modal-${size}`, role: 'dialog', 'aria-modal': 'true', style: { '--accent': accent } });
  const titleEl = h('div', { class: 'modal-title' }, title);
  const subEl = h('div', { class: 'modal-sub' }, subtitle);
  const header = h(
    'div',
    { class: 'modal-header' },
    icon ? h('div', { class: 'modal-icon' }, icon) : null,
    h('div', { class: 'modal-titles' }, titleEl, subEl),
    closable ? h('button', { class: 'modal-close', 'aria-label': '關閉', onclick: () => api.close() }, '✕') : null,
  );
  const content = h('div', { class: 'modal-body' });
  card.append(header, content);
  overlay.append(card);
  document.getElementById('modal-root').append(overlay);

  const api = {
    el: card,
    content,
    closable,
    closed: false,
    setTitle(t, s) {
      titleEl.textContent = t;
      if (s !== undefined) subEl.textContent = s;
    },
    close(force) {
      if (api.closed || (!api.closable && !force)) return;
      api.closed = true;
      overlay.classList.add('closing');
      setTimeout(() => overlay.remove(), 160);
      stack.splice(stack.indexOf(api), 1);
      onClose?.();
      if (!stack.length) hooks.onCloseAll();
    },
  };
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay && api.closable) api.close();
  });
  stack.push(api);
  hooks.onOpen();
  if (typeof body === 'function') body(content, api);
  else if (body) content.append(body);
  requestAnimationFrame(() => overlay.classList.add('open'));
  return api;
}

export function confirmDialog({ title, message, okText = '確定', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal({
      title,
      size: 'sm',
      onClose: () => !done && resolve(false),
      body: (el) => {
        el.append(
          h('p', { class: 'confirm-msg' }, message),
          h(
            'div',
            { class: 'btn-row right' },
            h('button', { class: 'btn ghost', onclick: () => m.close() }, cancelText),
            h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => { done = true; resolve(true); m.close(); } }, okText),
          ),
        );
      },
    });
  });
}
