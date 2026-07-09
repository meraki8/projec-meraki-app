# Changelog — PROJEC+ MERAKI app

## 2026-07-10

### Fixed

- `/updates/meraki-builder.json` served the THEME metadata schema, which
  plugin-update-checker's plugin mode rejects (`puc-invalid-metadata`:
  missing required `name`/`version`) — installed copies of Meraki Builder
  could not check for updates. Plugin products now get the PluginInfo
  schema (`name`, `slug`, `version`, `download_url`, `homepage`,
  `last_updated`, `sections.changelog` as rendered HTML); the theme
  endpoint is unchanged. The two serializers are deliberately separate
  (`lib.js`).

### Added

- Schema regression tests (`node test.js`) for both endpoint shapes plus
  a CI boot check, so a shape regression can't ship silently.

## 2026-07-09

- Initial release: product page with changelogs, update-check endpoints,
  GitHub Releases as source of truth with a 10-minute cache.
- Meraki Builder added as second product.
