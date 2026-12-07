import { formatPlanningMeters } from "~/lib/production-planning-format";
import { useState } from "react";
import { Alert, Button, Empty, Form, Input, Modal, Select } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import { queries } from "~/queries";
import { V1DropdownProductMastersGetContextEnum } from "~/sdk";
import { getPanelLengthError, getPanelLengthRules } from "~/lib/order-panel-length";
import { isPositiveInteger } from "~/lib/production-plan-demo-bundles";
import { extraUsageMm, laneExtraError, type ExtraItem } from "~/lib/production-plan-demo-extras";
import type { DemoLane } from "~/lib/production-plan-demo-lanes";
import { generateItemCode } from "~/lib/utils";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import PlanningIntegerInput from "./planning-integer-input";

const meters = formatPlanningMeters;

/** Read server-filtered candidates and validate chosen length/PCS against current balance. */
export default function AddExtraModal({ lane, extras, onAdd, onClose, real, localProducts }: {
  localProducts?: import("./debug/production-planning-debug-fixtures").DebugProduct[];
  real?: boolean;
  lane: DemoLane; extras: ExtraItem[]; onAdd: (extra: ExtraItem) => void; onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [selected, setSelected] = useState<string>();
  const [length, setLength] = useState<number | null>(null);
  const [qty, setQty] = useState<number | null>(null);
  const used = extras.filter((row) => row.laneCode === lane.code).reduce((sum, row) => sum + extraUsageMm(row), 0);
  const available = lane.capacityMm - lane.usedMm - used;
  const filters = {
    context: V1DropdownProductMastersGetContextEnum.ProductionPlanning, category: "PANEL" as const, status: "PUBLISHED" as const,
    thicknessMm: lane.group.thicknessMm, diameterMm: lane.group.diameterMm, availableLengthMm: available,
    search: debouncedSearch, pageSize: 100,
  };
  const realQuery = useQuery({ ...queries.productionPlannings.products(filters), enabled: !!real && !localProducts, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const prototypeQuery = useQuery({ ...queries.products.dropdown(filters), enabled: !real && !localProducts, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const remoteQuery = real ? realQuery : prototypeQuery;
  const query = localProducts ? { ...remoteQuery, data: localProducts.filter(product =>
    product.thicknessMm === lane.group.thicknessMm && product.diameterMm === lane.group.diameterMm
    && product.minLengthMm <= available
    && `${product.code} ${product.name}`.toLowerCase().includes(debouncedSearch.toLowerCase())
  ).map(product => ({ ...product, displaySpecification: `${product.thicknessMm} mm panel` })), isError: false, isFetching: false } : remoteQuery;
  const [savedProduct, setSavedProduct] = useState<NonNullable<typeof query.data>[number]>();
  const product = query.data?.find((row) => row.id === selected) ?? savedProduct;
  const rules = product ? getPanelLengthRules(product) : null;
  const lengthError = product ? getPanelLengthError(length, product) : undefined;
  const preview = product?.code && length != null && !lengthError ? generateItemCode(product.code, length) : undefined;
  const itemCode = preview && preview !== product?.code && !preview.includes("XXXX") ? preview : undefined;
  const extra: ExtraItem | null = product?.id && product.code && itemCode && length != null && qty != null ? {
    kind: "EXTRA", id: `extra:${lane.code}:${product.id}:${length}`, laneCode: lane.code,
    ProductMasterId: product.id, category: "PANEL", itemCode, lengthMm: length, quantity: qty,
    snapProductCode: product.code, snapProductName: product.name ?? product.code, snapDisplaySpecification: product.displaySpecification ?? null,
    thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, panelType: product.panelType,
    widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, concreteDensityKgPerM3: product.concreteDensityKgPerM3,
    minLengthMm: product.minLengthMm, maxLengthMm: product.maxLengthMm, lengthStepMm: product.lengthStepMm,
  } : null;
  const error = extra && real && extra.quantity + (extras.find(row => row.id === extra.id)?.quantity ?? 0) > 65535
    ? "An Extra bundle supports up to 65,535 PCS."
    : extra ? laneExtraError(extra, lane, extras) : undefined;
  const valid = !!extra && !error && (!real || extra.quantity + (extras.find(row => row.id === extra.id)?.quantity ?? 0) <= 65535) && !query.isError && !query.isFetching;
  // Use the same validated draft as Add; invalid inputs must not produce capacity projections.
  const additional = valid && extra ? extraUsageMm(extra) : null;
  const prior = extras.find((row) => row.id === extra?.id);
  const options = new Map((query.data ?? []).flatMap((row) => row.id ? [[row.id, row] as const] : []));
  if (product?.id && !options.has(product.id)) options.set(product.id, product);

  /** Parent rechecks capacity atomically before merging a repeated bundle identity. */
  function add() {
    if (!valid || !extra) return;
    onAdd(extra);
    onClose();
  }

  return <Modal open width="min(800px, calc(100vw - 32px))" className="ppd-modal" style={{ top: 24 }}
    styles={{ body: { maxHeight: "calc(100dvh - 200px)", overflowY: "auto", scrollbarGutter: "stable" } }}
    title={`Add Extra - ${lane.code}`} okText="Add" okButtonProps={{ disabled: !valid }} onOk={add} onCancel={onClose}>
    <dl className="ppd-extra-capacity">
      <div><dt>Lane Group</dt><dd>{formatNumber(lane.group.thicknessMm)} x {formatNumber(lane.group.diameterMm)} mm</dd></div>
      <div><dt>Available Length</dt><dd>{meters(available)} m</dd></div>
    </dl>
    <Form layout="vertical" size="large" className="ppd-product-modal-fields" onFinish={add}>
      <Form.Item label="Product" htmlFor="extra-product" required extra={product?.name}>
        <Select id="extra-product" className="ppd-product-select" showSearch allowClear filterOption={false} virtual={false}
          placeholder="Select a product" value={selected} loading={query.isFetching} onSearch={setSearch}
          options={[...options].map(([value, row]) => ({ value, label: row.code || row.name, name: row.name }))}
          classNames={{ popup: { root: "ppd-product-select-popup" } }}
          optionRender={({ data }) => <div className="ppd-product-option"><strong>{data.name || data.label}</strong><span>{data.label}</span></div>}
          notFoundContent={query.isError ? "Products unavailable" : query.isFetching ? "Loading..." : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No matching products" />}
          onChange={(id) => { setSelected(id); setSavedProduct(id ? options.get(id) : undefined); setLength(null); setSearch(""); }} />
      </Form.Item>
      <Form.Item label="Length (mm)" htmlFor="extra-length" required validateStatus={product && length != null && lengthError ? "error" : undefined}
        help={product && length != null ? lengthError : undefined}
        extra={rules ? `${rules.min} - ${Math.min(rules.max, available)} mm, +${rules.step} mm` : undefined}>
        <PlanningIntegerInput id="extra-length" size="large" disabled={!rules} value={length} onChange={setLength} step={rules?.step ?? 1} placeholder="Enter panel length" />
      </Form.Item>
      <Form.Item label="Item Code" htmlFor="extra-item-code"><Input id="extra-item-code" value={itemCode ?? ""} placeholder="-" readOnly /></Form.Item>
      <Form.Item label="Product Dimension" htmlFor="extra-dimension"><Input id="extra-dimension" value={product?.displaySpecification ?? ""} placeholder="-" readOnly /></Form.Item>
      <Form.Item label="Qty (PCS)" htmlFor="extra-quantity" required validateStatus={qty != null && !isPositiveInteger(qty) ? "error" : undefined}
        help={qty != null && !isPositiveInteger(qty) ? "Enter a positive whole quantity." : undefined}>
        <PlanningIntegerInput id="extra-quantity" size="large" value={qty} onChange={setQty} placeholder="Enter quantity" />
      </Form.Item>
    </Form>
    {product && !rules && <Alert type="error" message="Panel length configuration is unavailable." />}
    {product && length != null && !lengthError && !itemCode && <Alert type="error" message={real ? "Unable to determine the item code. Check the product and panel length." : "Item code preview is unavailable."} />}
    {error && <Alert type="error" message={error} />}
    {prior && <Alert type="info" message={`Adds PCS to the existing extra bundle (${formatNumber(prior.quantity)} PCS).`} />}
    {query.isError && <Alert type="error" message="Unable to load products" action={<Button onClick={() => void query.refetch()}>Retry</Button>} />}
    <div className="ppd-extra-preview"><span>Used: {additional == null ? "-" : `${meters(additional)} m`}</span>
      <span>Remaining after Add: {additional == null ? "-" : `${meters(available - additional)} m`}</span></div>
  </Modal>;
}
