// Reusable Penpot dump: freezes a Penpot file's boards as offline spec artifacts.
// Modes:
//   --offline  Rebuild manifest.json + README.md from existing json/ + png/ (no network, no MCP).
//   (default)  Online: dump boards via Penpot MCP JSON-RPC (execute_code + export_shape),
//              then rebuild manifest/README. Reads the MCP URL at runtime from
//              PENPOT_MCP_URL or ~/.agents/mcp.json (entry "penpot"); the token is never
//              written to the repo, to output artifacts, or to stdout.
// Options:
//   --out <dir>       Output folder (default: mobile/penpot-spec)
//   --size <WxH>      Only boards whose rounded size matches (default: 390x844; "any" = all top-level)
//   --no-png          Skip PNG reference exports (online mode)
// The frozen folder is the offline source for implementation; re-running the online
// dump is only needed when the Penpot design itself changes.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(`Usage: node scripts/penpot-dump.mjs [--offline] [--out <dir>] [--size <WxH|any>] [--no-png]

  --offline   Rebuild manifest.json + README.md from <out>/json + <out>/png (no network).
  (default)   Online dump via Penpot MCP, then rebuild. URL from PENPOT_MCP_URL or ~/.agents/mcp.json.
  --out <dir> Output folder (default: mobile/penpot-spec)
  --size WxH  Board size filter (default: 390x844; "any" dumps every top-level board)
  --no-png    Online only: skip PNG exports.
`);
  process.exit(0);
}
const offline = args.includes("--offline");
const noPng = args.includes("--no-png");
const argVal = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const OUT = argVal("--out", "mobile/penpot-spec");
const SIZE = argVal("--size", "390x844");
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// ---------- shared: stats + manifest + README (offline rebuild) ----------

const walk = (node, out = []) => {
  out.push(node);
  for (const c of node.children || []) walk(c, out);
  return out;
};
// Stable sort by count desc; ties keep first-seen (traversal) order, matching the frozen artifacts.
// JS objects reorder integer-like keys numerically, so keep sorted entries as [key, value] pairs
// and serialize them manually to preserve count order in the output.
const sortedEntries = (map) => [...map.entries()].sort((a, b) => b[1] - a[1]);
const sortedObj = (map) => Object.fromEntries(sortedEntries(map));

// JSON.stringify with 2-space indent that preserves pair order for marked objects.
function stringifyManifest(value, indent = "  ") {
  const ordered = (v) => {
    if (v && typeof v === "object" && v.__orderedPairs) {
      return v.__orderedPairs.map(([k, val]) => `${JSON.stringify(k)}: ${stringifyValue(val, indent)}`);
    }
    return null;
  };
  const stringifyValue = (v, ind) => {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    const pairs = ordered(v);
    if (pairs) {
      if (!pairs.length) return "{}";
      const inner = ind + indent;
      return `{\n${pairs.map((p) => inner + p).join(",\n")}\n${ind}}`;
    }
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      const inner = ind + indent;
      return `[\n${v.map((x) => inner + stringifyValue(x, inner)).join(",\n")}\n${ind}]`;
    }
    const keys = Object.keys(v);
    if (!keys.length) return "{}";
    const inner = ind + indent;
    return `{\n${keys.map((k) => `${inner}${JSON.stringify(k)}: ${stringifyValue(v[k], inner)}`).join(",\n")}\n${ind}}`;
  };
  return stringifyValue(value, "");
}
const asOrdered = (entries) => ({ __orderedPairs: entries });

function statsFor(tree) {
  const nodes = walk(tree);
  const typeCounts = {};
  const colors = new Map();
  const fonts = new Map();
  const texts = [];
  const bump = (m, k) => (k != null && k !== "") ? m.set(k, (m.get(k) || 0) + 1) : null;
  const visit = (node, path) => {
    typeCounts[node.type] = (typeCounts[node.type] || 0) + 1;
    for (const f of node.fills || []) bump(colors, f.color);
    for (const s of node.strokes || []) bump(colors, s.color);
    if (node.type === "text" && node.text) {
      const t = node.text;
      bump(fonts, `${t.fontFamily} ${t.fontSize}/${t.fontWeight} lh=${t.lineHeight}`);
      texts.push({ path, characters: t.characters ?? "", font: `${t.fontFamily} ${t.fontSize}/${t.fontWeight}` });
    }
    for (const c of node.children || []) visit(c, `${path}/${c.name}`);
  };
  visit(tree, `/${tree.name}`);
  return { shapeCount: nodes.length, typeCounts, colors: sortedObj(colors), fonts: sortedObj(fonts), texts };
}

function globalAggregates(trees) {
  const colors = new Map(), fonts = new Map(), textStyles = new Map(), radiusValues = new Map();
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const tree of trees) {
    for (const n of walk(tree)) {
      for (const f of n.fills || []) if (f.color) bump(colors, f.color);
      for (const s of n.strokes || []) if (s.color) bump(colors, s.color);
      if (n.radius) for (const v of Object.values(n.radius)) if (v !== 0) bump(radiusValues, String(v));
      if (n.type === "text" && n.text) {
        const t = n.text;
        bump(fonts, `${t.fontFamily} ${t.fontSize}/${t.fontWeight} lh=${t.lineHeight}`);
        const color = (n.fills || [])[0]?.color || "";
        bump(textStyles, `${t.fontFamily} ${t.fontSize}/${t.fontWeight} lh=${t.lineHeight} ls=${t.letterSpacing} color=${color} align=${t.align}`);
      }
    }
  }
  return { colors: sortedEntries(colors), fonts: sortedEntries(fonts), textStyles: sortedEntries(textStyles), radiusValues: sortedEntries(radiusValues) };
}

const slugify = (name) =>
  name.toLowerCase()
    .replace(/[·—–]/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function rebuildFromDisk(prevManifest) {
  const jsonDir = join(OUT, "json"), pngDir = join(OUT, "png");
  const jsonFiles = readdirSync(jsonDir).filter((f) => f.endsWith(".json")).sort();
  const boards = [];
  const trees = [];
  const prevBoards = prevManifest?.boards || [];
  const prevById = new Map(prevBoards.map((b) => [b.id, b]));
  const prevOrder = new Map(prevBoards.map((b, i) => [b.id, i]));
  const parsed = [];
  for (const f of jsonFiles) {
    const data = JSON.parse(readFileSync(join(jsonDir, f), "utf8"));
    parsed.push({ f, data });
  }
  // Preserve the previous manifest's board order (Penpot inventory order); new boards append by filename.
  parsed.sort((a, b) => (prevOrder.get(a.data.board.id) ?? Infinity) - (prevOrder.get(b.data.board.id) ?? Infinity));
  for (const { f, data } of parsed) {
    const stats = data.stats || statsFor(data.tree);
    trees.push(data.tree);
    const pngRel = `png/${f.replace(/\.json$/, ".png")}`;
    const prev = prevById.get(data.board.id);
    boards.push({
      name: data.board.name,
      id: data.board.id,
      json: `json/${f}`,
      png: pngRel,
      shapeCount: stats.shapeCount,
      typeCounts: stats.typeCounts,
      textCount: stats.texts.length,
      pngBytes: existsSync(join(OUT, pngRel)) ? statSync(join(OUT, pngRel)).size : (prev?.pngBytes ?? 0),
      colors: asOrdered(Object.entries(stats.colors)),
      fonts: asOrdered(Object.entries(stats.fonts)),
    });
  }
  const source = prevManifest?.source || {};
  const global = globalAggregates(trees);
  return {
    source: {
      penpotFile: source.penpotFile || "Joe Green",
      fileId: source.fileId || "",
      pageId: source.pageId || "",
      pageName: source.pageName || "Page 1",
      boardSize: SIZE === "any" ? "any" : SIZE,
      dumpedAt: source.dumpedAt || new Date().toISOString().slice(0, 10),
      note: source.note || "Spec beku hasil dump Penpot via MCP. Implementasi memakai folder ini secara offline; tidak perlu MCP/token lagi.",
      boardCount: boards.length,
      nestedBoardsExcluded: source.nestedBoardsExcluded || [],
    },
    global: {
      colors: asOrdered(global.colors),
      fonts: asOrdered(global.fonts),
      textStyles: asOrdered(global.textStyles),
      radiusValues: asOrdered(global.radiusValues),
    },
    boards,
  };
}

const pairsToEntries = (v) => v && typeof v === "object" && v.__orderedPairs ? v.__orderedPairs : (Array.isArray(v) ? v : Object.entries(v));
const pairsToObj = (v) => Object.fromEntries(pairsToEntries(v));
const top = (v, n = 20) => pairsToEntries(v).slice(0, n);

function renderReadme(manifest) {
  const s = manifest.source;
  const sizeDims = s.boardSize && s.boardSize !== "any" ? s.boardSize.replace("x", "×") : null;
  const suffix = [...new Set(manifest.boards.map((b) => b.name.split(" — ").slice(-1)[0]).filter(Boolean))];
  const title = suffix.length === 1 ? suffix[0] : s.penpotFile;
  const L = [];
  L.push(`${"#"} Penpot spec beku — ${title}`, "");
  L.push("Artefak hasil dump Penpot **sekali jalan**. Implementasi sesudah ini membaca folder ini saja secara offline — **tidak perlu MCP, token, atau koneksi ke Penpot lagi**.", "");
  L.push("## Isi folder", "");
  L.push(`- \`manifest.json\` — inventaris ${manifest.boards.length} papan, token global (warna/font/radius/text style), dan statistik per papan.`);
  L.push("- `json/<slug>.json` — pohon shape lengkap per papan: nama layer, posisi/ukuran (`x,y,w,h,bx,by`), `fills` (warna/gradasi/gambar), `strokes`, `shadows`, `radius`, `flex` (arah, padding, gap, align, sizing), `layoutChild`, dan untuk teks: `characters` verbatim + `fontFamily/fontSize/fontWeight/lineHeight/letterSpacing/align`. Field `stats` berisi ringkasan type/warna/font dan daftar teks verbatim berurutan.");
  L.push(`- \`png/<slug>.png\` — render referensi ${sizeDims ? `${sizeDims} ` : ""}per papan untuk perbandingan visual berdampingan dengan screenshot implementasi.`, "");
  L.push("## Sumber dump", "");
  L.push(`- File Penpot: \`${s.penpotFile}\` (\`${s.fileId}\`), page \`${s.pageName}\` (\`${s.pageId}\`)`);
  L.push(`- Tanggal dump: \`${s.dumpedAt}\` · Ukuran papan: \`${s.boardSize}\` · Jumlah papan top-level: **${manifest.boards.length}**`);
  L.push(`- Board yang lebih kecil/inner (mis. \`content\`, \`scrim\` di dalam papan bermodal) adalah bagian papan induknya, bukan papan mandiri — dicatat di \`manifest.json\` pada \`source.nestedBoardsExcluded\`, tidak dihitung sebagai papan.${sizeDims ? ` Tidak ditemukan board top-level di luar ukuran ${sizeDims}.` : ""}`, "");
  L.push("## Token global (paling sering dipakai)", "");
  L.push("### Warna fill/stroke");
  const globalObj = {
    colors: pairsToObj(manifest.global.colors),
    fonts: pairsToObj(manifest.global.fonts),
    textStyles: pairsToObj(manifest.global.textStyles),
    radiusValues: pairsToObj(manifest.global.radiusValues),
  };
  for (const [k, v] of top(manifest.global.colors)) L.push(`- \`${k}\` — ${v}`);
  const fontFamilies = [...new Set(Object.keys(globalObj.fonts).map((k) => k.split(" ").slice(0, 2).join(" ")))];
  const topFont = Object.keys(globalObj.fonts)[0] || "";
  L.push("", `### Font${fontFamilies.length === 1 ? ` (${fontFamilies[0]}, line-height ${topFont.split("lh=").pop() || ""} di mana-mana)` : ""}`);
  for (const [k, v] of top(manifest.global.fonts)) L.push(`- \`${k}\` — ${v}`);
  L.push("", "### Radius sudut");
  for (const [k, v] of top(manifest.global.radiusValues, 99)) L.push(`- \`${k}\` — ${v}`);
  L.push("", "### Kombinasi text style terbanyak");
  for (const [k, v] of top(manifest.global.textStyles, 25)) L.push(`- \`${k}\` — ${v}`);
  L.push("", "## Indeks papan", "");
  L.push("| # | Papan | JSON | PNG | Shapes | Teks |");
  L.push("|---|---|---|---|---|---|");
  manifest.boards.forEach((b, i) => L.push(`| ${i + 1} | ${b.name} | \`${b.json}\` | \`${b.png}\` | ${b.shapeCount} | ${b.textCount} |`));
  L.push("", "## Cara pakai saat implementasi", "");
  L.push("1. Buka `manifest.json` untuk token global, lalu `json/<slug>.json` papan yang dikerjakan untuk teks verbatim, warna, font, radius, dan flex padding/gap per komponen.");
  L.push("2. Bandingkan dengan `png/<slug>.png` papan yang sama pada keadaan layar yang setara (aktif vs paused, terisi vs kosong).");
  L.push(`3. Screenshot implementasi pada viewport ${sizeDims || "papan"}, taruh berdampingan dengan PNG referensi, dan perbaiki selisih visualnya.`);
  L.push("4. Jangan dump ulang dari Penpot kecuali desain di Penpot berubah — kalau berubah, dump ulang seluruh folder ini sekaligus agar tetap satu sumber beku.");
  return L.join("\n") + "\n\n";
}

function writeManifestAndReadme(manifest) {
  writeFileSync(join(OUT, "manifest.json"), stringifyManifest(manifest));
  writeFileSync(join(OUT, "README.md"), renderReadme(manifest));
  console.log(`boards: ${manifest.boards.length} -> ${OUT}/manifest.json + README.md`);
}

function loadPrevManifest() {
  const p = join(OUT, "manifest.json");
  try { return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null; } catch { return null; }
}

// ---------- online: Penpot MCP JSON-RPC ----------

function mcpUrlFromConfig() {
  if (process.env.PENPOT_MCP_URL) return process.env.PENPOT_MCP_URL;
  const cfgPath = join(homedir(), ".agents/mcp.json");
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
  const servers = cfg.mcpServers || cfg;
  const url = servers.penpot?.url;
  if (!url) throw new Error("penpot MCP URL not found (set PENPOT_MCP_URL or configure ~/.agents/mcp.json entry penpot)");
  return url;
}

class Mcp {
  constructor(url) { this.url = url; this.sessionId = null; this.id = 0; }
  async post(payload) {
    const headers = { "Content-Type": "application/json", "Accept": "application/json, text/event-stream", "User-Agent": UA };
    if (this.sessionId && payload.method !== "initialize") headers["mcp-session-id"] = this.sessionId;
    const res = await fetch(this.url, { method: "POST", headers, body: JSON.stringify(payload) });
    const sid = res.headers.get("mcp-session-id");
    if (sid) this.sessionId = sid;
    const body = await res.text();
    if (!res.ok) throw new Error(`MCP HTTP ${res.status}: ${body.slice(0, 500)}`);
    for (const line of body.split("\n")) {
      if (line.startsWith("data:")) return JSON.parse(line.slice(5));
    }
    return body ? JSON.parse(body) : {};
  }
  async rpc(method, params = {}) {
    const d = await this.post({ jsonrpc: "2.0", id: ++this.id, method, params });
    if (d.error) throw new Error(`MCP ${method}: ${JSON.stringify(d.error).slice(0, 500)}`);
    return d.result ?? d;
  }
  async init() {
    await this.rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "penpot-dump", version: "1.0" } });
    await this.post({ jsonrpc: "2.0", method: "notifications/initialized" });
  }
  async call(name, args) {
    const r = await this.rpc("tools/call", { name, arguments: args });
    if (r.isError) throw new Error(`tool ${name} error: ${(r.content || []).map((c) => c.text || "").join("").slice(0, 500)}`);
    return r;
  }
  async execute(code) {
    const r = await this.call("execute_code", { code });
    const text = (r.content || []).filter((c) => c.type === "text").map((c) => c.text).join("\n");
    const parsed = JSON.parse(text);
    return parsed.result;
  }
}

const SERIALIZE_JS = `
function plain(v){ if(v===undefined) return undefined; try{ return JSON.parse(JSON.stringify(v)); }catch(e){ return null; } }
function serFill(f){ const o={}; if(f.fillColor) o.color=f.fillColor; if(f.fillOpacity!=null && f.fillOpacity!==1) o.opacity=f.fillOpacity;
  if(f.fillColorGradient) o.gradient=plain(f.fillColorGradient); if(f.fillImage) o.image=plain(f.fillImage); return o; }
function serStroke(s){ const o={}; if(s.strokeColor) o.color=s.strokeColor; if(s.strokeWidth!=null) o.width=s.strokeWidth;
  if(s.strokeStyle) o.style=s.strokeStyle; if(s.strokeAlignment) o.alignment=s.strokeAlignment;
  if(s.strokeOpacity!=null && s.strokeOpacity!==1) o.opacity=s.strokeOpacity;
  if(s.strokeCapStart) o.capStart=s.strokeCapStart; if(s.strokeCapEnd) o.capEnd=s.strokeCapEnd;
  if(s.strokeColorGradient) o.gradient=plain(s.strokeColorGradient); return o; }
function ser(s){
  const o={ id:s.id, name:s.name, type:s.type, x:s.x, y:s.y, w:s.width, h:s.height,
    px:s.parentX, py:s.parentY, bx:s.boardX, by:s.boardY };
  if(s.visible===false) o.visible=false;
  if(s.hidden) o.hidden=true;
  o.fills=(s.fills||[]).map(serFill);
  o.strokes=(s.strokes||[]).map(serStroke);
  const r={ tl:s.borderRadiusTopLeft, tr:s.borderRadiusTopRight, br:s.borderRadiusBottomRight, bl:s.borderRadiusBottomLeft };
  if(r.tl||r.tr||r.br||r.bl) o.radius=r;
  if(s.type==="board"){ o.clipContent=!!s.clipContent; if(s.flex) o.flex=plain({...s.flex}); }
  if(s.layoutChild) o.layoutChild=plain({...s.layoutChild});
  if(s.type==="text") o.text={ characters:s.characters, fontFamily:s.fontFamily, fontSize:s.fontSize,
    fontWeight:s.fontWeight, fontStyle:s.fontStyle, lineHeight:s.lineHeight, letterSpacing:s.letterSpacing,
    align:s.align, direction:s.direction, textDecoration:s.textDecoration, textTransform:s.textTransform,
    verticalAlign:s.verticalAlign ?? null, growType:s.growType };
  if(s.children) o.children=s.children.map(ser);
  return o;
}
function findBoard(s, id){ if(s.id===id) return s; for(const c of (s.children||[])){ const f=findBoard(c,id); if(f) return f; } return null; }
`;

async function online() {
  const url = mcpUrlFromConfig();
  const mcp = new Mcp(url);
  await mcp.init();
  const inv = await mcp.execute(`
    const page = penpot.currentPage;
    const boards = [];
    function walk(s, depth, parentName, parentIsBoard){
      if(s.type==="board" && depth>=1){
        boards.push({ id:s.id, name:s.name, x:s.x, y:s.y, w:s.width, h:s.height, depth, parentName });
      }
      for(const c of (s.children||[])) walk(c, depth + (s.type==="board" ? 1 : 0), s.type==="board" ? s.name : parentName, s.type==="board");
    }
    walk(page.root, 0, null, false);
    const file = penpot.currentFile || {};
    return { pageId: page.id, pageName: page.name, fileId: file.id || "", fileName: file.name || "", boards };
  `);
  const [W, H] = SIZE === "any" ? [null, null] : SIZE.split("x").map(Number);
  const topBoards = inv.boards.filter((b) => b.depth === 1 && (W == null || (Math.round(b.w) === W && Math.round(b.h) === H)));
  const excluded = inv.boards.filter((b) => b.depth > 1).map((b) => ({ id: b.id, name: b.name, x: b.x, y: b.y, depth: b.depth, parentName: b.parentName }));
  // Serialize per board in chunks of ids to stay within response limits.
  const trees = [];
  for (const b of topBoards) {
    const code = `${SERIALIZE_JS}\nconst board = findBoard(penpot.currentPage.root, ${JSON.stringify(b.id)});\nreturn ser(board);`;
    const tree = await mcp.execute(code);
    trees.push({ board: { id: b.id, name: b.name, x: Math.round(b.x), y: Math.round(b.y) }, tree });
  }
  mkdirSync(join(OUT, "json"), { recursive: true });
  mkdirSync(join(OUT, "png"), { recursive: true });
  const dumpedAt = new Date().toISOString().slice(0, 10);
  const manifestBoards = [];
  for (let i = 0; i < topBoards.length; i++) {
    const b = topBoards[i], t = trees[i].tree;
    const slug = slugify(b.name);
    const stats = statsFor(t);
    writeFileSync(join(OUT, "json", `${slug}.json`), JSON.stringify({ board: trees[i].board, stats, tree: t }, null, 1));
    let pngBytes = 0;
    if (!noPng) {
      const r = await mcp.call("export_shape", { shapeId: b.id, format: "png", mode: "shape" });
      const img = (r.content || []).find((c) => c.type === "image");
      if (!img) throw new Error(`export_shape returned no image for ${b.name}`);
      const buf = Buffer.from(img.data, "base64");
      writeFileSync(join(OUT, "png", `${slug}.png`), buf);
      pngBytes = buf.length;
    }
    manifestBoards.push({ name: b.name, id: b.id, json: `json/${slug}.json`, png: `png/${slug}.png`, shapeCount: stats.shapeCount, typeCounts: stats.typeCounts, textCount: stats.texts.length, pngBytes, colors: asOrdered(sortedEntries(new Map(Object.entries(stats.colors)))), fonts: asOrdered(sortedEntries(new Map(Object.entries(stats.fonts)))) });
    console.log(`  ${i + 1}/${topBoards.length} ${b.name} (${stats.shapeCount} shapes)`);
  }
  const agg = globalAggregates(trees.map((t) => t.tree));
  const manifest = {
    source: {
      penpotFile: inv.fileName || "Joe Green",
      fileId: inv.fileId || "",
      pageId: inv.pageId,
      pageName: inv.pageName,
      boardSize: SIZE,
      dumpedAt,
      note: "Spec beku hasil dump Penpot via MCP sekali jalan. Implementasi memakai folder ini secara offline; tidak perlu MCP/token lagi.",
      boardCount: manifestBoards.length,
      nestedBoardsExcluded: excluded,
    },
    global: {
      colors: asOrdered(agg.colors),
      fonts: asOrdered(agg.fonts),
      textStyles: asOrdered(agg.textStyles),
      radiusValues: asOrdered(agg.radiusValues),
    },
    boards: manifestBoards,
  };
  writeManifestAndReadme(manifest);
}

// ---------- main ----------

if (offline) {
  const prev = loadPrevManifest();
  if (!prev) throw new Error(`no existing manifest at ${join(OUT, "manifest.json")} — run the online dump first`);
  writeManifestAndReadme(rebuildFromDisk(prev));
} else {
  await online();
}
