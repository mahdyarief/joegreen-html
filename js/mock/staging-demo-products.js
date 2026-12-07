// Mock only: product catalog sample from tb_product_master in the 2026-12-07 staging dump (app-source/data/brief.md).
// Local product IDs preserve the demo project and workflow references. Each row uses the staging code as its source.
export const stagingDemoProducts = [
  {
    id: "product-1", code: "PX1006407600XXXXW30", name: "Joe Green Wall Panel - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 7 x 600mm x 100mm x W", displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
    panelType: "XS", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 149.08, minLengthMm: 100, maxLengthMm: 7710, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-2", code: "PX1006407600XXXXV30", name: "Joe Green Wall Panel - Custom Hollow (V)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 7 x 600mm x 100mm x V", displaySpecification: "100 x 64 x 7 x 600 mm (V30)",
    panelType: "XS", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "V_SHAPE", wiredCode: "30",
    dryWeightPerM2: 149.08, minLengthMm: 100, maxLengthMm: 7700, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-3", code: "PX1006407600XXXXN0V", name: "Joe Green Wall Panel - V-Groove Hollow (NW)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 07 x 600mm x 0100mm x N-V45E4", displaySpecification: "100 x 64 x 7 x 600 mm (N0V)",
    panelType: "XS", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE_V_GROOVE", wiredCode: "00",
    dryWeightPerM2: 60.68, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-4", code: "PX1004002200XXXXF30", name: "Joe Green Wall Panel - Customised Hollow (W)", category: "PANEL",
    description: "100mm x 40mm (Dia) x 2 x 200mm x 100mm x W", displaySpecification: "100 x 40 x 2 x 200 mm (F30)",
    panelType: "XS", thicknessMm: 100, diameterMm: 40, hollowCount: 2, widthMm: 200, wireType: "REAR", wiredCode: "30",
    dryWeightPerM2: 196.69, minLengthMm: 100, maxLengthMm: 3600, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-5", code: "PX1006407600XXXXN00", name: "Joe Green Wall Panel - Custom Hollow (NW)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 7 x 600mm x 100mm x N", displaySpecification: "100 x 64 x 7 x 600 mm (N00)",
    panelType: "XS", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 149.08, minLengthMm: 100, maxLengthMm: 5200, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-6", code: "ZX1006407600XXXXN00", name: "Joe Green Wall Panel X3 - Custom Hollow (N)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 07 x 600mm x 0100mm x N", displaySpecification: "100 x 64 x 7 x 600 mm (N00)",
    panelType: "X3", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 103.79, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-7", code: "ZX1006407600XXXXN0V", name: "Joe Green Wall Panel X3 - V-Groove Hollow (NW)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 07 x 600mm x 0100mm x N-V45E4", displaySpecification: "100 x 64 x 7 x 600 mm (N0V)",
    panelType: "X3", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE_V_GROOVE", wiredCode: "00",
    dryWeightPerM2: 60.47, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-8", code: "ZX1006407600XXXXW30", name: "Joe Green Wall Panel X3 - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 07 x 600mm x 0100mm x W", displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
    panelType: "X3", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 103.79, minLengthMm: 100, maxLengthMm: 5200, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-9", code: "ZX1004007600XXXXN00", name: "Joe Green Wall Panel X3 - Custom Hollow (N)", category: "PANEL",
    description: "100mm x 40mm (Dia) x 07 x 600mm x 0100mm x N", displaySpecification: "100 x 40 x 7 x 600 mm (N00)",
    panelType: "X3", thicknessMm: 100, diameterMm: 40, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 138.37, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-10", code: "ZX1000000600XXXXN00", name: "Joe Green Wall Panel X3 - Custom Solid (N)", category: "PANEL",
    description: "100mm x 00mm (Dia) x 00 x 600mm x 0100mm x N", displaySpecification: "100 x 0 x 0 x 600 mm (N00)",
    panelType: "X3", thicknessMm: 100, diameterMm: 0, hollowCount: 0, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 162.56, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-11", code: "YX1004007600XXXXW30", name: "Joe Green Wall Panel X2 - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 40mm (Dia) x 7 x 600mm x 0100mm x W", displaySpecification: "100 x 40 x 7 x 600 mm (W30)",
    panelType: "X2", thicknessMm: 100, diameterMm: 40, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 105.66, minLengthMm: 100, maxLengthMm: 4500, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-12", code: "YX1006407600XXXXN00", name: "Joe Green Wall Panel X2 - Custom Hollow (NW)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 7 x 600mm x 0100mm x N", displaySpecification: "100 x 64 x 7 x 600 mm (N00)",
    panelType: "X2", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 79.26, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-13", code: "YX1004007600XXXXN00", name: "Joe Green Wall Panel X2 - Custom Hollow (NW)", category: "PANEL",
    description: "100mm x 40mm (Dia) x 7 x 600mm x 0100mm x N", displaySpecification: "100 x 40 x 7 x 600 mm (N00)",
    panelType: "X2", thicknessMm: 100, diameterMm: 40, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 105.66, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-14", code: "YX1000000600XXXXW30", name: "Joe Green Wall Panel X2 - Custom Solid (W)", category: "PANEL",
    description: "100mm x 00mm (Dia) x 00 x 600mm x 0100mm x W", displaySpecification: "100 x 0 x 0 x 600 mm (W30)",
    panelType: "X2", thicknessMm: 100, diameterMm: 0, hollowCount: 0, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 124.14, minLengthMm: 100, maxLengthMm: 4500, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-15", code: "YX1006407600XXXXW30", name: "Joe Green Wall Panel X2 - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 7 x 600mm x 0100mm x W", displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
    panelType: "X2", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 79.26, minLengthMm: 100, maxLengthMm: 5200, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-16", code: "XX1006407600XXXXW30", name: "Joe Green Wall Panel X1 - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 07 x 600mm x 0100mm x W", displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
    panelType: "X1", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 62.9, minLengthMm: 100, maxLengthMm: 5200, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-17", code: "XX1004007600XXXXW30", name: "Joe Green Wall Panel X1 - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 40mm (Dia) x 07 x 600mm x 0100mm x W", displaySpecification: "100 x 40 x 7 x 600 mm (W30)",
    panelType: "X1", thicknessMm: 100, diameterMm: 40, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30",
    dryWeightPerM2: 83.86, minLengthMm: 100, maxLengthMm: 4500, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-18", code: "XX1004007600XXXXW45", name: "Joe Green Wall Panel X1 - Custom Hollow (W)", category: "PANEL",
    description: "100mm x 40mm (Dia) x 07 x 600mm x 0100mm x W", displaySpecification: "100 x 40 x 7 x 600 mm (W45)",
    panelType: "X1", thicknessMm: 100, diameterMm: 40, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "45",
    dryWeightPerM2: 83.86, minLengthMm: 100, maxLengthMm: 6000, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-19", code: "XX1006407600XXXXN00", name: "Joe Green Wall Panel X1 - Custom Hollow (N)", category: "PANEL",
    description: "100mm x 64mm (Dia) x 07 x 600mm x 0100mm x N", displaySpecification: "100 x 64 x 7 x 600 mm (N00)",
    panelType: "X1", thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 62.9, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-20", code: "XX1000000600XXXXN00", name: "Joe Green Wall Panel X1 - Custom Solid (N)", category: "PANEL",
    description: "100mm x 00mm (Dia) x 00 x 600mm x 0100mm x N", displaySpecification: "100 x 0 x 0 x 600 mm (N00)",
    panelType: "X1", thicknessMm: 100, diameterMm: 0, hollowCount: 0, widthMm: 600, wireType: "NON_WIRE", wiredCode: "00",
    dryWeightPerM2: 98.52, minLengthMm: 100, maxLengthMm: 3300, lengthStepMm: 50, unitOfMeasure: "PC",
  },
  {
    id: "product-21", code: "20000001", name: "Other Cement with J.O.E Green Panel OEM @ 40kg/bag", category: "ACCESSORY",
    description: "Joe Bond 40Kg/Bag", displaySpecification: "Joe Bond 40Kg/Bag",
    unitOfMeasure: "BAG", unitWeightKg: 40,
  },
  {
    id: "product-22", code: "20000003", name: "Joe Green Panel Part - AC-SC006-02", category: "ACCESSORY",
    description: "Stopper Cap 40mm 500pc / Box", displaySpecification: "Stopper Cap 40mm 500pc / Box",
    unitOfMeasure: "PC", unitWeightKg: 0,
  },
  {
    id: "product-23", code: "20000004", name: "Joe Green Panel Part - AC-SC007-02", category: "ACCESSORY",
    description: "Stopper Cap 60mm 500pc / Box", displaySpecification: "Stopper Cap 60mm 500pc / Box",
    unitOfMeasure: "PC", unitWeightKg: 0,
  },
  {
    id: "product-24", code: "20000005", name: "Joe Green Panel Part - AC-SA002-02", category: "ACCESSORY",
    description: "Sleeve Anchorage 500pc / Box", displaySpecification: "Sleeve Anchorage 500pc / Box",
    unitOfMeasure: "PC", unitWeightKg: 0,
  },
  {
    id: "product-25", code: "20000006", name: "Joe Green Panel Part - AC-GA003-02", category: "ACCESSORY",
    description: "Gravity Anchorage 50pc / Box", displaySpecification: "Gravity Anchorage 50pc / Box",
    unitOfMeasure: "PC", unitWeightKg: 0,
  },
  {
    id: "product-26", code: "20000007", name: "Joe Green Panel Part - AC-LB008-02", category: "ACCESSORY",
    description: "L Bracket 40pc / Box", displaySpecification: "L Bracket 40pc / Box",
    unitOfMeasure: "PC", unitWeightKg: 0,
  },
  {
    id: "product-27", code: "20000008", name: "Joe Green Panel Part - AC-PF001-02", category: "ACCESSORY",
    description: "Joe Bond Shield PU Foam 750ml / Can", displaySpecification: "Joe Bond Shield PU Foam 750ml / Can",
    unitOfMeasure: "CAN", unitWeightKg: 0,
  },
  {
    id: "product-28", code: "20000010", name: "Joe Green Panel Part - AShield", category: "ACCESSORY",
    description: "Acryshield (Can) 350ml / bottle", displaySpecification: "Acryshield (Can) 350ml / bottle",
    unitOfMeasure: "BTL", unitWeightKg: 20,
  },
];
