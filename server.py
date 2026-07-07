from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import io
import os
from classify import run_pipeline

app = FastAPI(title="Adaptive Log Classifier API")

# Allow React Frontend (running on port 5173) to talk to this Backend!
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory history to feed the dashboard charts
history = []

class LogRequest(BaseModel):
    log_message: str
    source: str = "unknown"

@app.post("/classify")
async def classify_single(req: LogRequest):
    res = run_pipeline(req.log_message, req.source)
    
    record = {
        "source": req.source,
        "log_message": req.log_message,
        "label": res["label"],
        "confidence": res["confidence"],
        "routed_by": res["routed_by"],
        "template": res["template"]
    }
    history.append(record)
    return record

@app.post("/batch")
async def classify_batch(file: UploadFile = File(...)):
    content = await file.read()
    df = pd.read_csv(io.BytesIO(content))
    
    if "log_message" not in df.columns:
        return {"error": "CSV must contain a 'log_message' column"}
        
    results = []
    for _, row in df.iterrows():
        source = row.get("source", "unknown")
        res = run_pipeline(row["log_message"], source)
        
        record = {
            "source": source,
            "log_message": row["log_message"],
            "target_label": res["label"],
            "confidence": res["confidence"],
            "routed_by": res["routed_by"]
        }
        results.append(record)
        history.append({**record, "label": res["label"], "template": res.get("template", "")})
        
    res_df = pd.DataFrame(results)
    return res_df.to_dict(orient="records")

@app.get("/stats")
async def get_stats():
    feedback_count = 0
    if os.path.exists("data/feedback.csv"):
        try:
            feedback_count = len(pd.read_csv("data/feedback.csv"))
        except: pass
        
    return {
        "total_classified": len(history),
        "history": history[-100:], # Return the last 100 logs for the live table
        "feedback_pool": feedback_count
    }