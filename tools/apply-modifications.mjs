// Reproduces every modification this repository makes on top of upstream
// libresprite-mcp 0.1.1 (https://github.com/Steper158X/libresprite_mcp, MIT).
// Usage: node tools/apply-modifications.mjs <upstream dist/index.js> <upstream bridge .js> <output dir>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const [, , indexIn, bridgeIn, outDir] = process.argv;
mkdirSync(outDir, { recursive: true });

function apply(text, edits, label) {
  for (const [name, from, to] of edits) {
    const parts = text.split(from);
    if (parts.length !== 2) {
      throw new Error(`[${label}] "${name}": oczekiwano 1 trafienia, jest ${parts.length - 1}`);
    }
    text = parts.join(to);
  }
  return text;
}

// ------------------------------------------------------------------ index.js
const indexEdits = [
  // Strict JSON-schema clients reject zod tuples ("prefixItems"); use a 2-element array instead.
  [
    "draw_path schema: tuple -> array(2)",
    "points: external_exports.array(external_exports.tuple([int2(), int2()])).min(2).max(1e4),",
    "points: external_exports.array(external_exports.array(int2()).min(2).max(2)).min(2).max(1e4),",
  ],
  [
    "draw_polygon schema: tuple -> array(2)",
    "points: external_exports.array(external_exports.tuple([int2(), int2()])).min(2).max(1e3),",
    "points: external_exports.array(external_exports.array(int2()).min(2).max(2)).min(2).max(1e3),",
  ],
  // 1 + 2: delta zamiast pełnych kopii, diff liczony raz
  [
    "makeDelta helper",
    "function linePoints(x0, y0, x1, y1) {",
    `function makeDelta(before, patch) {
  const w = before.width;
  const d = new Uint32Array(patch.length * 4);
  for (let i = 0; i < patch.length; i++) {
    const [x, y, c] = patch[i];
    d[i * 4] = x;
    d[i * 4 + 1] = y;
    d[i * 4 + 2] = before.px[y * w + x];
    d[i * 4 + 3] = c;
  }
  return d;
}
function linePoints(x0, y0, x1, y1) {`,
  ],
  [
    "editLayer: jeden diff + delta",
    `    const changed = diffRasters(before, after).length;
    if (changed > 0) {
      await backend.writeLayer(layer, frame, before, after);
      router.record({ kind: backend.kind, layer, frame, before, after, label });`,
    `    const patch = diffRasters(before, after);
    const changed = patch.length;
    if (changed > 0) {
      await backend.writeLayer(layer, frame, before, after, patch);
      router.record({ kind: backend.kind, layer, frame, delta: makeDelta(before, patch), label });`,
  ],
  [
    "LiveBackend.writeLayer: użyj gotowego patcha",
    `  async writeLayer(layer, frame, before, after) {
    try {
      if (before) {
        const patch = diffRasters(before, after);`,
    `  async writeLayer(layer, frame, before, after, patch0) {
    try {
      if (before) {
        const patch = patch0 ?? diffRasters(before, after);`,
  ],
  [
    "copy_frame_pixels: jeden diff + delta",
    `          const n = diffRasters(before, src).length;
          if (n === 0) continue;
          await backend.writeLayer(li, t, before, src);
          router.record({ kind: backend.kind, layer: li, frame: t, before, after: src, label: "copy_frame_pixels" });`,
    `          const patch = diffRasters(before, src);
          const n = patch.length;
          if (n === 0) continue;
          await backend.writeLayer(li, t, before, src, patch);
          router.record({ kind: backend.kind, layer: li, frame: t, delta: makeDelta(before, patch), label: "copy_frame_pixels" });`,
  ],
  [
    "undo/redo z delty",
    `    const target2 = redo ? entry.after : entry.before;
    const restored = current.clone();
    for (const [x, y] of diffRasters(entry.before, entry.after)) restored.set(x, y, target2.get(x, y));`,
    `    const restored = current.clone();
    const delta = entry.delta;
    const off = redo ? 3 : 2;
    for (let i = 0; i < delta.length; i += 4) restored.set(delta[i], delta[i + 1], delta[i + off]);`,
  ],
  // 3: podgląd bez base64 w SSE
  [
    "SSE publishFrame: tylko metadane",
    `this.broadcast("frame", { ...meta3, png: png.toString("base64") });`,
    `this.broadcast("frame", meta3);`,
  ],
  [
    "SSE replay po połączeniu: tylko metadane",
    `{ ...this.lastFrame.meta, png: this.lastFrame.png.toString("base64") }`,
    `this.lastFrame.meta`,
  ],
  [
    "strona podglądu: obraz z /frame.png",
    `img.src = 'data:image/png;base64,' + f.png;`,
    `img.src = '/frame.png?t=' + f.ts;`,
  ],
  // 4: podgląd — tylko najnowsza klatka, bez nakładających się kompozycji
  [
    "publishPreview: koalescencja",
    `  async publishPreview(backend, frame, tool) {
    if (!this.bridge.hasViewers) return;
    try {`,
    `  previewBusy = false;
  previewNext = null;
  async publishPreview(backend, frame, tool) {
    if (!this.bridge.hasViewers) return;
    this.previewNext = { backend, frame, tool };
    if (this.previewBusy) return;
    this.previewBusy = true;
    try {
      while (this.previewNext) {
        const next = this.previewNext;
        this.previewNext = null;
        await this.renderPreview(next.backend, next.frame, next.tool);
      }
    } finally {
      this.previewBusy = false;
    }
  }
  async renderPreview(backend, frame, tool) {
    if (!this.bridge.hasViewers) return;
    try {`,
  ],
];

const index = apply(readFileSync(indexIn, "utf8"), indexEdits, "index.js");
writeFileSync(join(outDir, "index.js"), index);

// ------------------------------------------------------------------- bridge
const bridgeEdits = [
  [
    "bridge: script permission header (LibreSprite builds that sandbox scripts)",
    "/// listen Paint\n",
    "/// listen Paint\n///permission net.fetch fs.read fs.write\n",
  ],
  [
    "frameCount: natywne totalFrames z fallbackiem",
    `function frameCount() {
  var cur = app.activeFrameNumber;`,
    `function frameCount() {
  // Nowsze LibreSprite udostępnia sprite.totalFrames; starsze wracają do GotoLastFrame.
  var ts = app.activeSprite && app.activeSprite.totalFrames;
  if (typeof ts === "number" && ts > 0) return ts;
  var cur = app.activeFrameNumber;`,
  ],
];
const bridge = apply(readFileSync(bridgeIn, "utf8"), bridgeEdits, "bridge");
writeFileSync(join(outDir, "libresprite-mcp-bridge.js"), bridge);
console.log("OK: patched index.js + bridge ->", outDir);
