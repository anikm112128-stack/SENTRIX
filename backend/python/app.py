"""SENTRIX vision endpoints.

The API deliberately returns visible-item observations only. It does not identify
people, infer ownership, or inspect the contents of closed bags.
"""

import logging
import math
import os
from collections import OrderedDict
from pathlib import Path
from threading import Lock
from typing import Literal

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logger = logging.getLogger("sentrix.vision")

app = FastAPI(
    title="SENTRIX Vision API",
    description="Privacy-conscious carried-item detection and virtual-line helpers.",
    version="0.2.0",
)

# Keep local development convenient while allowing a deployed frontend origin
# to be configured without editing source code.
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "SENTRIX_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

MODEL_PATH = Path(os.getenv("YOLO_MODEL", "models/yolo11n.pt"))
MAX_UPLOAD_MB = max(1, int(os.getenv("MAX_UPLOAD_MB", "8")))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
MAX_IMAGE_PIXELS = max(1, int(os.getenv("MAX_IMAGE_PIXELS", "20000000")))
MAX_TRACKS = max(100, int(os.getenv("MAX_TRACKS", "5000")))
ALLOWED_LABELS = {"backpack", "handbag", "suitcase"}

# A bounded, process-local cache prevents temporary track tokens from growing
# without limit. It is not shared between workers or service restarts.
crossing_state: OrderedDict[str, int] = OrderedDict()
crossing_lock = Lock()

model = None
model_error = None

if MODEL_PATH.is_file():
    try:
        from ultralytics import YOLO

        model = YOLO(str(MODEL_PATH))
    except Exception:
        # Keep the API available for non-inference endpoints if model loading
        # fails. The health response makes the fallback visible to operators.
        logger.exception("Could not load the configured YOLO model at %s", MODEL_PATH)
        model_error = "The configured model could not be loaded."


@app.get("/health")
def health():
    """Report whether inference is ready or the API is running in demo mode."""
    return {
        "status": "ok",
        "service": "sentrix-vision-api",
        "detector": "ready" if model is not None else "demo",
        "modelError": model_error,
    }


@app.post("/detect")
async def detect_image(file: UploadFile = File(...)):
    """Return detections for supported image uploads, within configured limits."""
    supported_types = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in supported_types:
        raise HTTPException(
            status_code=415,
            detail="Upload a JPEG, PNG, or WebP image.",
        )

    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds the {MAX_UPLOAD_MB} MB upload limit.",
        )
    if not contents:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")

    frame = cv2.imdecode(np.frombuffer(contents, dtype=np.uint8), cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is not a readable image.",
        )

    height, width = frame.shape[:2]
    if width * height > MAX_IMAGE_PIXELS:
        raise HTTPException(
            status_code=413,
            detail="Image dimensions exceed the configured pixel limit.",
        )

    image_size = {"width": int(width), "height": int(height)}
    if model is None:
        return {
            "mode": "demo",
            "message": "No working model is configured, so no detections were made.",
            "detections": [],
            "imageSize": image_size,
        }

    try:
        results = model.predict(frame, verbose=False, conf=0.35)
    except Exception:
        logger.exception("YOLO inference failed")
        raise HTTPException(
            status_code=503,
            detail="The vision model could not process this image.",
        ) from None

    detections = []
    for result in results:
        if result.boxes is None:
            continue
        for box in result.boxes:
            label = model.names[int(box.cls.item())]
            if label not in ALLOWED_LABELS:
                continue

            coordinates = [
                round(float(value), 1)
                for value in box.xyxy[0].tolist()
            ]
            detections.append(
                {
                    "label": label,
                    "confidence": round(float(box.conf.item()), 3),
                    "box": coordinates,
                }
            )

    return {
        "mode": "model",
        "message": (
            "Visible-item observations only. Ownership and bag contents are unknown."
        ),
        "detections": detections,
        "imageSize": image_size,
    }


class CrossingRequest(BaseModel):
    track_token: str = Field(min_length=6, max_length=40)
    x: float = Field(allow_inf_nan=False)
    y: float = Field(allow_inf_nan=False)
    line_start: tuple[float, float]
    line_end: tuple[float, float]
    direction: Literal["either", "positive", "negative"] = "either"


def signed_side(point, start, end):
    """Return which side of a directed line a point falls on."""
    return (
        (end[0] - start[0]) * (point[1] - start[1])
        - (end[1] - start[1]) * (point[0] - start[0])
    )


@app.post("/line-crossing")
def line_crossing(request: CrossingRequest):
    """Detect a side change for a temporary token, without identifying anyone."""
    coordinates = (
        request.x,
        request.y,
        *request.line_start,
        *request.line_end,
    )
    if not all(math.isfinite(value) for value in coordinates):
        raise HTTPException(status_code=422, detail="Coordinates must be finite.")

    side_value = signed_side(
        (request.x, request.y),
        request.line_start,
        request.line_end,
    )
    current_side = 1 if side_value > 0 else -1 if side_value < 0 else 0

    with crossing_lock:
        previous_side = crossing_state.get(request.track_token)
        crossing_state[request.track_token] = current_side
        crossing_state.move_to_end(request.track_token)

        # Evict the least recently used tokens when the cache reaches its cap.
        while len(crossing_state) > MAX_TRACKS:
            crossing_state.popitem(last=False)

    crossed = (
        previous_side is not None
        and current_side != 0
        and previous_side != 0
        and current_side != previous_side
    )
    if crossed and request.direction != "either":
        crossed = (
            request.direction == "positive"
            and previous_side < current_side
        ) or (
            request.direction == "negative"
            and previous_side > current_side
        )

    return {
        "crossed": crossed,
        "trackToken": request.track_token,
        "event": "BOUNDARY_CROSSED" if crossed else None,
        "note": "Temporary token only; this endpoint does not identify a person.",
    }
