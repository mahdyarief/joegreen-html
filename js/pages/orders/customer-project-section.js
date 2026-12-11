import { html } from "../../lib/dom.js";
import { focusInvalid, refreshFieldError, validate } from "../../lib/form.js";
import { api } from "../../api.js";
import { mountSearchSelect } from "../../components/async-search-select.js";
export const formatCodeName = ({ code, name }) => [code, name].filter(Boolean).join(" - ");
export const ensureSelectedOption = (rows, selected) => !selected || rows.some(r => String(r.id) === String(selected.id)) ? rows : [selected, ...rows];
export async function mountCustomerProjectSection(el, onChanged) {
  let customerId = "", projectId = "", disposed = false, request = 0;
  el.innerHTML = html`<div class="card"><header><h2>Customer</h2></header><section><form novalidate class="grid grid-cols-1 md:grid-cols-2 gap-6"><div class="field"><label for="order-customer">Customer</label><div id="customer-select"></div></div><div class="field"><label for="order-project">Project</label><div id="project-select"></div><div id="project-error" class="text-sm text-destructive"></div></div></form></section></div>`;
  const project = mountSearchSelect(el.querySelector("#project-select"), {
    id: "order-project", name: "ProjectId", label: "Project", placeholder: "Select Customer First", requiredMessage: "Please select project", disabled: true,
    getText: formatCodeName, load: ({ search }) => api.projects.dropdown({ customerId, search, bsoStatus: "IN_PROGRESS" }),
    emptyText: "No projects found", loadingText: "Loading projects...", onChange: row => {
      projectId = row ? String(row.id) : "";
      refreshFieldError(project.valueInput);
      loadProject();
    },
  });
  const customer = mountSearchSelect(el.querySelector("#customer-select"), {
    id: "order-customer", name: "CustomerId", label: "Customer", placeholder: "Select Customer", required: true, requiredMessage: "Please select customer",
    getText: row => formatCodeName({ code: row.registrationNumber, name: row.company ?? row.name }), load: ({ search }) => api.customers.dropdown({ search }),
    emptyText: "No customers found", loadingText: "Loading customers...", onChange: async row => {
      customerId = row ? String(row.id) : ""; projectId = ""; project.select(null); project.setDisabled(!customerId); project.setRequired(Boolean(customerId));
      refreshFieldError(customer.valueInput);
      refreshFieldError(project.valueInput);
      // Placeholder follows the source's disabled and enabled states.
      project.setPlaceholder(customerId ? "Select Project" : "Select Customer First");
      loadProject(); if (customerId) await project.reload();
    },
  });
  async function loadProject() {
    const current = ++request, selectedId = projectId, target = el.querySelector("#project-error"); target.innerHTML = "";
    onChanged({ customerId, projectId, loading: Boolean(projectId), project: null });
    if (!projectId) return;
    try { const detail = await api.projects.get(projectId); if (disposed || request !== current || selectedId !== projectId) return; onChanged({ customerId, projectId, loading: false, project: detail }); }
    catch (err) { if (disposed || request !== current) return; target.innerHTML = html`<p>Failed to load project detail. Please retry or select another project.</p><button class="btn" data-variant="link" type="button" id="retry-project">Retry</button>`; target.querySelector("button").onclick = loadProject; onChanged({ customerId, projectId, loading: false, error: err, project: null }); }
  }
  await customer.ready;
  return {
    validate() {
      const form = el.querySelector("form");
      const valid = validate(form);
      if (!valid) focusInvalid(form);
      return valid;
    },
    destroy() { disposed = true; ++request; customer.destroy(); project.destroy(); },
  };
}
