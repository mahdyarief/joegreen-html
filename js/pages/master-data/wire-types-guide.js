// How to fill Wire Types, with worked examples. Item Nos: staging tb_bc_items (joe-green-staging-2687dump_07-12-2026);
// wire types: staging tb_product_master.wireType of the linked masters.
import { html } from "../../lib/dom.js";

const examples = [
  { items: ["PC10040022000100F30", "PC20040042000700F45"], read: "F + 30 / 45; Product Master type REAR",
    fill: ["REAR", "Rear", "Letter + wire code", "F" ] },
  { items: ["PS10064076003000N00", "PC10064076001240N00"], read: "Always N00; Non-Wired in BC",
    fill: ["NON_WIRE", "Non Wire", "Fixed tail", "N00" ] },
  { items: ["PC10064076003100N0V · panel V45E4"], read: "Always N0V; V-Groove Hollow (NW)",
    fill: ["NON_WIRE_V_GROOVE", "Non Wire - V Groove", "Fixed tail", "N0V" ] },
];

export const wireTypesGuide = () => html`<details class="rounded-lg border bg-card px-4 py-2 text-sm" data-tour="wire-types-guide">
  <summary class="cursor-pointer font-semibold">How to fill Wire Types</summary>
  <ol class="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
    <li>Look at the end of the BC Item Nos for the wire (e.g. <span class="font-mono">…F30</span>, <span class="font-mono">…N0V</span>) and at the BC description.</li>
    <li>If the end is a letter + 2 digits that change with the wire thickness (F30, F45), choose <strong>Letter + wire code</strong> and enter the letter.</li>
    <li>If the end never changes (N00, N0V), choose <strong>Fixed tail</strong> and enter the whole tail.</li>
    <li>Save, then point the BC wire letter or tail to the type in <strong>BC Mapping</strong>.</li>
  </ol>
  <div class="mt-3 overflow-x-auto"><table class="table w-full text-xs [&_td]:whitespace-normal [&_td]:align-top">
    <thead><tr><th>BC items</th><th>What BC shows</th><th>Type code</th><th>Name</th><th>Product tail</th><th>Letter / tail</th></tr></thead>
    <tbody>${examples.map(e => html`<tr>
      <td class="font-mono">${e.items.map(i => html`<div class="whitespace-nowrap">${i}</div>`)}</td><td>${e.read}</td>
      ${e.fill.map((v, i) => html`<td class="${[0, 3].includes(i) ? "font-mono" : ""}">${v}</td>`)}</tr>`)}
    </tbody></table></div>
  <p class="mt-2 text-muted-foreground">Not a new wire type: BC tails such as <span class="font-mono">N0B</span> or <span class="font-mono">R3B</span> (groove variants) are an existing type (Non Wire, Wired). Add them as a literal tail in BC Mapping instead.</p>
</details>`;
