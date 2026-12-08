// Guided edits use the application settings for staging panel types.
import { panelTypes } from "../mock/panel-types.js";
import { wireTypes } from "../mock/wire-types.js";

export const panelTypesChapter = {
  id: "panel-types", no: "0.1", title: "Manage the panel type catalog", persona: "Admin", role: "Admin", app: "Web",
  goal: "Walk through the Add panel type form (and verify duplicate codes are blocked), then deactivate and reactivate X2.",
  next: "wire-types",
  steps: [
    { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-panel-types", text: "Open Panel Types. Product Master, BC Mapping and Concrete Density use this catalog.", act: ["click"], done: { route: "/master-data/product/panel-types" } },
    { target: "panel-type-add", text: "Click Add panel type to walk through registering a panel type.", act: ["click"], done: { event: "panel-type:opened" } },
    { target: "panel-type-code", text: "Enter XS as the type code (an existing staging type, to test the form and duplicate check).", act: ["type", "XS"], done: { input: "XS" } },
    { target: "panel-type-label", text: "Enter XS as the panel type name.", act: ["type", "XS"], done: { input: "XS" } },
    { target: "panel-type-productPrefix", text: "Enter PX as the two-letter product prefix.", act: ["type", "PX"], done: { input: "PX" } },
    { target: "panel-type-standardPrefix", text: "Enter PS as the standard item prefix (used for standard lengths 3000/3300/5200/6000 mm).", act: ["type", "PS"], done: { input: "PS" } },
    { target: "panel-type-customPrefix", text: "Enter PC as the custom item prefix (used for other lengths).", act: ["type", "PC"], done: { input: "PC" } },
    { target: "panel-type-save", text: "Click Save panel type. Because XS already exists, the form blocks duplicate type codes.", act: ["click"], done: { event: "panel-type:error" } },
    { target: "panel-type-cancel", text: "Duplicate panel types are rejected without saving. Click Cancel to close the form and practice editing an existing type.", act: ["click"], done: { event: "panel-type:closed" } },
    { target: "panel-type-edit-X2", text: "Edit X2. You can change its name or status here.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
    { target: "panel-type-status", text: "Select Inactive to hide X2 from new selections.", act: ["type", "INACTIVE"], done: { input: "INACTIVE" } },
    { target: "panel-type-save", text: "Save. Existing products and settings that use X2 keep their reference.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2", active: false } } },
    { target: "panel-type-edit-X2", text: "Edit X2 again to make it available for new selections.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
    { target: "panel-type-status", text: "Select Active.", act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
    { target: "panel-type-save", text: "Save the active status.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2", active: true } } },
  ],
};

export const wireTypesChapter = {
  id: "wire-types", no: "0.2", title: "Manage the wire type catalog", persona: "Admin", role: "Admin", app: "Web",
  goal: "Walk through the Add wire type form (and verify duplicate codes are blocked), then deactivate and reactivate Rear.",
  next: "bc-mapping",
  steps: [
    { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-wire-types", text: "Open Wire Types. Product Master and BC Mapping use this catalog.", act: ["click"], done: { route: "/master-data/product/wire-types" } },
    { target: "wire-type-add", text: "Click Add wire type to walk through registering a wire tail.", act: ["click"], done: { event: "wire-type:opened" } },
    { target: "wire-type-code", text: "Enter REAR as the type code (an existing staging type, to test the form and duplicate check).", act: ["type", "REAR"], done: { input: "REAR" } },
    { target: "wire-type-label", text: "Enter Rear as the wire type name.", act: ["type", "Rear"], done: { input: "Rear" } },
    { target: "wire-type-usesWireCode", text: "Keep Letter + wire code (for tails like F30) or choose Fixed tail (like N0V). Click Next to continue." },
    { target: "wire-type-tail", text: "Enter F as the wire letter.", act: ["type", "F"], done: { input: "F" } },
    { target: "wire-type-save", text: "Click Save wire type. Because REAR already exists, the form blocks duplicate type codes.", act: ["click"], done: { event: "wire-type:error" } },
    { target: "wire-type-cancel", text: "Duplicate wire types are rejected without saving. Click Cancel to close the form and practice editing an existing type.", act: ["click"], done: { event: "wire-type:closed" } },
    { target: "wire-type-edit-REAR", text: "Edit Rear. You can change its name or status here.", act: ["click"], done: { event: "wire-type:opened", match: { code: "REAR" } } },
    { target: "wire-type-status", text: "Select Inactive to hide Rear from new selections.", act: ["type", "INACTIVE"], done: { input: "INACTIVE" } },
    { target: "wire-type-save", text: "Save. Existing products and BC mappings that use Rear keep their reference.", act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: false } } },
    { target: "wire-type-edit-REAR", text: "Edit Rear again to make it available for new selections.", act: ["click"], done: { event: "wire-type:opened", match: { code: "REAR" } } },
    { target: "wire-type-status", text: "Select Active.", act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
    { target: "wire-type-save", text: "Save the active status.", act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: true } } },
  ],
};

export const concreteDensityChapter = {
  id: "concrete-density", no: "0.5", title: "Set concrete density for planning", persona: "Admin", role: "Admin", app: "Web",
  goal: "Configure one panel type, update X2 and set the fallback for products without a configured density.",
  next: "product-settings-e2e",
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
  ],
};

export const productSettingsEndToEndChapter = {
  id: "product-settings-e2e", no: "0.6", title: "Configure a new panel type end to end", persona: "Admin", role: "Admin", app: "Web",
  goal: "Add a panel type and wire type, link both in BC Mapping, and configure its concrete density.",
  next: "product-sync",
  async setup({ api }) {
    // Mock only: omit XS_WATERPROOF (PW) and REAR (F) in this chapter's copy so Admin configures them across all four Product Settings screens.
    const mapping = await api.bcMapping.get();
    delete mapping.prefixes.PW;
    delete mapping.wireLetters.F;
    await api.bcMapping.save(mapping);
    const panelIndex = panelTypes.findIndex(row => row.code === "XS_WATERPROOF");
    if (panelIndex >= 0) panelTypes.splice(panelIndex, 1);
    const wireIndex = wireTypes.findIndex(row => row.code === "REAR");
    if (wireIndex >= 0) wireTypes.splice(wireIndex, 1);
  },
  steps: [
    { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-panel-types", text: "Step 1: Open Panel Types to register the new panel type.", act: ["click"], done: { route: "/master-data/product/panel-types" } },
    { target: "panel-type-add", text: "Click Add panel type.", act: ["click"], done: { event: "panel-type:opened" } },
    { target: "panel-type-code", text: "Enter XS_WATERPROOF as the type code.", act: ["type", "XS_WATERPROOF"], done: { input: "XS_WATERPROOF" } },
    { target: "panel-type-label", text: "Enter XS Waterproof as the panel type name.", act: ["type", "XS Waterproof"], done: { input: "XS Waterproof" } },
    { target: "panel-type-productPrefix", text: "Enter PW as the product prefix (BC uses PW for all lengths, so leave item prefixes blank).", act: ["type", "PW"], done: { input: "PW" } },
    { target: "panel-type-save", text: "Save the panel type.", act: ["click"], done: { event: "panel-type:saved", match: { code: "XS_WATERPROOF", active: true } } },
    { target: "nav-master-data-product-settings", text: "Step 2: Return to Product Settings.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-wire-types", text: "Open Wire Types to register the wire type.", act: ["click"], done: { route: "/master-data/product/wire-types" } },
    { target: "wire-type-add", text: "Click Add wire type.", act: ["click"], done: { event: "wire-type:opened" } },
    { target: "wire-type-code", text: "Enter REAR as the type code.", act: ["type", "REAR"], done: { input: "REAR" } },
    { target: "wire-type-label", text: "Enter Rear as the wire type name.", act: ["type", "Rear"], done: { input: "Rear" } },
    { target: "wire-type-usesWireCode", text: "Keep Letter + wire code so F carries 2-digit wire codes such as F30. Click Next to continue." },
    { target: "wire-type-tail", text: "Enter F as the wire letter.", act: ["type", "F"], done: { input: "F" } },
    { target: "wire-type-save", text: "Save the wire type.", act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: true } } },
    { target: "nav-master-data-product-settings", text: "Step 3: Return to Product Settings.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-bc-mapping", text: "Open BC Mapping to map PW and F to the new catalog types.", act: ["click"], done: { route: "/master-data/product/bc-mapping" } },
    { target: "bc-mapping-add-prefixes", text: "Add a row under Panel prefix → panel type.", act: ["click"], done: { event: "mapping:row-added", match: { group: "prefixes" } } },
    { target: "bc-mapping-new-prefixes", text: "Enter PW.", act: ["type", "PW"], done: { event: "mapping:key-set", match: { group: "prefixes", key: "PW" } } },
    { target: "bc-mapping-value-prefixes-PW", text: "Select XS Waterproof.", act: ["type", "XS_WATERPROOF"], done: { event: "mapping:value-set", match: { group: "prefixes", key: "PW" } } },
    { target: "bc-mapping-add-wireLetters", text: "Add a row under Wire letter → wire type.", act: ["click"], done: { event: "mapping:row-added", match: { group: "wireLetters" } } },
    { target: "bc-mapping-new-wireLetters", text: "Enter F.", act: ["type", "F"], done: { event: "mapping:key-set", match: { group: "wireLetters", key: "F" } } },
    { target: "bc-mapping-value-wireLetters-F", text: "Select Rear.", act: ["type", "REAR"], done: { event: "mapping:value-set", match: { group: "wireLetters", key: "F" } } },
    { target: "bc-mapping-preview-item", text: "Select PW10064076003300W30 to verify the new XS_WATERPROOF mapping.", act: ["type", "PW10064076003300W30"], done: { input: "PW10064076003300W30" } },
    { target: "bc-mapping-preview-check", text: "Check the item. It now resolves to XS_WATERPROOF and Wired (30).", act: ["click"], done: { event: "mapping:item-checked", match: { itemNo: "PW10064076003300W30", status: "NEW" } } },
    { target: "bc-mapping-save", text: "Save the mapping and return to Product Settings.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-concrete-density", text: "Step 4: Open Concrete Density to configure density for XS Waterproof.", act: ["click"], done: { route: "/master-data/product/concrete-density" } },
    { target: "density-add", text: "Click Add density.", act: ["click"], done: { event: "density:row-added" } },
    { target: "density-type-new", text: "Select XS Waterproof.", act: ["type", "XS_WATERPROOF"], done: { input: "XS_WATERPROOF" } },
    { target: "density-value-new", text: "Enter 2370 kg/m³.", act: ["type", "2370"], done: { input: "2370" } },
    { target: "density-save", text: "Save the concrete density settings.", act: ["click"], done: { event: "density:saved" } },
  ],
};
