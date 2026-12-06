// Full-area spinner while a page (or the app) loads. Same markup as the static boot screen in index.html.
import { html } from "../lib/dom.js";

export const pageLoading = () => html`<div class="page-loading" role="status" aria-live="polite"><span class="page-spinner" aria-hidden="true"></span>Loading…</div>`;
