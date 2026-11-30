import { generatePanelCode } from "../pages/master-data/product-logic.js";
export const bcItems = Array.from({ length: 12 }, (_, i) => {
  const thickness=70, diameter=64, hollow=7, width=i%2?650:600, length=3000+i*50,tail=i%2?"N00":"W30";
  const dimensions={panelType:"XS",thicknessMm:thickness,diameterMm:diameter,hollowCount:hollow,widthMm:width,wireType:i%2?"NON_WIRE":"WIRED",wiredCode:i%2?"00":"30"};
  return { no: `PC0706407${String(i===2?550:width).padStart(3,"0")}${String(length).padStart(4,"0")}${tail}`, description:`BC Panel ${i+1}`,baseUOM:i%2?"PCS":"PC",thickness,hollow,diameter,width,length,kgPerM2:95+i,wiredNonWired:i%2?"Non-Wired":"Wired",panel:"XS",remarks:`BC specification ${i+1}`,normalizedProductCode:generatePanelCode(dimensions),normalizedItemCode:`${[3000,3300,5200,6000].includes(length)?"PS":"PC"}0706407${width}${length}${tail}`,hasDimensionMismatch:i===2,localStatus:{status:i<8?"NEW":["IMPORTED","CONFLICT","SKIPPED","IMPORTED"][i-8],productMasterId:i<8?null:`product-${i+1}`,itemId:null,deletedAt:null}};
});
