// How to fill Panel Types, with worked examples (docs/plan/master-data/panel-types-guide.md).
// Item Nos: staging tb_bc_items (joe-green-staging-2687dump_07-12-2026). Product codes: tb_product_master / the mock mapping.
import { html } from "../../lib/dom.js";

const examples = [
  { items: ["PS10064076003000N00 · 3000 mm", "PC10064076001240N00 · 1240 mm"], read: "PS at standard lengths, PC at other lengths",
    fill: ["XS", "XS", "PX", "PS", "PC"], next: "Prefixes PS, PC → XS" },
  { items: ["PG20064146002800N0A · panel G8T10", "PG20064146004650W4A · panel G8T10"], read: "PG at every length; BC sends panel code G8T10",
    fill: ["G2R1", "G2R1 Lintel & Stiffener", "PG", "PG", "PG"], next: "Prefix PG → G2R1" },
  { items: ["PW10064076000960W30", "PW10040076001330W30"], read: "PW at every length, no panel code",
    fill: ["XS_WATERPROOF", "XS Waterproof", "PW", "PW", "PW"], next: "Prefix PW → XS_WATERPROOF" },
];

// Detection examples use BC Production Marketing SG actJGPItems (2026-12-08).
export const panelTypesGuide = () => html`<details class="rounded-lg border bg-card px-4 py-2 text-sm" data-tour="panel-types-guide">
  <summary class="cursor-pointer font-semibold">How to fill Panel Types</summary>
  <ol class="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
    <li>Collect the BC Item Nos of the panel, at standard lengths (3000, 3300, 5200, 6000 mm) and other lengths.</li>
    <li>Enter a <strong>Type Code</strong> and a <strong>Panel Type name</strong> for the product family. Reuse the existing type for items that map to the same prefix.</li>
    <li>Enter the <strong>Description</strong> you want to show as the name of products in Product Master. Leave it blank to use the name from BC.</li>
    <li>For a new type, use two unused letters as the <strong>Product Prefix</strong>. This starts the Product Master code.</li>
    <li>Enter <strong>Standard Prefix</strong> and <strong>Custom Prefix</strong> when they differ. For a shared prefix, leave those two fields blank in Add. The saved list shows the Product Prefix in both columns.</li>
    <li>Save. The type code and prefixes are then fixed. Map the BC prefix or panel code to the type in <strong>BC Mapping</strong>.</li>
    <li>Use <strong>Edit</strong> to update the Description or status. Use <strong>Delete</strong> for a type that has no products or production plans.</li>
  </ol>
  <div class="mt-3 overflow-x-auto"><table class="table w-full text-xs [&_td]:whitespace-normal [&_td]:align-top">
    <thead><tr><th>BC items</th><th>What BC shows</th><th>Type code</th><th>Name</th><th>Product Prefix</th><th>Standard Prefix</th><th>Custom Prefix</th><th>Then in BC Mapping</th></tr></thead>
    <tbody>${examples.map(e => html`<tr>
      <td class="font-mono">${e.items.map(i => html`<div class="whitespace-nowrap">${i}</div>`)}</td><td>${e.read}</td>
      ${e.fill.map((v, i) => html`<td class="${i === 1 ? "" : "font-mono"}">${v}</td>`)}<td>${e.next}</td></tr>`)}
    </tbody></table></div>
  <p class="mt-2 text-muted-foreground">Not a new type: <span class="font-mono">PC10064046002600N0B</span> (panel U8004, 4 Groove Hollow) uses prefix PC, so it is XS with 4 grooves. Add panel code U8004 with groove 4 in BC Mapping instead.</p>
</details>
<details class="rounded-lg border bg-card px-4 py-2 text-sm" id="panel-type-detection">
  <summary class="cursor-pointer font-semibold">How it works</summary>
  <ol class="mt-3 list-decimal space-y-2 pl-5">
    <li><strong>Map the Item No prefix (R1).</strong> An item with a mapped prefix can get its Panel Type even when BC leaves the <code>panel</code> field blank.</li>
    <li><strong>Apply the optional BC panel code (R1a).</strong> A rule can set the Panel Type or Groove Count. Both <code>PG</code> examples below use the G2R1 catalogue type.</li>
    <li><strong>Use the Description as the Product Master name.</strong> Saving the Description also updates the name of existing products of that type. If the field is blank, Product Master uses the name from BC.</li>
  </ol>
  <div class="mt-3 overflow-x-auto">
    <table class="table w-full text-xs">
      <caption class="caption-top pb-2 text-left text-muted-foreground">Examples using the default BC Mapping</caption>
      <thead><tr><th>BC Item No</th><th>BC panel code</th><th>Rule used</th><th>Detected Panel Type</th></tr></thead>
      <tbody>
        <tr><td><code>PC07040086000100N00</code><br><code>PS07040086003000N00</code></td><td>Blank in BC</td><td>R1 · Item No prefix</td><td><strong>XS</strong></td></tr>
        <tr><td><code>PG10064076003000N00</code></td><td><code>G2R1</code></td><td>R1a · Panel code</td><td><strong>G2R1</strong></td></tr>
        <tr><td><code>PG20064146002800N0A</code></td><td><code>G8T10</code></td><td>R1 · PG prefix</td><td><strong>G2R1</strong></td></tr>
      </tbody>
    </table>
  </div>
  <p class="mt-3 text-muted-foreground">Standard Prefix and Custom Prefix show the values used to generate Item Nos. Both use the Product Prefix when no separate prefixes are configured.</p>
</details>`;
