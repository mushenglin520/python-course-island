/* Pyodide 執行 Worker：在背景執行學生程式，主執行緒可用 terminate() 中止無窮迴圈。 */
/* global loadPyodide */
let pyodide = null;
let current = null;
const MAX_OUTPUT = 100000;
const decoder = new TextDecoder();

const PRELUDE = `
import builtins, sys
_course_lines = []
def _course_input(prompt=""):
    sys.stdout.write(str(prompt))
    if not _course_lines:
        raise EOFError("沒有更多輸入資料：請在「輸入資料」欄位中，每一行提供一次 input() 的值。")
    value = _course_lines.pop(0)
    sys.stdout.write(value + "\\n")
    return value
builtins.input = _course_input
def _course_set_input(text):
    global _course_lines
    _course_lines = text.split("\\n") if text else []
`;

function makeWriter(kind) {
  return {
    write(buf) {
      const text = decoder.decode(buf);
      if (current) {
        current[kind] += text;
        current.total += text.length;
        self.postMessage({ type: 'stream', id: current.id, kind, text });
        if (current.total > MAX_OUTPUT) throw new Error('輸出內容超過上限（可能是無窮迴圈）');
      }
      return buf.length;
    },
  };
}

function cleanTraceback(msg) {
  const lines = String(msg).split('\n');
  const start = lines.findIndex((l) => l.includes('File "<exec>"'));
  const body = (start >= 0 ? lines.slice(start) : lines).filter((l) => !/_pyodide|\/lib\/python3|pyodide\.asm|in _course_input$/.test(l));
  const out = (start >= 0 ? ['Traceback (most recent call last):'] : []).concat(body);
  return out.join('\n').replace(/File "<exec>"/g, 'File "main.py"').trim();
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      importScripts(`https://cdn.jsdelivr.net/pyodide/v${m.version}/full/pyodide.js`);
      pyodide = await loadPyodide();
      pyodide.setStdout(makeWriter('stdout'));
      pyodide.setStderr(makeWriter('stderr'));
      await pyodide.runPythonAsync(PRELUDE);
      self.postMessage({ type: 'ready', version: pyodide.version });
    } catch (err) {
      self.postMessage({ type: 'init-error', error: String((err && err.message) || err) });
    }
    return;
  }
  if (m.type === 'run') {
    current = { id: m.id, stdout: '', stderr: '', total: 0 };
    let error = null;
    try {
      try {
        await pyodide.loadPackagesFromImports(m.code);
      } catch {
        /* 套件無法載入時，交由執行階段回報 ModuleNotFoundError */
      }
      self.postMessage({ type: 'started', id: m.id });
      pyodide.globals.get('_course_set_input')(m.stdin || '');
      const ns = pyodide.globals.get('dict')();
      ns.set('__name__', '__main__');
      try {
        await pyodide.runPythonAsync(m.code, { globals: ns });
      } finally {
        ns.destroy();
      }
    } catch (err) {
      error = cleanTraceback((err && err.message) || err);
    }
    try {
      pyodide.runPython('import sys; sys.stdout.flush(); sys.stderr.flush()');
    } catch {
      /* ignore */
    }
    const result = { ok: !error, stdout: current.stdout, stderr: current.stderr, error };
    current = null;
    self.postMessage({ type: 'result', id: m.id, result });
  }
};
