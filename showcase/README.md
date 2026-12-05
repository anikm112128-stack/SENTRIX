# SENTRIX interactive prototype

A standalone static web app for the shopper experience and mall operations concept. It lives in `showcase/` and does not replace the existing React, Java or Python services.

## Run locally

No build tools are required:

```bash
cd showcase
python -m http.server 5500
```

Open `http://localhost:5500`.

## Deploy to Vercel

- Framework preset: **Other**
- Root directory: **showcase**
- Build command: leave empty
- Output directory: leave empty
- Install command: leave empty

The interface is HTML, CSS and JavaScript, with one Vercel serverless function at `api/mall-assistant.js` for secure Adaption requests. The AI feature needs a configured server-side API key.

## Working prototype features

### Shopper experience
- Barcode scanning with the phone camera in browsers that support the Barcode Detection API and camera access.
- Barcode entry as a fallback, plus barcode reading from an image where supported.
- Product lookup through the public Open Food Facts API for matching products.
- Product detail cards with the available name, brand, category, pack size, image and description/ingredients.
- Sample products for testing without a physical product barcode.
- Editable estimated item prices, quantities, basket totals and CSV export.
- Basket state saved in the current browser's local storage.

### Mall experience
- Searchable directory based on the supplied Quest third-floor map.
- Clickable store markers over the map image, with approximate locations and categories.
- Map markers and directory entries are sample wayfinding data, not a live mall integration.


### AI mall guide
- Adaption-powered assistant for questions about stores and facilities shown on the supplied Quest third-floor map.
- Highlights the matched store or facility on the map and gives a short location description based on the visible plan.
- Voice input uses the browser Speech Recognition API where supported. Spoken replies use the device Speech Synthesis API.
- The API key stays in the Vercel serverless function and is never sent to browser JavaScript.
- Configure `ADAPTION_API_KEY` as a Vercel Secret and `ADAPTION_MODEL` as `glm-5.2` (or another model enabled for your account). Redeploy after changing variables.
- The assistant is restricted to the supplied map directory. It will not invent locations that are not identifiable from the image.

### Mall management
- Sample footfall overview, zone activity, event log and simulated entry/exit events.
- Search and filter the activity log.
- Export event records to CSV. Event records are stored in the current browser's local storage.

## Data and integration limits

- Open Food Facts is a public third-party product catalogue. Product matches and fields vary by barcode and network availability.
- Open Food Facts does not provide reliable local retail prices. The app uses clearly labelled estimates and allows the shopper to edit them. Demo products have sample prices.
- Browser camera barcode scanning requires a secure context (HTTPS or localhost), camera permission and a browser with Barcode Detection API support. Manual barcode entry remains available.
- Barcode lookup is for packaged products with readable barcodes. It is not general image recognition of arbitrary products.
- The Quest third-floor map image is supplied by the project owner and is used as a sample map reference. Store positions in the prototype are approximate visual placements; verify on-site directions with mall staff. The AI guide is grounded in the visible store and facility names and does not have live mall data. Simulated events are saved only in this browser.
- The prototype does not connect to live mall cameras, production occupancy feeds, store inventory, checkout systems, payment gateways or the Java/Python APIs.
- No facial recognition, identity matching or cross-camera person re-identification is included.

For a real mall pilot, connect the shopper directory to the mall's verified store data, obtain retailer pricing/inventory feeds, and connect the operations views to authorised camera analytics and the SENTRIX event API. Add authentication, access controls, retention rules, consent/signage and operational monitoring before production use.
