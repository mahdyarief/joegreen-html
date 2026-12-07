import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Select, Table } from "antd";
import { useNavigate, useParams } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import PageTitle from "~/components/page-title";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import Loading from "~/components/loading";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import Tag from "~/components/tag";
import { Can } from "~/components/can";
import { withPermission } from "~/lib/permission";
import { formatNumber } from "~/lib/utils";
import { queries } from "~/queries";
import type { YardLaneDetail } from "~/sdk";
import "~/components/yard-configuration.css";

const base = "/master-data/yard-configuration";
const statuses: YardLaneDetail["laneStatus"][] = ["CONFIGURED", "NEW", "NEEDS_CONFIGURATION", "MISSING_FROM_BC"];
const statusLabel: Record<YardLaneDetail["laneStatus"], string> = {
  CONFIGURED: "Configured",
  NEW: "New",
  NEEDS_CONFIGURATION: "Needs Configuration",
  MISSING_FROM_BC: "Missing from BC",
};

function YardDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [laneStatus, setLaneStatus] = useState<YardLaneDetail["laneStatus"]>();
  const detailQuery = useQuery({ ...queries.yardConfiguration.detail(id ?? ""), enabled: Boolean(id) });
  const detail = detailQuery.data;
  const lanes = detail?.lanes ?? [];
  const visibleLanes = laneStatus ? lanes.filter((lane) => lane.laneStatus === laneStatus) : lanes;

  return <div className="yard-config">
    <Meta title={detail?.name ?? "Yard Configuration"} />
    <PageTitle title={detail?.name ?? "Yard Configuration"} backUrl={-1} action={detail && <Can permission="master_data.yard_configuration.update"><Button icon={<Edit2Icon className="size-4" />} onClick={() => navigate(`${base}/${detail.id}/edit`)}>Edit</Button></Can>} />
    <Breadcrumb items={[{ title: "MASTER DATA", href: "/master-data" }, { title: "YARD CONFIGURATION", href: base }, { title: detail?.code ?? "DETAIL" }]} />
    <div className="section yard-config-content bg-white">
      {detailQuery.isError ? <Alert type="error" showIcon message={detailQuery.error.response?.status === 404 ? "Yard Configuration not found." : "Unable to load Yard Configuration. Please refresh the page."} description={detailQuery.error.response?.status === 404 ? undefined : detailQuery.error.response?.data?.message} /> : detailQuery.isPending ? <Loading /> : detail ? <>
        <section className="space-y-5">
          <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-4">
            <div><dt className="text-body-1 text-neutral-60 mb-2">Yard Code</dt><dd className="text-subtitle-2 font-semibold">{detail.code}</dd></div>
            <div><dt className="text-body-1 text-neutral-60 mb-2">Yard Name</dt><dd className="text-subtitle-2 font-semibold wrap-break-words">{detail.name}</dd></div>
            <div><dt className="text-body-1 text-neutral-60 mb-2">Status</dt><dd><Tag color={detail.status === "ACTIVE" ? "green" : "default"}>{detail.status === "ACTIVE" ? "Active" : "Inactive"}</Tag></dd></div>
            <div><dt className="text-body-1 text-neutral-60 mb-2">Available Lanes</dt><dd className="text-subtitle-2 font-semibold">{formatNumber(detail.availableLaneCount)}</dd></div>
            <div><dt className="text-body-1 text-neutral-60 mb-2">Yard Capacity</dt><dd className="text-subtitle-2 font-semibold">{detail.yardCapacityMeters == null ? "Needs Configuration" : `${formatNumber(detail.yardCapacityMeters, { maximumFractionDigits: 3 })} m`}</dd></div>
          </dl>
        </section>
        <section className="yard-config-lanes border-t pt-4 mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><h3 className="text-subtitle-1 font-bold">Lanes</h3><div className="flex min-w-0 w-full flex-wrap gap-3 items-center sm:w-auto"><Select suffixIcon={<ArrowDownBoldIcon />} size="middle" variant="filled" className="w-60! max-w-full" aria-label="Filter lane status" placeholder="All Lane Statuses" allowClear value={laneStatus} onChange={setLaneStatus} options={statuses.map((status) => ({ value: status, label: statusLabel[status] }))} /><span className="text-body-1 font-medium text-neutral-60">{formatNumber(visibleLanes.length)} of {formatNumber(lanes.length)} {lanes.length === 1 ? "lane" : "lanes"}</span></div></div>
          <Table<YardLaneDetail> rowKey="BcResourceId" dataSource={visibleLanes} size="small" tableLayout="fixed" rowClassName={(lane) => lane.laneStatus === "MISSING_FROM_BC" ? "yard-config-missing-row" : ""} pagination={false} scroll={{ x: 760, y: 440 }} columns={[
            { title: "LANE CODE", dataIndex: "no", className: "yard-lane-code", width: 130 },
            { title: "LANE NAME", dataIndex: "name" },
            { title: "STATUS", dataIndex: "laneStatus", width: 190, render: (status: YardLaneDetail["laneStatus"]) => <Tag color={status === "CONFIGURED" ? "green" : status === "MISSING_FROM_BC" ? "red" : "orange"}>{statusLabel[status]}</Tag> },
            { title: "CAPACITY (m)", dataIndex: "capacityMeters", className: "yard-lane-capacity", width: 160, align: "right", render: (value: number | null) => value == null ? "-" : formatNumber(value, { maximumFractionDigits: 3 }) },
          ]} />
        </section>
      </> : <Alert type="warning" showIcon message="Yard Configuration not found." />}
    </div>
  </div>;
}

export default withPermission(YardDetail, "master_data.yard_configuration.read");
