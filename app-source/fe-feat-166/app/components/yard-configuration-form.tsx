import { useEffect, useMemo, useRef, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, App, Button, Form, Input, InputNumber, Select, Table } from "antd";
import Tag from "~/components/tag";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { useNavigate, useParams } from "react-router";
import PageTitle from "~/components/page-title";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import DisplayItemValue from "~/components/display-item-value";
import { apiClient } from "~/api/client";
import { queries } from "~/queries";
import { formatNumber } from "~/lib/utils";
import type { YardLaneDetail, YardConfigurationDetail, YardCandidateLanes } from "~/sdk";
import "./yard-configuration.css";

const base = "/master-data/yard-configuration";
type Mode = "create" | "edit";
type FormValues = { YardCandidateId: string; name: string; status: "ACTIVE" | "INACTIVE" };
const validCapacity = (value: number | null | undefined) =>
  value != null && Number.isFinite(value) && value >= 0.001 && value <= 9999.999
  && Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-8;
const displayMeters = (value: number | null) => formatNumber(value, { maximumFractionDigits: 3, unit: "m" });
const laneStatusLabels: Record<YardLaneDetail["laneStatus"], string> = {
  CONFIGURED: "Configured",
  NEW: "New",
  NEEDS_CONFIGURATION: "Needs Configuration",
  MISSING_FROM_BC: "Missing from BC",
};
type ApiError = { response?: { status?: number; data?: { message?: string } }; message?: string };

export default function YardConfigurationForm({ mode }: { mode: Mode }) {
  const { id } = useParams();
  return <YardForm key={mode + ":" + (id ?? "new")} mode={mode} />;
}

function YardForm({ mode }: { mode: Mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { notification } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const candidateId = Form.useWatch("YardCandidateId", form);
  const [capacities, setCapacities] = useState<Record<string, number | null>>({});
  const [laneStatus, setLaneStatus] = useState<YardLaneDetail["laneStatus"]>();
  const [helper, setHelper] = useState<number | null>(null);
  const initializedKeyRef = useRef<string | null>(null);
  const [detail, setDetail] = useState<YardConfigurationDetail>();
  const [candidateLanes, setCandidateLanes] = useState<YardCandidateLanes>();
  const [candidateSearch, setCandidateSearch] = useState("");
  const searchCandidates = useDebouncedCallback((value: string) => {
    setCandidateSearch(value.trim());
  }, 500);

  const detailQuery = useQuery({
    ...queries.yardConfiguration.detail(id ?? ""),
    enabled: mode === "edit" && Boolean(id),
    refetchOnMount: "always",
  });
  const candidatesQuery = useQuery({
    ...queries.yardConfiguration.candidates({ search: candidateSearch || undefined }),
    enabled: mode === "create",
  });
  const candidateLanesQuery = useQuery({
    ...queries.yardConfiguration.candidateLanes(candidateId ?? ""),
    enabled: mode === "create" && Boolean(candidateId),
    refetchOnMount: "always",
  });

  const lanes = useMemo<YardLaneDetail[]>(() => {
    if (mode === "edit") return detail?.lanes ?? [];
    return (candidateLanes?.lanes ?? []).map((lane) => ({
      ...lane,
      laneStatus: "NEW" as YardLaneDetail["laneStatus"],
      capacityMeters: null,
    }));
  }, [candidateLanes?.lanes, detail?.lanes, mode]);

  useEffect(() => {
    const initializationKey = `edit:${id ?? ""}`;
    const fresh = detailQuery.data;
    if (mode === "edit" && fresh && detailQuery.isSuccess && !detailQuery.isFetching && initializedKeyRef.current !== initializationKey) {
      setDetail(fresh);
      form.setFieldsValue({ name: fresh.name, status: fresh.status });
      setCapacities(Object.fromEntries(fresh.lanes.filter((lane) => lane.laneStatus === "CONFIGURED").map((lane) => [lane.BcResourceId, lane.capacityMeters])));
      initializedKeyRef.current = initializationKey;
    }
  }, [detailQuery.data, detailQuery.isSuccess, detailQuery.isFetching, form, id, mode]);

  useEffect(() => {
    const initializationKey = `create:${candidateId ?? ""}`;
    const fresh = candidateLanesQuery.data;
    if (mode === "create" && fresh && candidateId && candidateLanesQuery.isSuccess && !candidateLanesQuery.isFetching
      && fresh.YardCandidateId === candidateId
      && initializedKeyRef.current !== initializationKey) {
      setCandidateLanes(fresh);
      form.setFieldsValue({ name: fresh.suggestedName });
      setCapacities({});
      initializedKeyRef.current = initializationKey;
    }
  }, [candidateId, candidateLanesQuery.data, candidateLanesQuery.isSuccess, candidateLanesQuery.isFetching, form, mode]);

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const currentLanes = lanes.filter((lane) => lane.laneStatus !== "MISSING_FROM_BC");
      const invalid = currentLanes.some((lane) => !validCapacity(capacities[lane.BcResourceId]));
      if (invalid || (currentLanes.length === 0 && (mode === "create" || values.status === "ACTIVE"))) {
        throw new Error("INVALID_CAPACITY");
      }
      const payloadLanes = currentLanes.map((lane) => ({
        BcResourceId: lane.BcResourceId,
        capacityMeters: capacities[lane.BcResourceId]!,
      }));
      if (mode === "create") {
        if (!candidateLanes || candidateLanes.YardCandidateId !== values.YardCandidateId) throw new Error("MISSING_CANDIDATE");
        return apiClient.yardConfiguration.v1YardConfigurationsPost({
          yardCreateRequest: {
            YardCandidateId: values.YardCandidateId,
            membershipVersion: candidateLanes.membershipVersion,
            name: values.name.trim(),
            status: values.status,
            lanes: payloadLanes,
          },
        });
      }
      if (!detail) throw new Error("MISSING_DETAIL");
      return apiClient.yardConfiguration.v1YardConfigurationsIdPut({
        id: detail.id,
        yardUpdateRequest: {
          version: detail.version,
          membershipVersion: detail.membershipVersion,
          name: values.name.trim(),
          status: values.status,
          lanes: payloadLanes,
        },
      });
    },
    meta: {
      invalidates: [
        queries.yardConfiguration.list._def,
        queries.yardConfiguration.candidates._def,
        ...(id ? [queries.yardConfiguration.detail(id).queryKey] : []),
      ],
    },
    onSuccess: () => {
      notification.success({ message: mode === "create" ? "Yard Configuration Created Successfully" : "Yard Configuration Updated Successfully" });
      navigate(base);
    },
    onError: (error) => {
      const apiError = error as ApiError;
      const conflict = apiError.response?.status === 409;
      const message = apiError.response?.data?.message;
      notification.error({
        message: conflict ? "Yard Configuration Changed" : apiError.message === "INVALID_CAPACITY" ? "Complete all available lane capacities." : "Unable to Save Yard Configuration",
        description: conflict ? "The Yard or Resource membership changed. Your input is preserved; reload the latest data before saving again." : message ?? (apiError.message === "INVALID_CAPACITY" ? "Use a value from 0.001 to 9999.999 meters with up to three decimals." : "Please review the data and try again."),
      });
    },
  });

  const loading = mode === "edit" ? !detail && (detailQuery.isPending || detailQuery.isFetching)
    : Boolean(candidateId && !candidateLanes);
  const loadError = mode === "edit" ? detailQuery.error
    : candidateId ? candidateLanesQuery.error : null;
  const fieldsDisabled = saveMutation.isPending || !(mode === "edit" ? detail
    : candidateLanes && candidateLanes.YardCandidateId === candidateId);
  const currentLanes = lanes.filter((lane) => lane.laneStatus !== "MISSING_FROM_BC");
  const laneNotice = [
    lanes.some((lane) => lane.laneStatus === "NEW" || lane.laneStatus === "NEEDS_CONFIGURATION")
      && "New and returning lanes require capacity.",
    lanes.some((lane) => lane.laneStatus === "MISSING_FROM_BC")
      && "Missing lanes are excluded from Yard Capacity.",
  ].filter(Boolean).join(" ");
  const visibleLanes = laneStatus ? lanes.filter((lane) => lane.laneStatus === laneStatus) : lanes;
  const helperLanes = currentLanes.filter((lane) => !Object.hasOwn(capacities, lane.BcResourceId));
  const validCount = currentLanes.filter((lane) => validCapacity(capacities[lane.BcResourceId])).length;
  const total = currentLanes.reduce((sum, lane) => sum + Math.round((capacities[lane.BcResourceId] ?? 0) * 1000), 0) / 1000;
  const status = Form.useWatch("status", form) ?? "ACTIVE";
  const canSave = !loading && !saveMutation.isPending
    && Boolean(mode === "edit" ? detail : candidateLanes)
    && validCount === currentLanes.length
    && (status === "INACTIVE" || currentLanes.length > 0)
    && (mode !== "create" || currentLanes.length > 0);
  const title = mode === "create" ? "Add New Yard Configuration" : "Edit Yard Configuration";

  return <div className="yard-config">
    <Meta title={title} />
    <PageTitle title={title} backUrl={-1} />
    <Breadcrumb items={[{ title: "MASTER DATA", href: "/master-data" }, { title: "YARD CONFIGURATION", href: base }, { title: title.toUpperCase() }]} />
    <div className="section yard-config-content bg-white">
      {loadError ? <Alert type="error" showIcon message="Unable to load Yard Configuration. Please refresh the page." description={loadError.response?.data?.message} /> :
        <Form form={form} layout="vertical" size="large" requiredMark={false} scrollToFirstError onFinish={(values) => { if (canSave) saveMutation.mutate(values); }} disabled={saveMutation.isPending}>
          <div className="yard-config-fields grid grid-cols-1 md:grid-cols-3 gap-x-9">
            <Form.Item name={mode === "create" ? "YardCandidateId" : undefined} label="Yard Code" rules={[{ required: true, message: "Select Yard" }]}>
              {mode === "create" ? (
                <Select
                  suffixIcon={<ArrowDownBoldIcon />}
                  loading={candidatesQuery.isFetching}
                  showSearch
                  filterOption={false}
                  onSearch={searchCandidates}
                  placeholder="Select Yard"
                  options={candidatesQuery.data?.map((candidate) => ({ value: candidate.id, label: `${candidate.code} - ${candidate.suggestedName}` }))}
                  notFoundContent={candidatesQuery.isError ? <span /> : candidatesQuery.isFetching ? "Searching Yards…" : candidateSearch ? "No Yards match your search." : "No available Yards."}
                  popupRender={(menu) => <>
                    {(!candidatesQuery.isError || Boolean(candidatesQuery.data?.length)) && menu}
                    {candidatesQuery.isError && (
                      <div role="alert" className="flex items-center justify-between gap-3 border-t p-3" onMouseDown={(event) => event.preventDefault()}>
                        <span className="text-body-2">Unable to load Yards.</span>
                        <Button size="small" htmlType="button" loading={candidatesQuery.isFetching} disabled={saveMutation.isPending} onClick={() => { void candidatesQuery.refetch(); }}>Retry</Button>
                      </div>
                    )}
                  </>}
                  onChange={() => {
                    searchCandidates.cancel();
                    setCandidateSearch("");
                    initializedKeyRef.current = null;
                    setCandidateLanes(undefined);
                    form.setFieldValue("name", undefined);
                    setCapacities({});
                    setLaneStatus(undefined);
                    setHelper(null);
                  }}
                />
              ) : <Input readOnly value={detail?.code} />}
            </Form.Item>
            <Form.Item name="name" label="Yard Name" rules={[{ required: true, whitespace: true, message: "Enter Yard Name" }]}><Input placeholder="Enter Yard Name" maxLength={150} disabled={fieldsDisabled} /></Form.Item>
            <Form.Item name="status" label="Status" initialValue="ACTIVE" rules={[{ required: true, message: "Select Status" }]}><Select placeholder="Select Status" suffixIcon={<ArrowDownBoldIcon />} disabled={fieldsDisabled} options={[{ value: "ACTIVE", label: "Active", disabled: Boolean((detail || candidateLanes) && currentLanes.length === 0) }, { value: "INACTIVE", label: "Inactive" }]} /></Form.Item>
          </div>
          {(detail || candidateLanes) && currentLanes.length === 0 ? <Alert className="mb-4" type="warning" showIcon message={mode === "edit" ? "No available lanes. This Yard can only be saved as Inactive." : "No available lanes. Select another Yard or refresh the page."} />
            : mode === "edit" && laneNotice && <Alert className="mb-4" type="info" showIcon message={laneNotice} />}
          {mode === "edit" && <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><Select suffixIcon={<ArrowDownBoldIcon />} size="middle" variant="filled" className="w-60! max-w-full" aria-label="Filter lane status" placeholder="All Lane Statuses" allowClear value={laneStatus} onChange={setLaneStatus} options={Object.entries(laneStatusLabels).map(([value, label]) => ({ value, label }))} /><span className="text-body-1 font-medium text-neutral-60">{formatNumber(visibleLanes.length)} of {formatNumber(lanes.length)} {lanes.length === 1 ? "lane" : "lanes"}</span></div>}
          {helperLanes.length > 0 && (
            <div className="yard-config-helper flex flex-wrap items-end gap-3 mb-4">
              <Form.Item label="Initial Lane Capacity (m)" htmlFor="initial-lane-capacity" className="min-w-0 w-full sm:w-96 max-w-full" style={{ marginBottom: 0 }}>
                <InputNumber id="initial-lane-capacity" size="large" value={helper} onChange={setHelper} min={0.001} max={9999.999} placeholder="Enter initial capacity" className="w-full!" />
              </Form.Item>
              <Button
                size="middle"
                variant="solid"
                color="primary"
                className="w-full sm:w-auto"
                htmlType="button"
                disabled={!validCapacity(helper)}
                onClick={() => {
                  if (!validCapacity(helper)) return;
                  setCapacities((current) => ({ ...current, ...Object.fromEntries(helperLanes.map((lane) => [lane.BcResourceId, helper])) }));
                  setHelper(null);
                }}
              >Apply to Lanes</Button>
            </div>
          )}
          <div className="yard-config-lanes"><Table<YardLaneDetail> size="small" tableLayout="fixed" scroll={{ x: 760, y: 440 }} rowClassName={(lane) => lane.laneStatus === "MISSING_FROM_BC" ? "yard-config-missing-row" : ""} rowKey="BcResourceId" loading={loading} pagination={false} dataSource={visibleLanes} columns={[
            { title: "LANE CODE", dataIndex: "no", className: "yard-lane-code", width: 130 },
            { title: "LANE NAME", dataIndex: "name" },
            ...(mode === "edit" ? [{ title: "STATUS", dataIndex: "laneStatus", render: (status: YardLaneDetail["laneStatus"]) => <Tag color={status === "CONFIGURED" ? "green" : status === "MISSING_FROM_BC" ? "red" : "orange"}>{laneStatusLabels[status]}</Tag> }] : []),
            { title: "CAPACITY (m)", className: "yard-lane-capacity", width: 180, align: "right", render: (_: unknown, lane: YardLaneDetail) => lane.laneStatus === "MISSING_FROM_BC" ? "-" : <InputNumber size="small" controls={false} inputMode="decimal" aria-label={`Capacity for ${lane.no}`} className="w-full!" status={Object.hasOwn(capacities, lane.BcResourceId) && !validCapacity(capacities[lane.BcResourceId]) ? "error" : undefined} min={0.001} max={9999.999} value={capacities[lane.BcResourceId] ?? null} onChange={(value) => setCapacities((current) => ({ ...current, [lane.BcResourceId]: value }))} /> },
          ]} /></div>
          <div className="yard-config-footer sticky bottom-0 z-10 bg-white border-t py-3 mt-4 flex flex-col sm:flex-row flex-wrap justify-between items-center gap-3"><div className="flex flex-wrap gap-6"><DisplayItemValue className="pb-0" label="Available Lanes" value={formatNumber(currentLanes.length)} /><DisplayItemValue className="pb-0" label="Valid Lane Capacities" value={`${formatNumber(validCount)} of ${formatNumber(currentLanes.length)}`} /><DisplayItemValue className="pb-0" label="Yard Capacity" value={validCount === currentLanes.length ? displayMeters(total) : "Needs Configuration"} /></div><div className="flex gap-3"><Button onClick={() => navigate(base)}>Cancel</Button><Button htmlType="submit" variant="solid" color="default" loading={saveMutation.isPending} disabled={!canSave}>Save</Button></div></div>
        </Form>}
    </div>
  </div>;
}
