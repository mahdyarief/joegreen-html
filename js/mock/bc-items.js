import { generateItemCode } from "../pages/inventories/item-code-logic.js";
import { generatePanelCode } from "../pages/master-data/product-logic.js";
export const bcItems = Array.from({ length: 12 }, (_, i) => {
  const thickness=70, diameter=64, hollow=7, width=i%2?650:600, length=3000+i*50,tail=i%2?"N00":"W30";
  const dimensions={panelType:"XS",thicknessMm:thickness,diameterMm:diameter,hollowCount:hollow,widthMm:width,wireType:i%2?"NON_WIRE":"WIRED",wiredCode:i%2?"00":"30"};
  return { no: `PC0706407${String(i===2?550:width).padStart(3,"0")}${String(length).padStart(4,"0")}${tail}`, description:`BC Panel ${i+1}`,baseUOM:i%2?"PCS":"PC",thickness,hollow,diameter,width,length,kgPerM2:95+i,wiredNonWired:i%2?"Non-Wired":"Wired",panel:"XS",remarks:`BC specification ${i+1}`,normalizedProductCode:generatePanelCode(dimensions),normalizedItemCode:generateItemCode(generatePanelCode(dimensions),length),hasDimensionMismatch:i===2,localStatus:{status:i<8?"NEW":["IMPORTED","CONFLICT","SKIPPED","IMPORTED"][i-8],productMasterId:i<8?null:`product-${i+1}`,itemId:null,deletedAt:i===10?"2026-11-20T08:00:00Z":null}};
});
// MD-01 rows. "200 solid T45": requirement milestone G3 / MD-01 (the product the meeting said was skipped; T is
// mapped today, so it imports). Prefix QX: the requirement's own example of an unmapped prefix (MD-01 acceptance).
bcItems.push(
  { no: "PC20000006003000T45", description: "200 solid T45", baseUOM: "PCS", thickness: 200, hollow: 0, diameter: 0, width: 600, length: 3000, kgPerM2: 480, wiredNonWired: "Wired", panel: "XS", remarks: "", normalizedProductCode: generatePanelCode({ panelType: "XS", thicknessMm: 200, diameterMm: 0, hollowCount: 0, widthMm: 600, wireType: "TWELVE", wiredCode: "45" }), normalizedItemCode: "PS20000006003000T45", hasDimensionMismatch: false, localStatus: { status: "NEW", productMasterId: null, itemId: null, deletedAt: null } },
  { no: "QX07064076003000W30", description: "BC panel with prefix QX", baseUOM: "PCS", thickness: 70, hollow: 7, diameter: 64, width: 600, length: 3000, kgPerM2: 95, wiredNonWired: "Wired", panel: "", remarks: "", normalizedProductCode: "", normalizedItemCode: "", hasDimensionMismatch: false, localStatus: { status: "NEW", productMasterId: null, itemId: null, deletedAt: null } },
);
