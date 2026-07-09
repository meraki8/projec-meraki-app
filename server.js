// PROJEC+ MERAKI — release dashboard + update endpoint.
// Zero dependencies. Reads latest releases from the GitHub API (cached),
// renders a product page with the changelog, and serves update-check JSON
// in the format plugin-update-checker expects.

import http from "node:http";

const PORT = process.env.PORT || 3000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

const PRODUCTS = [
	{
		slug: "meraki",
		name: "Meraki",
		tagline: "A quiet, lightweight WordPress theme. Typography does the work.",
		repo: "meraki8/meraki-theme",
		assetName: "meraki.zip",
	},
	{
		slug: "meraki-builder",
		name: "Meraki Builder",
		tagline: "A quiet visual page builder for the Meraki theme.",
		repo: "meraki8/meraki-builder",
		assetName: "meraki-builder.zip",
	},
];

/* ----------------------------------------------------------------------
   GitHub data, cached in memory. Serves stale data if a refresh fails.
   ---------------------------------------------------------------------- */
const cache = new Map(); // slug -> { fetchedAt, data }

async function github(url, accept = "application/vnd.github+json") {
	const headers = { accept, "user-agent": "projec-meraki-app" };
	if (GITHUB_TOKEN) headers.authorization = `Bearer ${GITHUB_TOKEN}`;
	const res = await fetch(url, { headers });
	if (!res.ok) throw new Error(`GitHub ${res.status} for ${url}`);
	return res;
}

async function fetchProductData(product) {
	const release = await (
		await github(`https://api.github.com/repos/${product.repo}/releases/latest`)
	).json();

	const asset = (release.assets || []).find((a) => a.name === product.assetName);
	if (!asset) throw new Error(`No ${product.assetName} asset on ${release.tag_name}`);

	let changelog = "";
	try {
		changelog = await (
			await github(
				`https://raw.githubusercontent.com/${product.repo}/${release.tag_name}/CHANGELOG.md`,
				"text/plain"
			)
		).text();
	} catch {
		// Changelog is presentational; the release still works without it.
	}

	return {
		version: release.tag_name.replace(/^v/, ""),
		downloadUrl: `https://github.com/${product.repo}/releases/latest/download/${product.assetName}`,
		detailsUrl: release.html_url,
		publishedAt: release.published_at,
		changelog,
	};
}

async function getProductData(product) {
	const entry = cache.get(product.slug);
	if (entry && Date.now() - entry.fetchedAt < CACHE_TTL_MS) return entry.data;

	try {
		const data = await fetchProductData(product);
		cache.set(product.slug, { fetchedAt: Date.now(), data });
		return data;
	} catch (err) {
		console.error(`refresh failed for ${product.slug}:`, err.message);
		if (entry) return entry.data; // stale beats broken
		throw err;
	}
}

/* ----------------------------------------------------------------------
   Tiny markdown renderer — covers the keep-a-changelog subset:
   ## / ### headings, bullet lists, links, inline code, paragraphs.
   ---------------------------------------------------------------------- */
function esc(s) {
	return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function inline(md) {
	return esc(md)
		.replace(/`([^`]+)`/g, "<code>$1</code>")
		.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) =>
			/^https?:\/\//.test(href) ? `<a href="${href}">${text}</a>` : text
		)
		.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function markdown(md) {
	const out = [];
	let inList = false;
	const closeList = () => { if (inList) { out.push("</ul>"); inList = false; } };

	for (const line of md.split("\n")) {
		const t = line.trim();
		if (/^\[[^\]]+\]:/.test(t)) continue; // reference-style link definitions
		if (t.startsWith("### ")) { closeList(); out.push(`<h4>${inline(t.slice(4))}</h4>`); }
		else if (t.startsWith("## ")) { closeList(); out.push(`<h3>${inline(t.slice(3))}</h3>`); }
		else if (t.startsWith("# ")) { closeList(); /* top title: skip, page has its own */ }
		else if (t.startsWith("- ")) { if (!inList) { out.push("<ul>"); inList = true; } out.push(`<li>${inline(t.slice(2))}</li>`); }
		else if (t === "") { closeList(); }
		else { closeList(); out.push(`<p>${inline(t)}</p>`); }
	}
	closeList();
	return out.join("\n");
}

/* ----------------------------------------------------------------------
   Pages
   ---------------------------------------------------------------------- */
function page(products) {
	const cards = products
		.map(({ product, data, error }) => {
			if (error) {
				return `<article class="card"><h2>${esc(product.name)}</h2><p class="muted">Release information is temporarily unavailable.</p></article>`;
			}
			return `<article class="card">
	<h2>${esc(product.name)}</h2>
	<p class="muted">${esc(product.tagline)}</p>
	<p class="version">Latest: <strong>${esc(data.version)}</strong>${
		data.publishedAt ? ` <span class="muted">· ${esc(data.publishedAt.slice(0, 10))}</span>` : ""
	}</p>
	<p><a class="button" href="${data.downloadUrl}">Download ${esc(product.assetName)}</a></p>
	<details open>
		<summary>Changelog</summary>
		<div class="changelog">${markdown(data.changelog || "_No changelog available._")}</div>
	</details>
</article>`;
		})
		.join("\n");

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="PROJEC+ MERAKI — releases and updates for Meraki products.">
<title>PROJEC+ MERAKI</title>
<style>
:root {
	--bg: #faf8f5; --text: #23201c; --muted: #5e574c;
	--accent: #9c4221; --accent-dark: #7f3116;
	--border: #e3ded4; --surface: #f2eee7;
}
* { box-sizing: border-box; }
body {
	margin: 0; background: var(--bg); color: var(--text);
	font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
	font-size: clamp(1.0625rem, 1rem + 0.25vw, 1.1875rem); line-height: 1.65;
}
main { max-width: 44rem; margin: 0 auto; padding: 3rem 1.25rem 5rem; }
h1 { font-size: clamp(1.6rem, 1.4rem + 1vw, 2.1rem); margin: 0 0 0.25em; }
.subtitle { color: var(--muted); margin-top: 0; }
a { color: var(--accent); }
a:hover { color: var(--accent-dark); }
.card { border: 1px solid var(--border); border-radius: 8px; padding: 1.5rem; margin-top: 2rem; background: #fff8; }
.card h2 { margin: 0 0 0.25em; }
.muted { color: var(--muted); }
.version { font-size: 0.95em; }
.button {
	display: inline-block; background: var(--accent); color: #fff; font-weight: 600;
	padding: 0.55em 1.1em; border-radius: 6px; text-decoration: none;
}
.button:hover { background: var(--accent-dark); color: #fff; }
details { border-top: 1px solid var(--border); margin-top: 1.25rem; padding-top: 1rem; }
summary { cursor: pointer; font-weight: 600; }
.changelog { font-size: 0.9em; }
.changelog h3 { margin: 1.25em 0 0.4em; font-size: 1.1em; }
.changelog h4 { margin: 1em 0 0.3em; font-size: 1em; color: var(--muted); }
.changelog code { background: var(--surface); padding: 0.15em 0.35em; border-radius: 3px; font-size: 0.9em; }
footer { margin-top: 3rem; font-size: 0.85em; color: var(--muted); }
</style>
</head>
<body>
<main>
	<h1>PROJEC+ MERAKI</h1>
	<p class="subtitle">Releases and updates for Meraki products.</p>
	${cards}
	<footer>Installed copies update automatically from this endpoint.</footer>
</main>
</body>
</html>`;
}

/* ----------------------------------------------------------------------
   Server
   ---------------------------------------------------------------------- */
function send(res, status, body, type) {
	res.writeHead(status, {
		"content-type": type,
		"cache-control": "public, max-age=300",
	});
	res.end(body);
}

const server = http.createServer(async (req, res) => {
	const url = new URL(req.url, "http://localhost");

	try {
		if (url.pathname === "/" && req.method === "GET") {
			const products = await Promise.all(
				PRODUCTS.map(async (product) => {
					try {
						return { product, data: await getProductData(product) };
					} catch (err) {
						return { product, error: err };
					}
				})
			);
			return send(res, 200, page(products), "text/html; charset=utf-8");
		}

		const update = url.pathname.match(/^\/updates\/([a-z0-9-]+)\.json$/);
		if (update && req.method === "GET") {
			const product = PRODUCTS.find((p) => p.slug === update[1]);
			if (!product) return send(res, 404, JSON.stringify({ error: "unknown product" }), "application/json");
			const data = await getProductData(product);
			// Fields plugin-update-checker (theme mode) expects.
			const body = JSON.stringify({
				version: data.version,
				details_url: data.detailsUrl,
				download_url: data.downloadUrl,
			});
			return send(res, 200, body, "application/json");
		}

		if (url.pathname === "/healthz") {
			return send(res, 200, "ok", "text/plain");
		}

		send(res, 404, "Not found", "text/plain");
	} catch (err) {
		console.error(`${req.method} ${url.pathname} failed:`, err.message);
		send(res, 502, "Upstream error", "text/plain");
	}
});

server.listen(PORT, () => {
	console.log(`PROJEC+ MERAKI listening on :${PORT}`);
});
