# SENTRIX Showcase Website

A standalone, responsive product showcase website for SENTRIX. It is kept in its own `showcase/` directory so it does not interfere with the existing React, Java and Python prototype.

## Preview locally

No build tools are required.

1. Open `index.html` in a browser, or
2. From this directory run a simple static server:

```bash
python -m http.server 5500
```

Then visit `http://localhost:5500`.

## Deploy

The folder can be deployed as a static site using GitHub Pages, Netlify, Vercel or any static hosting provider.

- **Vercel:** Import the repository, set the Root Directory to `showcase`, and deploy with no build command and no output directory.
- **Netlify:** Set the publish directory to `showcase`; no build command is needed.
- **GitHub Pages:** In repository Settings → Pages, choose the deployment source and configure the site to publish from the repository. If using a branch-root source, move or copy the showcase files to the selected publishing root, or use a GitHub Actions workflow configured to publish `showcase/`.

## Important product-status note

The dashboard in this showcase is a visual concept populated with illustrative sample values. It is not connected to real mall cameras, live visitor data or the existing SENTRIX APIs. Shopper navigation and store-discovery elements describe product direction rather than claiming a finished live feature.

The existing prototype and its limitations are documented in the repository's root README.
