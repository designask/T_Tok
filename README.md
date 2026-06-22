# TikTok Downloader (No Watermark)

A tiny, zero-dependency Node.js web app to download TikTok videos without the
watermark. Paste a TikTok link and download in HD, with watermark, or as audio.

> Use only for content you own or have permission to download. You are
> responsible for complying with TikTok's Terms of Service and copyright law.

## Run locally

Requires Node.js 18 or newer (no `npm install` needed — uses built-in modules).

```bash
node server.js
```

Then open http://localhost:3000

## Deploy / Host

The app is a small HTTP server that listens on `process.env.PORT`, so it works
on any Node host.

### Option A — Render (easiest, free)

1. Push this repo to GitHub (already done).
2. Go to https://render.com and sign in with GitHub.
3. Click **New > Web Service** and select this repository.
4. Render auto-detects `render.yaml`. If asked manually, set:
   - **Runtime:** Node
   - **Build Command:** (leave empty)
   - **Start Command:** `node server.js`
5. Click **Create Web Service**. After a minute you get a public URL.

### Option B — Railway

1. Go to https://railway.app > **New Project > Deploy from GitHub repo**.
2. Select this repo. Railway uses the `Procfile` (`node server.js`).
3. Add a public domain under the service's **Settings > Networking**.

### Option C — Fly.io

```bash
fly launch        # detects Node, generates fly.toml
fly deploy
```

## How it works

- `server.js` serves the static UI from `public/` and exposes two endpoints:
  - `GET /api/info?url=...` — returns video metadata + links (JSON)
  - `GET /api/download?url=...&type=nowm|wm|music` — proxies the media file
- No-watermark links are resolved via the public `tikwm.com` service. If it
  stops working, update the `resolveVideo` function in `server.js`.
