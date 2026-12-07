// Guided edits use the application settings for staging panel types.
export const settingsChapters = [
  { id: "concrete-density", no: "0.7", title: "Set concrete density for planning", persona: "Admin", role: "Admin", app: "Web",
      goal: "Configure one panel type, update X2 and set the fallback for products without a configured density.",
      next: "panel-types",
      steps: [
        { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
        { target: "product-setting-concrete-density", text: "Open Concrete Density.", act: ["click"], done: { route: "/master-data/product/concrete-density" } },
        { target: "density-add", text: "Click Add density in Concrete Density.", act: ["click"], done: { event: "density:row-added" } },
        { target: "density-type-new", text: "Select XS Waterproof.", act: ["type", "XS_WATERPROOF"], done: { input: "XS_WATERPROOF" } },
        { target: "density-value-new", text: "Enter 2370 kg/m³ for XS Waterproof, the MD-06 acceptance example.", act: ["type", "2370"], done: { input: "2370" } },
        { target: "density-value-X2", text: "Change X2 to 1350 kg/m³. New and edited plans use the new setting, and processed plans keep their recorded density.", act: ["type", "1350"], done: { input: "1350" } },
        { target: "density-fallback", text: "Enter 1100 kg/m³ as the fallback. Planning still shows an estimate warning for types without a row.", act: ["type", "1100"], done: { input: "1100" } },
        { target: "concrete-shift-limit", text: "Cutting List uses this limit to flag a shift that may need overtime. Click Next to continue." },
        { target: "density-save", text: "Click Save settings.", act: ["click"], done: { event: "density:saved" } },
      ] },
  { id: "panel-types", no: "0.8", title: "Manage the panel type catalog", persona: "Admin", role: "Admin", app: "Web",
      goal: "Find where to add a panel type, then deactivate and reactivate X2.",
      next: "wire-types",
      steps: [
        { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
        { target: "product-setting-panel-types", text: "Open Panel Types. Product Master, BC Mapping and Concrete Density use this catalog.", act: ["click"], done: { route: "/master-data/product/panel-types" } },
        { target: "panel-type-add", text: "Click Add panel type to see how a new type is registered.", act: ["click"], done: { event: "panel-type:opened" } },
        { target: "panel-type-cancel", text: "A new type needs a code, name and two-letter product prefix. For separate standard and custom item prefixes, fill both fields. Click Cancel to practice on an existing type.", act: ["click"], done: { event: "panel-type:closed" } },
        { target: "panel-type-edit-X2", text: "Edit X2. You can change its name or status here.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
        { target: "panel-type-status", text: "Select Inactive to hide X2 from new selections.", act: ["type", "INACTIVE"], done: { input: "INACTIVE" } },
        { target: "panel-type-save", text: "Save. Existing products and settings that use X2 keep their reference.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2", active: false } } },
        { target: "panel-type-edit-X2", text: "Edit X2 again to make it available for new selections.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
        { target: "panel-type-status", text: "Select Active.", act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
        { target: "panel-type-save", text: "Save the active status.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2", active: true } } },
      ] },
];

export const wireTypesChapter = {
  id: "wire-types", no: "0.11", title: "Manage the wire type catalog", persona: "Admin", role: "Admin", app: "Web",
  goal: "Find where to add a wire type, then deactivate and reactivate Rear.",
  steps: [
    { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-wire-types", text: "Open Wire Types. Product Master and BC Mapping use this catalog.", act: ["click"], done: { route: "/master-data/product/wire-types" } },
    { target: "wire-type-add", text: "Click Add wire type to see how a new wire tail is registered.", act: ["click"], done: { event: "wire-type:opened" } },
    { target: "wire-type-cancel", text: "A new type chooses Letter + wire code (like F → F30) or Fixed tail (like N0V). Click Cancel to practice on an existing type.", act: ["click"], done: { event: "wire-type:closed" } },
    { target: "wire-type-edit-REAR", text: "Edit Rear. You can change its name or status here.", act: ["click"], done: { event: "wire-type:opened", match: { code: "REAR" } } },
    { target: "wire-type-status", text: "Select Inactive to hide Rear from new selections.", act: ["type", "INACTIVE"], done: { input: "INACTIVE" } },
    { target: "wire-type-save", text: "Save. Existing products and BC mappings that use Rear keep their reference.", act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: false } } },
    { target: "wire-type-edit-REAR", text: "Edit Rear again to make it available for new selections.", act: ["click"], done: { event: "wire-type:opened", match: { code: "REAR" } } },
    { target: "wire-type-status", text: "Select Active.", act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
    { target: "wire-type-save", text: "Save the active status.", act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: true } } },
  ],
};
