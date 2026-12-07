import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

export function selectTrigger({ id, label, controls, className = "", placeholder = "", disabled = false }) {
  return html`<button ${id ? html`id="${id}"` : ""} type="button" class="w-full! min-w-0 ${className}"
    role="combobox" aria-label="${label}" aria-haspopup="listbox" aria-expanded="false" aria-controls="${controls}" ${disabled ? "disabled" : ""}>
    <span data-selection class="min-w-0 flex-1 truncate">${placeholder}</span>${icon("chevronDown", 'class="size-4 shrink-0"')}
  </button>`;
}
