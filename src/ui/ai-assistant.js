import { h, inline } from './dom.js';
import { addAiLog } from '../learning/progress.js';

// AI 助教（第一階段：離線規則式提示，不呼叫付費 API）。
// 第四階段可改為呼叫後端 FastAPI /api/assistant，由後端持有 LLM API 金鑰，前端不得存放金鑰。
const ERRORS = {
  SyntaxError: '語法錯誤：通常是少了冒號、括號或引號沒有成對。檢查錯誤訊息指出的那一行與上一行。',
  IndentationError: '縮排錯誤：冒號後的下一行要縮排，同一區塊的縮排要一致（建議 4 個空白，不要混用 Tab）。',
  NameError: '名稱錯誤：使用了尚未定義的變數或函數，請檢查拼字與大小寫，以及是否在使用前先指派。',
  TypeError: '型態錯誤：運算的資料型態不相容，例如字串 + 數字。可以用 int()、float()、str() 轉型。',
  ValueError: '值錯誤：型態正確但內容不合法，例如 int("abc")。可以用 try／except ValueError 處理。',
  ZeroDivisionError: '除以零錯誤：除數不能是 0，請先用 if 檢查，或用 try／except 處理。',
  IndexError: '索引錯誤：索引超出範圍。長度為 n 的串列，索引只能是 0 到 n-1。',
  KeyError: '鍵錯誤：字典中沒有這個鍵。可以改用 dict.get(key, 預設值)。',
  AttributeError: '屬性錯誤：這個型態沒有該方法或屬性，例如 list 沒有 upper()。',
  EOFError: '沒有輸入資料：程式呼叫了 input()，但「輸入資料」欄位不夠行數。每一行對應一次 input()。',
  FileNotFoundError: '找不到檔案：請確認檔名與路徑，或先用 "w" 模式建立檔案。',
  ModuleNotFoundError: '找不到模組：確認模組名稱拼字；瀏覽器版 Pyodide 只支援部分第三方套件。',
};

const RULES = [
  { k: ['縮排', 'indent', '空白'], a: 'Python 用縮排表示程式區塊。if、for、while、def 等敘述的冒號後面，下一行要縮排 4 個空白；同一區塊縮排要一致。' },
  { k: ['input', '輸入'], a: 'input() 一律回傳字串。要計算前先轉型，例如 `age = int(input())`。在本平台執行時，把測試資料寫在「輸入資料」欄位，每行一筆。' },
  { k: ['型態', '轉換', 'int', 'float', 'type'], a: '常見轉型：`int("18")`、`float("3.5")`、`str(100)`。用 `type(x)` 可以查看資料型態。' },
  { k: ['print', '輸出', '格式', 'f-string', 'format'], a: 'f-string 寫法：`print(f"{name} 今年 {age} 歲")`；指定小數位數：`f"{x:.2f}"`。print 的多個值預設以空白分隔，可用 sep、end 參數調整。' },
  { k: ['運算', '除法', '餘數', '//', '%'], a: '`/` 結果是浮點數，`//` 是整數除法，`%` 取餘數，`**` 是次方。判斷奇偶數常用 `n % 2 == 0`。' },
  { k: ['位元', 'bin', '位移', '二進位'], a: '`bin(n)` 顯示二進位；`&` AND、`|` OR、`^` XOR；`n << 1` 等於乘 2，`n >> 1` 等於整數除以 2。' },
  { k: ['if', '條件', '判斷', 'elif'], a: '決策結構：`if 條件:` → `elif 其他條件:` → `else:`，由上往下判斷，第一個成立的區塊會執行。' },
  { k: ['迴圈', 'for', 'while', 'range', 'break'], a: '`for i in range(1, 6):` 會跑 1 到 5。while 要記得更新條件，避免無窮迴圈；break 跳出迴圈、continue 跳過這一圈。' },
  { k: ['字串', '切片', '反轉', 'split', 'upper'], a: '字串切片 `s[start:end:step]`，`s[::-1]` 可以反轉；常用方法：upper、lower、replace、split、join、find、count、strip。' },
  { k: ['list', '串列', 'append', 'tuple'], a: 'list 可修改：append、insert、remove、pop、sort；tuple 建立後不可修改，可用 `x, y = point` 解包。' },
  { k: ['dict', '字典', 'set', '集合'], a: 'dict 用鍵查值：`price["筆"]`，安全查詢用 `price.get(key, 預設值)`；set 會自動去除重複，支援 & | - 集合運算。' },
  { k: ['函數', 'def', 'return', '遞迴', 'global'], a: '`def 名稱(參數):` 定義函數，用 return 回傳結果。遞迴一定要有終止條件；在函數內修改全域變數需要 `global`。' },
  { k: ['模組', 'import', 'math', 'random', 'pip'], a: '`import math` 後用 `math.sqrt()`；`from math import sqrt` 可直接用 sqrt()。第三方套件在自己的電腦用 `pip install` 安裝。' },
  { k: ['例外', 'try', 'except', '錯誤', 'error', 'bug', '除錯'], a: '把可能出錯的程式放進 `try:`，用 `except 錯誤類型:` 處理，`finally:` 無論如何都會執行。看到錯誤時先讀 Traceback 最後一行。' },
  { k: ['檔案', 'open', 'with', '讀取', '寫入'], a: '`with open("a.txt", "w", encoding="utf-8") as f:` 寫入；"r" 讀取、"a" 附加。with 區塊結束會自動關閉檔案。' },
];

export function answer(question, ctx) {
  const q = question.trim();
  const lower = q.toLowerCase();
  for (const [name, text] of Object.entries(ERRORS)) {
    if (lower.includes(name.toLowerCase())) return text;
  }
  if (/提示|hint|怎麼做|不會/.test(q) && ctx.week) return `第 ${ctx.week.week} 週任務「${ctx.week.mission.title}」提示：${ctx.week.mission.hint}`;
  if (/重點|目標|學什麼/.test(q) && ctx.week) return `本週學習目標：${ctx.week.objectives.join('；')}。`;
  const hits = RULES.filter((r) => r.k.some((k) => lower.includes(k.toLowerCase())));
  if (hits.length) return hits.slice(0, 2).map((r) => r.a).join('\n\n');
  return '我目前是離線版助教，可以回答這些主題：縮排、input、型態轉換、格式化輸出、運算子、if、迴圈、字串、list、dict、函數、模組、例外處理、檔案。也可以按「任務提示」或「解釋錯誤」。';
}

export function explainError(errorText) {
  if (!errorText) return '目前沒有錯誤訊息。先到「線上編輯器」或「闖關任務」執行程式，若出現錯誤再回來按這個按鈕。';
  const name = Object.keys(ERRORS).find((n) => errorText.includes(n));
  const lastLine = errorText.trim().split('\n').pop();
  return `錯誤訊息最後一行：${lastLine}\n\n${name ? ERRORS[name] : '先找出錯誤發生的行號，檢查該行的變數值與型態。'}`;
}

export function renderAssistant(ctx) {
  const log = h('div', { class: 'ai-log' });
  const input = h('input', { class: 'input', placeholder: '輸入問題，例如：input 要怎麼轉成數字？', 'aria-label': '向 AI 助教提問' });
  const push = (who, text) => {
    log.append(h('div', { class: `ai-msg ${who}` }, h('div', { class: 'ai-bubble', html: inline(text).replace(/\n/g, '<br>') })));
    log.scrollTop = log.scrollHeight;
  };
  const ask = (q, reply) => {
    if (!q) return;
    push('me', q);
    const a = reply ?? answer(q, ctx);
    setTimeout(() => push('bot', a), 180);
    addAiLog({ building: ctx.building.id, week: ctx.week?.week, q, a });
  };
  push('bot', `嗨！我是「${ctx.building.name}」的 AI 助教（離線提示版）。有什麼問題都可以問我。`);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing) {
      ask(input.value.trim());
      input.value = '';
    }
  });
  return h(
    'div',
    { class: 'ai-panel' },
    h('div', { class: 'chip-row' },
      h('button', { class: 'chip', onclick: () => ask('給我任務提示') }, '💡 任務提示'),
      h('button', { class: 'chip', onclick: () => ask('解釋錯誤訊息', explainError(ctx.getLastError())) }, '🐞 解釋錯誤'),
      h('button', { class: 'chip', onclick: () => ask('本週重點是什麼？') }, '📌 本週重點')),
    log,
    h('div', { class: 'ai-input-row' }, input, h('button', { class: 'btn primary', onclick: () => { ask(input.value.trim()); input.value = ''; } }, '送出')),
    h('p', { class: 'muted small' }, '目前為不需付費 API 的離線提示；後續可串接課程知識庫與雲端／本地 LLM（金鑰由後端保管）。'),
  );
}
