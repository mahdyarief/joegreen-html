// Image/file upload field (AntD UploadFormItem), mock-only: keeps an object URL.
// uploadField({ name, label, placeholder, accept, existing, required }) -> markup
// initUploads(root) wires every [data-upload] block inside root and returns a map name -> { name, size, url }.
import { html, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

const bytes = (n) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function uploadField({
  name = "imageUpload",
  label = "Image",
  placeholder = "Upload Image",
  accept = "image/png,image/jpeg",
  existing = null, // { url, originalName, size? }
  required = false,
  hint = "",
} = {}) {
  return html`
    <div data-upload data-name="${name}">
    <div class="field">
      <label for="${name}-file">${label}</label>
      <input type="text" class="sr-only" id="${name}-value" name="${name}" value="${existing?.url ?? ""}"
        ${required ? html`required data-required="Please upload image"` : ""} tabindex="-1" aria-hidden="true">
      <div class="flex flex-col gap-2">
        <div class="flex h-[79px] items-center justify-between gap-3 rounded-lg border border-dashed px-4">
          <span class="flex min-w-0 flex-col text-sm">
            <span class="truncate font-medium" data-upload-name>${existing?.originalName ?? label}</span>
            <span class="truncate text-muted-foreground" data-upload-placeholder>${existing ? "Uploaded" : placeholder}</span>
            ${hint ? html`<span class="text-xs text-muted-foreground">${hint}</span>` : ""}
          </span>
          <button type="button" class="btn shrink-0" data-variant="outline" data-size="sm" data-upload-pick>Upload File</button>
        </div>
        <div class="flex items-center gap-2 text-sm" data-upload-row ${existing ? "" : "hidden"}>
          ${icon("note", 'class="size-4 shrink-0 text-muted-foreground"')}
          <span class="min-w-0 flex-1 truncate" data-upload-file>${existing?.originalName ?? ""}</span>
          <span class="text-xs text-muted-foreground" data-upload-size>${existing?.size ? bytes(existing.size) : ""}</span>
          <a class="btn" data-variant="ghost" data-size="icon-sm" data-upload-open target="_blank" rel="noopener" title="Open" aria-label="Open"
            href="${existing?.url ?? "#"}">${icon("eye")}</a>
          <button type="button" class="btn" data-variant="ghost" data-size="icon-sm" data-upload-remove title="Remove" aria-label="Remove">${icon("trash")}</button>
        </div>
      </div>
    </div>
    <!-- file input lives outside .field so lib/form.js does not clear the upload message -->
    <input type="file" id="${name}-file" class="sr-only" data-upload-input accept="${accept}">
    </div>`;
}

// Wires file picking + remove. Returns filesByName so pages can read { name, size, url }.
export function initUploads(root) {
  const files = {};
  for (const block of root.querySelectorAll("[data-upload]")) {
    const key = block.dataset.name;
    const input = block.querySelector("[data-upload-input]");
    const hidden = block.querySelector(`input[name="${key}"]`);
    const pick = block.querySelector("[data-upload-pick]");
    const row = block.querySelector("[data-upload-row]");
    const nameEl = block.querySelector("[data-upload-file]");
    const sizeEl = block.querySelector("[data-upload-size]");
    const open = block.querySelector("[data-upload-open]");
    const nameLabel = block.querySelector("[data-upload-name]");
    const placeholder = block.querySelector("[data-upload-placeholder]");

    pick.addEventListener("click", () => input.click());
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;
      const maxMb = 5;
      if (file.size > maxMb * 1024 * 1024) {
        toast("error", "Upload Failed", `File must be smaller than ${maxMb} MB.`);
        input.value = "";
        return;
      }
      const url = URL.createObjectURL(file);
      files[key] = { name: file.name, size: file.size, url, type: file.type };
      hidden.value = url;
      nameEl.textContent = file.name;
      sizeEl.textContent = bytes(file.size);
      open.href = url;
      row.hidden = false;
      nameLabel.textContent = file.name;
      placeholder.textContent = "Uploaded";
      block.removeAttribute("data-invalid");
    });

    block.querySelector("[data-upload-remove]")?.addEventListener("click", () => {
      delete files[key];
      hidden.value = "";
      input.value = "";
      row.hidden = true;
      nameEl.textContent = "";
      open.href = "#";
      nameLabel.textContent = block.querySelector("label")?.textContent ?? "Image";
      placeholder.textContent = "Upload Image";
    });
  }
  return files;
}
