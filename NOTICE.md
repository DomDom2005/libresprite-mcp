# NOTICE

This repository is a **modified redistribution** of **libresprite-mcp** by **Steper158X**.

| | |
|---|---|
| Original project | https://github.com/Steper158X/libresprite_mcp |
| Original package | https://www.npmjs.com/package/libresprite-mcp (version 0.1.1; `dist/index.js` is byte-identical to 0.1.0) |
| Original author / copyright holder | Steper158X, Copyright (c) 2026 |
| Original license | MIT (see [LICENSE](LICENSE)) |
| Modified by | DomDom2005 (editor of the original work, **not** its author) |

The original author did not write, review or endorse the modifications below, and this
repository is not affiliated with or supported by them. Problems with this fork should be
reported here, not to the original project.

## Modifications

All changes are applied to the upstream 0.1.1 files and are fully reproducible:
`node tools/apply-modifications.mjs <upstream dist/index.js> <upstream bridge .js> <out dir>`
produces files that are byte-identical to `dist/index.js` and
`libresprite-script/libresprite-mcp-bridge.js` in this repository.

1. **Tool schemas** (`dist/index.js`): `draw_path` and `draw_polygon` accept `points` as an
   array of 2-element arrays instead of a zod tuple. Strict JSON-schema clients rejected the
   tuple form (`prefixItems`).
2. **Single diff** (`dist/index.js`): the pixel difference of an edit is computed once and
   reused for the changed-pixel counter and for the write to LibreSprite (previously twice).
3. **Delta undo history** (`dist/index.js`): undo/redo entries store only the changed pixels
   (`[x, y, old, new]`) instead of two full-layer RGBA copies.
4. **Preview without base64** (`dist/index.js`): the SSE `frame` event carries metadata only and
   the preview page loads the image from `/frame.png`.
5. **Coalesced preview** (`dist/index.js`): at most one preview render runs at a time; pending
   requests are replaced by the latest one.
6. **Frame count** (`libresprite-script/libresprite-mcp-bridge.js`): uses `sprite.totalFrames`
   when the running LibreSprite exposes it and falls back to the original method otherwise.
   (LibreSprite 1.3 does not expose it, so the fallback is what runs there.)
7. **Permission header** (bridge): `///permission net.fetch fs.read fs.write`, needed by
   LibreSprite builds that sandbox scripts; an ordinary comment on LibreSprite 1.3.

Not part of upstream: `dsh-bundle/` (local DeepSeek Harness integration metadata) and `tools/`.

Behaviour was compared against the unmodified bundle with `tools/difftest.mjs` (offline mode:
drawing, undo/redo, frame copy) and checked live on LibreSprite 1.3 on Windows.