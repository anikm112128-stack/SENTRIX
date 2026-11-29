# SENTRIX AI

**Anonymous visual analytics for retail entrances.**

SENTRIX is a full-stack prototype built with React, Java Spring Boot, Python FastAPI, OpenCV, and optional YOLO inference.

## Prototype features
- React dashboard with camera-slot overview, entrance metrics, event search, and recent event history.
- Clearly labelled demo mode and a button to generate sample entrance events.
- Java API for storing and listing anonymous events in PostgreSQL.
- Python API for optional image-based carried-item detection.
- Virtual-line crossing helper using geometry and a temporary track token.
- No facial recognition, identity matching, or cross-camera person re-identification.

A visual detection is only an observation. It does not prove ownership or reveal the contents of an opaque bag. This is a development prototype, not a certified security product. Use real camera feeds only with appropriate notice, authorisation, access controls, and retention limits.

## Stack
- Frontend: React 18, Vite, CSS
- Java backend: Spring Boot 3, Spring Data JPA
- Python backend: FastAPI, OpenCV, Ultralytics YOLO
- Database: PostgreSQL 16
- Local orchestration: Docker Compose

## Start everything
Install Docker Desktop or Docker Engine with Compose, then run:

```bash
docker compose up --build
```

Open:
- Dashboard: http://localhost:5173
- Java API health: http://localhost:8080/api/health
- Python API docs: http://localhost:8000/docs

The dashboard falls back to local sample data if the Java API is offline. All sample events and camera panels are labelled as demo content.

## Run without Docker

### Java API
```bash
cd backend/java
mvn spring-boot:run
```
It uses an in-memory H2 database by default. Set `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD` to use PostgreSQL.

### Python API
```bash
cd backend/python
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Without a model file, the vision API starts in demo mode and returns no detections. To enable inference, provide an Ultralytics-compatible model at `backend/python/models/yolo11n.pt`. The detector returns only the configured carried-item classes: backpack, handbag, and suitcase. It ignores people and faces.

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## API routes

Java:
- `GET /api/health`
- `GET /api/events?limit=30`
- `POST /api/events`

Python:
- `GET /health`
- `POST /detect` with a JPEG, PNG, or WebP image
- `POST /line-crossing` with a point, line endpoints, and a temporary track token

Example event body:
```json
{
  "cameraId": "ENTRANCE-01",
  "sessionId": "S-7F2A91",
  "eventType": "ENTRY",
  "observedItems": ["backpack", "handbag"],
  "source": "DEMO"
}
```

## Configuration and next steps
- Docker Compose credentials are local development defaults. Change them before any shared deployment.
- Keep model weights, private camera URLs, and credentials out of Git.
- Add authentication and role-based permissions before connecting cameras.
- Add a retention policy and deletion workflow for event data.
- Test detection quality on consented, representative images before a pilot.
- Add automated tests, monitoring, and deployment secrets before production use.
