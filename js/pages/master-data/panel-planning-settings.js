import { api } from "../../api.js";
import { html, toast } from "../../lib/dom.js";
import { formatNumber } from "../../lib/format.js";
import { icon } from "../../lib/icons.js";
import { emit } from "../../tour/events.js";
import { lockedBusy } from "./md-ui.js";

const lengthsSummary = lengths => lengths.length ? lengths.join(", ") : "All lengths are custom";
const planningSummary = ({ fallback, shiftVolumeLimitM3 }) =>
  `${formatNumber(fallback)} kg/m³ fallback · ${formatNumber(shiftVolumeLimitM3)} m³/shift`;

export function renderStandardLengths(target, { standardLengths }, manage) {
  target.innerHTML = html`<details class="group rounded-lg border bg-card px-4 py-2 text-sm">
    <summary class="flex cursor-pointer items-center justify-between gap-3 font-semibold" data-tour="standard-lengths">
      <span>Standard lengths (mm) <span class="ml-2 break-words text-xs font-normal text-muted-foreground" data-length-summary>${lengthsSummary(standardLengths)}</span></span>
      ${icon("chevronDown", "class='size-4 shrink-0 text-muted-foreground group-open:rotate-180'")}
    </summary>
    <form class="mt-3 flex flex-col gap-4">
      <label class="field"><span class="label">Lengths (mm)</span>
        <input class="input h-9 w-full" name="lengths" data-tour="standard-length-values"
          value="${standardLengths.join(", ")}" placeholder="e.g. 3000, 3300, 5200, 6000"
          ${manage ? "" : "readonly"}>
        <span class="text-xs text-muted-foreground">List whole millimetres separated by commas. Listed lengths use the Standard Prefix. All other lengths use the Custom Prefix.</span>
      </label>
      ${manage ? html`<div class="flex justify-end"><button class="btn" type="submit" data-tour="standard-length-save">Save standard lengths</button></div>` : ""}
    </form>
  </details>`;
  const details = target.querySelector("details");
  details.ontoggle = () => { if (details.open) emit("standard-lengths:opened"); };
  if (!manage) return;
  const form = details.querySelector("form");
  form.onsubmit = event => {
    event.preventDefault();
    const input = form.elements.lengths;
    return lockedBusy(form, async () => {
      try {
        const standardLengths = input.value.split(",").map(value => value.trim()).filter(Boolean)
          .map(value => /^\d+$/.test(value) ? Number(value) : NaN);
        const saved = await api.settings.updateItemLengths({ standardLengths });
        input.value = saved.standardLengths.join(", ");
        details.querySelector("[data-length-summary]").textContent = lengthsSummary(saved.standardLengths);
        toast("success", "Standard lengths saved");
        emit("standard-lengths:saved");
      } catch (error) { toast("error", "Unable to save standard lengths", error.message); }
    });
  };
}

export function renderPanelPlanningSettings(target, settings, manage) {
  target.innerHTML = html`<details class="group rounded-lg border bg-card px-4 py-2 text-sm">
    <summary class="flex cursor-pointer items-center justify-between gap-3 font-semibold" data-tour="density-defaults">
      <span>Planning defaults <span class="ml-2 text-xs font-normal text-muted-foreground" data-planning-summary>${planningSummary(settings)}</span></span>
      ${icon("chevronDown", "class='size-4 shrink-0 text-muted-foreground group-open:rotate-180'")}
    </summary>
    <form class="mt-3 flex flex-col gap-4">
      <label class="field"><span class="label">Fallback density (kg/m³)</span>
        <input class="input h-9 w-full" name="fallback" data-tour="density-fallback" type="number" min="0" step="any"
          value="${settings.fallback}" required placeholder="e.g. 1000"
          ${manage ? "" : "readonly"}>
        <span class="text-xs text-muted-foreground">Estimate volume for a type without its own density.</span>
      </label>
      <label class="field"><span class="label">Concrete volume limit per shift (m³)</span>
        <input class="input h-9 w-full" name="shiftVolumeLimitM3" data-tour="concrete-shift-limit" type="number" min="0" step="any"
          value="${settings.shiftVolumeLimitM3}" required placeholder="e.g. 80"
          ${manage ? "" : "readonly"}>
        <span class="text-xs text-muted-foreground">Cutting List uses this to flag overtime.</span>
      </label>
      ${manage ? html`<div class="flex justify-end"><button class="btn" type="submit" data-tour="density-save">Save planning defaults</button></div>` : ""}
    </form>
  </details>`;
  const details = target.querySelector("details");
  details.ontoggle = () => { if (details.open) emit("density:defaults-opened"); };
  if (!manage) return;
  const form = details.querySelector("form");
  form.onsubmit = event => {
    event.preventDefault();
    const { fallback, shiftVolumeLimitM3 } = form.elements;
    return lockedBusy(form, async () => {
      try {
        const saved = await api.settings.updateConcreteDensity({ fallback: fallback.valueAsNumber, shiftVolumeLimitM3: shiftVolumeLimitM3.valueAsNumber });
        details.querySelector("[data-planning-summary]").textContent = planningSummary(saved);
        toast("success", "Planning defaults saved");
        emit("density:saved");
      } catch (error) { toast("error", "Unable to save planning defaults", error.message); }
    });
  };
}
