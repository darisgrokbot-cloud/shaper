# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-06

Initial public release of **Shaper** (`@stackcloud/shaper`) for Nuxt 4 — a drag & drop low-code form builder on [`@stackcloud/schema-form`](https://www.npmjs.com/package/@stackcloud/schema-form).

### Added

- **Client-only builder** — `<ShaperBuilder>` is registered as a `.client` component so drag-and-drop and Nuxt UI overlays do not break SSR hydration.
- **schemaVersion 1** import/export — JSON tab and `exportSchema` / `importSchema` / `useShaperSchema` emit and accept `{ schemaVersion, fields }` documents; invalid nodes are skipped item-by-item with per-item errors; unknown keys are kept; documents without `schemaVersion` are treated as v1; import never uses `eval` / `new Function`.
- **CI matrix** against `@stackcloud/schema-form@0.5.0` and `latest` (typecheck, test, prepack).
- **Shared S logo** brand assets (light/dark mark) used in the README.
- **Keyboard accessibility** — roving tabindex, move/insert/delete shortcuts, palette insert, undo/redo, focus restoration, and localized `aria-live` announcements (`th` / `en`).

[Unreleased]: https://github.com/darisgrokbot-cloud/shaper/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/darisgrokbot-cloud/shaper/releases/tag/v0.1.0
