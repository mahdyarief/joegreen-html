import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, App, Button, Checkbox, DatePicker, Empty, Input, Modal, Table, Tooltip, type TableProps } from "antd";
import { useQuery } from "@tanstack/react-query";
import { queries } from "~/queries";
import { ListPlanningSalesOrderCandidatesSelectionModeEnum, type PlanningSalesOrderCandidate as Candidate } from "~/sdk";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import { CheckOutlined, DeleteOutlined, DownOutlined, PlusOutlined, ThunderboltOutlined, UpOutlined } from "@ant-design/icons";
import Tag from "~/components/tag";
import { HeaderHint } from "~/components/production-planning-preview";
import { monitorHints, monitorTableClassName } from "~/components/sales-order-planning-monitor-controls";
import { formatPlanningCount } from "~/lib/production-planning-format";
import type { Dayjs } from "dayjs";
import dayjs from "~/lib/dayjs";
import type { PlanningOrder } from "~/lib/production-plan-demo-bundles";
import SectionHeading from "../_dashboard.inventories.production-plan-demo/section-heading";
import "../_dashboard.inventories.production-plan-demo/so-selection-prototype.css";

const textCell = (value: string | null | undefined, twoLines = false) => <Tooltip title={value || "-"} trigger={["hover", "focus"]}><span tabIndex={0} className={twoLines ? "ppd-so-two-line-label" : "block truncate"}>{value || "-"}</span></Tooltip>;

export default function RealSoSelection({ date, onDate, orders, onOrders, onExpandAll, allExpanded, locked, localCandidates, children }: {
  date: Dayjs | null; onDate: (date: Dayjs | null) => void;
  orders: PlanningOrder[]; onOrders: (orders: PlanningOrder[]) => void; children: ReactNode;
  onExpandAll: (expanded: boolean) => void;
  allExpanded: boolean;
  locked: boolean;
  /** Real-form debug only: bypass remote reads and filter/page this bounded local catalog. */
  localCandidates?: readonly Candidate[];
}) {
  const { modal } = App.useApp();
  const confirmation = useRef<{ destroy: () => void } | undefined>(undefined);
  useEffect(() => () => confirmation.current?.destroy(), []);
  const [mode, setMode] = useState<"normal" | "urgent">();
  const [pending, setPending] = useState<ReadonlyMap<number, Candidate>>(new Map());
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const commitSearch = useDebouncedCallback((value: string) => { setTerm(value); setPage(1); }, 500);
  useEffect(() => () => commitSearch.cancel(), [commitSearch]);
  const added = useMemo(() => new Set(orders.map(order => order.id)), [orders]);
  const slots = Math.max(0, 20 - orders.length);
  const cutoff = date?.isValid() && date.year() >= 1 && date.year() <= 9999 ? date.format("YYYY-MM-DD") : undefined;
  const local = localCandidates !== undefined;
  const localPage = useMemo(() => {
    if (!localCandidates || !mode || !cutoff) return undefined;
    const searchTerm = term.trim().toLowerCase();
    const records = localCandidates.filter(order => (mode === "normal" ? order.deliveryStartDate <= cutoff : order.deliveryStartDate > cutoff)
      && (order.orderCode.toLowerCase().includes(searchTerm) || (order.customerPoNumber ?? "").toLowerCase().includes(searchTerm)));
    return { count: records.length, records: records.slice((page - 1) * 10, page * 10) };
  }, [localCandidates, mode, cutoff, term, page]);
  const query = useQuery({ ...queries.productionPlannings.salesOrderCandidates({
    productionDueDate: cutoff ?? "",
    selectionMode: mode === "urgent" ? ListPlanningSalesOrderCandidatesSelectionModeEnum.Urgent : ListPlanningSalesOrderCandidatesSelectionModeEnum.Normal,
    search: term.trim() || undefined, page, pageSize: 10,
  }), enabled: Boolean(mode && cutoff) && !locked && !local, staleTime: 0, refetchOnMount: "always",
    refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false });
  const readError = !local && query.isError;
  const readPaused = !local && query.isPaused;
  const ready = Boolean(mode && cutoff && !locked && (local || (query.isSuccess && !query.isFetching && !query.isPaused)));
  const data = local ? localPage : query.data;
  const candidates = ready ? data?.records ?? [] : [];
  const pageChoices = candidates.filter(order => !added.has(order.id));
  const allFits = ready && new Set([...pending.keys(), ...pageChoices.map(order => order.id)]).size <= slots;
  useEffect(() => { if (locked) { commitSearch.cancel(); setMode(undefined); setPending(new Map()); } }, [locked, commitSearch]);
  const columns = useMemo<TableProps<Candidate>["columns"]>(() => [
    { title: "ORDER ID", width: 160, render: (_, row) => <div><div>{row.orderCode}</div>{added.has(row.id) && <Tooltip title="This sales order is already in Selected Sales Orders. Remove it there if needed." trigger={["hover", "focus"]}><span tabIndex={0} className="mt-1 inline-flex"><Tag dot={false} className="whitespace-nowrap text-xs"><CheckOutlined aria-hidden="true" />Already Added</Tag></span></Tooltip>}</div> },
    { title: "CUSTOMER PO", width: 130, ellipsis: true, render: (_, row) => textCell(row.customerPoNumber) },
    { title: "PROJECT", width: 240, render: (_, row) => row.Project ? <div><div className="text-xs text-neutral-60">{row.Project.code?.trim() || "-"}</div>{textCell(row.Project.name, true)}</div> : "-" },
    { title: "COMPANY NAME", width: 220, render: (_, row) => textCell(row.Project?.Customer?.company, true) },
    { title: <span>DELIVERY<br />START DATE</span>, width: 130, render: (_, row) => dayjs(row.deliveryStartDate).format("YYYY-MM-DD") },
    { title: <HeaderHint label={<span>PANEL<br />LINES</span>} hint={monitorHints.panelLines} />, width: 95, align: "right", render: (_, row) => formatPlanningCount(row.panelLineCount) },
    { title: <HeaderHint label="FULL" hint={monitorHints.full} />, width: 85, align: "right", render: (_, row) => formatPlanningCount(row.fullLineCount) },
    { title: <HeaderHint label="PARTIAL" hint={monitorHints.partial} />, width: 100, align: "right", render: (_, row) => formatPlanningCount(row.partialLineCount) },
    { title: <HeaderHint label={<span>NOT<br />PLANNED</span>} hint={monitorHints.notPlanned} />, width: 116, align: "right", render: (_, row) => formatPlanningCount(row.notPlannedLineCount) },
  ], [added]);
  function open(next: "normal" | "urgent") { if (locked) return; commitSearch.cancel(); setPending(new Map()); setSearch(""); setTerm(""); setPage(1); setMode(next); }
  function close() { commitSearch.cancel(); setMode(undefined); setPending(new Map()); }
  function clear() {
    if (locked) return;
    confirmation.current?.destroy();
    confirmation.current = modal.confirm({
      className: "ppd-modal",
      centered: true,
      width: 480,
      title: "Clear Selected Sales Orders?",
      content: <div className="space-y-3 text-base text-neutral-80">
        <p>Clear all <strong>{formatPlanningCount(orders.length)} selected sales orders</strong> from this planning?</p>
        <p>Their selected lines, requested quantities and related Bundle, Lane and Extra calculations will be cleared.</p>
        <p>Without Sales Order inputs will be kept.</p>
      </div>,
      okText: "Clear All SO",
      cancelText: "Cancel",
      okButtonProps: { danger: true },
      autoFocusButton: "cancel",
      onOk: () => { if (!locked) onOrders([]); },
    });
  }
  return <>
    <section className="ppd-section">
      <SectionHeading title="Planning Information" />
      <div className="ppd-selection-information">
      <div className="ppd-field"><label className="ppd-field-label" htmlFor="selection-date">Production Due Date <span>*</span></label>
        <DatePicker disabled={locked} id="selection-date" aria-required="true" status={!cutoff ? "error" : undefined} value={date} format="YYYY-MM-DD" onChange={next => { if (next?.format("YYYY-MM-DD") !== date?.format("YYYY-MM-DD")) { commitSearch.cancel(); setMode(undefined); setPending(new Map()); } onDate(next); }} />
      </div>
      <div className="ppd-selection-entry-actions">
        <Button type="primary" icon={<PlusOutlined />} className="font-semibold" disabled={locked || !cutoff || !slots} onClick={() => open("normal")}>Select Sales Orders</Button>
        <Button color="primary" variant="outlined" icon={<ThunderboltOutlined />} className="font-semibold" disabled={locked || !cutoff || !slots} onClick={() => open("urgent")}>Select Urgent Sales Orders</Button>
      </div>
      </div>
    </section>
    <section className="ppd-section">
      <SectionHeading title="Selected Sales Orders" badge={<span>{orders.length} SO</span>} action={<div className="flex flex-wrap items-center gap-2">
        <Button icon={allExpanded ? <UpOutlined /> : <DownOutlined />} disabled={locked || !orders.length} onClick={() => onExpandAll(!allExpanded)}>{allExpanded ? "Collapse All" : "Expand All"}</Button>
        <Tooltip title="Remove all selected SOs and their requested quantities" trigger={["hover", "focus"]}><Button type="primary" danger icon={<DeleteOutlined />} disabled={locked || !orders.length} onClick={clear}>Clear All Sales Orders</Button></Tooltip>
      </div>} />
      {!orders.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No sales orders selected" />}
      {children}
    </section>
    <Modal className="ppd-modal ppd-so-selection-modal" open={!!mode} width={1400} style={{ maxWidth: "calc(100vw - 32px)", top: 32 }} styles={{ body: { height: "min(720px, calc(100dvh - 230px))", overflowY: "auto", scrollbarGutter: "stable" } }} title={mode === "urgent" ? "Select Urgent Sales Orders" : "Select Sales Orders"} onCancel={close} footer={<div className="ppd-so-modal-footer">
      <div aria-live="polite" aria-atomic="true" className="text-left">
        <div className="font-semibold text-neutral-90">{formatPlanningCount(pending.size)} {pending.size === 1 ? "sales order" : "sales orders"} selected</div>
        <div className="mt-1 text-sm text-neutral-60">Total after adding: <strong className="text-neutral-90">{formatPlanningCount(orders.length + pending.size)} / 20</strong></div>
      </div>
      <div className="ppd-so-modal-actions">
        <Button type="primary" danger disabled={locked || !pending.size} onClick={() => setPending(new Map())}>Clear Selection</Button>
        <Button onClick={close}>Cancel</Button>
        <Button type="primary" disabled={!ready || !pending.size || pending.size > slots} onClick={() => { if (!ready) return; onOrders([...orders, ...[...pending.values()].filter(order => !added.has(order.id))]); close(); }}>Add Selected</Button>
      </div>
    </div>}>
      <div className="mb-4 rounded-lg border border-neutral-30 bg-neutral-10 px-4 py-3">
        <p className="text-base font-medium text-neutral-90">Delivery starts {mode === "urgent" ? "after" : "on or before"} <strong>{date?.format("DD MMM YYYY")}</strong></p>
        <p className="mt-1 text-sm text-neutral-60">{mode === "urgent" ? "Select urgent orders for earlier production." : "Select outstanding orders to include in this planning."}</p>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input variant="filled" prefix={<SearchIcon className="size-6" />} allowClear maxLength={150} aria-label="Search Order ID or Customer PO" placeholder="Search Order ID or Customer PO" value={search} onChange={event => { setSearch(event.target.value); commitSearch(event.target.value); }} className="w-full sm:flex-1 sm:min-w-64" />
        <div className="whitespace-nowrap rounded-lg border border-neutral-30 px-3 py-2 text-sm text-neutral-60" aria-live="polite">Available slots: <strong className="text-base text-neutral-90">{formatPlanningCount(Math.max(0, slots - pending.size))}</strong></div>
      </div>
      {readError && <Alert className="my-3" type="error" showIcon message="Unable to load sales orders" action={<Button disabled={locked} onClick={() => void query.refetch()}>Retry</Button>} />}
      {readPaused && <Alert className="my-3" type="warning" showIcon message="Waiting for a connection before sales orders can load." />}
      <Table<Candidate> className={`${monitorTableClassName} ppd-so-compact-table`} size="small" rowKey="id" tableLayout="fixed" loading={!local && Boolean(mode) && (query.isPending || query.isFetching)} scroll={{ x: 1320, y: 420 }} dataSource={candidates}
        locale={{ emptyText: readError ? "Sales orders unavailable" : term.trim() ? "No matching sales orders" : "No outstanding sales orders for this date" }}
        rowSelection={{ columnWidth: 44, selectedRowKeys: [...pending.keys()], preserveSelectedRowKeys: true, hideSelectAll: !allFits,
          columnTitle: !allFits ? <span title={ready ? "Select rows individually within the remaining SO limit" : "Wait for sales orders to load"}><Checkbox disabled aria-label={ready ? "Select all unavailable: insufficient SO slots" : "Select all unavailable: sales orders are not ready"} /></span> : undefined,
          getCheckboxProps: order => ({ disabled: !ready || added.has(order.id) || (!pending.has(order.id) && pending.size >= slots) }),
          onChange: keys => {
            if (!ready) return;
            const ids = keys.map(Number).filter(id => !added.has(id));
            if (ids.length > slots) return;
            setPending(previous => {
              const next = new Map<number, Candidate>();
              for (const id of ids) {
                const row = candidates.find(candidate => candidate.id === id) ?? previous.get(id);
                if (row) next.set(id, row);
              }
              return next;
            });
          },
        }}
        columns={columns} pagination={{ current: page, pageSize: 10, total: data?.count ?? 0, simple: true, showQuickJumper: true, hideOnSinglePage: false,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`, showSizeChanger: false, onChange: setPage }} />
    </Modal>
  </>;
}
