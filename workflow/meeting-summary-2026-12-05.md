# Meeting Summary — Joe Green Review (5 Dec 2026)

- **Format:** Zoom, 114 min · [Recording (Fathom)](https://fathom.video/share/x_eETpaWkjJJZYzZA2ccSjiYP3hyitRD)
- **Attendees:** Joe and the Joe Green team (shared "JOE Green Concrete Panel" account), Akhma, Fahzana/Farzana (planner), Mahdy Arief (Nusantech)
- **Mentioned:** Chita (QR app), David Chong (logistics), Suryani (data entry), Mr. Desmond
- **Sources:** `transcript.md`, `notes.md`, `feedback/` (client WhatsApp messages `client#1.md` and 5 annotated screenshots, 5 Dec)

---

## 1. Context and deadline

- The December milestone is the full flow working end to end: **Order → Planning → Operation → Inventory**. Reports can be fine-tuned after.
- About 3 weeks are left. Joe wants the work closed, not dragged out; remaining payment depends on it.
- **E-order go-live:** run a live trial on 1–2 real projects internally, give it about a week for comments, then pilot with 2–3 customers. **From 2 Jan 2027**, push all new projects to use e-order and train customers.

## 2. E-Order / Create Order

| # | Item | Detail |
|---|------|--------|
| 1 | Customer PO Number mandatory | Placeholder format `COMPANY-PROJECT-XXX` |
| 2 | New product configuration | Products from BC with codes the system doesn't know (e.g. **200 solid T45**, the "T" suffix next to W = wire / N = non-wire) get skipped at sync. Add a new button on the product page with a mapping interface so new codes are recognised. Then create the missing masters. Target: early next week. |
| 3 | Number of loads per project | Currently capped at 20. Make the max number of loads **configurable per project** (Customer Management → Project), set by admin/sales at kickoff based on the customer's delivery pattern. Bulk orders are limited to about 1 month (e.g. 1 load/day ≈ 30, 2 loads/day ≈ 60). If more is needed, admin unlocks it or the customer raises a new PO. |
| 4 | Highlight bulk duplicates | When a bulk order duplicates the same item across many loads, show the order count in **red and bold** so the customer notices. *(feedback)* On the Review step this is the line `20 loads x 33,970.48 KG per load` under Total Weight. |
| 5 | Max length from BC | Some BC items allow lengths beyond the real limit (e.g. 7,710 mm where the max is 5,200 mm). Since product data syncs from BC, fix or delete the bad items **in BC**. |
| 6 | Order period | Customer creates orders by **Day** (one order) or **Week** (many orders that week). Earlier dates are blocked by a configurable block date. *(from notes)* |
| 7 | Rename step titles | *(feedback)* Product step: "List of Panel" → **Select Panel Type**, "Chosen of Panel" → **Input Order**. Accessories step: "List of Accessories" → **Select Accessories**, "Choose Accessories" → **Input Order**. |
| 8 | Self-collection periods | *(feedback)* Under Self Collection show two periods: **Collection Period for Panel** (follows block-out date / lead time setting) and **Collection Period for Accessories**. See section 7. |
| 9 | User Guide placement | *(feedback)* Customers must see **User Guide** in their own login platform. Do not keep it under Settings (today it is Settings → User Guide). |

## 3. Production Planning

**Sales Order Planning Monitor**
- Rename **"Panel line" → "Order line"** (an SO can have many lines with different item, length or thickness). *(client said "order line" in the meeting; notes' "Production Line" is superseded.)*
- Full / Partial status is fine: it shows which SOs still have quantity left to plan.
- If an order is **closed in BC**, the SO must disappear from Joe after sync. Closing is done in BC, not here.

**Create Production Planning**
- Planning in Joe replaces the paperwork and closes SO lines in BC per line. No double entry.
- The **"Debug"** step can be skipped or hidden for now.
- Plan one yard at a time (M1, then the remaining balance in M2/M3). No need to pick several yards in one session.
- **Bundling / lane rules** (bug found: wire and non-wire mixed in one lane; lanes filled out of priority order, e.g. jumped to lane 4 while 2–3 were empty):
  - One lane = **one Product ID only**. Product type (PC/PS/XC), thickness, diameter, hollow/solid and wire/non-wire can't be mixed.
  - Different lengths are allowed in the same lane: **group by same length, longest first, shorter ones after**.
  - Fill lanes in the selected priority sequence with no gaps.
  - The rule exists so the system can show the planner the remaining metres per lane. The cutter may still cut in any order.
- **Save draft / auto-save**: going back or closing the browser currently loses the planning. Add save draft, with the auto-save interval set in settings.
- Colour legend (colour = SO) is useful. Keep it.

## 4. Cutting List (new, top priority)

- The current production plan report and SO-line detail view are "too messy". The yard needs **one simple printable table**, Excel-like and readable on **A4** paper.
- **One cutting list per yard per shift** (e.g. M1 Day, M1 Night).
- Columns: **Lane → Product ID/type → Length → Pieces**, plus **total concrete volume (m³) per yard/shift**. The planner uses the volume to decide on overtime (about 80 m³ per shift is the limit without OT).
- Two readers: the **yard supervisor** (assigns machines to lanes; machine allocation stays with the supervisor, not in the system) and the **cutting operator** (cuts N pieces of length L, and writes any shortfall on the paper for the planner to update).
- It is generated from planning together with QR generation (QR Generator merged into Production Planning, which saves the planner 2–3 hours of double work).
- The bin/location column on the manual sheet can be ignored for now.
- **Packing list** = the QR side (how many QR/bundles issued). The QR label should show the customer. *(notes: "Cutting List -> Packing List")*
- **Packing team** *(feedback)*: pack per Standard or Special Instruction, paste the QR, then scan for **Stock In after packing**. Adjust the QR label if the bundle has extra or fewer pieces.
- **Production bar chart** *(feedback)*: prioritise length in the selected sequence and lanes. Product ID must match within a lane; only length may differ, to fill the lane well.

## 5. Inventory Management (QR)

- QR is generated **after planning**. It becomes stock only when **scanned in after packing**. Delivery orders produce a **picking list**, and the picker scans out on loading, which gives live stock.
- Expect gaps between **plan → production output → finished goods** (cracks, broken pieces). When a bundle is short (e.g. 6 → 5 pieces): ideally **adjust the QR quantity** in the app (authorised user) and send the shortfall back to the SO. Otherwise cancel the QR and print a new one. Unused QRs go back to the planner to reuse or cancel.
- **Repacking / recutting / replacement** belong under inventory **adjustment** (QR app), not production.
- Mobile scan in/out stays as it is. Mahdy to confirm the existing repack/adjust flows with Chita and align them with production planning. Fahzana's pending QR-app requests come after planning is finalised.

## 6. Menu restructure

| Group | Contains |
|-------|----------|
| **Order Management** (E-order) | Customer, **Project (moved under Customer)**, user management, product configuration, truck |
| **Production / Plan Management** | SO → planning → QR generation → cutting list |
| **Inventory Management** | QR scan in/out, stock in/out, repacking, recutting, adjustment, QR authorisation |

Master data grouped by entity (user, customer, product).

*Decided after the meeting (2026-12-06, `requirement.md` MD-04, INV-06): Master Data stays its own group, and QR authorisation stays in Role Management (plus a Warehouse role) instead of a new menu.*

## 7. Self Collection *(from notes)*

- Panels: split date, limited by the block date (minimum lead time, same as e-order). The collection period for panels is separate from the accessories one *(feedback)*.
- Accessories: today's date can be selected (no lead time).

## 8. Reports (later)

- Customer complaint and product contribution reports are good. Dashboards are fine.
- Future: use concrete volume for **CO₂ emission** (auditor/EPD) and production wastage %. Not in scope now.

---

## Action items

| # | Action | Owner |
|---|--------|-------|
| 1 | Build config-first product setup and BC code mapping, then create missing masters (e.g. 200 solid T45) | Mahdy |
| 2 | Fix or delete out-of-range max-length items in BC (e.g. 5.2 m limit) | Joe Green team |
| 3 | Per-project max number of loads with admin unlock; red + bold highlight on bulk duplicates; mandatory Customer PO | Mahdy |
| 4 | Run e-order live trial on 1–2 projects (~1 week), then pilot 2–3 customers; onboard customers from 2 Jan | Joe Green team |
| 5 | Rename "Panel line" → "Order line"; remove SOs closed in BC | Mahdy |
| 6 | Enforce lane/bundling rules (same Product ID, same length first, longest first, sequential lanes) | Mahdy |
| 7 | Add save draft / auto-save to planning | Mahdy |
| 8 | Deliver per-yard per-shift cutting list with m³ total, linked to QR generation, A4 print | Mahdy |
| 9 | Verify QR repack/adjust flows with Chita; align with production planning | Mahdy + Chita |
| 10 | Restructure menus (Order / Production / Inventory); move Project under Customer | Mahdy |
| 11 | Prepare mockups of planning UI and cutting list and share with Joe and Akhma | Mahdy |
| 12 | Send the outstanding-items summary (e-order / planning / inventory-QR) to Joe and Akhma | Mahdy |
| 13 | Rename e-order step titles; red + bold duplicate-loads line; separate panel/accessory collection periods; move User Guide out of Settings to the customer login | Mahdy |
| 14 | Liaise with Farzana on the QR app and comment, integrated with Production and Inventory Mgt | Chita |

## Next meetings

- **Weekly review: Friday 4 pm SGT, 1 hour** (Joe, Akhma, Farzana), for about 2–3 more sessions to close everything.
- Progress update by **Wednesday**, tidy-up Thursday/Friday morning, review **Friday**.
- Before Christmas: about 2 weeks.
