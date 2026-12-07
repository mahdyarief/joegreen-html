// Inline validation on top of native constraints (required, type=email, ...).
// Message comes from the input's data-required / data-invalid attributes.
export function validate(form) {
  let ok = true;
  for (const el of form.querySelectorAll("input, select, textarea")) {
    const field = el.closest(".field");
    if (!field) continue;
    const v = el.validity;
    const valid = el.willValidate === false || v.valid;
    const msg = valid ? "" : v.valueMissing ? el.dataset.required : el.dataset.invalid || el.validationMessage;
    field.toggleAttribute("data-invalid", !valid);
    el.setAttribute("aria-invalid", String(!valid));
    let alert = field.querySelector("[role=alert]");
    if (!alert) field.append((alert = document.createElement("p")));
    alert.setAttribute("role", "alert");
    alert.textContent = msg ?? "";
    alert.hidden = valid;
    ok &&= valid;
  }
  return ok;
}

export const values = (form) => Object.fromEntries(new FormData(form));

// Disable every control while an async action runs. Call values(form) BEFORE this.
export async function busy(form, fn) {
  const fs = form.querySelectorAll("input, button, select, textarea");
  fs.forEach((e) => (e.disabled = true));
  try { return await fn(); } finally { fs.forEach((e) => (e.disabled = false)); }
}
