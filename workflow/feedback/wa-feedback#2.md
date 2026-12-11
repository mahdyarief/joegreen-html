# WhatsApp feedback #2: Cutting List → Production List

Source: client WhatsApp chat (planner, with Akhma Farzana tagged), plus 3 images in `wa-feedback#2/` (2026-12-10).
Screen affected: **Plan Management → Cutting List** (`/plans/cutting-list`, PRD-08, `js/pages/plans/cutting-list-view.js`).
The original chat is kept verbatim at the bottom.

## Why the client wants changes

The printout should be **one form for the whole floor flow**: after the production update, the machines are deployed,
the sheet goes to the cutters, then to packing, and comes back as the report. Later this may move to an app; for now
it is paper.

The planner wants to **control the run order**: operators currently decide which machine runs first and deploy too
many machines. The planner knows the material consumption better, so the sheet must tell them which machine, which
operator and in what sequence.

## The images

| Image | What it is | What it tells us |
|---|---|---|
| `cb6c57a0-….jpeg` | Our Cutting List printout (M2 · Night shift, 31 Dec 2026) marked up by hand | Exact placement of most changes below. |
| `WhatsApp Image 2026-12-10 at 13.16.37.jpeg` | Our order **Panel List** with "XS" and "X2" written before the description | Description format = **panel type + existing description**. |
| `WhatsApp Image 2026-12-10 at 13.01.35.jpeg` | The client's own Excel cutting list (10/12/2026, Day, Manual Yard 1), lane header boxed in red | The per-lane header they want: thickness, machine, operator per lane. |

## Requested changes

| # | Change | Where (from the marked-up printout) | Today in the mockup |
|---|---|---|---|
| 1 | Rename **Cutting List** to **Production List** | Title: "Cutting" struck, "production" written above | "Cutting List" |
| 2 | Remove **Planned cut**; put blank **Start: ____** and **End: ____** | "Planned cut 76 pcs" crossed out, Start / End written in its place | "Planned cut" in the summary |
| 3 | Add **Actual Batch ____ m³** (blank) | Next to "Concrete volume 18.42 / 80 m³" | Not present |
| 4 | Add **UL ____ m³** to "Concrete by panel type" | After X1, X2, X3, XS | UL only shows when the shift has UL |
| 5 | Remove the **m³ column** on each row | m³ column crossed out | m³ per row |
| 6 | Add column **Final pcs packed** (blank) | After Short | Not present |
| 7 | Add column **Remark** (blank) | Last column | Not present |
| 8 | Product: replace the long name with a **short description** | "Joe Green Wall Panel – Custom Solid (W)" circled; row 03 rewritten as `X1 75x40x8x600` | Product name + item code |
| 9 | Add column **Operator name** next to Machine No. | Chat only | Only "Machine No." |
| 10 | Per lane, show **thickness**, **machine (W30 / W45)** and **operator** | Client Excel, red box (see below) | Not shown |
| 11 | Print in **landscape** | Chat only | Already A4 landscape (PRD-08.29) — no change |

**Why item 3:** the actual batch is the concrete really batched, taken by the supervisor from the batching operator.
It is usually a bit more than planned (to finish the lanes), sometimes less (defects between lanes). It feeds the
raw-material and batching record.

**"4L" = "UL"** (item 4): the chat question was about the handwritten "UL m³" on the printout. UL is a panel type
(item prefix UC/US → UL, requirement R1).

### Item 8: description format

From the two images:
- Row 03, item `XC07540086003150N00` ("Joe Green Wall Panel X1 – Custom Hollow (N)") → `X1 75x40x8x600`.
  The item code reads thickness `075`, `40`, `08`, width `600`, length `3150`: so `X1` + thickness × 40 × 8 × width.
- Order Panel List: `PS…W45` "200 x 64 x 14 x 600 mm (W45)" marked **XS**; `YS…W45` same description marked **X2**.
  So the rule is: **panel type (from the item prefix) + the description we already show**.
- The chat example `X1 FS x 40 x 8 x 600` and "machine type / solid / hollow / wire dia" fit the same idea.

The Panel List image is from the order screen, so the client may want the panel type in front of the description
there too, not only on the Production List.

### Item 10: the lane header (client Excel)

Above the lane columns, one row each per lane:
- **Thick**: 150 or 100 (lanes 3–5 and 12–14 = 150, lanes 6–11 and 15–18 = 100; lanes 2, 19, 20 greyed out).
- **Machine**: W30 (lanes 3–11) or W45 (lanes 12–14); lanes 15–18 have a thickness but no machine yet.
- **Operator**: blank, to write in.
- Lane cells are coloured by cement: green = **OPC**, orange = **GGBS** (lanes 2–11 OPC, 12–20 GGBS).

The planner wants at least a per-lane summary like this, so the supervisor can plan where to put each machine.

## Two readers, one sheet (decision 3)

The planner says the current sheet (row per lane) is for the **marker and cutting persons**, while the **supervisor**
sees the lane header view (item 10). Without it the planner would have to re-make it in Excel. They do not want the
floor to change the production plan on their own.

## Decisions (user, 2026-12-10)

1. **Description** (item 8): the Product column shows the **product description**, made more descriptive: panel type
   in front of the description we already have (e.g. `X1 75 x 40 x 8 x 600 mm (N00)`), instead of the long product name.
2. **UL m³** (item 4): UL always shows in "Concrete by panel type". When the shift has no UL product it shows `____`.
3. **Supervisor view** (item 10): on the **same sheet**. One comprehensive Production List with the per-lane header
   (thickness, machine, operator) and the row-per-lane table.
4. **OPC / GGBS**: not shown. Out of scope.
5. **Packing List tab**: stays (needed by the app) until the client asks to remove it.
6. **Operator and machine**: blank, written by hand.

---

## Original message (verbatim)

```
Change Title Cutting List to Production List
Take out Planned Cut, ganti dengan Start: and End: form inputs use ____
add section Actual Batch 
add column Final pcs Packed
add column remark
on product show description like X1 FS x 40 x 8 x 600 instead of product name
take out column m3 per item


Chat:
what mean actual batch sir?
@~Akhma Farzana - check any comments or additional info request for Yani ?  1 form for both cutting n packing - after production update machine deploy pass to cutter n after cutting pass to packing for report . Later we can explore digitize using apps
and at and it 4L ? what it mean? 4L itu UL
ok then add final pcs packed column
actual batch, Calculate concrete volume - actual would be more usually to complete - some time may be less due to defect in between the lanes.  Supervisor to get from batching operator to input for reference to computer record on raw material n batching. Good to also indicate start time n completion for supervisor to input
Print out in landscape orientation
what about this headline ya? (ini table header) , client want add information 100 or 150 and information W30 on each lane,i want at least have summary of this per lane..
easy for supervisor to plan where to put the machine
because they will not follow according to cutting list
follow by situation
Add 1 more column for operator name. beside machine
usually, they the one who control which machine run first
we will have to plan accordingly and they need to follow sequence of the assignment as we know better on the material consumption, rather than let them run any how and deploy too many machines.
that one is for marker and cutting person only
for supervisor they see this
if not i need to print this again on excel
i dont want them to mess up with my production
Same information- in the description.  Machine type / solid /hollow / wire dia
its not easy
hard to teach them to understand
please include summarize per lane


Production List ini diberi flag
G40 
jika panel type
selain
X
X1 X2 X3
XC YC ZC

kalo ada X nya itu di Flag X2

G40 selain panel X 
ijo OPC
orange GGBS
NON G40
X1 X2 X3
XC YC ZC

  diameter crucial

Client + Project

W30 - kecil
W45 - Besar

di lane kalo length 500 kebawah = di beri indicator Block

on mobile app, production plan , Same would need Description of product as worker not familar with ID code.

WhatsApp Image 2026-12-05 at 11.23.47.jpeg
WhatsApp Image 2026-12-05 at 11.25.01.jpeg
WhatsApp Image 2026-12-05 at 11.26.48.jpeg
WhatsApp Image 2026-12-05 at 11.46.26.jpeg
WhatsApp Image 2026-12-05 at 11.50.47.jpeg


adjustment new qr will be in the same section with generate qr right
i also request to insert history of user in mobile apps
sorry, what history bu? stockin history? can explain more?
[12:17, 12/11/2026] @AkhmaFarzana: ya..so when worker stock in/out..they can check they already stock in how many pcs
[12:17, 12/11/2026] @AkhmaFarzana: and what panel the stock in
[12:26, 12/11/2026] mahdyarief: ok got it, for panel what we use? product id? product name? desc?
[12:32, 12/11/2026] @AkhmaFarzana: better use desc
[12:32, 12/11/2026] @AkhmaFarzana: so the info should have desc length qty time date
print qr from planning is still happen on mobile
The volume need by clear calculation, I can provide detail Surface Area every type of panel, so the volume is Surface Area x Casting Length.

divide into 3 segments - Top ( Supervisor ) - allocation of Machines / Operator to planned schedule of the lanes.   When selected Yard - nos of lanes changes to reflect as per parameter settings.  Left Bottom - For Panel Marker - To draw cutting lines as per production planned pieces according to dimensions and target pieces.  Shift the Actual Cut / Short under same grouping for cutting.  Remove Thickness column, Shift  Panel Type and DIa to the front column instead.  Right Bottom - For Packing Team - Bundle Instruction, Actual Packing achieved and QR labelling purpose.

Enable Printing in A3 to show entire full yard lanes - Esp M2  >32 Lanes at the TOP Segment - compress spacing where necessary.
di production plan report have feedback, What this visualisation for ?  Table is much better for easy reading.  Can Planner - click on the item to row back to planning to add on the remaining length for optimisation ?
[17:04, 12/11/2026] +65 9618 2648: Bigger font for this marking / Cutting , Packing & QR Labelling - same size as Supervisor
[17:04, 12/11/2026] +65 9618 2648: Thicken the frame for easy differential both table
```
