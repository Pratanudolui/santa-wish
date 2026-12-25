# Santa app: setup guide

## 1. Unzip
Windows: right-click the zip, **Extract All**. Mac: double-click it. Open the `santa-wish` folder.

## 2. Try it on your computer
Double-clicking `index.html` shows the page, but face finding may fail that way. For a proper test, install Python, open a terminal inside the folder, paste this, press Enter:

    python -m http.server 8000

(Mac: `python3 -m http.server 8000`.) Then open http://localhost:8000. No Python? Skip to step 3.

## 3. Put it online free with Netlify Drop
1. Go to https://app.netlify.com/drop and sign up free (ask a grown-up).
2. Drag the whole `santa-wish` folder onto the page.
3. Copy your link, like `https://happy-elf-123.netlify.app`.
4. Open `index.html` in Notepad (Mac TextEdit: Format > Make Plain Text). Replace **every** `https://YOUR-SITE.netlify.app` with your link. Save.
5. In Netlify, open your site, then **Deploys**, and drag the folder in again.

**GitHub Pages instead:** make a free GitHub account, create a public repository, upload everything inside `santa-wish`, then Settings > Pages > Deploy from a branch > main > Save. Use that link in step 4.

## 4. Send it on WhatsApp
Paste your link into a chat, wait for the picture preview to appear, then press send.

## 5. Problems
- **No preview picture:** check that `your-link/assets/og-image.png` opens, and that you replaced all YOUR-SITE text. WhatsApp remembers old previews, so send `your-link/?v=2`.
- **Santa stuff is in the wrong place:** use a bright, front-facing photo, or open **Fix the fit** and drag.
- **Face finding fails (file://, CORS, slow internet):** use the Netlify link. The first try downloads the face model, so it needs internet.
- **Download does nothing:** WhatsApp's built-in browser can block it. Choose "Open in Chrome/Safari".

## Optional: AI Makeover (leave off if unsure)
In `script.js`, set `aiEndpoint` to your own Cloudflare Worker URL. It must accept a POSTed JPEG, return an image, and allow your site through CORS. A Hugging Face Space needs such a Worker in between. Never put secret keys in `script.js`.
