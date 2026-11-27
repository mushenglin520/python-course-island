import { h, esc } from '../ui/dom.js';

// ---------- 語法高亮 ----------
const KW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case'.split(' '));
const BI = new Set('print input len range int float str bool list dict set tuple type sum max min sorted abs round enumerate zip map filter open isinstance object format chr ord bin hex oct any all reversed id dir divmod pow super'.split(' '));
const TOKEN = /(#[^\n]*)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|[rbfuRBFU]{0,2}"(?:\\.|[^"\\\n])*"?|[rbfuRBFU]{0,2}'(?:\\.|[^'\\\n])*'?)|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_一-鿿][\w一-鿿]*)/g;

export function highlightPython(src) {
  let out = '', last = 0, m, prevWord = '';
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(src))) {
    out += esc(src.slice(last, m.index));
    const t = m[0];
    if (m[1]) out += `<span class="tk-com">${esc(t)}</span>`;
    else if (m[2]) out += `<span class="tk-str">${esc(t)}</span>`;
    else if (m[3]) out += `<span class="tk-num">${t}</span>`;
    else if (KW.has(t)) out += `<span class="tk-kw">${t}</span>`;
    else if (prevWord === 'def' || prevWord === 'class') out += `<span class="tk-fn">${esc(t)}</span>`;
    else if (BI.has(t)) out += `<span class="tk-bi">${t}</span>`;
    else out += esc(t);
    if (m[4]) prevWord = t;
    last = TOKEN.lastIndex;
  }
  return out + esc(src.slice(last)) + '\n';
}

// ---------- 輕量程式編輯器（語法高亮、自動縮排、Tab 縮排）----------
// 正式版可將此元件替換為 Monaco Editor，對外介面維持 getValue／setValue／onChange。
export function createEditor({ value = '', onChange, onRun, readOnly = false, height = 260 } = {}) {
  const gutter = h('div', { class: 'ce-gutter', 'aria-hidden': 'true' });
  const pre = h('pre', { class: 'ce-highlight', 'aria-hidden': 'true' });
  const ta = h('textarea', {
    class: 'ce-input',
    spellcheck: 'false',
    autocapitalize: 'off',
    autocomplete: 'off',
    autocorrect: 'off',
    wrap: 'off',
    'aria-label': 'Python 程式編輯器',
    readonly: readOnly || null,
  });
  const area = h('div', { class: 'ce-area' }, pre, ta);
  const wrap = h('div', { class: `code-editor${readOnly ? ' readonly' : ''}`, style: { height: height + 'px' } }, gutter, area);
  ta.value = value;

  function sync() {
    pre.innerHTML = highlightPython(ta.value);
    const n = ta.value.split('\n').length;
    if (gutter.childElementCount !== n) gutter.innerHTML = Array.from({ length: n }, (_, i) => `<div>${i + 1}</div>`).join('');
    syncScroll();
  }
  function syncScroll() {
    pre.scrollTop = ta.scrollTop;
    pre.scrollLeft = ta.scrollLeft;
    gutter.scrollTop = ta.scrollTop;
  }
  function insert(text) {
    ta.focus();
    if (!document.execCommand('insertText', false, text)) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
    }
  }

  ta.addEventListener('input', () => {
    sync();
    onChange?.(ta.value);
  });
  ta.addEventListener('scroll', syncScroll);
  ta.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (readOnly) return;
    const v = ta.value, s = ta.selectionStart;
    const lineStart = v.lastIndexOf('\n', s - 1) + 1;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun?.();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const n = (v.slice(lineStart).match(/^ {1,4}/) || [''])[0].length;
        if (n) {
          ta.setSelectionRange(lineStart, lineStart + n);
          insert('');
        }
      } else insert('    ');
    } else if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const line = v.slice(lineStart, s);
      const indent = line.match(/^\s*/)[0];
      const extra = /:\s*(#.*)?$/.test(line) ? '    ' : '';
      insert('\n' + indent + extra);
    } else if (e.key === 'Backspace' && ta.selectionStart === ta.selectionEnd) {
      const before = v.slice(lineStart, s);
      if (before.length && /^ +$/.test(before) && before.length % 4 === 0) {
        e.preventDefault();
        ta.setSelectionRange(s - 4, s);
        insert('');
      }
    }
  });
  ta.addEventListener('keyup', (e) => e.stopPropagation());
  sync();

  return {
    el: wrap,
    getValue: () => ta.value,
    setValue(v) {
      ta.value = v;
      sync();
      onChange?.(v);
    },
    focus: () => ta.focus(),
  };
}

// ---------- Pyodide 執行器（Web Worker + 逾時終止）----------
const PYODIDE_VERSION = '0.26.4';

class PythonRunner {
  constructor() {
    this.worker = null;
    this.ready = null;
    this.pending = null;
    this.seq = 0;
    this.status = 'idle';
    this.listeners = new Set();
  }

  onStatus(fn) {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  _setStatus(s) {
    this.status = s;
    for (const fn of this.listeners) fn(s);
  }

  _spawn() {
    this.worker = new Worker(new URL('./python-worker.js', import.meta.url));
    this.ready = new Promise((resolve, reject) => {
      this._ready = { resolve, reject };
    });
    this.ready.catch(() => {});
    const timer = setTimeout(() => this._ready?.reject(new Error('載入逾時')), 120000);
    this.ready.finally(() => clearTimeout(timer)).catch(() => {});
    this.worker.onmessage = (e) => this._onMessage(e.data);
    this.worker.onerror = (e) => {
      this._ready?.reject(new Error(e.message || 'Worker 發生錯誤'));
    };
    this._setStatus('loading');
    this.worker.postMessage({ type: 'init', version: PYODIDE_VERSION });
  }

  preload() {
    if (!this.worker) this._spawn();
    return this.ready;
  }

  _kill() {
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.ready = null;
    this._setStatus('idle');
  }

  _onMessage(m) {
    if (m.type === 'ready') {
      this._setStatus('ready');
      this._ready?.resolve();
    } else if (m.type === 'init-error') {
      this._ready?.reject(new Error(m.error));
    } else if (this.pending && m.id === this.pending.id) {
      if (m.type === 'started') this.pending.started();
      else if (m.type === 'stream') this.pending.stream(m);
      else if (m.type === 'result') this.pending.finish(m.result);
    }
  }

  async run(code, stdin = '', { timeout = 6000, onStream } = {}) {
    if (this.pending) this.stop();
    try {
      await this.preload();
    } catch (err) {
      this._kill();
      return { ok: false, stdout: '', error: `Python 執行環境無法載入（${err.message}）。請確認網路連線後再試一次。`, loadFailed: true };
    }
    return new Promise((resolve) => {
      const id = ++this.seq;
      let out = '';
      let timer = setTimeout(() => expire('套件載入逾時'), 60000);
      const expire = (why) => {
        if (!this.pending || this.pending.id !== id) return;
        this.pending = null;
        this._kill();
        resolve({ ok: false, stdout: out, timedOut: true, error: why || `執行超過 ${timeout / 1000} 秒，已自動終止（可能出現無窮迴圈）。` });
      };
      this.pending = {
        id,
        started: () => {
          clearTimeout(timer);
          timer = setTimeout(() => expire(), timeout);
        },
        stream: (m) => {
          if (m.kind === 'stdout') out += m.text;
          onStream?.(m);
        },
        finish: (result) => {
          clearTimeout(timer);
          this.pending = null;
          this._setStatus('ready');
          resolve(result);
        },
        cancel: () => {
          clearTimeout(timer);
          this.pending = null;
          this._kill();
          resolve({ ok: false, stdout: out, stopped: true, error: '已手動停止執行。' });
        },
      };
      this._setStatus('running');
      this.worker.postMessage({ type: 'run', id, code, stdin });
    });
  }

  stop() {
    this.pending?.cancel();
  }
}

export const runner = new PythonRunner();
