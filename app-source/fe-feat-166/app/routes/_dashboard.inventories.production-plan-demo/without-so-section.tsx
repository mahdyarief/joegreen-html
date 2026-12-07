import { memo, useState } from "react";
import { Alert, Button, Empty, Form, Input, Modal, Select, Table } from "antd";
import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "use-debounce";
import DeleteIcon from "~/assets/delete-icon";
import AddIcon from "~/assets/add-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { queries } from "~/queries";
import { V1DropdownProductMastersGetContextEnum } from "~/sdk";
import { getPanelLengthError, getPanelLengthRules } from "~/lib/order-panel-length";
import { isPositiveInteger } from "~/lib/production-plan-demo-bundles";
import { generateItemCode } from "~/lib/utils";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import LineDimension from "./line-dimension";
import PlanningIntegerInput from "./planning-integer-input";
import SectionHeading from "./section-heading";
import { productSourceError, type WithoutSoSource } from "./planning-state";

type Props = {
  localProducts?: import("./debug/production-planning-debug-fixtures").DebugProduct[];
  real?: boolean;
  rows: WithoutSoSource[];
  onAdd: (source: WithoutSoSource) => void;
  onRemove: (id: string) => void;
  onQty: (id: string, qty: number | null) => void;
};

function AddProductModal({ rows, onAdd, onClose, real, localProducts }: Pick<Props, "rows" | "onAdd" | "real" | "localProducts"> & { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const [selected, setSelected] = useState<string>();
  const [length, setLength] = useState<number | null>(null);
  const [lengthTouched, setLengthTouched] = useState(false);
  const [qty, setQty] = useState<number | null>(null);
  const [qtyTouched, setQtyTouched] = useState(false);
  const filters = {
    context: V1DropdownProductMastersGetContextEnum.ProductionPlanning,
    category: "PANEL" as const, status: "PUBLISHED" as const, search: debouncedSearch,
  };
  const realQuery = useQuery({ ...queries.productionPlannings.products(filters), enabled: !!real && !localProducts, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const prototypeQuery = useQuery({ ...queries.products.dropdown(filters), enabled: !real && !localProducts, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const remoteQuery = real ? realQuery : prototypeQuery;
  const query = localProducts ? { ...remoteQuery, data: localProducts.filter(product => `${product.code} ${product.name}`.toLowerCase().includes(debouncedSearch.toLowerCase())).map(product => ({ ...product, displaySpecification: `${product.thicknessMm} mm panel` })), isError: false, isFetching: false } : remoteQuery;
  const [savedProduct, setSavedProduct] = useState<NonNullable<typeof query.data>[number]>();
  const product = query.data?.find((row) => row.id === selected) ?? savedProduct;
  const lengthRules = product ? getPanelLengthRules(product) : null;
  const lengthError = product ? getPanelLengthError(length, product) : undefined;
  const validLength = length != null && !!product && !lengthError;
  const validQty = isPositiveInteger(qty) && (!real || qty <= 4294967295);
  const qtyError = qtyTouched && !validQty ? "Enter a positive whole quantity." : undefined;
  const visibleLengthError = !product ? undefined : !lengthRules
    ? "Panel length configuration is unavailable."
    : lengthTouched || length != null ? lengthError : undefined;
  const duplicate = rows.some((row) => row.ProductMasterId === product?.id && row.lengthMm === length);
  const preview = product?.code && validLength ? generateItemCode(product.code, length) : undefined;
  // The generator returns the input unchanged on invalid templates.
  const itemCode = preview && preview !== product?.code && !preview.includes("XXXX") ? preview : undefined;
  const options = new Map((query.data ?? []).flatMap((row) => row.id ? [[row.id, row] as const] : []));
  if (product?.id && !options.has(product.id)) options.set(product.id, product);
  const selectOptions = [...options].map(([value, row]) => ({
    value, label: row.code || row.name || "Unnamed product", name: row.name,
  }));

  function add() {
    if (!product?.id || !product.code || !validLength || !itemCode || duplicate || !validQty || query.isError || query.isFetching) return;
    onAdd({
      kind: "WITHOUT_SO", id: `without-so:${product.id}:${length}`, ProductMasterId: product.id,
      category: "PANEL", lengthMm: length, itemCode, qtyToPlan: qty,
      snapProductCode: product.code, snapProductName: product.name ?? product.code,
      snapDisplaySpecification: product.displaySpecification ?? null,
      thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, panelType: product.panelType,
      minPcsPerBundle: product.minPcsPerBundle, maxPcsPerBundle: product.maxPcsPerBundle,
      widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2,
      concreteDensityKgPerM3: product.concreteDensityKgPerM3,
    });
    onClose();
  }

  return <Modal open width="min(800px, calc(100vw - 32px))" className="ppd-modal" title="Add Product" okText="Add" onOk={add} onCancel={onClose}
    okButtonProps={{ disabled: !product?.id || !validLength || !itemCode || duplicate || !validQty || query.isError || query.isFetching }}>
    <Form layout="vertical" size="large" className="ppd-product-modal-fields" onFinish={add}>
      <Form.Item label="Product" htmlFor="without-so-product" required
        extra={product?.name && <span id="without-so-product-name">{product.name}</span>}>
        <Select<string | undefined, (typeof selectOptions)[number]> id="without-so-product" className="ppd-product-select"
          size="large" value={selected} showSearch allowClear filterOption={false} virtual={false} onSearch={setSearch}
          loading={query.isFetching} placeholder="Select a product" options={selectOptions}
          suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
          classNames={{ popup: { root: "ppd-product-select-popup" } }}
          optionRender={({ data }) => <div className="ppd-product-option">
            <strong>{data.name || data.label}</strong>
            {data.name && data.name !== data.label && <span>{data.label}</span>}
          </div>}
          notFoundContent={query.isFetching ? "Loading..." : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No products found" />}
          aria-describedby={product?.name ? "without-so-product-name" : undefined}
          onChange={(id) => { setSelected(id); setSavedProduct(id ? options.get(id) : undefined); setLength(null); setLengthTouched(false); setSearch(""); }} />
      </Form.Item>
      <Form.Item label="Length (mm)" htmlFor="without-so-length" required
        validateStatus={visibleLengthError ? "error" : undefined}
        help={visibleLengthError && <span id="without-so-length-error">{visibleLengthError}</span>}
        extra={lengthRules && <span id="without-so-length-note">{`(${lengthRules.min} - ${lengthRules.max}, +${lengthRules.step})`}</span>}>
        <PlanningIntegerInput id="without-so-length" size="large" value={length}
          onChange={(value) => { setLength(value); setLengthTouched(true); }} onBlur={() => setLengthTouched(true)}
          placeholder="Enter panel length" step={lengthRules?.step ?? 1} disabled={!product?.code || !lengthRules}
          aria-invalid={!!visibleLengthError} aria-describedby={visibleLengthError ? "without-so-length-error" : lengthRules ? "without-so-length-note" : undefined}
          status={visibleLengthError ? "error" : undefined} />
      </Form.Item>
      <Form.Item label="Item Code" htmlFor="without-so-item-code">
        <Input id="without-so-item-code" value={itemCode ?? ""} placeholder="-" readOnly />
      </Form.Item>
      <Form.Item label="Product Dimension" htmlFor="without-so-dimension">
        <Input id="without-so-dimension" value={product?.displaySpecification ?? ""} title={product?.displaySpecification ?? undefined} placeholder="-" readOnly />
      </Form.Item>
      <Form.Item label="Qty to Plan (PCS)" htmlFor="without-so-quantity" required
        validateStatus={qtyError ? "error" : undefined}
        help={qtyError && <span id="without-so-quantity-error">{qtyError}</span>}>
        <PlanningIntegerInput id="without-so-quantity" size="large" value={qty} placeholder="Enter quantity"
          onChange={(value) => { setQty(value); setQtyTouched(true); }} onBlur={() => setQtyTouched(true)}
          aria-invalid={!!qtyError} aria-describedby={qtyError ? "without-so-quantity-error" : undefined} />
      </Form.Item>
    </Form>
    {query.isError && <Alert type="error" message="Unable to load products" action={<Button onClick={() => void query.refetch()}>Retry</Button>} />}
    {validLength && !itemCode && <Alert type="error" message={real ? "Unable to determine the item code. Check the product and panel length." : "Item code preview is unavailable for this product."} />}
    {duplicate && <Alert type="error" message="This product and length are already in Product Without Sales Order." />}
  </Modal>;
}

function WithoutSoSection({ rows, onAdd, onRemove, onQty, real, localProducts }: Props) {
  const [open, setOpen] = useState(false);
  return <section className="ppd-section">
    <SectionHeading title="Product Without Sales Order" action={<Button color={real ? "primary" : undefined} variant={real ? "outlined" : undefined} icon={<AddIcon className="size-4" />} onClick={() => setOpen(true)}>Add Product</Button>} />
    <Table<WithoutSoSource> rowKey="id" pagination={false} size="middle" scroll={{ x: 900, y: 380 }}
      dataSource={rows} columns={[
        { title: "Product / Item Code", width: 270, render: (_, row) => <div><strong>{row.snapProductName}</strong><div className="ppd-secondary">{row.itemCode}</div></div> },
        { title: "Product Dimension", width: 240, render: (_, row) => <LineDimension line={row} /> },
        { title: "Length (mm)", width: 120, align: "right", render: (_, row) => formatNumber(row.lengthMm) },
        { title: "Qty to Plan (PCS)", width: 170, render: (_, row) => {
          const error = productSourceError(row);
          return <div><PlanningIntegerInput className="ppd-quantity-input" aria-label={`Qty to Plan for ${row.itemCode}`} value={row.qtyToPlan}
            status={error ? "error" : undefined} onChange={(qty) => onQty(row.id, qty)} />
            {error && <div className="ppd-error">{error}</div>}</div>;
        } },
        { title: "Action", width: 100, render: (_, row) => <Button danger type="text" title="Delete Row"
          aria-label={`Delete ${row.itemCode ?? row.snapProductName}`} icon={<DeleteIcon className="size-5" />}
          onClick={() => onRemove(row.id)} /> },
      ]} />
    {open && <AddProductModal real={real} localProducts={localProducts} rows={rows} onAdd={onAdd} onClose={() => setOpen(false)} />}
  </section>;
}

export default memo(WithoutSoSection);
