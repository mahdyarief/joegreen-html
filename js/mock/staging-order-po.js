// Mock only: use the staging BSO reference as the sample Customer PO base and the order's existing SSG suffix.
export function sampleCustomerPo(order) {
  const customerPoBase = order.customerPoBase || order.bcBlanketOrderNo || order.Project?.code;
  return { customerPoBase, customerPoNumber: order.customerPoNumber || `${customerPoBase}-${order.customerPoSuffix}` };
}
