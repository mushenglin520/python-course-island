// 學習進度、經驗值與徽章（MVP 以 localStorage 儲存；第五階段改接 Supabase）。
// XP 與正式課程成績分開記錄；每個獎勵以唯一 key 記錄，避免重複領取。
const KEY = 'pyisland.save.v1';

export const XP_RULES = { lesson: 10, practice: 30, mission: 50, island: 100 };

export const BADGE_OUTFITS = {
  'Python 初學者': 'starter',
  '邏輯冒險家': 'adventurer',
  '程式工程師': 'tech',
  'Python 達人': 'master',
};

let data = null;
let state = null;
let lastUnlocked = new Set();
const listeners = new Set();

function fresh() {
  return {
    version: 1,
    avatar: null,
    xp: 0,
    xpLog: {},
    lessons: {},
    practice: {},
    missions: {},
    submissions: {},
    quizzes: {},
    badges: {},
    codes: {},
    timeSpent: {},
    visits: {},
    aiLogs: [],
    settings: { unlockAll: false, shadows: true },
    lastPos: null,
    tourDone: false,
    createdAt: Date.now(),
  };
}

export function initProgress(d) {
  data = d;
  const base = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    state = saved && saved.version === 1 ? { ...base, ...saved, settings: { ...base.settings, ...saved.settings } } : base;
  } catch {
    state = base;
  }
  lastUnlocked = unlockedSet();
}

export const getState = () => state;

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 無痕模式或空間不足時忽略 */
  }
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(evt) {
  persist();
  for (const fn of listeners) fn(evt);
}

export function award(key, amount, label) {
  if (state.xpLog[key]) return false;
  state.xpLog[key] = { amount, label, at: Date.now() };
  state.xp += amount;
  emit({ type: 'xp', amount, label });
  return true;
}

// ---------- 查詢 ----------
export function isIslandUnlocked(id) {
  const isl = data.islandById[id];
  if (!isl) return false;
  if (state.settings.unlockAll || isl.order === 1) return true;
  const prev = data.islands.find((i) => i.order === isl.order - 1);
  return lessonsDoneOnIsland(prev.id);
}

export function lessonsDoneOnIsland(id) {
  return data.weeksOfIsland(id).every((w) => state.lessons[w.week]);
}

export function islandCleared(id) {
  return data.weeksOfIsland(id).every((w) => state.missions[w.week]?.passed);
}

export function isBuildingComplete(id) {
  return data.weeksOfBuilding(id).every((w) => state.lessons[w.week] && state.missions[w.week]?.passed);
}

// 第 9 週評量館（12）不受島嶼解鎖限制
export function canAccessBuilding(id) {
  const b = data.buildingById[id];
  return id === '12' || isIslandUnlocked(b.island);
}

export function completedBuildingCount() {
  return data.buildings.filter((b) => isBuildingComplete(b.id)).length;
}

export function unlockedOutfits() {
  return Object.entries(BADGE_OUTFITS)
    .filter(([badge]) => state.badges[badge])
    .map(([, outfit]) => outfit);
}

export function level() {
  return 1 + Math.floor(state.xp / 200);
}

function unlockedSet() {
  return new Set(data.islands.filter((i) => isIslandUnlocked(i.id)).map((i) => i.id));
}

// ---------- 更新 ----------
function afterProgress() {
  for (const isl of data.islands) {
    if (islandCleared(isl.id) && !state.badges[isl.badge]) {
      state.badges[isl.badge] = Date.now();
      award(`island:${isl.id}`, XP_RULES.island, `${isl.name} 通關`);
      emit({ type: 'badge', badge: isl.badge, island: isl });
    }
  }
  const now = unlockedSet();
  for (const id of now) {
    if (!lastUnlocked.has(id)) emit({ type: 'unlock', island: data.islandById[id] });
  }
  const changed = now.size !== lastUnlocked.size;
  lastUnlocked = now;
  emit({ type: 'progress', unlockChanged: changed });
}

export function completeLesson(week) {
  if (!state.lessons[week]) state.lessons[week] = Date.now();
  award(`lesson:${week}`, XP_RULES.lesson, `第 ${week} 週章節學習`);
  afterProgress();
}

export function completePractice(week) {
  if (!state.practice[week]) state.practice[week] = Date.now();
  award(`practice:${week}`, XP_RULES.practice, `第 ${week} 週程式實作`);
  afterProgress();
}

export function recordSubmission(week, code, result) {
  const list = (state.submissions[week] ||= []);
  list.unshift({ at: Date.now(), passed: result.passed, code: code.slice(0, 4000), details: result.details });
  list.length = Math.min(list.length, 5);
  if (result.passed) {
    if (!state.missions[week]?.passed) state.missions[week] = { passed: true, at: Date.now() };
    award(`mission:${week}`, XP_RULES.mission, `第 ${week} 週任務：${data.weekByNo[week].mission.title}`);
  }
  afterProgress();
}

export function recordQuiz(buildingId, score, total) {
  const q = (state.quizzes[buildingId] ||= { best: 0, last: 0, attempts: 0, total });
  q.last = score;
  q.best = Math.max(q.best, score);
  q.attempts += 1;
  q.total = total;
  q.at = Date.now();
  emit({ type: 'quiz', buildingId, score, total });
}

export function saveCode(key, code) {
  state.codes[key] = code;
  persist();
}

export function addTime(buildingId, ms) {
  state.timeSpent[buildingId] = (state.timeSpent[buildingId] || 0) + ms;
  persist();
}

export function addVisit(buildingId) {
  state.visits[buildingId] = (state.visits[buildingId] || 0) + 1;
  persist();
}

export function addAiLog(entry) {
  state.aiLogs.push({ ...entry, at: Date.now() });
  if (state.aiLogs.length > 100) state.aiLogs.splice(0, state.aiLogs.length - 100);
  persist();
}

export function setAvatar(cfg) {
  state.avatar = { ...cfg };
  emit({ type: 'avatar' });
}

export function setSetting(key, value) {
  state.settings[key] = value;
  emit({ type: 'settings', key });
  afterProgress();
}

export function setLastPos(pos) {
  state.lastPos = pos;
  persist();
}

export function markTourDone() {
  state.tourDone = true;
  persist();
}

export function resetAll() {
  const avatar = state.avatar;
  state = fresh();
  state.avatar = avatar;
  lastUnlocked = unlockedSet();
  emit({ type: 'reset' });
  emit({ type: 'progress', unlockChanged: true });
}

export function exportJSON() {
  return JSON.stringify(state, null, 2);
}
