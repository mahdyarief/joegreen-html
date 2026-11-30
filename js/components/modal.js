// Modal built on Basecoat's <dialog class="dialog">. Returns handles so a page can update/close it.
// openModal({ title, description, body, footer, size, dismissible }) ->
//   { el, dialog, body, footer, close(result?) } ; close() resolves the optional openModal promise.
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
let modalSequence = 0;
const modalWidths = {
  sm: "w-[min(30rem,calc(100vw-2rem))]!",
  md: "w-[min(45rem,calc(100vw-2rem))]!",
  lg: "w-[min(65rem,calc(100vw-2rem))]!",
  xl: "w-[min(90rem,calc(100vw-2rem))]!",
};

export function openModal({
  title,
  description = "",
  body = "",
  footer = "",
  size = "md", // sm | md | lg | xl
  dismissible = true,
  onClose,
} = {}) {
  const d = document.createElement("dialog");
  const titleId = `modal-title-${++modalSequence}`;
  d.className = `dialog max-w-none! max-h-[calc(100dvh-2rem)]! overflow-y-auto! ${modalWidths[size] ?? modalWidths.md}`;
  if (size !== "md") d.dataset.size = size;
  d.setAttribute("aria-labelledby", titleId);
  d.innerHTML = html`
    <div class="w-full! max-w-none! min-w-0 flex! max-h-[calc(100dvh-2rem)]! flex-col overflow-hidden rounded-2xl p-0">
      <header class="relative shrink-0 bg-primary px-9 py-4 pr-16 text-primary-foreground">
        <h2 id="${titleId}" class="text-base font-semibold tracking-[0.05em]">${title}</h2>
        ${description ? html`<p>${description}</p>` : ""}
        <button type="button" class="absolute right-6 top-3.5 cursor-pointer [&_svg]:size-6" data-modal-close aria-label="Close dialog">${icon("circleX")}</button>
      </header>
      <section class="min-h-0 min-w-0 overflow-auto overscroll-contain bg-background p-4 sm:p-6">${body}</section>
      <footer class="m-0 flex shrink-0 flex-wrap items-center justify-end gap-3 border-t bg-muted/50 px-4 py-3 sm:px-5 sm:py-6">${footer}</footer>
    </div>`;

  const bodyEl = d.querySelector("section");
  const footerEl = d.querySelector("footer");
  if (!footer) footerEl.remove();

  let resolveClosed;
  const closed = new Promise((r) => (resolveClosed = r));
  let finished = false, requestedClose = false, requestedResult;
  const finish = (result) => {
    if (finished) return;
    finished = true;
    d.remove();
    resolveClosed(result);
    onClose?.(result);
  };
  const close = (result) => {
    if (finished) return;
    requestedClose = true;
    requestedResult = result;
    if (d.open) d.close();
    finish(result);
  };

  document.body.append(d);
  d.showModal();

  d.addEventListener("click", (e) => {
    if (e.target.closest?.("[data-modal-close]")) {
      if (dismissible) return close();
      // Managed forms own cancellation (unsaved changes, pending requests).
      // Route the header control through their existing Cancel/Close action.
      const cancel = [...d.querySelectorAll("button")].find(button => ["Cancel", "Close"].includes(button.textContent.trim()));
      if (cancel) { if (!cancel.disabled) cancel.click(); }
      else d.dispatchEvent(new Event("cancel", { cancelable: true }));
      return;
    }
    if (!dismissible) return;
    // Backdrop click: the dialog box itself is the only child wrapper.
    if (e.target === d) close();
  });
  d.addEventListener("cancel", (e) => {
    if (!dismissible) e.preventDefault();
  });
  d.addEventListener("close", () => finish(requestedClose ? requestedResult : d.returnValue || undefined));

  return { el: d, dialog: d, body: bodyEl, footer: footerEl, close, closed };
}
