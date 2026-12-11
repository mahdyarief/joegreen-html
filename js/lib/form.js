// Inline validation on top of native constraints (required, type=email, ...).
// Message comes from the input's data-required / data-invalid attributes.
function validationControl(input) {
  return input.hasAttribute("data-value")
    ? input.closest("[data-search-select]")?.querySelector("[role=combobox]") ?? input
    : input;
}

function validateField(input) {
  const field = input.closest(".field");
  if (!field) return true;
  const validity = input.validity;
  const valid = input.willValidate === false || validity.valid;
  const message = validity.valueMissing ? input.dataset.required : input.dataset.invalid;
  field.toggleAttribute("data-invalid", !valid);
  validationControl(input).setAttribute("aria-invalid", String(!valid));
  let alert = field.querySelector("[role=alert]");
  if (!alert) field.append((alert = document.createElement("p")));
  alert.setAttribute("role", "alert");
  alert.textContent = valid ? "" : message || input.validationMessage;
  alert.hidden = valid;
  return valid;
}

export function validate(form) {
  let valid = true;
  for (const input of form.querySelectorAll("input, select, textarea")) {
    if (!validateField(input)) valid = false;
  }
  return valid;
}

export function refreshFieldError(input) {
  if (validationControl(input).getAttribute("aria-invalid") === "true") validateField(input);
}

export function focusInvalid(form, fallback) {
  const field = form.querySelector('[aria-invalid="true"]') ?? fallback;
  field?.focus({ preventScroll: true });
  field?.scrollIntoView({ block: "center", inline: "nearest" });
}

export const values = (form) => Object.fromEntries(new FormData(form));

// Disable every control while an async action runs. Call values(form) BEFORE this.
export async function busy(form, fn) {
  const fs = form.querySelectorAll("input, button, select, textarea");
  fs.forEach((e) => (e.disabled = true));
  try { return await fn(); } finally { fs.forEach((e) => (e.disabled = false)); }
}
