// Shared, dependency-free helpers: markdown rendering and the
// update-check payload builders. plugin-update-checker uses DIFFERENT
// schemas for themes and plugins — keep the two serializers separate.

export function esc(s) {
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

export function markdown(md) {
	const out = [];
	let inList = false;
	const closeList = () => {
		if (inList) {
			out.push("</ul>");
			inList = false;
		}
	};

	for (const line of md.split("\n")) {
		const t = line.trim();
		if (/^\[[^\]]+\]:/.test(t)) continue; // reference-style link definitions
		if (t.startsWith("### ")) { closeList(); out.push(`<h4>${inline(t.slice(4))}</h4>`); }
		else if (t.startsWith("## ")) { closeList(); out.push(`<h3>${inline(t.slice(3))}</h3>`); }
		else if (t.startsWith("# ")) { closeList(); /* top title: page has its own */ }
		else if (t.startsWith("- ")) { if (!inList) { out.push("<ul>"); inList = true; } out.push(`<li>${inline(t.slice(2))}</li>`); }
		else if (t === "") { closeList(); }
		else { closeList(); out.push(`<p>${inline(t)}</p>`); }
	}
	closeList();
	return out.join("\n");
}

/**
 * Theme metadata for plugin-update-checker's THEME mode.
 * Required: version, details_url. Optional: download_url.
 */
export function themeUpdatePayload(product, data) {
	return {
		version: data.version,
		details_url: data.detailsUrl,
		download_url: data.downloadUrl,
	};
}

/**
 * Plugin metadata for plugin-update-checker's PLUGIN mode. The JSON is
 * parsed as PUC's PluginInfo: 'name' and 'version' are REQUIRED — a
 * response without them fails with puc-invalid-metadata in wp-admin.
 */
export function pluginUpdatePayload(product, data) {
	return {
		name: product.name,
		slug: product.slug,
		version: data.version,
		download_url: data.downloadUrl,
		homepage: data.detailsUrl,
		last_updated: data.publishedAt,
		sections: {
			changelog: markdown(data.changelog || "_No changelog available._"),
		},
	};
}

export function updatePayload(product, data) {
	return product.kind === "plugin" ? pluginUpdatePayload(product, data) : themeUpdatePayload(product, data);
}
