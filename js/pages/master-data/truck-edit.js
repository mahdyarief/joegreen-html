// Mirrors _dashboard.master-data.truck.$id.edit._index/route.tsx
import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { renderTruckForm, wireTruckForm } from "./truck-form.js";
import { truckImage } from "./truck-detail.js";

const cap = (s) => (s ? s[0] + s.slice(1).toLowerCase() : "");

export default async function TruckEditPage(el, { params, navigate }) {
  document.title = "Edit Truck | JOE Green";
  el.innerHTML = html`
    ${pageTitle({ title: "Edit Truck", backUrl: "/master-data/truck", backLabel: "Back to Truck" })}
    <div class="p-4 lg:px-12"><div class="skeleton h-72 w-full"></div></div>`;

  try {
    const t = await api.trucks.get(params.id);
    const title = `${cap(t.size)} (${t.maxLoadTon} tons)`;
    document.title = `${title} | JOE Green`;
    el.innerHTML = html`
      ${pageTitle({ title, backUrl: "/master-data/truck", backLabel: "Back to Truck" })}
      <div class="flex flex-col gap-4 px-4 py-5 lg:px-12">
        ${breadcrumb([{ label: "Master Data", href: "/master-data/truck" }, { label: "Truck", href: "/master-data/truck" }, { label: "Edit Truck" }])}
        <div class="card"><section>${renderTruckForm({ initial: t, image: truckImage(t) })}</section></div>
      </div>`;

    wireTruckForm(el, {
      initial: t,
      onSubmit: async (payload) => {
        await api.trucks.update(t.id, payload);
        toast("success", "Truck Updated Successfully", "The truck information has been updated.");
        navigate("/master-data/truck");
      },
    });
  } catch (err) {
    el.innerHTML = html`
      ${pageTitle({ title: "Edit Truck", backUrl: "/master-data/truck", backLabel: "Back to Truck" })}
      <div class="p-10"><div class="empty"><p>Truck not found.</p></div></div>`;
    toast("error", "Unable to Load Truck", err.message);
  }
}
