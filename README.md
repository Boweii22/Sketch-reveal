# Sketch Reveal

Turn **any image** into a **hand-drawn style animation**. Upload a photo or graphic and watch it get sketched stroke by stroke.

## How to run locally

1. Open `index.html` in a modern browser (Chrome, Firefox, Edge, Safari), or  
2. Serve the folder with a local server, e.g.:
   - **Node:** `npx serve .`
   - **Python 3:** `python -m http.server 8000` then visit `http://localhost:8000`

## How to host (put it online)

Your project is static files (HTML, CSS, JS), so you can host it for free on:

- **Vercel** — Sign in at [vercel.com](https://vercel.com), add a new project, and import your folder or GitHub repo. Leave build/output empty and deploy.
- **Netlify** — Sign in at [netlify.com](https://netlify.com) and drag the project folder onto the dashboard for an instant URL.
- **GitHub Pages** — Push the project to a GitHub repo, then in **Settings → Pages** choose “Deploy from a branch” and select the root folder.
- **Surge** — Run `npx surge` in the project folder and follow the prompts for a free subdomain.

**Tip:** Use a local server or one of the hosts above so the ImageTracer script loads over HTTP/HTTPS. Opening `index.html` as a file can block the script on some browsers.

## Features

- Drag & drop or click to upload any image (PNG, JPG, WebP)
- Image is traced to vector paths with [ImageTracer.js](https://github.com/jankovicsandras/imagetracerjs)
- Drawing animation: strokes appear one by one with a progress indicator
- Style presets: Sketch (default), Posterized, Bold poster, Black & white
- Speed: Slow, Normal, Fast
- Draw again, download as PNG, upload a different image
- Minimal black-and-white UI

## Tech

- Vanilla HTML, CSS, and JavaScript
- ImageTracer.js (CDN) for image → SVG tracing
- SVG path animation via `stroke-dasharray` / `stroke-dashoffset`

No build step required.
