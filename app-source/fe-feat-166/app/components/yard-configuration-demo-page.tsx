import { useState } from "react";
import { Alert, App, Button, ConfigProvider, Form, Input, InputNumber, Select, Table } from "antd";
import { useNavigate, useParams } from "react-router";
import PageTitle from "~/components/page-title";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import Tag from "~/components/tag";
import { Can } from "~/components/can";
import { formatNumber } from "~/lib/utils";
import { yardResourceGroups, yardCapacity, reconcileYardLanes, type YardConfiguration, type YardLaneView } from "~/lib/yard-configuration-demo";
import { useYardDemo } from "~/lib/use-yard-demo";
import "./yard-configuration-demo.css";

const base = "/master-data/yard-configuration";
type Fields = { code: string; name: string; status: YardConfiguration["status"] };
const positiveCapacity = (value: unknown): value is number => typeof value === "number"
  && Number.isFinite(value) && value >= 0.001 && Number.isSafeInteger(Math.round(value * 1000));
const meters = (value: number) => formatNumber(value, { maximumFractionDigits: 3 });
const laneStatuses: YardLaneView["laneStatus"][] = ["Configured", "New", "Needs Configuration", "Missing from BC"];

/** One Save commits all lane capacities; the helper is never stored as a master field. */
export default function YardDemoPage({ mode }: { mode: "create" | "edit" | "detail" }) {
  const { id } = useParams();
  return <YardDemoForm key={`${mode}:${id ?? "new"}`} mode={mode} />;
}

/** Remount draft input state when the route identity changes, not on store updates. */
function YardDemoForm({ mode }: { mode: "create" | "edit" | "detail" }) {
  const { id } = useParams();
  const { records, save } = useYardDemo();
  const record = records.find((row) => row.code === id);
  const navigate = useNavigate();
  const { notification } = App.useApp();
  const [form] = Form.useForm<Fields>();
  const code = Form.useWatch("code", form) ?? record?.code;
  const yardStatus = Form.useWatch("status", form) ?? record?.status ?? "ACTIVE";
  const detail = mode === "detail";
  const [helper, setHelper] = useState<number | null>(null);
  const [capacities, setCapacities] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(record ? reconcileYardLanes(record.code, record.lanes)
      .filter((lane) => lane.laneStatus === "Configured").map((lane) => [lane.no, lane.capacity]) : []));
  const [saving, setSaving] = useState(false);
  const [laneStatus, setLaneStatus] = useState<YardLaneView["laneStatus"]>();
  const lanes = reconcileYardLanes(code ?? "", record?.lanes);
  // Filter presentation only; validation, totals and Save always use every lane.
  const visibleLanes = laneStatus ? lanes.filter((lane) => lane.laneStatus === laneStatus) : lanes;
  const eligible = lanes.filter((lane) => lane.laneStatus !== "Missing from BC");
  const missingCount = lanes.length - eligible.length;
  const unconfiguredCount = eligible.filter((lane) => lane.laneStatus !== "Configured").length;
  const availableYards = Object.entries(yardResourceGroups).filter(([key, resources]) => resources.length > 0 && !records.some((row) => row.code === key));
  // Clearing a customized value must not make it eligible for bulk overwrite again.
  const newLanes = eligible.filter((lane) => !Object.hasOwn(capacities, lane.no));
  const filled = eligible.filter((lane) => positiveCapacity(capacities[lane.no])).length;
  const configured = lanes.map(({ laneStatus, ...lane }) => ({ ...lane,
    capacity: laneStatus === "Missing from BC" ? null : capacities[lane.no] ?? null,
    missing: laneStatus === "Missing from BC" }));
  const total = yardCapacity(detail ? lanes.map((lane) => ({ ...lane, missing: lane.laneStatus === "Missing from BC" })) : configured);
  const complete = filled === eligible.length && Number.isSafeInteger(Math.round(total * 1000))
    && (eligible.length > 0 || (mode === "edit" && yardStatus === "INACTIVE"));
  const title = mode === "create" ? "Create Yard Configuration" : detail ? "Yard Configuration" : "Edit Yard Configuration";
  if (mode !== "create" && !record) return <><PageTitle title="Yard Configuration" backUrl={base} /><div className="section py-6"><Alert type="warning" message="Yard configuration not found" /></div></>;
  const value = (label: string, content: React.ReactNode) => <div className="min-w-0"><dt className="text-body-1 text-neutral-60 mb-2">{label}</dt><dd className="text-subtitle-2 font-semibold wrap-break-words">{content}</dd></div>;
  const laneTable = <section className="yard-config-lanes border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><h3 className="text-subtitle-1 font-bold">Lanes</h3><div className="flex flex-wrap gap-3 text-body-1 text-neutral-60"><span>Available from BC: {formatNumber(eligible.length)}</span>{mode !== "create" && unconfiguredCount > 0 && <span className="text-amber-700">New / Returning: {formatNumber(unconfiguredCount)}</span>}{missingCount > 0 && <span className="text-red-600">Missing from BC: {formatNumber(missingCount)}</span>}</div></div>
    {mode !== "create" && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-4">
      <ConfigProvider theme={{ components: { Select: { controlHeightSM: 40, controlPaddingHorizontalSM: 19 } } }}>
        <Select<YardLaneView["laneStatus"]> aria-label="Filter lane status" size="small" variant="filled" className="w-56! max-w-full" placeholder="All Lane Statuses" allowClear value={laneStatus} onChange={setLaneStatus}
          options={laneStatuses.map((status) => ({ value: status, label: status }))} />
      </ConfigProvider>
      <span className="text-body-1 text-neutral-60 whitespace-nowrap tabular-nums">{formatNumber(visibleLanes.length)} of {formatNumber(lanes.length)} lanes</span>
    </div>}
    <Table<YardLaneView> tableLayout="fixed" rowKey="no" dataSource={visibleLanes} size="small" rowClassName={(lane) => lane.laneStatus === "Missing from BC" ? "yard-config-missing-row" : ""} locale={{ emptyText: laneStatus ? "No lanes match this status." : code ? "No lanes available." : "Select a yard to view its lanes." }} scroll={{ x: mode === "create" ? 600 : 800, y: 440 }} pagination={false} columns={[
      { title: "LANE CODE", dataIndex: "no", width: 120 },
      { title: "LANE NAME", dataIndex: "name", render: (name: string) => <span className="wrap-break-words">{name}</span> },
      ...(mode === "create" ? [] : [{ title: "STATUS", width: 190, render: (_: unknown, lane: YardLaneView) => <Tag className="whitespace-nowrap" color={lane.laneStatus === "Configured" ? "green" : lane.laneStatus === "Missing from BC" ? "red" : "orange"}>{lane.laneStatus}</Tag> }]),
      { title: "CAPACITY (m)", align: "right", width: 180, render: (_, lane) => detail || lane.laneStatus === "Missing from BC"
        ? <span className="tabular-nums whitespace-nowrap">{lane.capacity == null ? "-" : meters(lane.capacity)}</span>
        : <div><InputNumber aria-label={`Capacity for ${lane.no}`} className="w-full!" min={0.001} precision={3}
          value={capacities[lane.no] ?? null} placeholder="Capacity"
          status={Object.hasOwn(capacities, lane.no) && !positiveCapacity(capacities[lane.no]) ? "error" : undefined}
          onChange={(next) => setCapacities((current) => ({ ...current, [lane.no]: next }))} />
          {Object.hasOwn(capacities, lane.no) && !positiveCapacity(capacities[lane.no]) && <div className="text-red-600 text-body-2 mt-1">Enter a positive capacity.</div>}</div> },
    ]} />
  </section>;
  return <div className="yard-config-demo">
    <Meta title={title} /><PageTitle title={title} backUrl={base} action={detail && <Can permission="master_data.project.update"><Button variant="solid" color="default" onClick={() => navigate(`${base}/${id}/edit`)}>Edit</Button></Can>} />
    <Breadcrumb items={[{ title: "MASTER DATA", href: "/master-data" }, { title: "YARD CONFIGURATION", href: base }, { title: detail ? record!.code : title.toUpperCase() }]} />
    <div className="section yard-config-content bg-white">
      {detail ? <div className="space-y-5"><section><h3 className="text-subtitle-1 font-bold mb-4">Yard Information</h3><dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-4">
        {value("Yard Code", record!.code)}{value("Yard Name", record!.name)}
        {value("Status", <Tag color={record!.status === "ACTIVE" ? "green" : "default"}>{record!.status === "ACTIVE" ? "Active" : "Inactive"}</Tag>)}
        {value("Available Lanes", formatNumber(eligible.length))}{value("Yard Capacity", eligible.some((lane) => !positiveCapacity(lane.capacity)) ? "Needs Configuration" : `${meters(total)} m`)}
      </dl></section>{laneTable}</div> : <Form<Fields> form={form} layout="vertical"
        initialValues={record ? { code: record.code, name: record.name, status: record.status } : { status: "ACTIVE" }} scrollToFirstError
        onFinish={(fields) => {
          if (saving || !complete) return;
          if (fields.status === "ACTIVE" && eligible.length === 0) return;
          if (mode === "create" && records.some((row) => row.code === fields.code)) { form.setFields([{ name: "code", errors: ["This yard is already configured."] }]); return; }
          setSaving(true);
          save({ ...fields, name: fields.name.trim(), lanes: configured });
          notification.success({ message: "Yard Configuration Saved", description: "Demo changes are held in memory and reset on reload." });
          navigate(base);
        }}>
        {mode === "create" && availableYards.length === 0 && <Alert className="mb-4" type="info" showIcon message="All available yards are already configured." />}
        <div className="yard-config-fields grid grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(180px,0.7fr)] gap-x-5">
          <Form.Item name="code" label="Yard Code" rules={[{ required: true, message: "Select a yard." }]}>{mode === "edit" ? <Input size="large" readOnly /> : <Select size="large" placeholder="Select yard" showSearch optionFilterProp="label"
            notFoundContent={availableYards.length ? "No matching yards." : "All available yards are already configured."}
            options={availableYards.map(([key, resources]) => ({ value: key, label: `${key} - ${resources[0].name}` }))}
            onChange={(next) => { form.setFieldValue("name", yardResourceGroups[next][0].name); setCapacities({}); setHelper(null); }} />}</Form.Item>
          <Form.Item name="name" label="Yard Name" rules={[{ required: true, whitespace: true, message: "Enter a yard name." }]}><Input size="large" maxLength={150} placeholder="Enter yard name" /></Form.Item>
          <Form.Item name="status" label="Status" rules={[{ required: true }]}><Select size="large" options={[{ value: "ACTIVE", label: "Active", disabled: !!code && eligible.length === 0 }, { value: "INACTIVE", label: "Inactive" }]} /></Form.Item>
        </div>
        {newLanes.length > 0 && <div className="yard-config-helper flex flex-wrap items-end gap-3 mb-4">
          <div className="min-w-0 w-full sm:w-64"><label htmlFor="initial-lane-capacity" className="block text-body-1 font-semibold mb-1.5">Initial Lane Capacity (m)</label>
            <InputNumber id="initial-lane-capacity" value={helper} onChange={setHelper} min={0.001} precision={3} placeholder="Enter initial capacity" className="w-full!" /></div>
          <Button htmlType="button" disabled={!positiveCapacity(helper)} onClick={() => {
            if (!positiveCapacity(helper)) return;
            setCapacities((current) => ({ ...current, ...Object.fromEntries(newLanes.map((lane) => [lane.no, helper])) }));
            setHelper(null);
          }}>Apply to Lanes</Button>
        </div>}
        {code && eligible.length === 0 && <Alert className="mb-4" type="warning" showIcon message="No available lanes" description="This yard can only be saved as Inactive." />}
        {record && lanes.some((lane) => lane.laneStatus !== "Configured") && <Alert className="mb-4" type="info" showIcon message="Lane availability has changed" description="New and returning lanes require capacity. Missing lanes are excluded from Yard Capacity." />}
        {laneTable}
        <div className="yard-config-footer sticky bottom-0 z-10 bg-white border-t py-3 mt-4 flex flex-col sm:flex-row flex-wrap justify-between items-center gap-3">
          <dl className="min-w-0 flex flex-wrap gap-x-6 gap-y-3 text-body-1">
            <div><dt className="text-neutral-60 mb-1">Available Lanes</dt><dd className="text-neutral-90 font-semibold tabular-nums">{formatNumber(eligible.length)}</dd></div>
            <div><dt className="text-neutral-60 mb-1">Valid Lane Capacities</dt><dd className="text-neutral-90 font-semibold tabular-nums">{formatNumber(filled)} of {formatNumber(eligible.length)}</dd></div>
            <div><dt className="text-neutral-60 mb-1">Yard Capacity</dt><dd className={`font-semibold tabular-nums ${complete ? "text-neutral-90" : "text-amber-700"}`}>{complete ? `${meters(total)} m` : filled < eligible.length ? `Pending (${formatNumber(eligible.length - filled)} lane${eligible.length - filled === 1 ? "" : "s"} incomplete)` : "Incomplete"}</dd></div>
          </dl>
          <div className="yard-config-footer-actions flex gap-3"><Button onClick={() => navigate(base)}>Cancel</Button><Button htmlType="submit" variant="solid" color="default" loading={saving} disabled={!complete}>Save</Button></div>
        </div>
      </Form>}
    </div>
  </div>;
}
