import { useEffect, useRef, useState } from "react";
import { SyncOutlined } from "@ant-design/icons";
import { useDebouncedCallback } from "use-debounce";
import { Alert, App, Button, Empty, Input, Segmented, Table, Tooltip } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router";
import AddIcon from "~/assets/add-icon";
import SearchIcon from "~/assets/search-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import PageTitle from "~/components/page-title";
import Meta from "~/components/meta";
import Tag from "~/components/tag";
import { Can } from "~/components/can";
import { usePermission, withPermission } from "~/lib/permission";
import { formatNumber } from "~/lib/utils";
import { queries } from "~/queries";
import { enqueueYardResourceSync } from "~/queries/yard-configuration";
import type { YardConfigurationRecord } from "~/sdk";
import "~/components/yard-configuration.css";

function apiErrorMessage(error: unknown, fallback: string) {
  const value = error as { response?: { data?: { message?: string } }; message?: string };
  return value.response?.data?.message || value.message || fallback;
}

function YardList() {
  const navigate = useNavigate();
  const { has } = usePermission();
  const canManageSync = has("settings.system_setting.manage");
  const queryClient = useQueryClient();
  const wasBusyRef = useRef(false);
  const lastSuccessRunRef = useRef<string | null | undefined>(undefined);
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => { setSearchInput(search); }, [search]);
  const status = params.get("status") || undefined;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.get("pageSize")) || 10));
  const updateParams = (values: Record<string, string | undefined>) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(values)) {
        if (value) next.set(key, value); else next.delete(key);
      }
      return next;
    }, { replace: true });
  };
  const updateSearch = useDebouncedCallback((value: string) => updateParams({ search: value.trim() || undefined, page: "1" }), 500);
  const listQuery = useQuery(queries.yardConfiguration.list({
    page,
    pageSize,
    search: params.get("search") || undefined,
    status,
  }));
  const { notification } = App.useApp();
  const syncStatusQuery = useQuery({
    ...queries.yardConfiguration.resourceSyncStatus(),
    enabled: canManageSync,
    refetchInterval: (query) => query.state.data?.isQueuedOrRunning ? 5000 : false,
  });
  const syncMutation = useMutation({
    mutationFn: enqueueYardResourceSync,
    meta: {
      invalidates: [
        queries.yardConfiguration.resourceSyncStatus().queryKey,
      ],
    },
    onSuccess: () => notification.success({ message: "Resource Sync queued" }),
    onError: (error) => notification.error({ message: "Unable to queue Resource Sync", description: apiErrorMessage(error, "Please try again.") }),
  });
  const data = listQuery.data;
  const rows = data?.records ?? [];
  const syncStatus = syncStatusQuery.data;
  const isSyncBusy = syncMutation.isPending || syncStatus?.isQueuedOrRunning === true;

  useEffect(() => {
    if (!canManageSync || !syncStatusQuery.isSuccess || !syncStatus) return;
    const runId = syncStatus.lastSuccess?.runId ?? null;
    const syncFinished = wasBusyRef.current && !syncStatus.isQueuedOrRunning;
    const published = runId !== null && lastSuccessRunRef.current !== undefined
      && lastSuccessRunRef.current !== runId;
    wasBusyRef.current = syncStatus.isQueuedOrRunning;
    lastSuccessRunRef.current = runId;
    if (syncFinished || published) {
      queryClient.invalidateQueries({ queryKey: queries.yardConfiguration.list._def });
      queryClient.invalidateQueries({ queryKey: queries.yardConfiguration.candidates._def });
    }
  }, [canManageSync, queryClient, syncStatus, syncStatusQuery.isSuccess]);
  return <div className="yard-config">
    <Meta title="Yard Configuration" />
    <PageTitle title="Yard Configuration" action={
      <div className="flex flex-wrap items-center gap-2">
        <Can permission="settings.system_setting.manage">
          <Tooltip title="Pull all Resources from Business Central. View results in BC Integration Logs.">
            <span>
              <Button
                size="middle"
                icon={<SyncOutlined />}
                loading={isSyncBusy}
                disabled={isSyncBusy || syncStatusQuery.isPending || syncStatusQuery.isError}
                onClick={() => syncMutation.mutate()}
              >
                {isSyncBusy ? "Syncing…" : "Sync From BC"}
              </Button>
            </span>
          </Tooltip>
        </Can>
        <Can permission="master_data.yard_configuration.create"><Button icon={<AddIcon className="size-4" />} variant="solid" color="default" onClick={() => navigate("add")}>Add New Yard Configuration</Button></Can>
      </div>
    } />
    {canManageSync && syncStatusQuery.isError && listQuery.isSuccess && <div className="section pb-3"><Alert type="warning" showIcon message="Resource Sync is unavailable. Refresh the page to try again." /></div>}
    <div className="section yard-config-filters py-4 border-b bg-white grid gap-y-5">
      <Segmented aria-label="Filter status" value={status ?? "ALL"} onChange={(value) => updateParams({ status: value === "ALL" ? undefined : String(value), page: "1" })} options={[{ value: "ALL", label: "All" }, { value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }]} />
      <Input variant="filled" prefix={<SearchIcon />} aria-label="Search yards" placeholder="Search Yard Code or Name" allowClear value={searchInput} onChange={(e) => { setSearchInput(e.target.value); updateSearch(e.target.value); }} />
    </div>
    <div className="section py-5">{listQuery.isError ? <Alert type="error" showIcon message="Unable to load Yard Configurations. Please refresh the page." description={listQuery.error.response?.data?.message} /> : <Table<YardConfigurationRecord> tableLayout="fixed" className="[&_tbody_.joe-green-table-cell]:[overflow-wrap:anywhere]" rowKey="id" loading={listQuery.isPending} dataSource={rows} locale={{ emptyText: <Empty description={search.trim() || status ? "No Yard Configurations match the selected filters." : "No Yard Configurations found."} /> }} scroll={{ x: 915 }} pagination={{ current: data?.page ?? page, pageSize: data?.pageSize ?? pageSize, total: data?.count ?? 0, simple: true, showQuickJumper: true, onChange: (next, size) => { updateParams({ page: String(size === pageSize ? next : 1), pageSize: String(size) }); }, showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}` }} columns={[
      { title: "YARD CODE", dataIndex: "code", width: 120 },
      { title: "YARD NAME", dataIndex: "name", width: 220, render: (name: string) => <span className="wrap-break-words">{name}</span> },
      { title: "AVAILABLE LANES", width: 155, align: "right", render: (_, row) => formatNumber(row.availableLaneCount) },
      { title: "YARD CAPACITY (m)", width: 190, align: "right", render: (_, row) => row.yardCapacityMeters == null ? "Needs Configuration" : formatNumber(row.yardCapacityMeters, { maximumFractionDigits: 3 }) },
      { title: "STATUS", width: 120, render: (_, row) => <Tag color={row.status === "ACTIVE" ? "green" : "default"}>{row.status === "ACTIVE" ? "Active" : "Inactive"}</Tag> },
      { title: "ACTIONS", width: 110, align: "center", render: (_, row) => <div className="flex justify-center gap-2"><Tooltip title="View detail"><Button size="small" color="primary" variant="outlined" aria-label={`View ${row.code}`} icon={<EyeOutlineIcon className="size-4" />} onClick={() => navigate(row.id)} /></Tooltip><Can permission="master_data.yard_configuration.update"><Tooltip title="Edit"><Button size="small" color="primary" variant="outlined" aria-label={`Edit ${row.code}`} icon={<Edit2Icon className="size-4" />} onClick={() => navigate(`${row.id}/edit`)} /></Tooltip></Can></div> },
    ]} />}</div>
  </div>;
}

export default withPermission(YardList, "master_data.yard_configuration.read");
