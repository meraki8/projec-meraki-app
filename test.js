// Schema regression tests for the update-check endpoints.
// plugin-update-checker parses plugin metadata as PluginInfo, which
// REQUIRES 'name' and 'version' — a payload without them breaks every
// installed copy with puc-invalid-metadata. Theme mode uses a different,
// smaller schema. Run: node test.js
import assert from "node:assert/strict";
import { themeUpdatePayload, pluginUpdatePayload, updatePayload, markdown } from "./lib.js";

const data = {
	version: "1.2.3",
	downloadUrl: "https://github.com/meraki8/x/releases/latest/download/x.zip",
	detailsUrl: "https://github.com/meraki8/x/releases/tag/v1.2.3",
	publishedAt: "2026-07-10T00:00:00Z",
	changelog: "# X\n\n## [1.2.3] - 2026-07-10\n\n### Added\n\n- A thing.\n",
};

const theme = { slug: "meraki", name: "Meraki", kind: "theme" };
const plugin = { slug: "meraki-builder", name: "Meraki Builder", kind: "plugin" };

// --- theme schema (PUC theme mode) -----------------------------------
{
	const p = themeUpdatePayload(theme, data);
	for (const key of ["version", "details_url"]) {
		assert.ok(p[key], `theme payload missing required '${key}'`);
	}
	assert.equal(p.version, "1.2.3");
	assert.ok(p.download_url.endsWith(".zip"));
	assert.ok(!("name" in p), "theme payload must not drift toward the plugin schema silently");
}

// --- plugin schema (PUC plugin mode / PluginInfo) ---------------------
{
	const p = pluginUpdatePayload(plugin, data);
	for (const key of ["name", "version", "download_url", "slug"]) {
		assert.ok(p[key], `plugin payload missing required '${key}'`);
	}
	assert.equal(p.name, "Meraki Builder");
	assert.equal(p.version, "1.2.3");
	assert.equal(typeof p.sections.changelog, "string");
	assert.ok(p.sections.changelog.includes("<h3>"), "changelog must be rendered HTML");
}

// --- dispatch by kind --------------------------------------------------
assert.ok(!("name" in updatePayload(theme, data)));
assert.ok("name" in updatePayload(plugin, data));

// --- markdown sanity ----------------------------------------------------
assert.ok(markdown("- a\n- b").includes("<li>a</li>"));
assert.ok(!markdown("<script>x</script>").includes("<script>"), "markdown must escape HTML");

console.log("all schema tests pass");
