"""Python 程式設計 3D 課程島：後端 API 骨架（第四、五階段）。

MVP（第一至三階段）完全在前端執行，不需要啟動本服務。
後續整合 AI 助教與 Supabase 時，API 金鑰只放在後端環境變數，不可放在前端。

啟動：
    pip install -r requirements.txt
    uvicorn main:app --reload --port 8000
"""

import json
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

DATA_DIR = Path(__file__).resolve().parent.parent / "src" / "data"

app = FastAPI(title="Python Course Island API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def load_json(name: str):
    with open(DATA_DIR / f"{name}.json", encoding="utf-8") as f:
        return json.load(f)


class AssistantQuestion(BaseModel):
    building_id: str = Field(pattern=r"^\d{2}$")
    week: int | None = Field(default=None, ge=1, le=30)
    question: str = Field(min_length=1, max_length=1000)
    code: str | None = Field(default=None, max_length=8000)
    error: str | None = Field(default=None, max_length=4000)


@app.get("/api/health")
def health():
    return {"status": "ok", "llm_configured": bool(os.getenv("LLM_API_KEY"))}


@app.get("/api/curriculum")
def curriculum():
    """回傳課程設定；第五階段改由 Supabase lessons／missions 資料表提供。"""
    return {
        "islands": load_json("islands"),
        "buildings": load_json("buildings"),
        "curriculum": load_json("curriculum"),
    }


@app.post("/api/assistant")
def assistant(q: AssistantQuestion):
    """AI 助教（第四階段）。

    建議流程：
    1. 依 building_id／week 從課程知識庫（curriculum.json 或向量資料庫）取出章節內容。
    2. 組成提示詞：只引導、不直接給完整答案，並附上學生程式碼與錯誤訊息。
    3. 呼叫雲端 LLM API 或本地模型；金鑰讀取自環境變數 LLM_API_KEY。
    4. 將問答寫入 Supabase ai_chat_logs。
    """
    if not os.getenv("LLM_API_KEY"):
        raise HTTPException(status_code=501, detail="尚未設定 LLM_API_KEY，前端會使用離線提示版助教。")
    weeks = {w["week"]: w for w in load_json("curriculum")["weeks"]}
    week = weeks.get(q.week) if q.week else None
    context = {
        "building": q.building_id,
        "title": week["title"] if week else None,
        "objectives": week["objectives"] if week else [],
        "mission_hint": week["mission"]["hint"] if week else None,
    }
    # TODO：在此串接選定的 LLM 服務，回傳 {"answer": ...}
    raise HTTPException(status_code=501, detail={"message": "LLM 尚未串接", "context": context})
