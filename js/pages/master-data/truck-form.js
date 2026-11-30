// Mirrors fe-feat-166/app/routes/_dashboard.master-data.truck.add/{route,truck-form}.tsx
// One form serves add (editable), edit (prefilled) and detail (disabled).
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { uploadField, initUploads } from "../../components/upload.js";
import { SOURCE_FORM_LABEL, sourceControlClass } from "./md-ui.js";

const SIZES = ["STANDARD", "MEDIUM", "LARGE"];
const STATUSES = ["ACTIVE", "INACTIVE"];
const cap = (s) => (s ? s[0] + s.slice(1).toLowerCase() : "");

const field = ({ label, name, input, hint = "" }) => html`
  <div class="field relative min-w-0 gap-0">
    <label class="${SOURCE_FORM_LABEL}" for="${name}">${label}</label>
    ${input}
    ${hint ? html`<p class="text-xs text-muted-foreground">${hint}</p>` : ""}
  </div>`;

export function renderTruckForm({ initial = null, disabled = false, image = null } = {}) {
  const v = (k) => (initial ? initial[k] : "");
  return html`
    <form class="flex flex-col gap-9" novalidate autocomplete="off">
      <div class="grid gap-x-9 gap-y-9 md:grid-cols-2">
        ${field({
          label: "Size",
          name: "size",
          input: html`<select id="size" name="size" class="select ${sourceControlClass()}" ${disabled ? "disabled" : ""} required data-required="Please enter truck size">
            <option value="">Select Size</option>
            ${SIZES.map((s) => html`<option value="${s}" ${v("size") === s ? "selected" : ""}>${cap(s)}</option>`)}
          </select>`,
        })}
        ${field({
          label: "Maximum Load (Ton)",
          name: "maximumLoad",
          input: html`<input id="maximumLoad" name="maximumLoad" type="number" min="0" max="999" step="any" class="input ${sourceControlClass()}"
            placeholder="Enter Maximum Load" required data-required="Please enter maximum load"
            data-invalid="Maximum load must be a positive number" value="${v("maxLoadTon")}" ${disabled ? "disabled" : ""}>`,
        })}
        ${field({
          label: "Below Tolerance (Ton)",
          name: "belowToleranceTon",
          input: html`<input id="belowToleranceTon" name="belowToleranceTon" type="number" min="0" max="999" step="any" class="input ${sourceControlClass()}"
            placeholder="Enter Below Tolerance" required data-required="Please enter below tolerance"
            data-invalid="Below tolerance must be a positive number" value="${v("belowToleranceTon")}" ${disabled ? "disabled" : ""}>`,
        })}
        ${field({
          label: "Above Tolerance (Ton)",
          name: "aboveToleranceTon",
          input: html`<input id="aboveToleranceTon" name="aboveToleranceTon" type="number" min="0" max="999" step="any" class="input ${sourceControlClass()}"
            placeholder="Enter Above Tolerance" required data-required="Please enter above tolerance"
            data-invalid="Above tolerance must be a positive number" value="${v("aboveToleranceTon")}" ${disabled ? "disabled" : ""}>`,
        })}
        ${field({
          label: "Status",
          name: "status",
          input: html`<select id="status" name="status" class="select ${sourceControlClass()}" ${disabled ? "disabled" : ""} required data-required="Please select status">
            <option value="">Select Status</option>
            ${STATUSES.map((s) => html`<option value="${s}" ${v("status") === s ? "selected" : ""}>${cap(s)}</option>`)}
          </select>`,
        })}
        <div class="min-w-0">
          ${uploadField({
            name: "imageUpload",
            label: "Image",
            placeholder: "Upload Image",
            accept: "image/png,image/jpeg",
            existing: image,
            required: !disabled && !initial?.ImageUpload,
            hint: disabled ? "" : "PNG or JPG, max 5 MB",
          })}
        </div>
      </div>
      <div class="flex justify-end">
        <button type="submit" class="btn w-[138px]" ${disabled ? "disabled" : ""}>Save</button>
      </div>
    </form>`;
}

// Wires validation + submit. onSubmit(payload) is called with the mapped payload.
export function wireTruckForm(root, { onSubmit, disabled = false, initial = null } = {}) {
  const form = root.querySelector("form");
  const uploads = initUploads(form);
  if (disabled) form.querySelectorAll("input,select,textarea,button").forEach(control => control.disabled = true);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (disabled) return;
    if (!validate(form)) return;
    const data = values(form); // read before busy(): disabled inputs drop out of FormData
    await busy(form, async () => {
      try {
        let ImageUpload = initial?.ImageUpload ?? null;
        if (uploads.imageUpload) ImageUpload = await api.trucks.upload(uploads.imageUpload);
        await onSubmit({
          size: data.size,
          maxLoadTon: Number(data.maximumLoad),
          belowToleranceTon: Number(data.belowToleranceTon),
          aboveToleranceTon: Number(data.aboveToleranceTon),
          status: data.status,
          ImageUpload,
        });
      } catch (err) {
        toast("error", initial ? "Unable to Update Truck" : "Unable to Create Truck", mapError(err.message));
      }
    });
  });
}

export const mapError = (message = "") =>
  message.startsWith("truck_size_maxload_unique")
    ? "This truck configuration already exists. Please choose a different size or maximum load."
    : message || "Something went wrong, please try again.";

const shell = ({ title, crumb, body, description = "" }) => html`
  ${pageTitle({ title, description, backUrl: "/master-data/truck", backLabel: "Back to Truck" })}
  <div class="flex flex-col gap-4 px-4 py-5 lg:px-12">
    ${breadcrumb([{ label: "Master Data", href: "/master-data/truck" }, { label: "Truck", href: "/master-data/truck" }, { label: crumb }])}
    <div class="card"><section>${body}</section></div>
  </div>`;

export default async function TruckAddPage(el) {
  document.title = "Add New Truck | JOE Green";
  el.innerHTML = shell({
    title: "Add New Truck",
    crumb: "Add New Truck",
    body: renderTruckForm(),
  });
  wireTruckForm(el, {
    onSubmit: async (payload) => {
      await api.trucks.create(payload);
      toast("success", "Truck Created Successfully", "The new truck has been added to the system.");
      const { navigate } = await import("../../router.js");
      navigate("/master-data/truck");
    },
  });
}

export const truckDetailShell = shell;
