import os
from pathlib import Path
from collections import defaultdict
from typing import Literal

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="SENTRIX Vision API",
    description="Privacy-conscious carried-item detection and virtual-line event helpers.",
    version="0.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

MODEL_PATH = Path(os.getenv("YOLO_MODEL", "models/yolo11n.pt"))
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "8")) * 1024 * 1024
ALLOWED_LABELS = {"backpack", "handbag", "suitcase"}
crossing_state = defaultdict(dict)
model = None
model_error = None

if MODEL_PATH.exists():
    try:
        from ultralytics import YOLO
        model = YOLO(str(MODEL_PATH))
    except Exception as exc:
        model_error = str(exc)


@app.get("/health")
def health():
    return {"status": "ok", "service": "sentrix-vision-api", "detector": "ready" if model else "demo"}


@app.post("/detect")
async def detect_image(file: UploadFile = File(...)):
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Upload a JPEG, PNG, or WebP image.")
    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image is larger than the configured upload limit.")
    frame = cv2.imdecode(np.frombuffer(contents, dtype=np.uint8), cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=400, detail="The uploaded file is not a readable image.")

    if model is None:
        return {
            "mode": "demo",
            "message": "No local model configured. Add a compatible model file to enable detections.",
            "detections": [],
            "imageSize": {"width": int(frame.shape[1]), "height": int(frame.shape[0])},
        }

    results = model.predict(frame, verbose=False, conf=0.35)
    detections = []
    for result in results:
        for box in result.boxes:
            label = model.names[int(box.cls.item())]
            # Only return visible carried-item categories. People and faces are ignored.
            if label not in ALLOWED_LABELS:
                continue
            coords = [round(float(value), 1) for value in box.xyxy[0].tolist()]
            detections.append({
                "label": label,
                "confidence": round(float(box.conf.item()), 3),
                "box": coords,
            })

    return {
        "mode": "model",
        "message": "Visible-item observations only. Ownership and bag contents are unknown.",
        "detections": detections,
        "imageSize": {"width": int(frame.shape[1]), "height": int(frame.shape[0])},
    }


class CrossingRequest(BaseModel):
    track_token: str = Field(min_length=6, max_length=40)
    x: float
    y: float
    line_start: tuple[float, float]
    line_end: tuple[float, float]
    direction: Literal["either", "positive", "negative"] = "either"


def signed_side(point, start, end):
    # A sign change means the point moved from one side of the virtual line to the other.
    return (end[0] - start[0]) * (point[1] - start[1]) - (end[1] - start[1]) * (point[0] - start[0])


@app.post("/line-crossing")
def line_crossing(request: CrossingRequest):
    side = signed_side((request.x, request.y), request.line_start, request.line_end)
    current = 1 if side > 0 else -1 if side < 0 else 0
    previous = crossing_state[request.track_token].get("side")
    crossing_state[request.track_token]["side"] = current
    crossed = previous is not None and current != 0 and previous != 0 and current != previous
    if crossed and request.direction != "either":
        crossed = (request.direction == "positive" and previous < current) or (
            request.direction == "negative" and previous > current
        )
    return {
        "crossed": crossed,
        "trackToken": request.track_token,
        "event": "BOUNDARY_CROSSED" if crossed else None,
        "note": "Temporary token only; this endpoint does not identify a person.",
    }
