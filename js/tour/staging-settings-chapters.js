// Guided edits use the application settings for staging panel types.
// Item Nos verified in the staging BC catalog and BC Production SG T45 sample.
const standardXsItem = "PS15040166003300N00";
const customXsItem = "PC20064146004000W30";
const standardT45 = "PS20000006003000T45";

export const panelTypesChapter = {
  id: "panel-types", no: "0.1", title: "Manage the panel type catalog", persona: "Admin", role: "Admin", app: "Web",
  goal: "Walk through the Add panel type form (and verify duplicate codes are blocked), then deactivate and reactivate X2.",
  next: "wire-types",
  steps: [
    { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
    { target: "product-setting-panel-types", text: "Open Panel Types for product prefixes, names, weights and planning density.", act: ["click"], done: { route: "/master-data/product/panel-types" } },
    { target: "panel-type-add", text: "Click Add panel type to walk through registering a panel type.", act: ["click"], done: { event: "panel-type:opened" } },
    { target: "panel-type-code", text: "Enter XS as the type code (an existing staging type, to test the form and duplicate check).", act: ["type", "XS"], done: { input: "XS" } },
    { target: "panel-type-label", text: "Enter XS as the panel type name.", act: ["type", "XS"], done: { input: "XS" } },
    { target: "panel-type-productPrefix", text: "Enter PX as the two-letter product prefix.", act: ["type", "PX"], done: { input: "PX" } },
    { target: "panel-type-standardPrefix", text: "Enter PS as the standard item prefix (used for standard lengths 3000/3300/5200/6000 mm).", act: ["type", "PS"], done: { input: "PS" } },
    { target: "panel-type-customPrefix", text: "Enter PC as the custom item prefix (used for other lengths).", act: ["type", "PC"], done: { input: "PC" } },
    { target: "panel-type-save", text: "Click Save panel type. Because XS already exists, the form blocks duplicate type codes.", act: ["click"], done: { event: "panel-type:error" } },
    { target: "panel-type-cancel", text: "Duplicate panel types are rejected without saving. Click Cancel to close the form and practice editing an existing type.", act: ["click"], done: { event: "panel-type:closed" } },
    { target: "panel-type-edit-X2", text: "Edit the built-in X2 type. Built-in rows offer Edit. Delete is available on user-added types and requires the type to be unused.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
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
    { target: "product-setting-wire-types", text: "Open Wire Types. Product Master and BC import use this catalog.", act: ["click"], done: { route: "/master-data/product/wire-types" } },
    { target: "wire-type-add", text: "Click Add wire type to walk through registering a wire tail.", act: ["click"], done: { event: "wire-type:opened" } },
    { target: "wire-type-code", text: "Enter REAR as the type code (an existing staging type, to test the form and duplicate check).", act: ["type", "REAR"], done: { input: "REAR" } },
    { target: "wire-type-label", text: "Enter Rear as the wire type name.", act: ["type", "Rear"], done: { input: "Rear" } },
    { target: "wire-type-usesWireCode", text: "Use Wired, Wire Code for F30 and F45. Non Wire, Fixed Tail is for codes such as N00 and N0V. Click Next to continue." },
    { target: "wire-type-tail", text: "Enter F as the wire letter.", act: ["type", "F"], done: { input: "F" } },
    { target: "wire-type-save", text: "Click Save wire type. Because REAR already exists, the form blocks duplicate type codes.", act: ["click"], done: { event: "wire-type:error" } },
    { target: "wire-type-cancel", text: "Duplicate wire types are rejected without saving. Click Cancel to close the form and practice editing an existing type.", act: ["click"], done: { event: "wire-type:closed" } },
    { target: "wire-type-edit-REAR", text: "Edit the built-in Rear type. You can change its name or status. Delete is available for user-added, unused wire types.", act: ["click"], done: { event: "wire-type:opened", match: { code: "REAR" } } },
    { target: "wire-type-status", text: "Select Inactive to hide Rear from new selections.", act: ["type", "INACTIVE"], done: { input: "INACTIVE" } },
    { target: "wire-type-save", text: "Save. Existing products that use Rear keep their reference.", act: ["click"], done: { event: "wire-type:saved", match: { code: "REAR", active: false } } },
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
    { target: "product-setting-panel-types", text: "Open Panel Types to configure planning density.", act: ["click"], done: { route: "/master-data/product/panel-types" } },
    { target: "panel-type-edit-XS_WATERPROOF", text: "Edit XS Waterproof.", act: ["click"], done: { event: "panel-type:opened", match: { code: "XS_WATERPROOF" } } },
    { target: "panel-type-density", text: "Enter 2370 kg/m³ for XS Waterproof, the MD-06 acceptance example.", act: ["type", "2370"], done: { input: "2370" } },
    { target: "panel-type-save", text: "Save XS Waterproof.", act: ["click"], done: { event: "panel-type:saved", match: { code: "XS_WATERPROOF" } } },
    { target: "panel-type-edit-X2", text: "Edit X2.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
    { target: "panel-type-density", text: "Change X2 to 1350 kg/m³. New and edited plans use it. Processed plans keep their recorded density.", act: ["type", "1350"], done: { input: "1350" } },
    { target: "panel-type-save", text: "Save X2.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2" } } },
    { target: "density-defaults", text: "Open Planning defaults.", act: ["click"], done: { event: "density:defaults-opened" } },
    { target: "density-fallback", text: "Enter 1100 kg/m³ as the fallback. Planning still shows an estimate warning for types without a row.", act: ["type", "1100"], done: { input: "1100" } },
    { target: "concrete-shift-limit", text: "Production List uses this limit to flag a shift that may need overtime. Click Next to continue." },
    { target: "density-save", text: "Click Save planning defaults.", act: ["click"], done: { event: "density:saved" } },
  ],
};

export const productSettingsEndToEndChapter = {
  id: "product-settings-e2e", no: "0.6", title: "Find and link a T45 BC variant", persona: "Admin", role: "Admin", app: "Web",
  goal: "Search by Product Prefix, then link the 3000 mm T45 item to its existing Product Master.",
  next: "product-sync",
  steps: [
    { route: "/master-data/product", target: "product-bc-import", text: "Open Import From BC.", act: ["click"], done: { event: "bc:import-opened", match: { domain: "products" } } },
    { target: "bc-import-field-no", text: "Enter Product Prefix PX.", act: ["type", "PX"], done: { input: "PX" } },
    { target: "bc-import-search", text: "Search. The results include standard PS and custom PC items, using the XS settings.", act: ["click"], done: { appear: `bc-import-item-${standardXsItem}-IMPORTED` } },
    { target: `bc-import-item-${customXsItem}-IMPORTED`, text: "This PC item is a custom length. Click Next to find an exact BC Item No." },
    { target: "bc-import-field-no", text: `Enter ${standardT45}, the 3000 mm T45 item verified in BC Production.`, act: ["type", standardT45], done: { input: standardT45 } },
    { target: "bc-import-search", text: "Search for the exact item. The wire catalog interprets T45 as Twelve with wire code 45.", act: ["click"], done: { appear: `bc-import-item-${standardT45}-NEW` } },
    { target: `bc-import-select-${standardT45}`, text: "Select the T45 item to link this length to Product Master PX2000000600XXXXT45.", act: ["check"], done: { input: true } },
    { target: "bc-import-submit", text: "Import the selected length.", act: ["click"], done: { event: "product:imported" } },
    { target: "bc-import-search", text: "Search the same Item No again to verify the saved link.", act: ["click"], done: { appear: `bc-import-item-${standardT45}-IMPORTED` } },
    { target: "bc-import-close", text: "Close the results.", act: ["click"], done: { event: "bc:import-closed" } },
  ],
};
