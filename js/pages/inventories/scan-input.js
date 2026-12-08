import { html } from "../../lib/dom.js";
export function scanInput(el, { onScan, placeholder = "Scan or enter bundle code", button = "Scan", onCameraError } = {}) {
  el.innerHTML = html`<div class="flex flex-col gap-2"><div class="flex gap-2"><input class="input flex-1 min-w-0" data-tour="scan-code" aria-label="${placeholder}" placeholder="${placeholder}"><button type="button" class="btn" data-tour="scan-submit">${button}</button></div><p role="status" aria-live="polite" class="text-sm text-destructive"></p><p class="text-xs text-muted-foreground">Enter a bundle code manually or use a keyboard scanner.</p></div>`;
  const input = el.querySelector("input"), scan = el.querySelector("button"), status = el.querySelector('[role="status"]'); let pending = false, buffer = "", idle;
  const submit = async value => { if (pending) return; pending = true; scan.disabled = true; try { await onScan(value); if (input.value === value) input.value = ""; status.textContent = ""; } catch (err) { status.textContent = err.message || "Failed to scan bundle"; } finally { pending = false; scan.disabled = false; input.focus(); } };
  scan.onclick = () => submit(input.value);
  input.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); submit(input.value); } };
  const wedge = e => { if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return; clearTimeout(idle); if (e.key === "Enter" && buffer) { const value = buffer; buffer = ""; submit(value); } else if (e.key.length === 1) buffer += e.key; idle = setTimeout(() => buffer = "", 300); };
  window.addEventListener("keydown", wedge);
  return { input, error(message) { status.textContent = message; }, destroy() { clearTimeout(idle); window.removeEventListener("keydown", wedge); } };
}
