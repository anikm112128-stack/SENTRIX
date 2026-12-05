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


## Sample barcode images

<table>
<tr><td width="50%"><img src="./assets/demo-cereal-barcode.svg" alt="Sample cereal box held in a hand with a visible barcode" width="100%"><strong>Golden Corn Flakes</strong><br>Sample barcode: 8901234567890</td><td width="50%"><img src="./assets/demo-shampoo-barcode.svg" alt="Sample shampoo bottle held in a hand with a visible barcode" width="100%"><strong>Daily Care Shampoo</strong><br>Sample barcode: 8901234567807</td></tr>
</table>

## Barcode demo images and sample products

The showcase includes two hand-held product examples in `showcase/assets/`:
- `demo-cereal-barcode.svg` — sample cereal box, barcode `8901234567890`.
- `demo-shampoo-barcode.svg` — sample shampoo bottle, barcode `8901234567807`.

Use the **Try this barcode** buttons on Smart shopping to add either demo item to the basket. The manual barcode field and camera/image scanner are also available. The demo barcodes are prototype-only identifiers and are not real retail catalogue records.

## SENTRIX assistant modes and languages

The Mall Assistant has two modes in the same chat:
- **Mall guide** — answers store and facility questions using the Quest third-floor map directory sent as text context to Adaption. The model receives the named locations and their approximate positions; it does not receive a visual understanding of the map image.
- **Ask SENTRIX** — answers general shopping, product, basket and retail questions. It does not have live store inventory, live prices or external real-time mall data.

Choose **English, Hindi or Bengali** before typing or using the microphone. Voice recognition and spoken replies use the browser/device speech services; language availability and voice quality depend on the browser and installed voices. If browser speech recognition does not support the selected language, typing remains available.

The Adaption function receives `question`, `mode` and `language`. It receives the map directory as part of the system prompt, so map answers are grounded in the textual directory rather than an image upload.


## Additional product and barcode examples

The showcase also includes dedicated scan-test artwork:

| Asset | Purpose | Demo barcode |
|---|---|---|
| [Person holding pasta](./assets/person-holding-pasta.svg) | Product-in-hand scan example | `8901234567890` |
| [Person holding shampoo](./assets/person-holding-shampoo.svg) | Product-in-hand scan example | `8901234567807` |
| [Pasta barcode close-up](./assets/barcode-pasta.svg) | Barcode-only scan test | `8901234567890` |
| [Shampoo barcode close-up](./assets/barcode-shampoo.svg) | Barcode-only scan test | `8901234567807` |

The product-in-hand files are illustrative SVG mockups, not photographs of retail products. The barcode graphics encode the sample EAN-13 values above. Use the matching **Try this barcode** button for a reliable basket demo; camera scanning depends on browser support, lighting and focus.


### Hindi and Bengali voice and chat updates

- The selected language is applied to browser speech recognition before the microphone starts: Hindi uses `hi-IN` and Bengali uses `bn-IN`.
- Spoken replies select an installed Hindi or Bengali device voice when available, instead of relying only on the browser's default voice.
- The Adaption system prompt and user request both explicitly require the selected language and its native writing system. Hindi answers use Devanagari and Bengali answers use Bengali script.
- Directory fallback responses are also translated for Hindi and Bengali, so map answers do not silently switch back to English when the model returns an empty response.
- Browser speech recognition and speech synthesis depend on the browser and installed language packs. If the browser does not provide Hindi or Bengali recognition, use typed chat or enable the relevant language in the device's speech settings.
