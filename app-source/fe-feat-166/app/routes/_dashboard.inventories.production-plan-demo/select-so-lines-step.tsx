import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import { Alert, App, Button, Checkbox, DatePicker, Empty, Select, Table, Tag, Tooltip } from "antd";
import type { Dayjs } from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { useDebounce } from "use-debounce";
import { queries } from "~/queries";
import SectionHeading from "./section-heading";
import LineDimension from "./line-dimension";
import PlanningIntegerInput from "./planning-integer-input";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import { demoLongSoHeaderProject } from "~/lib/production-plan-demo-fixtures";
import {
  isPositiveInteger, type SalesOrderLine, type PlanningOrder,
} from "~/lib/production-plan-demo-bundles";
import { remainingQty, salesSourceError, type OrderLoad, type SalesOrderSource } from "./planning-state";

const queryOptions = { staleTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false };

type OrderLinesProps = {
  expansionRequest?: { expanded: boolean; revision: number };
  onExpansionChange?: (orderId: number, expanded: boolean) => void;
  onRemoveOrder?: (orderId: number) => void;
  deliveryPeriod?: string;
  localLines?: SalesOrderLine[];
  localOnly?: boolean;
  initiallyExpanded?: boolean;
  preserveSaved?: boolean;
  real?: boolean;
  order: PlanningOrder;
  previewLongHeader: boolean;
  sources: SalesOrderSource[];
  onLoad: (orderId: number, load: OrderLoad) => void;
  onCheck: (id: string, checked: boolean) => void;
  onCheckOrder: (orderId: number, checked: boolean) => void;
  onQty: (id: string, qty: number | null) => void;
};

const OrderLines = memo(function OrderLines({ order, previewLongHeader, sources, onLoad, onCheck, onCheckOrder, onQty, real = false, preserveSaved = false, localLines, localOnly = false, initiallyExpanded, onRemoveOrder, deliveryPeriod, expansionRequest, onExpansionChange }: OrderLinesProps) {
  const [expanded, setExpanded] = useState(initiallyExpanded ?? expansionRequest?.expanded ?? true);
  useEffect(() => { if (expansionRequest) setExpanded(expansionRequest.expanded); }, [expansionRequest]);
  const [loadRequested, setLoadRequested] = useState(!preserveSaved);
  const project = previewLongHeader ? demoLongSoHeaderProject : order.Project;
  const realQuery = useQuery({ ...queries.productionPlannings.salesOrderLines(order.id), ...queryOptions, enabled: !localOnly && real && !localLines && loadRequested });
  const prototypeQuery = useQuery({ ...queries.orders.planningItems(order.id), ...queryOptions, enabled: !localOnly && !real && !localLines && loadRequested });
  const remoteQuery = real ? realQuery : prototypeQuery;
  const missingLocal = localOnly && !localLines;
  const query = localOnly || localLines ? { ...remoteQuery, data: localLines, isError: missingLocal, isPending: false, isFetching: false, isPaused: false, dataUpdatedAt: 0, errorUpdatedAt: 0 } : remoteQuery;
  const lines = useMemo<SalesOrderLine[]>(() => (query.data ?? []).map((line) => ({
    ...line, orderId: order.id, orderCode: order.orderCode,
  })), [query.data, order.id, order.orderCode]);

  const readError = (loadRequested || missingLocal) && query.isError;
  const loading = loadRequested && (query.isPending || query.isFetching || query.isPaused);
  const { dataUpdatedAt, errorUpdatedAt } = query;
  const { selectedCount, selectableCount, allSelected, visibleSources } = useMemo(() => {
    let selected = 0, selectable = 0, selectedEligible = 0;
    const visible: SalesOrderSource[] = [];
    for (const source of sources) {
      const remaining = remainingQty(source);
      if (source.checked) selected++;
      if (!source.unavailable && isPositiveInteger(remaining)) {
        selectable++;
        if (source.checked) selectedEligible++;
      }
      if (source.checked || remaining !== 0) visible.push(source);
    }
    return { selectedCount: selected, selectableCount: selectable,
      allSelected: selected > 0 && selectedEligible === selectable, visibleSources: visible };
  }, [sources]);

  // Publish readiness and the corresponding rows together, never from a refetch promise.
  useEffect(() => {
    if (!loadRequested && !missingLocal) return;
    onLoad(order.id, loading ? { status: "loading" } : readError ? { status: "error" } : { status: "ready", lines });
  }, [order.id, loadRequested, missingLocal, loading, readError, lines, dataUpdatedAt, errorUpdatedAt, onLoad]);

  const refreshButton = <Button size={real ? "small" : undefined} color={real ? "primary" : undefined} variant={real ? "outlined" : undefined} icon={real ? <ReloadOutlined /> : undefined} aria-label={`Refresh lines for ${order.orderCode}`} onClick={() => { if (localOnly || localLines) { onLoad(order.id, missingLocal ? { status: "error" } : { status: "ready", lines }); return; } onLoad(order.id, { status: "loading" }); if (loadRequested) void query.refetch(); else setLoadRequested(true); }} loading={query.isFetching}>{onRemoveOrder ? undefined : "Refresh Lines"}</Button>;

  return <details className={`ppd-order${onRemoveOrder ? " ppd-selection-order" : ""}`} open={expanded} onToggle={event => { const open = event.currentTarget.open; setExpanded(open); onExpansionChange?.(order.id, open); }}>
    <summary><span className={onRemoveOrder ? "ppd-so-header-layout" : undefined}><span>{order.orderCode} / Customer PO: {order.customerPoNumber?.trim() || "-"} <Tag>{formatNumber(selectedCount)} lines selected</Tag></span>{onRemoveOrder && <span className="ppd-so-header-actions" onClick={event => { event.preventDefault(); event.stopPropagation(); }}><Tooltip title="Refresh Lines" trigger={["hover", "focus"]}>{refreshButton}</Tooltip><Tooltip title="Remove SO" trigger={["hover", "focus"]}><Button size="small" danger icon={<DeleteOutlined />} aria-label={`Remove ${order.orderCode} from planning`} onClick={() => onRemoveOrder(order.id)} /></Tooltip></span>}</span></summary>
    {previewLongHeader && <Tag className="ppd-header-sample" color="gold">Sample labels</Tag>}
    <dl className={`ppd-order-metadata${deliveryPeriod ? " ppd-selection-metadata" : ""}`}>
      <div>
        <dt>Project</dt>
        <dd><strong>{project?.name?.trim() || "-"}</strong><span>Project Code: {project?.code?.trim() || "-"}</span></dd>
      </div>
      <div>
        <dt>Customer</dt>
        <dd><strong>{project?.Customer?.company?.trim() || "-"}</strong><span>Customer Code: {project?.Customer?.registrationNumber?.trim() || "-"}</span></dd>
      </div>
      {deliveryPeriod && <div><dt>Delivery Period</dt><dd>{deliveryPeriod}</dd></div>}
    </dl>
    {!onRemoveOrder && <div className="ppd-order-toolbar">{refreshButton}</div>}
    {loadRequested && query.isPaused && <Alert type="warning" showIcon message="Order line refresh paused" description="Waiting for a connection before planning can continue." />}
    {readError && <Alert type="error" showIcon message={missingLocal ? "Local debug lines are unavailable" : "Unable to load order lines"} description={missingLocal ? "Select the debug preset again to restore its local fixture." : "Refresh the order or uncheck its selected lines before continuing."} />}
    <Table<SalesOrderSource> virtual
      rowKey={(source) => source.line.id} pagination={false} size="middle" scroll={{ x: 1130, y: 380 }}
      loading={!query.isPaused && loading} dataSource={visibleSources}
      locale={{ emptyText: readError ? "Order lines unavailable" : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No matching panel lines" /> }}
      columns={[
        {
          title: <Checkbox
            aria-label={`Select all lines for ${order.orderCode}`}
            checked={allSelected}
            indeterminate={selectedCount > 0 && !allSelected}
            disabled={loading || readError || (selectableCount === 0 && selectedCount === 0)}
            onChange={(event) => onCheckOrder(order.id, event.target.checked)}
          />,
          width: 75,
          render: (_, source) => <Checkbox aria-label={`Select ${source.line.itemCode ?? source.line.snapProductCode}`} checked={source.checked} disabled={!source.checked && (loading || readError || !isPositiveInteger(remainingQty(source)))} onChange={(event) => onCheck(source.line.id, event.target.checked)} />,
        },
        { title: "Product / Item Code", width: 250, render: (_, source) => <div><strong>{source.line.snapProductName}</strong><div className="ppd-secondary">{source.line.itemCode ?? source.line.snapProductCode}</div>{source.line.displayOrder != null && <div className="ppd-secondary">Line {formatNumber(source.line.displayOrder)}</div>}{salesSourceError(source) && <div className="ppd-error">{salesSourceError(source)}</div>}</div> },
        { title: "Product Dimension", width: 240, render: (_, { line }) => <LineDimension line={line} /> },
        { title: "Length (mm)", width: 125, align: "right", render: (_, { line }) => isPositiveInteger(line.lengthMm) ? formatNumber(line.lengthMm) : "Unavailable" },
        { title: <span>Sales Order<br />Qty (PCS)</span>, width: 155, align: "right", render: (_, { line }) => line.quantity == null ? "Unavailable" : formatNumber(line.quantity) },
        { title: <span>Remaining<br />to Plan (PCS)</span>, width: 140, align: "right", render: (_, source) => source.unavailable || remainingQty(source) == null ? "Unavailable" : formatNumber(remainingQty(source)) },
        { title: "Qty to Plan (PCS)", width: 145, render: (_, source) => <PlanningIntegerInput className="ppd-quantity-input" aria-label={`Qty to Plan for ${source.line.itemCode ?? source.line.snapProductCode}`} value={source.qtyToPlan} disabled={!source.checked || source.unavailable || loading || readError} status={source.checked && salesSourceError(source) ? "error" : undefined} onChange={(qty) => onQty(source.line.id, qty)} /> },
      ]}
    />
  </details>;
}, (previous, next) =>
  previous.localOnly === next.localOnly && previous.initiallyExpanded === next.initiallyExpanded && previous.localLines === next.localLines && previous.preserveSaved === next.preserveSaved && previous.real === next.real && previous.order === next.order && previous.previewLongHeader === next.previewLongHeader && previous.onLoad === next.onLoad
  && previous.onRemoveOrder === next.onRemoveOrder && previous.deliveryPeriod === next.deliveryPeriod
  && previous.expansionRequest === next.expansionRequest
  && previous.onExpansionChange === next.onExpansionChange
  && previous.onCheck === next.onCheck && previous.onCheckOrder === next.onCheckOrder && previous.onQty === next.onQty
  // The reducer keeps unchanged row references, even when another order is edited.
  && previous.sources.length === next.sources.length
  && previous.sources.every((source, index) => source === next.sources[index]),
);

type Props = Omit<OrderLinesProps, "order" | "previewLongHeader"> & {
  collapsedOrderIds?: ReadonlySet<number>;
  localOrders?: PlanningOrder[];
  localOrderLines?: Map<number, SalesOrderLine[]>;
  selectionPreview?: boolean;
  headerLookupEnabled?: boolean;
  deliveryPeriods?: ReadonlyMap<number, string>;
  initialEditOrders?: ReadonlySet<number>;
  date: Dayjs | null;
  onDate: (date: Dayjs | null) => void;
  orders: PlanningOrder[];
  onOrders: (orders: PlanningOrder[]) => void;
  onOrderHeaders: (headers: PlanningOrder[]) => void;
};

export default function SelectSoLinesStep({ date, onDate, orders, onOrders, onOrderHeaders, sources, real = false, initialEditOrders, localOrders, localOrderLines, selectionPreview = false, headerLookupEnabled = true, deliveryPeriods, collapsedOrderIds, ...lineProps }: Props) {
  const { modal } = App.useApp();
  const confirmation = useRef<{ destroy: () => void } | undefined>(undefined);
  useEffect(() => () => confirmation.current?.destroy(), []);
  const [searchParams] = useSearchParams();
  const previewLongHeader = !real && searchParams.get("previewSoHeader") === "long";
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const realQuery = useQuery({ ...queries.productionPlannings.salesOrders(debouncedSearch), ...queryOptions, enabled: headerLookupEnabled && real && !localOrders });
  const prototypeQuery = useQuery({ ...queries.orders.planningDropdown(debouncedSearch), ...queryOptions, enabled: headerLookupEnabled && !real && !localOrders });
  const remoteQuery = real ? realQuery : prototypeQuery;
  const localHeaders = useMemo(() => localOrders?.filter(order => `${order.orderCode} ${order.customerPoNumber ?? ""}`.toLowerCase().includes(debouncedSearch.toLowerCase())), [localOrders, debouncedSearch]);
  const query = localOrders ? { ...remoteQuery, data: localHeaders, isFetching: false, isError: false } : remoteQuery;
  const headers = useMemo<PlanningOrder[]>(() => (headerLookupEnabled ? query.data ?? [] : []).flatMap((row) =>
    isPositiveInteger(row.id) && row.orderCode
      ? [{ id: row.id, orderCode: row.orderCode, customerPoNumber: row.customerPoNumber, Project: row.Project }]
      : [],
  ), [query.data, headerLookupEnabled]);

  // Store refreshed labels before a different search window drops the selected SO from its results.
  useEffect(() => { onOrderHeaders(headers); }, [headers, onOrderHeaders]);

  const sourcesByOrder = useMemo(() => {
    const grouped = new Map<number, SalesOrderSource[]>();
    for (const source of sources) {
      const id = source.line.orderId;
      const group = grouped.get(id);
      if (group) group.push(source);
      else grouped.set(id, [source]);
    }
    return grouped;
  }, [sources]);
  // Selected orders remain available when the searchable result window changes.
  const options = useMemo(() => {
    const merged = new Map<number, PlanningOrder>(orders.map((order) => [order.id, order]));
    for (const header of headers) merged.set(header.id, header);
    return merged;
  }, [orders, headers]);
  const removeOrder = useCallback((orderId: number) => {
    const order = orders.find(row => row.id === orderId);
    if (!order) return;
    confirmation.current?.destroy();
    confirmation.current = modal.confirm({
      className: "ppd-modal",
      centered: true,
      width: 480,
      title: "Remove Sales Order?",
      content: <div className="space-y-3 text-base text-neutral-80">
        <p>Remove <strong>{order.orderCode}</strong> from this planning?</p>
        <p>Its selected lines and requested quantities will be removed. Related Bundle, Lane and Extra calculations will be cleared.</p>
        <p>Other selected sales orders and Without Sales Order inputs will be kept.</p>
      </div>,
      okText: "Remove SO",
      cancelText: "Cancel",
      okButtonProps: { danger: true },
      autoFocusButton: "cancel",
      onOk: () => onOrders(orders.filter(row => row.id !== orderId)),
    });
  }, [modal, orders, onOrders]);

  return <>
    {!selectionPreview && <section className="ppd-section">
      <SectionHeading title="Planning Information" />
      <div className="ppd-fields">
        <div className="ppd-field">
          <label className="ppd-field-label" htmlFor="planning-date">Production Due Date <span>*</span></label>
          <DatePicker id="planning-date" value={date} onChange={onDate} format="YYYY-MM-DD" aria-required="true" status={!date?.isValid() ? "error" : undefined} />
        </div>
        <div className="ppd-field">
          <label className="ppd-field-label" htmlFor="planning-orders">Sales Orders</label>
          <Select<number[]>
            id="planning-orders" mode="multiple" maxCount={real ? 100 : undefined} showSearch filterOption={false} maxTagCount="responsive"
            placeholder="Select sales orders" value={orders.map((order) => order.id)}
            loading={query.isFetching} onSearch={setSearch}
            onChange={(ids) => onOrders(ids.flatMap((id) => { const order = options.get(id); return order ? [order] : []; }))}
            options={[...options.values()].map((order) => ({ value: order.id, label: `${order.orderCode} / PO: ${order.customerPoNumber?.trim() || "-"}` }))}
            notFoundContent={query.isFetching ? "Loading..." : query.isError ? "Sales orders unavailable" : "No matching sales orders"}
          />
        </div>
      </div>
      {query.isError && <Alert className="ppd-alert" type="error" showIcon message="Unable to load sales orders" action={<Button onClick={() => { void query.refetch(); }}>Retry</Button>} />}
    </section>}
      <section className={selectionPreview ? "ppd-selection-lines" : "ppd-section"}>
      {!selectionPreview && <SectionHeading title="Sales Order Lines" />}
      {!orders.length && !selectionPreview && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No sales orders selected" />}
      {orders.map((order) => <OrderLines key={order.id} order={order} real={real} initiallyExpanded={collapsedOrderIds ? !collapsedOrderIds.has(order.id) : undefined} localLines={localOrderLines?.get(order.id)} preserveSaved={initialEditOrders?.has(order.id)} previewLongHeader={previewLongHeader} sources={sourcesByOrder.get(order.id) ?? []} {...lineProps} deliveryPeriod={deliveryPeriods?.get(order.id)} onRemoveOrder={selectionPreview ? removeOrder : undefined} />)}
    </section>
  </>;
}
