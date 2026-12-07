import { api } from "../../api.js";
import { panelWeightDimensions } from "../../api/panel-weights.js";
import { html } from "../../lib/dom.js";
import { formatNumber } from "../../lib/format.js";

export function panelWeightControl(product, editable) {
  if (!editable) {
    const source = product.source === "BC" ? "Business Central" : product.panelWeightProfileId ? "Product Settings → Panel Weight" : "";
    return source ? html`<p class="mt-2 text-xs text-muted-foreground">Weight from ${source}</p>` : "";
  }
  return html`<input type="hidden" name="panelWeightProfileId" value="${product.panelWeightProfileId ?? ""}">
    <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <p class="text-xs text-muted-foreground" data-weight-reference aria-live="polite"></p>
      <button type="button" class="text-sm font-medium text-primary underline" data-weight-source hidden></button>
    </div>`;
}

export function bindPanelWeight(form, { add }) {
  const { dryWeightPerM2: weight, panelWeightProfileId: profileId } = form.elements;
  if (!profileId) return;
  const button = form.querySelector("[data-weight-source]");
  const notice = form.querySelector("[data-weight-reference]");
  const dimensions = panelWeightDimensions.map(({ name }) => form.elements[name]);
  const profileFields = [form.elements.category, form.elements.panelType, form.elements.wireType, ...dimensions];
  let reference, version = 0, autoPick = add, manual = profileId.value ? "" : weight.value;

  function apply(profile) {
    profileId.value = profile?.id ?? "";
    weight.readOnly = Boolean(profile);
    weight.value = profile?.dryWeightPerM2 ?? manual;
  }
  function render() {
    const linked = Boolean(profileId.value);
    button.hidden = !reference && !linked;
    button.textContent = linked ? "Enter weight manually" : "Use configured weight";
    const value = reference && `${formatNumber(reference.dryWeightPerM2)} kg/m²`;
    notice.textContent = linked ? "Weight from Product Settings → Panel Weight"
      : value ? `Configured weight available (${value}).` : "Enter the dry weight for this product.";
  }
  async function refresh() {
    const current = ++version;
    reference = null;
    render();
    if (profileFields.some(input => input.value === "")) {
      if (profileId.value) apply(null);
      render();
      return;
    }
    const [category, panelType, wireType] = profileFields.map(input => input.value);
    const geometry = Object.fromEntries(dimensions.map(input => [input.name, Number(input.value)]));
    const match = await api.products.panelWeight({ category, panelType, wireType, ...geometry });
    if (!form.isConnected || current !== version) return;
    reference = match;
    if (profileId.value || autoPick) apply(match);
    render();
  }
  weight.addEventListener("input", () => { manual = weight.value; autoPick = false; });
  button.onclick = () => { autoPick = false; apply(profileId.value ? null : reference); render(); };
  for (const input of profileFields) input.addEventListener("change", refresh);
  weight.readOnly = Boolean(profileId.value);
  void refresh();
}
