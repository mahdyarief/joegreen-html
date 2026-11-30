// Click an image to open it full size in a Basecoat dialog (react-medium-image-zoom replacement).
// imageZoom({ src, alt, className }) -> markup ; initImageZooms(root) wires every [data-zoom].
import { html } from "../lib/dom.js";
import { openModal } from "./modal.js";
const mounted = new WeakMap();

export const imageZoom = ({ src, alt = "", className = "size-12 rounded-md border bg-muted object-contain" }) =>
  src
    ? html`<button type="button" class="shrink-0 cursor-zoom-in" data-zoom="${src}" data-zoom-alt="${alt}" aria-label="Open image">
        <img src="${src}" alt="${alt}" class="${className}">
      </button>`
    : html`<span class="flex size-12 items-center justify-center rounded-md border bg-muted text-[8px] text-muted-foreground">No Image</span>`;

export function initImageZooms(root) {
  if (mounted.has(root)) return mounted.get(root);
  let modal;
  const closePreview = () => { modal?.close(); modal = null; };
  const listener = (e) => {
    const b = e.target.closest("[data-zoom]");
    if (!b || b.disabled) return;
    closePreview();
    modal = openModal({
      title: "Image Preview",
      body: html`<img src="${b.dataset.zoom}" alt="${b.dataset.zoomAlt ?? ""}" class="max-h-[70vh] w-full object-contain">`,
      footer: "",
      onClose: () => { removeEventListener("hashchange", closePreview); modal = null; },
    });
    addEventListener("hashchange", closePreview, { once: true });
  };
  root.addEventListener("click", listener);
  const cleanup = () => { root.removeEventListener("click", listener); closePreview(); mounted.delete(root); };
  mounted.set(root, cleanup);
  return cleanup;
}
