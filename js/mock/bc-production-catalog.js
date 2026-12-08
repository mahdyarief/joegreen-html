// Source: BC Production, JOE Green Marketing Pte Ltd, actJGPItems and actJGPItemUOMs (2026-12-08).
// Mock only: selected T45 variants cover custom and standard lengths in the same Product Master.
const variants = [
  ["PC20000006000550T45", 550, 0.33],
  ["PC20000006002500T45", 2500, 1.5],
  ["PS20000006003000T45", 3000, 1.8],
  ["PS20000006003300T45", 3300, 1.98],
  ["PC20000006004600T45", 4600, 2.76],
  ["PC20000006005500T45", 5500, 3.3],
];

const t45Items = variants.map(([no, length]) => ({
  no, length, description: "Joe Green Wall Panel - Custom Solid (W)",
  description2: `200mm x 00mm (Dia) x 0 x 600mm x ${length}mm x T`,
  baseUOM: "M2", thickness: 200, hollow: 0, diameter: 0, width: 600,
  wiredNonWired: "Wired", kgPerM2: 470.4924, panel: "", remarks: "",
}));

// Source: the same production endpoints, plus standard Items API blocked:false for each Item No.
const otherVariants = [
  ["XC07540086003150N00", 3150, 1.89, 75, 40, 8, 56.76485, "Joe Green Wall Panel X1 - Custom Hollow (N)", "075mm x 40mm (Dia) x 08 x 600mm x 3150mm x N"],
  ["YC20000006000200N00", 200, 0.12, 200, 0, 0, 250.1352, "Joe Green Wall Panel X2 - Custom Solid (N)", "200mm x 00mm (Dia) x 00 x 600mm x 0200mm x N"],
  ["ZC10064076000200N00", 200, 0.12, 100, 64, 7, 103.79299, "Joe Green Wall Panel X3 - Custom Hollow (N)", "100mm x 64mm (Dia) x 07 x 600mm x 0200mm x N"],
  ["PC15040166004600W45", 4600, 2.76, 150, 40, 16, 272.573, "Joe Green Wall Panel - Custom Hollow (W)", "150mm x 40mm (Dia) x 16 x 600mm x 4600mm x W"],
  ["PC15040166005000W45", 5000, 3, 150, 40, 16, 272.573, "Joe Green Wall Panel - Custom Hollow (W)", "150mm x 40mm (Dia) x 16 x 600mm x 5000mm x W"],
  ["PC10000006002800W30", 2800, 1.68, 100, 0, 0, 233.4924, "Joe Green Wall Panel - Custom Solid (W)", "100mm x 00mm (Dia) x 00 x 600mm x 2800mm x W"],
];
export const productionBcItems = [...t45Items, ...otherVariants.map(([no, length, , thickness, diameter, hollow, kgPerM2, description, description2]) => ({
  no, length, description, description2, baseUOM: "M2", thickness, hollow, diameter, width: 600,
  wiredNonWired: no.endsWith("N00") ? "Non-Wired" : "Wired", kgPerM2, panel: "", remarks: "",
}))];
export const productionBcItemUoms = [...variants, ...otherVariants].flatMap(([itemNo, length, area, thickness = 200]) => [
  { itemNo, length, thickness, width: 600, code: "M2", qtyPerUOM: 1 },
  { itemNo, length, thickness, width: 600, code: "PC", qtyPerUOM: area },
]);
