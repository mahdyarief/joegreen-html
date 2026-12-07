import { html, raw } from "./dom.js";
import { bundleQrMatrix } from "./bundle-qr.js";

export function bundleQrSvg(code) {
  const matrix = bundleQrMatrix(code);
  const size = matrix.length + 8;
  const path = matrix.flatMap((row, y) => row.map((dark, x) => dark ? `M${x + 4} ${y + 4}h1v1h-1z` : "")).join("");
  return raw(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Bundle QR code" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="white"/><path fill="black" d="${path}"/></svg>`);
}

export function bundleQrImageUrl(code) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(bundleQrSvg(code)))}`;
}

export function bundleQrSheet(planCode, bundles) {
  const lanes = new Map();
  for (const bundle of bundles) {
    if (!lanes.has(bundle.laneCode)) lanes.set(bundle.laneCode, []);
    lanes.get(bundle.laneCode).push(bundle);
  }
  return String(html`<!doctype html><html lang="en"><meta charset="utf-8"><title>${planCode} · Bundle QR Codes</title>
    <style>
      @page { margin: 12mm; }
      body { font: 14px system-ui, sans-serif; color: #000; }
      h2 { break-after: avoid; }
      article { display: inline-block; width: 44mm; margin: 0 2mm 3mm 0; border: 1px solid #aaa; padding: 2mm; text-align: center; vertical-align: top; break-inside: avoid; overflow-wrap: anywhere; }
      svg { display: block; width: 32mm; margin: auto; }
    </style>
    <h1>${planCode} · Bundle QR Codes</h1>
    ${[...lanes].map(([name, rows]) => html`<h2>${name}</h2><div>${rows.map(row => html`<article>${bundleQrSvg(row.bundleCode)}<strong>${row.bundleCode}</strong><div>${row.itemCode ?? ""} · ${row.piecesCount} PCS</div>${row.customer ? html`<div>${row.customer}</div>` : ""}</article>`)}</div>`)}
    </html>`);
}

export function downloadBundleQrSheet(filename, content) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/html;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function printBundleQrSheet(content) {
  const frame = document.createElement("iframe");
  frame.title = "Bundle QR print sheet";
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  try {
    await new Promise((resolve, reject) => {
      frame.onload = resolve;
      frame.onerror = () => reject(new Error("Unable to open the QR print sheet."));
      frame.srcdoc = content;
      document.body.append(frame);
    });
    frame.contentWindow.print();
    return () => frame.remove();
  } catch (error) {
    frame.remove();
    throw error;
  }
}
