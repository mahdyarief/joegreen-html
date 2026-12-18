// Shared helper for resolving the Product Dimension (display specification) consistently.
// Priority: displaySpecification -> snapDisplaySpecification -> Product Master (by ProductMasterId).
// Returns "-" only when no valid value is available.

export const isValidDisplaySpecification = value =>
  typeof value === "string" && value.trim() !== "" && value.trim() !== "-";

export function resolveDisplaySpecification(source, products = []) {
  if (isValidDisplaySpecification(source?.displaySpecification)) return source.displaySpecification.trim();
  if (isValidDisplaySpecification(source?.snapDisplaySpecification)) return source.snapDisplaySpecification.trim();
  if (isValidDisplaySpecification(source?.ProductMaster?.displaySpecification)) return source.ProductMaster.displaySpecification.trim();
  const product = Array.isArray(products) ? products.find(item => item?.id === source?.ProductMasterId) : null;
  if (isValidDisplaySpecification(product?.displaySpecification)) return product.displaySpecification.trim();
  return "-";
}

export function normalizeDisplaySpecification(source, products = []) {
  const resolved = resolveDisplaySpecification(source, products);
  if (source && resolved !== "-") source.displaySpecification = resolved;
  return resolved;
}

export function normalizePlanningSources(planningOrSources, products = []) {
  const sources = Array.isArray(planningOrSources)
    ? planningOrSources
    : planningOrSources?.sources;
  if (!Array.isArray(sources)) return planningOrSources;
  for (const source of sources) normalizeDisplaySpecification(source, products);
  return planningOrSources;
}
