// Test różnicowy: ten sam scenariusz MCP na dwóch bundlach (offline), porównanie wyników.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";

const [, , bundle, port, workdir] = process.argv;
mkdirSync(workdir, { recursive: true });

const child = spawn(process.execPath, [bundle], {
  env: { ...process.env, LIBRESPRITE_MODE: "offline", LIBRESPRITE_MCP_PORT: port, LIBRESPRITE_MCP_NO_AUTO_INSTALL: "1" },
  stdio: ["pipe", "pipe", "inherit"],
});
let buf = "";
const waiters = new Map();
child.stdout.on("data", (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const m = JSON.parse(line);
    if (m.id !== undefined && waiters.has(m.id)) { waiters.get(m.id)(m); waiters.delete(m.id); }
  }
});
let nid = 1;
const rpc = (method, params) => new Promise((res) => {
  const id = nid++;
  waiters.set(id, res);
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
});
const tool = async (name, args = {}) => {
  const r = await rpc("tools/call", { name, arguments: args });
  if (r.error) return "ERR " + JSON.stringify(r.error);
  const t = r.result.content.find((c) => c.type === "text")?.text ?? "";
  return (r.result.isError ? "ISERR " : "") + t;
};
const rows = async (extra = {}) => {
  const t = await tool("read_rows", extra);
  const o = JSON.parse(t);
  return JSON.stringify({ rows: o.rows, legend: o.legend });
};
const httpGet = (path) => new Promise((res, rej) => {
  http.get({ host: "127.0.0.1", port, path }, (r) => {
    const chunks = [];
    r.on("data", (c) => chunks.push(c));
    r.on("end", () => res({ status: r.statusCode, type: r.headers["content-type"], body: Buffer.concat(chunks) }));
  }).on("error", rej);
});

const out = [];
const log = (k, v) => out.push(`${k}: ${v}`);
await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "difftest", version: "1" } });
child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

// klient SSE zbiera zdarzenia frame
const events = [];
await new Promise((resolve) => {
  const req = http.get({ host: "127.0.0.1", port, path: "/events" }, (r) => {
    let b = "";
    r.on("data", (c) => {
      b += c;
      let i;
      while ((i = b.indexOf("\n\n")) >= 0) {
        const blk = b.slice(0, i); b = b.slice(i + 2);
        const ev = /event: (\w+)/.exec(blk)?.[1];
        const data = /data: (.*)/.exec(blk)?.[1];
        if (ev === "frame") events.push(JSON.parse(data));
        if (ev === "status") resolve();
      }
    });
  });
  req.on("error", () => resolve());
});

const f = join(workdir, "t.ase");
log("create", (await tool("create_canvas", { width: 8, height: 8, path: f })).includes("8x8"));
await tool("draw_pixels", { pixels: [{ x: 1, y: 1, color: "#ff0000" }, { x: 2, y: 2, color: "#00ff00" }] });
log("after A", await rows());
await tool("draw_rectangle", { x: 0, y: 0, width: 4, height: 4, color: "#0000ff", filled: true });
log("after B", await rows());
log("undo B", await tool("undo"));
log("rows undo B", await rows());
log("undo A", await tool("undo"));
log("rows undo A", await rows());
log("undo none", await tool("undo"));
log("redo A", await tool("undo", { redo: true }));
log("rows redo A", await rows());
log("redo B", await tool("undo", { redo: true }));
log("rows redo B", await rows());
// wielozmianowy undo na nakładających się obszarach
await tool("draw_line", { x1: 0, y1: 7, x2: 7, y2: 0, color: "#ffff00" });
await tool("fill_area", { x: 7, y: 7, color: "#ff00ff" });
log("rows C", await rows());
await tool("undo"); await tool("undo");
log("rows undo C+D", await rows());
await tool("undo", { redo: true }); await tool("undo", { redo: true });
log("rows redo C+D", await rows());
// kopiowanie klatek + undo
await tool("add_frame", { copy: false });
log("copy", await tool("copy_frame_pixels", { from: 1, to: 2 }));
log("frame2 rows", await rows({ frame: 2 }));
await tool("undo");
log("frame2 after undo", await rows({ frame: 2 }));
// szybka seria edycji pod podgląd
const before = events.length;
for (let i = 0; i < 12; i++) await tool("draw_pixels", { pixels: [{ x: i % 8, y: 5, color: "#123456" }], frame: 1 });
await new Promise((r) => setTimeout(r, 800));
const newEv = events.slice(before);
log("sse frames received (<=12)", newEv.length > 0 && newEv.length <= 12);
log("sse has png field", newEv.some((e) => "png" in e));
log("sse last tool", newEv.at(-1)?.tool);
const png = await httpGet("/frame.png?t=" + newEv.at(-1)?.ts);
log("frame.png", `${png.status} ${png.type} sig=${png.body.subarray(1, 4).toString()}`);
const html = (await httpGet("/")).body.toString();
log("html uses /frame.png", html.includes("'/frame.png?t=' + f.ts") && !html.includes("base64,"));
console.log(out.join("\n"));
child.kill();
process.exit(0);
