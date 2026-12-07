// How to fill Panel Types, with worked examples (docs/plan/master-data/panel-types-guide.md).
// Item Nos: staging tb_bc_items (joe-green-staging-2687dump_07-12-2026). Product codes: tb_product_master / the mock mapping.
import { html } from "../../lib/dom.js";

const examples = [
  { items: ["PS10064076003000N00 · 3000 mm", "PC10064076001240N00 · 1240 mm"], read: "PS at standard lengths, PC at other lengths",
    fill: ["XS", "XS", "PX", "PS", "PC"], next: "Prefixes PS, PC → XS" },
  { items: ["PG20064146002800N0A · panel G8T10", "PG20064146004650W4A · panel G8T10"], read: "PG at every length; BC sends panel code G8T10",
    fill: ["G8T10", "G8T10 Lintel & Stiffener", "PG", "", ""], next: "Panel code G8T10 → G8T10, groove 0" },
  { items: ["PW10064076000960W30", "PW10040076001330W30"], read: "PW at every length, no panel code",
    fill: ["XS_WATERPROOF", "XS Waterproof", "PW", "", ""], next: "Prefix PW → XS_WATERPROOF" },
];

export const panelTypesGuide = () => html`<details class="rounded-lg border bg-card px-4 py-2 text-sm" data-tour="panel-types-guide">
  <summary class="cursor-pointer font-semibold">How to fill Panel Types</summary>
  <ol class="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
    <li>Collect the BC Item Nos of the panel, at standard lengths (3000, 3300, 5200, 6000 mm) and other lengths.</li>
    <li><strong>Type code</strong>: use the BC panel code when BC sends one. <strong>Panel type name</strong>: from the BC description.</li>
    <li><strong>Product prefix</strong>: two letters no other type uses; it starts the Product Master code.</li>
    <li><strong>Item prefixes</strong>: if BC uses one prefix at standard lengths and another at other lengths, enter both. If BC uses one prefix for all lengths, leave both blank.</li>
    <li>Save. The type code and prefixes are then fixed. Map the BC prefix or panel code to the type in <strong>BC Mapping</strong>.</li>
  </ol>
  <div class="mt-3 overflow-x-auto"><table class="table w-full text-xs [&_td]:whitespace-normal [&_td]:align-top">
    <thead><tr><th>BC items</th><th>What BC shows</th><th>Type code</th><th>Name</th><th>Product prefix</th><th>Standard</th><th>Custom</th><th>Then in BC Mapping</th></tr></thead>
    <tbody>${examples.map(e => html`<tr>
      <td class="font-mono">${e.items.map(i => html`<div class="whitespace-nowrap">${i}</div>`)}</td><td>${e.read}</td>
      ${e.fill.map((v, i) => html`<td class="${!v ? "text-muted-foreground" : i === 1 ? "" : "font-mono"}">${v || "blank"}</td>`)}<td>${e.next}</td></tr>`)}
    </tbody></table></div>
  <p class="mt-2 text-muted-foreground">Not a new type: <span class="font-mono">PC10064046002600N0B</span> (panel U8004, 4 Groove Hollow) uses prefix PC, so it is XS with 4 grooves. Add panel code U8004 with groove 4 in BC Mapping instead.</p>
</details>`;
