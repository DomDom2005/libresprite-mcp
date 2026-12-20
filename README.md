# libresprite-mcp

Serwer MCP (stdio) do rysowania pixel artu w LibreSprite — wersja 0.1.0, zrzut aktualnie używanej instalacji.

Tryby: **live** (skrypt mostu w LibreSprite long-polluje lokalny serwer HTTP) i **offline** (edycja w pamięci z autozapisem do `.ase`).

| Ścieżka | Opis |
|---|---|
| `dist/index.js` | zbundlowany serwer MCP (Node 18+, ESM; bez `src/`) |
| `libresprite-script/libresprite-mcp-bridge.js` | skrypt mostu (`__PORT__`/`__TOKEN__` podstawiane przy instalacji) |
| `dsh-bundle/` | metadane bundla dla DeepSeek Harness |

Uruchomienie: `node dist/index.js`. Konfiguracja (port, token) leży w `~/.libresprite-mcp/config.json` — nie commituj jej.
Zmienne: `LIBRESPRITE_MODE`, `LIBRESPRITE_MCP_PORT`, `LIBRESPRITE_MCP_ALLOW_SCRIPT=1`.

Repo zawiera tylko bundle. Pochodzenie i licencja upstream nie zostały potwierdzone — repo jest prywatne.
