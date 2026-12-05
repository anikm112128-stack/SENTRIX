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
- Searchable sample mall directory.
- Clickable illustrative floor map with zone and store information.
- Sample crowd-level labels for zones.


### AI mall guide
- Shopper-facing chat assistant for questions such as “Where is the food court?” or “Where can I buy electronics?”
- Uses the supplied Quest third-floor map and its sample store/facility directory.
- Highlights the matched section on the map preview and returns approximate directions grounded in the map.
- Calls Adaption through a same-origin Vercel serverless function. The API key stays on the server and is never sent to browser JavaScript.
- Configure `ADAPTION_API_KEY` in Vercel Environment Variables. Optionally set `ADAPTION_MODEL` to a model ID available to your Adaption account (the default is `glm-5.2`). Redeploy after adding or changing variables.

### Mall management
- Sample footfall overview, zone activity, event log and simulated entry/exit events.
- Search and filter the activity log.
- Export event records to CSV. Event records are stored in the current browser's local storage.

## Data and integration limits

- Open Food Facts is a public third-party product catalogue. Product matches and fields vary by barcode and network availability.
- Open Food Facts does not provide reliable local retail prices. The app uses clearly labelled estimates and allows the shopper to edit them. Demo products have sample prices.
- Browser camera barcode scanning requires a secure context (HTTPS or localhost), camera permission and a browser with Barcode Detection API support. Manual barcode entry remains available.
- Barcode lookup is for packaged products with readable barcodes. It is not general image recognition of arbitrary products.
- The mall directory, floor plan, crowd levels and visitor activity are sample data. The AI guide is grounded in the supplied Quest third-floor sample map and does not provide live mall information. If Adaption returns no displayable text, recognised locations still receive a directory-based answer. Simulated events are saved only in this browser.
- The prototype does not connect to live mall cameras, production occupancy feeds, store inventory, checkout systems, payment gateways or the Java/Python APIs.
- No facial recognition, identity matching or cross-camera person re-identification is included.

For a real mall pilot, connect the shopper directory to the mall's verified store data, obtain retailer pricing/inventory feeds, and connect the operations views to authorised camera analytics and the SENTRIX event API. Add authentication, access controls, retention rules, consent/signage and operational monitoring before production use.
