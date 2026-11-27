// 任務測試資料驗證：比對程式輸出是否符合 curriculum.json 中的 checks
export function evaluateMission(mission, result) {
  const out = (result.stdout || '').replace(/\r/g, '');
  const details = [{ label: '程式執行沒有錯誤', ok: !!result.ok }];
  for (const c of mission.checks) {
    let ok = false;
    if (c.type === 'regex') {
      try {
        ok = new RegExp(c.value, 'm').test(out);
      } catch {
        ok = false;
      }
    } else ok = out.includes(c.value);
    details.push({ label: c.label || `輸出包含「${c.value}」`, ok });
  }
  return { passed: details.every((d) => d.ok), details };
}

export function difficultyStars(n = 1) {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
}
