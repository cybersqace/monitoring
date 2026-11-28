# GTA6GO — Rockstar Services Status

Cloudflare Pages project (static HTML + Pages Function).

## Files
- `index.html` — responsive status widget.
- `functions/api/status.js` — server-side proxy/parser for Rockstar's status JSON feed.

## Deploy (free Cloudflare plan)
1. Create a GitHub repository and upload the contents of this folder.
2. In Cloudflare Dashboard open **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository.
4. Framework preset: **None**.
5. Build command: leave empty.
6. Build output directory: `/` (if Cloudflare asks for a directory, use the repository root).
7. Deploy. The site receives a `*.pages.dev` address.
8. Test `https://YOUR-PROJECT.pages.dev/api/status`.

The widget requests `/api/status` once on load and then every 60 seconds.

## Important
The function uses Rockstar's status JSON URL candidates and maps the 8 requested Rockstar components.
Rockstar may change its private/undocumented feed format or labels. If the API response changes,
the function deliberately reports `unknown` rather than guessing that a service is operational.
Check the deployed `/api/status` response before embedding the widget into VK.

Cfx and all of its components have been removed. Red Dead Online is not included.
