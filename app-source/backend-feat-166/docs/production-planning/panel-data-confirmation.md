# Panel Data Confirmation

Feature baseline: [Real Production Planning](README.md); decisions and remaining integration scope are in the [checkpoint](production-planning-discussion-checkpoint.md).

Historical checks: 5 November 2026 against code, DB via SSH tunnel, vendor notes
and live BC Item GETs. PM short-panel decisions were recorded on 17 November;
current density-estimate behavior is synchronized on 24 November 2026 without
repeating live checks. Counts below remain dated observations, not a fresh census.
Prefixes below refer to **Item codes**, not Product Master codes.

## 1. Supported Prefixes And Density

| Panel Type | Supported Item Prefixes | Density (kg/m3) | Prefixes Present In Current DB Items |
|---|---|---:|---|
| XS / L-Shape / T-Shape | PC, PS, PL, PT | 2370 | PC, PS, PL, PT |
| X1 / L-Shape / T-Shape | XC, XS, XL, XT | 900 | XC, XS |
| X2 / L-Shape / T-Shape | YC, YS, YL, YT | 1300 | YC, YS |
| X3 / L-Shape / T-Shape | ZC, ZS, ZL, ZT | 1600 | ZC, ZS |
| Waterproof variants | PW, XW, YW, ZW | Not confirmed | PW, YW |
| UL / Waterproof / L-Shape / T-Shape | UC, US, UW, UL, UT | Not confirmed | UC |

Density is configured in E-Ordering by panel type using the supplied PM values. Supported prefixes without current DB items are still supported by code.

## 2. Missing Density Values

| Item Prefixes | Confirmation Required |
|---|---|
| PW | Is XS Waterproof density 2370 kg/m3, or a different value? |
| XW | Is X1 Waterproof density 900 kg/m3, or a different value? |
| YW | Is X2 Waterproof density 1300 kg/m3, or a different value? |
| ZW | Is X3 Waterproof density 1600 kg/m3, or a different value? |
| UC, US, UW, UL, UT | What is the density for each UL variant? |

These values remain unavailable until confirmed. BC Item responses expose `kgPerM2` (weight per area), not concrete density; the local Product Master has no density column.

Owner-confirmed interim decision: keep missing density as `null`, never zero.
The foundation now implements the read-only Product Master detail parameters and
`Not configured` display with a density warning; see the
[Product Master reference](../item/product-master-item.md#detail-production-parameters).
Missing confirmed density stays null. Real Planning may use a visibly labeled
1000 kg/m3 estimate for preview/Draft volume; the result remains Partial and
does not become confirmed density. Draft is allowed under all other validations;
Process requires confirmed density and calculable volume for every regular/Extra
source. This is implemented behavior, not pending backend work. See the
[density decision](production-planning-discussion-checkpoint.md#density-estimate-and-process-eligibility--20-november-2026)
and [FE guide](../../../fe/docs/features/stock_movement/production-planning.md).

## 3. Unsupported Prefixes

| Prefix | BC Sales Count | BC Production Count | Current Handling |
|---|---:|---:|---|
| PG | 448 | 447 | Skipped for Product Master / Item creation and update |
| YG, ZG, XG, UG | 0 each | 0 each | Mapping not supported; retained as open vendor questions |

BC example: `PG10064076000100N00` - **Joe Green Wall Panel - Lintel and Stiffener**.

**Please confirm:** should PG map to an existing panel type, use a new type, or remain excluded? If included, provide its density. Also confirm whether YG/ZG/XG/UG are valid future prefixes.

Live counts are from the configured BC Trail sales/production companies. The targeted checks cover these five G-prefixes, not an exhaustive inventory of every possible unsupported prefix.

## 4. Auto-Bundle For Short Panels (<500 mm)

| Flow | Current Rule |
|---|---|
| Real Create QR | Below 500 mm: thickness-based maximum is not enforced; other validations still apply. At exactly 500 mm and above: thickness maximum applies. |
| Real Production Planning | All lengths use the same thickness range. Example: 100 mm thickness targets 4-6 PCS/bundle, including short panels. Minimum is a target; a smaller remainder is allowed. |

**Confirmed for the new real Production Planning module, 17 November 2026:** the owner relayed PM's decision that panels below 500 mm use the same thickness-based minimum target and maximum as panels at least 500 mm long. No separate short-panel range is required. The minimum remains a target; smaller remainders are allowed. This resolves the planning rule question, not the scope of changes to existing QR validation.

Example with 100 mm thickness: quantity 8 becomes **4 + 4**; quantity 7 becomes **6 + 1**. The planning rule does not change real Create QR validation.

References: [vendor prefix questions](../navision/vendor-questions/bc-item-prefix-wire-tail-confirmation.md), [panel/density configuration](../../src/constants/AppConstants.ts), [real QR validation](../../src/usecases/qrBatch/CreateQrBatchUseCase.ts).
