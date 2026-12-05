# SENTRIX AI

<div align="center">
  <img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=85" alt="Modern retail store interior" width="100%" />
  <h1>SENTRIX</h1>
  <p><strong>Smarter shopping. Better-managed malls.</strong></p>
  <p>One platform for a smoother shopper experience and clearer retail operations.</p>
</div>

<p align="center">
  <img src="https://img.shields.io/badge/status-prototype-orange" alt="Prototype status" />
  <img src="https://img.shields.io/badge/privacy-conscious-blue" alt="Privacy conscious" />
  <img src="https://img.shields.io/badge/platform-web%20app-black" alt="Web app" />
</p>

## See SENTRIX in action

<table>
  <tr>
    <td width="50%"><img src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80" alt="Products arranged in a grocery store" width="100%" /><br/><strong>Shopper tools</strong><br/>Scan products, review item details and build a basket with an estimated total.</td>
    <td width="50%"><img src="https://images.unsplash.com/photo-1761333485882-c60907725574?auto=format&fit=crop&fm=jpg&q=80&w=1200" alt="Shopping mall interior" width="100%" /><br/><strong>Mall experience</strong><br/>Explore a sample mall directory and floor map to find stores and zones.</td>
  </tr>
  <tr>
    <td width="50%"><img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80" alt="Analytics dashboard on a screen" width="100%" /><br/><strong>Operations dashboard</strong><br/>Review demo footfall, zone activity and event history.</td>
    <td width="50%"><img src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80" alt="Customer making a retail payment" width="100%" /><br/><strong>Shopping overview</strong><br/>Keep track of item prices and estimated basket cost before checkout.</td>
  </tr>
</table>

---

**Privacy-conscious retail entrance analytics prototype.**

SENTRIX is a prototype for recording anonymous entrance events and exploring visible-item observations. It uses a React dashboard, a Java event API, and a separate Python vision API.

The project is still a prototype. It does not connect to real cameras, provide live traffic analytics, or identify people. The camera panels and activity chart are illustrative. The Python API can accept image uploads, but it only performs model inference when a compatible YOLO weights file is supplied.

## Shopper showcase\n\nA deployable browser prototype is available in [`showcase/`](showcase/). It includes barcode scanning and sample products, an editable shopping basket, the Quest third-floor sample map, a multilingual AI chat flow (English, Hindi and Bengali), browser voice input/output, and demo mall operations screens. See [`showcase/README.md`](showcase/README.md) for setup, Vercel deployment, environment variables and prototype limitations.\n\n## What currently works

- React dashboard with overview, camera-slot, and event-log screens.
- Java API for creating, validating, and listing anonymous events.
- PostgreSQL storage through Docker Compose, with an in-memory H2 fallback for local Java-only development.
- Python API with image upload validation and optional Ultralytics inference.
- Virtual-line crossing helper using temporary track tokens.
- Demo event generation from the dashboard.
- Clear fallback behaviour when the Java API is unavailable.

## What is still demo-only

- Camera cards are placeholders. They do not show camera streams.
- The activity chart is illustrative and is not generated from event history.
- Dashboard camera status is a configured demo state, not a connection check.
- The dashboard currently reads and writes events through the Java API. The Python vision API is a separate service and is not yet wired into the dashboard workflow.
- Without model weights, `/detect` responds in demo mode with an empty detections list.
- The line-crossing cache is held in the Python process memory. It is bounded, but it is not shared across multiple workers and resets when the service restarts.

## Barcode test images

The shopper showcase includes two sample product illustrations with visible EAN-13 barcodes. Open the [cereal example](showcase/assets/demo-cereal-barcode.svg) or [shampoo example](showcase/assets/demo-shampoo-barcode.svg), then use the matching **Try this barcode** button in the showcase.

## Technology

| Area | Tools |
| --- | --- |
| Frontend | React 18, Vite, Lucide, CSS |
| Event API | Java 17, Spring Boot 3, Spring Data JPA |
| Vision API | Python 3.11, FastAPI, OpenCV, Ultralytics YOLO |
| Database | PostgreSQL 16, H2 for local Java-only runs |
| Local environment | Docker Compose |

## Run the project with Docker

Install Docker Desktop or Docker Engine with the Compose plugin.

From the repository root:

```bash
docker compose up --build
```

Open these local services:

| Service | Address |
| --- | --- |
| Dashboard | http://localhost:5173 |
| Java health | http://localhost:8080/api/health |
| Java events | http://localhost:8080/api/events |
| Python health | http://localhost:8000/health |
| Python API docs | http://localhost:8000/docs |

To stop the services:

```bash
docker compose down
```

To stop the services and remove the local database volume:

```bash
docker compose down -v
```

The second command permanently deletes the local PostgreSQL data volume.

## Run services separately

### Java event API

Requires Java 17 and Maven.

```bash
cd backend/java
mvn spring-boot:run
```

The Java service uses Spring Boot's embedded H2 database when no datasource URL is provided. To use PostgreSQL, set:

- `SPRING_DATASOURCE_URL`
- `SPRING_DATASOURCE_USERNAME`
- `SPRING_DATASOURCE_PASSWORD`

For a deployed frontend, set `SENTRIX_ALLOWED_ORIGIN` to its exact origin, including the scheme, for example `https://your-dashboard.example`.

### Python vision API

Requires Python 3.11.

```bash
cd backend/python
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Optional environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `YOLO_MODEL` | `models/yolo11n.pt` | Path to an Ultralytics-compatible model |
| `MAX_UPLOAD_MB` | `8` | Maximum image upload size |
| `MAX_IMAGE_PIXELS` | `20000000` | Maximum decoded image dimensions |
| `MAX_TRACKS` | `5000` | Maximum temporary line-crossing tokens |
| `SENTRIX_CORS_ORIGINS` | localhost origins | Comma-separated allowed frontend origins |

Place compatible model weights in `backend/python/models/` and keep them out of Git. The configured detector only returns the visible-item labels `backpack`, `handbag`, and `suitcase`. It does not return person detections.

### Frontend

Requires Node.js 20 or a compatible recent version.

```bash
cd frontend
npm install
npm run dev
```

Set `VITE_API_BASE` to the Java API origin before building the frontend for a hosted environment. Vite embeds this value at build time.

## API routes

### Java event API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service health |
| GET | `/api/events?limit=30` | List up to 100 recent events |
| POST | `/api/events` | Save an event |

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

The API accepts `ENTRY` or `EXIT` as event types. Camera and session IDs are required, and the observed item list is limited to eight non-empty labels.

### Python vision API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Service and detector status |
| POST | `/detect` | Analyse a JPEG, PNG, or WebP upload |
| POST | `/line-crossing` | Check whether a temporary token crossed a virtual line |

The `/detect` route accepts a multipart form field named `file`. The `/line-crossing` route accepts `track_token`, `x`, `y`, `line_start`, `line_end`, and an optional `direction`.

## Changes in this revision

### Dashboard fixes

- Removed hardcoded date text and now show the current date.
- Removed inflated sample offsets from the dashboard metrics. Counts now come from the events actually loaded.
- Fixed the empty-database behaviour. An empty successful API response now shows an empty state instead of being replaced by sample rows.
- Kept sample events only as a fallback when the Java API cannot be reached.
- Improved timestamp formatting so missing or invalid dates do not show `NaN`.
- Expanded event search to include event type and source.
- Made the demo chart and camera placeholders more explicit so they are not mistaken for live measurements.

### Java API fixes

- Added validation for event types. Only `ENTRY` and `EXIT` are accepted.
- Added validation for each observed-item label, including rejecting blank values.
- Made the allowed frontend origin configurable for deployment instead of allowing every origin.

### Python API fixes

- Made CORS origins configurable through an environment variable.
- Added empty-file, upload-size, decoded-image-size, and inference error handling.
- Made the detector status visible in the health response when model loading fails.
- Added a bounded, thread-safe cache for temporary line-crossing tokens to prevent unbounded memory growth.
- Added finite-number checks for line coordinates.

### Local environment and documentation

- Made the local PostgreSQL password configurable through `POSTGRES_PASSWORD`.
- Documented the separation between the dashboard, event API, and vision API.
- Added environment-variable references, API examples, and a list of prototype limitations.

## Before using real cameras

This repository is not ready for production camera deployment. Before a real pilot:

1. Add authentication and role-based access to both APIs.
2. Restrict network access and use HTTPS.
3. Store secrets in the hosting provider's secret manager, not in Git.
4. Set an explicit event retention period and provide a deletion process.
5. Obtain the required permissions and display clear notices wherever cameras are used.
6. Test the model with representative, authorised images and review false positives.
7. Add automated tests, monitoring, backups, and deployment health checks.
8. Decide how line-crossing state should be shared if the vision API runs with multiple workers or instances.

A visible item is only an observation. It does not establish who owns it or what a closed bag contains. SENTRIX does not include facial recognition, identity matching, or cross-camera person re-identification.

## Interactive shopper and mall prototype

The standalone interactive prototype is available in [`showcase/`](showcase/README.md). It includes barcode-based product lookup, an editable shopping basket with estimated item prices and CSV export, a sample mall directory and floor map, plus mall operations views for footfall, zone activity and event history. See the showcase README for local setup, deployment settings and important integration limits. The showcase uses browser-local demo data and does not connect to live mall cameras, retailer pricing feeds or checkout systems.


### AI mall wayfinding
The shopper interface includes an AI mall guide that answers location questions using a clearly labelled sample Level 1 map and highlights the matching section. Configure `ADAPTION_API_KEY` as a Vercel server-side environment variable; the key is not exposed to the browser. See [`showcase/README.md`](showcase/README.md) for setup and limitations.


### Shopper wayfinding and voice assistant
The `showcase/` prototype includes an Adaption-powered mall guide with voice input and spoken replies, grounded in the supplied Quest third-floor map. See [`showcase/README.md`](showcase/README.md) for setup and browser support notes.


### More barcode test assets

Four additional SVG assets are available in `showcase/assets/`: two product-in-hand illustrations and two barcode close-ups. The sample EAN-13 values are `8901234567890` (pasta) and `8901234567807` (shampoo). These are prototype-only identifiers. The product-in-hand assets are illustrations rather than photographs.
