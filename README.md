# PROJEC+ MERAKI

Release dashboard and update endpoint for Meraki products. One zero-dependency
Node service on Railway. No login.

- `GET /` — product list: latest version, download button, changelog
  (rendered from the tagged `CHANGELOG.md`).
- `GET /updates/<slug>.json` — update-check JSON for plugin-update-checker
  (`version`, `details_url`, `download_url`).
- `GET /healthz` — liveness.

GitHub Releases are the source of truth: the app reads each product's latest
release via the GitHub API (10-minute in-memory cache, serves stale on
upstream errors) and points downloads at the stable
`releases/latest/download/<asset>` URL.

## Config

- `PORT` — set by Railway.
- `GITHUB_TOKEN` — optional; raises GitHub API rate limits. Fine without one
  at current traffic (the cache keeps calls to ~6/hour per product).

Products are declared in the `PRODUCTS` array in `server.js`.

## Run locally

```
node server.js
```
