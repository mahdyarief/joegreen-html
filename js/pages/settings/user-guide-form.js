import { html, toast } from "../../lib/dom.js";
import { validate, values } from "../../lib/form.js";
import { api } from "../../api.js";
import { openModal } from "../../components/modal.js";
import { ask } from "./settings-ui.js";

const configs = { pdf: { label: "PDF", displayName: "PDF manual", extension: "pdf", mime: "application/pdf", limit: 20, key: "PdfUpload" }, video: { label: "MP4", displayName: "training video", extension: "mp4", mime: "video/mp4", limit: 200, key: "VideoUpload" } };
const roleHelp = n => n ? `${n} ${n === 1 ? "role" : "roles"} selected. Users with User Guide create, edit, or delete access can also see this guide.` : "Only users with User Guide create, edit, or delete access can see this guide.";
export function buildGuidePayload({ title, description, roleIds, slots }, guide) {
  const result = { title: title.trim(), description: description.trim() };
  for (const [kind, config] of Object.entries(configs)) {
    const slot = slots[kind];
    if (slot.pending && !slot.removed) result[`${config.key}Id`] = slot.pending.id;
    else if (slot.removed && guide?.[config.key]) result[`${config.key}Id`] = null;
  }
  const initial = (guide?.VisibleToRoles ?? []).map(r => r.id).sort();
  if (!guide || [...roleIds].sort().join(",") !== initial.join(",")) result.VisibleToRoleIds = [...roleIds];
  return result;
}
export function openGuideForm(guide, onSaved) {
  const slots = Object.fromEntries(Object.entries(configs).map(([kind, c]) => [kind, { existing: guide?.[c.key] ?? null, pending: null, removed: false, uploading: false, progress: 0, controller: null }]));
  const selected = new Set((guide?.VisibleToRoles ?? []).map(r => r.id));
  let roles = [...(guide?.VisibleToRoles ?? [])], saving = false, changed = false, asking = false, disposed = false;
  const modal = openModal({ title: guide ? "Edit Guide" : "Upload Guide", size: "xl", dismissible: false,
    body: html`<form class="flex flex-col gap-5" novalidate><div class="field relative"><label class="absolute left-[18px] top-3 z-1 text-lg font-bold" for="guide-title">Guide Title</label><input class="h-[79px] px-[18px] pt-[43px] pb-3 text-base" id="guide-title" name="title" maxlength="150" placeholder="Enter Guide Title" required data-required="Title is required" value="${guide?.title ?? ""}"></div><div class="field relative"><label class="absolute left-[18px] top-3 z-1 text-lg font-bold" for="guide-description">Short Description</label><textarea class="min-h-[153px] px-[18px] pt-[43px] pb-3 text-base" id="guide-description" name="description" rows="4" maxlength="500" required data-required="Description is required" placeholder="Enter Guide Description">${guide?.description ?? ""}</textarea></div><div class="field relative"><label class="absolute left-[18px] top-3 z-1 text-lg font-bold" for="guide-roles-trigger">Visible to roles</label><div class="popover min-w-0"><button type="button" role="combobox" id="guide-roles-trigger" class="btn h-auto min-h-[79px] w-full justify-start px-[18px] pt-[43px] pb-3 text-left" data-variant="outline" aria-label="Visible to roles" aria-haspopup="listbox" aria-controls="guide-role-popover" aria-expanded="false"><span id="role-chips" class="flex flex-wrap gap-1 min-w-0"><span class="text-muted-foreground">Add roles that can view this guide</span></span></button><div id="guide-role-popover" data-popover aria-hidden="true" class="w-full min-w-52 p-2"><div class="field"><input id="role-search" class="input mb-2" type="search" placeholder="Search roles" aria-label="Search roles" autocomplete="off"></div><div id="roles" role="listbox" aria-multiselectable="true" class="max-h-36 overflow-y-auto p-2 text-sm">Loading roles...</div></div></div><p id="role-help" class="text-xs text-muted-foreground">${roleHelp(selected.size)}</p></div><h3 class="font-semibold">Files (PDF and video)</h3><div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${Object.keys(configs).map(kind => html`<div id="slot-${kind}" class="min-w-0"></div>`)}</div></form>`,
    footer: html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-save>${guide ? "Save Changes" : "Create Guide"}</button>` });
  const form = modal.body.querySelector("form"), save = modal.footer.querySelector("[data-save]");
  const kept = kind => !slots[kind].removed && Boolean(slots[kind].pending || slots[kind].existing);
  const updateSave = () => { save.disabled = saving || Object.values(slots).some(s => s.uploading) || !Object.keys(slots).some(kept); };
  const cleanup = () => { disposed = true; Object.values(slots).forEach(s => s.controller?.abort()); };
  modal.closed.then(cleanup);
  function renderRoles(search = "") {
    if (disposed) return;
    const matched = roles.filter(r => `${r.name} ${r.roleType}`.toLowerCase().includes(search.toLowerCase()));
    modal.body.querySelector("#roles").innerHTML = matched.length ? html`${matched.map(r => html`<label class="flex items-center gap-2 py-1"><input type="checkbox" data-role="${r.id}" ${selected.has(r.id) ? "checked" : ""} ${saving ? "disabled" : ""}>${r.name} (${r.roleType})</label>`)}` : html`<p>No eligible roles found</p>`;
    modal.body.querySelector("#role-help").textContent = roleHelp(selected.size);
    modal.body.querySelector("#role-chips").innerHTML = selected.size ? html`${roles.filter(r => selected.has(r.id)).map(r => html`<span class="badge border-primary/20 bg-primary/5 text-primary" data-variant="outline">${r.name}</span>`)}` : html`<span class="text-muted-foreground">Add roles that can view this guide</span>`;
  }
  api.settings.userGuideRoles().then(result => { roles = [...new Map([...roles, ...result].map(r => [r.id, r])).values()]; renderRoles(); }).catch(() => { if (!disposed) modal.body.querySelector("#roles").textContent = "Unable to load roles"; });
  modal.body.querySelector("#role-search").oninput = e => renderRoles(e.target.value);
  modal.body.querySelector("#roles").onchange = e => { const id = e.target.dataset.role; if (!id) return; if (e.target.checked) selected.add(id); else selected.delete(id); changed = true; renderRoles(modal.body.querySelector("#role-search").value); };
  function renderSlot(kind) {
    if (disposed) return;
    const s = slots[kind], c = configs[kind], file = s.pending || s.existing;
    const target = modal.body.querySelector(`#slot-${kind}`);
    target.innerHTML = html`<div class="rounded-lg border p-4 flex flex-col gap-3 ${s.pending && !s.removed ? "border-primary bg-primary/5" : !file ? "border-dashed" : ""}"><strong>${c.label}</strong><p class="break-all text-sm ${s.removed ? "line-through" : ""}">${s.uploadingName || file?.originalName || `Upload ${c.displayName}`}</p><p class="text-xs ${s.removed ? "text-destructive" : "text-muted-foreground"}">${s.uploading ? `Uploading ${c.label}...` : s.removed ? `${c.label} will be deleted when you save.` : s.pending ? `${c.label} · Ready to save` : file ? `${c.label} · Uploaded` : `${c.label} · maximum ${c.limit} MB`}</p>${s.uploading ? html`<progress max="100" value="${s.progress}" class="w-full" aria-label="${c.label} upload progress"></progress><button type="button" class="btn" data-variant="destructive" data-slot-action="cancel">Cancel Upload</button>` : html`<div class="flex flex-wrap gap-2">${s.removed ? html`<button type="button" class="btn" data-variant="outline" data-slot-action="undo" aria-label="Undo ${c.label} removal">Undo</button>` : html`${!s.pending ? html`<label class="btn" data-variant="outline">${file ? "Replace" : "Browse File"}<input class="sr-only" type="file" aria-label="Upload ${c.label}" accept=".${c.extension},${c.mime}" ${saving ? "disabled" : ""}></label>` : ""}${file ? html`<button type="button" class="btn" data-variant="outline" data-slot-action="${s.pending && s.existing ? "replacement" : "remove"}" aria-label="${s.pending && s.existing ? `Undo ${c.label} replacement` : `Remove ${c.label}`}" ${saving ? "disabled" : ""}>${s.pending && s.existing ? "Undo" : "Remove"}</button>` : ""}`}</div>`}</div>`;
    target.querySelector("input[type=file]")?.addEventListener("change", async e => {
      const file = e.target.files?.[0]; if (!file || saving) return;
      if (file.name.split(".").pop().toLowerCase() !== c.extension || (file.type && file.type !== c.mime)) { toast("error", "Unsupported File", `Only ${c.label} files are allowed.`); e.target.value = ""; return; }
      if (file.size > c.limit * 1024 * 1024) { toast("error", "File Too Large", `${c.label} must not exceed ${c.limit} MB.`); e.target.value = ""; return; }
      changed = true; s.controller = new AbortController(); s.uploading = true; s.uploadingName = file.name; s.progress = 0;
      renderSlot(kind); updateSave();
      try { s.pending = await api.settings.uploadGuideFile(file, kind, progress => { s.progress = progress; const bar = target.querySelector("progress"); if (bar) bar.value = progress; }, { signal: s.controller.signal }); s.removed = false; }
      catch (err) { if (err.name !== "AbortError") toast("error", "Upload Failed", err.message || "Unable to upload the file. Please try again."); }
      finally { s.uploading = false; s.uploadingName = ""; renderSlot(kind); updateSave(); }
    });
    target.onclick = e => {
      const b = e.target.closest("[data-slot-action]"); if (!b || saving) return;
      changed = true;
      if (b.dataset.slotAction === "cancel") { s.controller?.abort(); toast("info", "Upload Cancelled"); }
      else if (b.dataset.slotAction === "undo") s.removed = false;
      else if (b.dataset.slotAction === "replacement") s.pending = null;
      else if (s.pending && !s.existing) s.pending = null;
      else { s.pending = null; s.removed = true; }
      renderSlot(kind); updateSave();
    };
  }
  Object.keys(slots).forEach(renderSlot); updateSave();
  form.addEventListener("input", e => {
    if (!["title", "description"].includes(e.target.name)) return;
    changed = true;
    const field = e.target, label = field.name === "title" ? "Title" : "Description", max = field.name === "title" ? 150 : 500;
    field.setCustomValidity(!field.value.trim() ? `${label} is required` : field.value.length > max ? `${label} must not exceed ${max} characters` : "");
    if (field.getAttribute("aria-invalid") === "true") validate(form);
  });
  async function requestClose() {
    if (saving || asking) return;
    if (!changed && !Object.values(slots).some(s => s.uploading)) return modal.close();
    asking = true;
    const discard = await ask({ title: "Discard Changes?", description: "Your unsaved changes and temporary uploads will not be attached to a guide.", action: "Discard", cancel: "Continue Editing" });
    asking = false; if (discard) { cleanup(); modal.close(); }
  }
  modal.footer.querySelector("[data-cancel]").onclick = requestClose;
  modal.el.addEventListener("cancel", e => { e.preventDefault(); requestClose(); });
  modal.el.addEventListener("click", e => { if (e.target === modal.el) requestClose(); });
  form.onsubmit = e => { e.preventDefault(); submit(); }; save.onclick = submit;
  async function submit() {
    if (saving || Object.values(slots).some(s => s.uploading)) return;
    for (const [name, label, max] of [["title", "Title", 150], ["description", "Description", 500]]) {
      const input = form.elements[name]; input.setCustomValidity(!input.value.trim() ? `${label} is required` : input.value.length > max ? `${label} must not exceed ${max} characters` : "");
    }
    if (!validate(form)) return;
    if (!Object.keys(slots).some(kept)) return toast("error", "Guide File Required", "Keep or upload at least one PDF or MP4 file.");
    const fields = values(form), body = buildGuidePayload({ ...fields, roleIds: [...selected], slots }, guide);
    saving = true; updateSave(); form.querySelectorAll("input, textarea, button").forEach(input => input.disabled = true); modal.footer.querySelector("[data-cancel]").disabled = true;
    try { await (guide ? api.settings.patchUserGuide(guide.id, body) : api.settings.createUserGuide(body)); toast("success", guide ? "Guide Updated Successfully" : "Guide Created Successfully"); modal.close(); await onSaved(); }
    catch (err) { toast("error", "Unable to Save Guide", err.message || "Please try again."); }
    finally { saving = false; if (!disposed) { form.querySelectorAll("input, textarea, button").forEach(input => input.disabled = false); modal.footer.querySelector("[data-cancel]").disabled = false; updateSave(); } }
  }
  return { close() { cleanup(); modal.close(); } };
}
