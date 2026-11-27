// 課程設定載入器：島嶼、大樓、週次與題庫皆來自獨立 JSON，
// 換成其他課程（例如大數據分析、人因工程）只需替換這些檔案。
const FILES = {
  islands: new URL('./islands.json', import.meta.url),
  buildings: new URL('./buildings.json', import.meta.url),
  curriculum: new URL('./curriculum.json', import.meta.url),
  quizzes: new URL('./quizzes.json', import.meta.url),
};

export async function loadData() {
  const entries = await Promise.all(
    Object.entries(FILES).map(async ([key, url]) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`無法載入課程資料：${key}.json`);
      return [key, await res.json()];
    }),
  );
  const raw = Object.fromEntries(entries);

  const data = {
    course: raw.curriculum.course,
    islands: [...raw.islands].sort((a, b) => a.order - b.order),
    buildings: raw.buildings,
    weeks: raw.curriculum.weeks,
    quizzes: raw.quizzes,
  };
  data.islandById = Object.fromEntries(data.islands.map((i) => [i.id, i]));
  data.buildingById = Object.fromEntries(data.buildings.map((b) => [b.id, b]));
  data.weekByNo = Object.fromEntries(data.weeks.map((w) => [w.week, w]));
  data.weeksOfBuilding = (id) => data.weeks.filter((w) => w.building === id);
  data.buildingsOfIsland = (id) => data.buildings.filter((b) => b.island === id);
  data.weeksOfIsland = (id) => data.buildingsOfIsland(id).flatMap((b) => data.weeksOfBuilding(b.id));
  return data;
}
