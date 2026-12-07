// How to fill BC Mapping, with one worked example per table (docs/plan/master-data/panel-types-guide.md, section 3).
// Item Nos: staging tb_bc_items (joe-green-staging-2687dump_07-12-2026); the mock sample holds only some of them.
import { html } from "../../lib/dom.js";

const examples = [
  ["BC panel code (R1a)", "PC10064046002600N0B · panel U8004 · 4 Groove Hollow", "U8004 → panel type From prefix, groove 4", "XS, Groove Count 4"],
  ["BC panel code (R1a)", "PG20064146002800N0A · panel G8T10 · Lintel and Stiffener", "G8T10 → panel type G8T10, groove 0", "G8T10 (wins over prefix PG)"],
  ["Panel prefix (R1)", "PW10064076000960W30 · Water Proofing Hollow", "PW → XS Waterproof", "XS_WATERPROOF"],
  ["Wire letter (R2)", "PC10040022000100F30 · Product Master type Rear", "F → Rear", "Rear, wire code 30"],
  ["Literal tail (R2)", "PC10064046002600N0B · Non-Wired", "N0B → Non Wire, wire code None (00)", "Non Wire; code keeps …N0B"],
  ["Literal tail (R2)", "PC10064046005800R4B · description2 W-U8004", "R4B → Wired, wire code 45", "Wired 45; code keeps …R4B"],
  ["Wire thickness codes (R3)", "…W30, …W45, …W54, …W60", "30, 45, 54, 60", "Codes a wire letter may carry"],
  ["Standard lengths (R6)", "PS10064076003000N00 (3000) · PC10064076001240N00 (1240)", "3000, 3300, 5200, 6000", "3000 uses PS, 1240 uses PC"],
  ["Accessory pattern (R4)", "20000012 · Panel Part - AShield", "^2[0-9]{7}$", "Accessory, no panel rules"],
];

export const bcMappingGuide = () => html`<details class="rounded-lg border bg-card px-4 py-2 text-sm" data-tour="bc-mapping-guide">
  <summary class="cursor-pointer font-semibold">How to fill BC Mapping</summary>
  <ol class="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
    <li>Open <strong>Import From BC</strong> on Product or <strong>BC Integration Logs</strong>. <strong>Add mapping</strong> beside a skipped item opens the right table with its key filled.</li>
    <li>Check the item in Business Central: Item No, <strong>panel</strong> code, description, description2 and Wired/Non-Wired.</li>
    <li>The system reads an item in this order: accessory pattern (R4), whole-mm dimensions (R5, fix in BC), BC panel code (R1a), prefix (R1), literal tail, then wire letter + 2-digit code (R2, R3).</li>
    <li>Fill the table the skip names, as in the examples below. A new panel type or wire type is added first in <strong>Panel Types</strong> or <strong>Wire Types</strong>.</li>
    <li>Use <strong>Check BC Item</strong> to test the item with your unsaved changes, then <strong>Save mapping</strong> and import again or run <strong>Sync From BC</strong>.</li>
  </ol>
  <div class="mt-3 overflow-x-auto"><table class="table w-full text-xs [&_td]:whitespace-normal [&_td]:align-top">
    <thead><tr><th>Table</th><th>BC item</th><th>Enter</th><th>Result</th></tr></thead>
    <tbody>${examples.map(([table, item, enter, result]) => html`<tr><td class="whitespace-nowrap font-semibold">${table}</td>
      <td class="font-mono">${item}</td><td class="font-mono">${enter}</td><td>${result}</td></tr>`)}</tbody>
  </table></div>
  <p class="mt-2 text-muted-foreground">Groove comes from the BC panel code, not the tail: N0A is 2 grooves under U2002 and none under G8T10. Bad BC data (a dimension empty or a length of 0) cannot be fixed here; correct it in Business Central.</p>
  <p class="mt-2"><a class="text-primary underline" href="?scenario=bc-mapping-recovery">Try this workflow in Journey 0.10</a></p>
</details>`;
