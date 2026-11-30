import { generatePanelCode, panelSpecification } from "../pages/master-data/product-logic.js";
export const products = Array.from({ length: 28 }, (_, i) => {
  const panel = i < 20;
  const p = { id: `product-${i+1}`, category: panel ? "PANEL" : "ACCESSORY", name: panel ? `${["XS", "X3", "X2", "X1"][Math.floor(i/5)]} Panel ${i+1}` : ["Panel Adhesive", "Joint Tape", "Screws", "Sealant"][i%4], description: "Construction material", panelType: panel ? ["XS", "X3", "X2", "X1"][Math.floor(i/5)] : null,
    thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: ["WIRED", "V_SHAPE", "TWELVE", "REAR", "NON_WIRE", "NON_WIRE_V", "NON_WIRE_V_GROOVE"][i%7], wiredCode: "30", dryWeightPerM2: 110, lengthStepMm: 50, minLengthMm: 500, maxLengthMm: 3300,
    concreteDensityKgPerM3: i % 5 ? 1600 : null, minPcsPerBundle: 4, maxPcsPerBundle: 12, unitOfMeasure: panel ? "PC" : "BOX", unitWeightKg: panel ? null : 12.5,
    status: i % 7 === 0 ? "DRAFT" : i % 6 === 0 ? "INACTIVE" : "PUBLISHED", everPublished: i % 7 !== 0, source: i % 3 === 0 ? "BC" : "E_ORDERING", isImported: i % 3 === 0, notes: "", ImageUploadId: null, ImageUpload: i%3 ? null : { id: `image-${i}`, url: "assets/empty.svg", originalName: "product.svg", objectKey: "product.svg", isPublic: true }, createdAt: "2026-11-01T08:00:00Z", updatedAt: "2026-11-20T08:00:00Z", deletedAt: null };
  return { ...p, code: panel ? generatePanelCode(p) : `2${String(i+1).padStart(7,"0")}`, displaySpecification: panel ? panelSpecification(p) : "50pc/kit" };
});
