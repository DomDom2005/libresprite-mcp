# libresprite-mcp (modified fork)

An [MCP](https://modelcontextprotocol.io) server that lets an AI agent draw pixel art in
[LibreSprite](https://github.com/LibreSprite/LibreSprite) - live inside the running app, or
offline into `.ase` / `.png` / `.gif` files when the app is closed.

> **This is not the original project.** It is a modified redistribution of
> [`libresprite-mcp` by Steper158X](https://github.com/Steper158X/libresprite_mcp)
> (MIT, version 0.1.1). I am only the **editor** of this fork, not the author of the
> server. All credit for the design and implementation belongs to the original author.
> See [NOTICE.md](NOTICE.md) for exactly what was changed, and the
> [upstream README](https://github.com/Steper158X/libresprite_mcp#readme) for the full
> tool reference and client setup.

## What is different from upstream

- `draw_path` / `draw_polygon` accept `points` as arrays of 2-element arrays, which strict
  JSON-schema clients accept (the original zod tuple was rejected by some).
- Lower overhead per edit: the pixel diff is computed once, undo history stores only the
  changed pixels instead of two full RGBA layers, and the live preview no longer sends
  base64 images over SSE (it loads `/frame.png`) and renders at most one frame at a time.
- The bridge script uses `sprite.totalFrames` when LibreSprite provides it and falls back to
  the original method otherwise. It also declares `///permission net.fetch fs.read fs.write`
  for LibreSprite builds that sandbox scripts (a plain comment on LibreSprite 1.3).

Behaviour was compared against the unmodified bundle (offline: drawing, undo/redo, frame
copy) and verified live on LibreSprite 1.3 / Windows. Other platforms and LibreSprite
versions are untested here.

## Repository layout

| Path | Contents |
|---|---|
| `dist/index.js` | the MCP server, a single-file esbuild bundle (modified) |
| `libresprite-script/libresprite-mcp-bridge.js` | script that runs inside LibreSprite and executes the server's commands (modified) |
| `tools/apply-modifications.mjs` | re-applies every modification to pristine upstream 0.1.1 files (output is byte-identical to the files above) |
| `tools/difftest.mjs` | differential test: runs one MCP scenario against a bundle in offline mode |
| `dsh-bundle/` | local DeepSeek Harness integration metadata (not part of upstream; edit the path in `cordis.patch.yml` before use) |
| `LICENSE`, `NOTICE.md`, `THIRD_PARTY_NOTICES.md` | licensing and attribution |

The upstream TypeScript sources are **not** included here; use the upstream repository for them.

## Usage

Requires Node.js >= 22.18 (the version upstream declares).

```sh
node dist/index.js setup            # install the bridge script, register with MCP clients found
node dist/index.js                  # start the server over stdio (what MCP clients run)
node dist/index.js install-script   # only copy the bridge script into LibreSprite
node dist/index.js uninstall
```

Or register it manually in your MCP client as a stdio server running `node /path/to/dist/index.js`.

Environment variables:

| Variable | Meaning |
|---|---|
| `LIBRESPRITE_MODE=auto\|live\|offline` | `auto` (default) draws live when LibreSprite is connected, otherwise offline |
| `LIBRESPRITE_MCP_PORT` | bridge and preview port (default `7787`) |
| `LIBRESPRITE_MCP_WORKDIR` | temp files for live mode and unnamed offline sprites |
| `LIBRESPRITE_MCP_NO_AUTO_INSTALL=1` | do not refresh the bridge script on server start |
| `LIBRESPRITE_MCP_ALLOW_SCRIPT=1` | enable `run_script` - **runs arbitrary JavaScript inside LibreSprite; leave off unless you need it** |

Bridge configuration (port and token) is written to `~/.libresprite-mcp/config.json`.
It contains a token - **never commit it** (it is in `.gitignore`).

## License

MIT. The original work is Copyright (c) 2026 Steper158X; modifications are
Copyright (c) 2026 DomDom2005. Both are released under the same MIT terms - see
[LICENSE](LICENSE). Bundled third-party packages keep their own licenses, listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This software is provided "as is", without warranty, and is not affiliated with or endorsed
by the original author or by the LibreSprite project.
