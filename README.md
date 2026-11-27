# Python 程式設計 3D 課程島

**Python Programming Adventure Island**：一門課程、四座島嶼、十二棟主題大樓、十七週學習任務的遊戲化 3D 自主學習環境。規格見 [SPEC.md](SPEC.md)。

目前完成範圍：規格第十五節的 **第 1–3 階段**（3D MVP、十七週教材與 Python 線上編輯器、任務／測驗／XP／徽章），不需要任何付費 API。

## 快速開始

### 方式 A：Vite（正式開發與建置）

需要 Node.js 20 以上。

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 輸出到 dist/
npm run preview  # 預覽建置結果
```

### 方式 B：免安裝，直接以靜態伺服器開啟

`index.html` 內含 import map，未經 Vite 時會從 CDN 載入 Three.js，所以任何靜態伺服器都能執行：

```bash
python -m http.server 5173
```

再開啟 http://localhost:5173 。（不能直接雙擊 index.html，瀏覽器會阻擋 `file://` 載入模組與 JSON。）

> 線上編輯器的 Pyodide（約 10 MB）在第一次執行程式時才會從 jsDelivr CDN 下載，之後由瀏覽器快取。

## 部署

### GitHub Pages（目前使用）

線上版：https://mushenglin520.github.io/python-course-island/

Pages 直接發佈 `main` 分支根目錄（方式 B 的靜態模式，不需建置）。推送到 `main` 後約 1 分鐘自動更新。

若之後想改由 GitHub Actions 以 Vite 建置後發佈，需先讓 GitHub CLI 取得 workflow 權限（`gh auth refresh -s workflow`），再加入 `.github/workflows/` 建置流程，並把 Pages 來源改為「GitHub Actions」。

### Netlify

已附 `netlify.toml`（build：`npm run build`，publish：`dist`，Node 20）。把專案推上 GitHub 後在 Netlify「Import from Git」即可；或本機執行 `npm run build` 後，把 `dist/` 拖曳到 Netlify Drop。

## 操作方式

| 操作 | 功能 |
|---|---|
| WASD／方向鍵 | 人物移動 |
| Shift | 跑步 |
| Space | 跳躍 |
| E | 互動（進入大樓、與 NPC 對話） |
| 滑鼠拖曳／滾輪 | 旋轉及縮放視角 |
| 點擊地面或大樓 | A* 自動尋路 |
| M | 全島地圖（快速傳送） |
| Esc | 關閉視窗 |
| 手機 | 左下虛擬搖桿、右下「跳／E」按鈕、單指拖曳旋轉、雙指縮放 |

## 功能一覽

- **世界**：Low Poly 四島環狀配置（A 啟航島 → B 邏輯探索島 → C 程式實力島 → D 專題挑戰島 → A），四座雙向橋樑、十二棟造型各異的主題大樓、浮動標籤、海浪／雲朵／旗幟／煙霧等輕量動畫。
- **碰撞**：海岸（可行走半徑）、建築（旋轉矩形）、樹木岩石與 NPC（圓形）、未解鎖島嶼的橋頭閘門。
- **角色**：暱稱、3 種人物模型、7 種髮型、8 種髮色、6 種膚色、學生服／工程師服／休閒服，以及 4 套徽章解鎖服裝；眼鏡、背包（6 色）、帽子。動畫：待機、行走、跑步、跳躍、歡呼。
- **NPC**：啟航島 AI 導覽員、12 位大樓虛擬教師、邏輯工程師、除錯機器人、專題指導員、評量管理員。
- **大樓教學面板**：學習目標與教材、程式範例、教學影片（預留欄位）、線上編輯器、闖關任務、AI 助教（離線提示版）、章節測驗、學習紀錄（含停留時間）。
- **Python 線上實作**：語法高亮、自動縮排、Tab 縮排、Ctrl+Enter 執行；Pyodide 在 Web Worker 執行，6 秒逾時自動終止、可手動停止、輸出上限保護；`input()` 由「輸入資料」欄位逐行提供；任務以測試資料自動驗證。
- **遊戲化**：章節學習 10 XP、程式實作 30 XP、任務闖關 50 XP、島嶼通關 100 XP；每項獎勵以唯一 key 記錄，不會重複領取。徽章：Python 初學者、邏輯冒險家、程式工程師、Python 達人。XP 與正式成績分開。
- **解鎖規則**：讀完上一座島三棟大樓的全部章節，就會解鎖下一座島；第 9 週「學習評量與榮耀館」不受限制，可隨時傳送。選單中有「教師展示模式」可一次解鎖全部。
- **介面**：頂部（課程名稱、完成棟數、XP、徽章、首頁、選單），底部（開始導覽、我的角色、任務、成就、全島地圖），地圖顯示四島十二棟、所在位置、完成狀態與快速傳送；電腦與手機響應式。
- **儲存**：角色、進度、程式碼、測驗、AI 問答紀錄存於 localStorage，可在選單匯出 JSON。

## 專案結構

```text
python-course-island/
├── index.html               # 介面骨架 + import map
├── package.json / vite.config.js / netlify.toml
├── SPEC.md                  # 系統開發規格書
├── public/models/           # 預留 GLB 模型（說明見 public/models/README.md）
├── src/
│   ├── main.js              # 組裝世界、角色、互動與主迴圈
│   ├── style.css
│   ├── data/                # 課程設定（可替換成其他課程）
│   │   ├── islands.json  buildings.json  curriculum.json  quizzes.json
│   │   └── index.js         # 載入器
│   ├── world/               # scene、ocean、islands、buildings、bridges、npcs、labels、layout、models
│   ├── character/           # avatar、animation、movement（控制＋搖桿）、collision、pathfinding
│   ├── learning/            # progress、lessons、missions、quizzes、python-editor、python-worker
│   └── ui/                  # panel（大樓教學面板）、map、avatar-editor、dashboard、ai-assistant、hud、modal
├── backend/                 # FastAPI 骨架（第 4–5 階段：AI 助教代理、課程 API）
└── database/schema.sql      # Supabase 資料表與 RLS（第 5 階段）
```

## 換成其他課程

島嶼、大樓、週次、任務與題庫都在 `src/data/*.json`：

- `islands.json`：島名、主色、座標（環狀順序由 `order` 決定）、徽章、廣場 NPC 台詞
- `buildings.json`：每島三棟；`id` 也決定 3D 造型（`src/world/buildings.js` 的 `STYLES`）
- `curriculum.json`：每週教材（`## 標題`、`- 條列`、```` ```程式``` ````、行內 `` `code` ``）、範例、影片連結、任務與驗證規則（`contains`／`regex`）
- `quizzes.json`：每棟大樓的選擇題

## 後續階段

| 階段 | 內容 | 狀態 |
|---|---|---|
| 1 | 3D MVP、四島十二樓、橋樑、角色與地圖 | ✅ |
| 2 | 十七週教材及 Python 編輯器 | ✅（輕量編輯器；可替換為 Monaco） |
| 3 | 任務、測驗、XP、徽章 | ✅ |
| 4 | AI 助教及課程知識庫 | 離線提示版；`backend/main.py` 預留 `/api/assistant` |
| 5 | 帳號、資料庫、教師後台 | `database/schema.sql` 已備妥（含 RLS） |
| 6 | 多人同步、小組任務、虛擬教室 | 未開始 |

API 金鑰只能放在後端環境變數（`LLM_API_KEY`），不可寫進前端。教學研究使用學習資料時，請遵循適用的研究倫理與個資規範。
