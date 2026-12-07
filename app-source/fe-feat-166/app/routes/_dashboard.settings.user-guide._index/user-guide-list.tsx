import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Dropdown,
  Empty,
  Table,
  Tooltip,
  type TableProps,
} from "antd";
import dayjs from "dayjs";
import AddIcon from "~/assets/add-icon";
import DeleteIcon from "~/assets/delete-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import GuideBookIcon from "~/assets/guide-book-icon";
import InfoIcon from "~/assets/info-icon";
import MoreVerticalIcon from "~/assets/more-vertical-icon";
import PdfFileIcon from "~/assets/pdf-file-icon";
import PlayIcon from "~/assets/play-icon";
import { Permission, usePermission } from "~/lib/permission";
import { cn } from "~/lib/utils";
import { queries } from "~/queries";
import useUserGuideSearchParams from "~/routes/_dashboard.settings.user-guide._index/hooks/useUserGuideSearchParams";
import { getUserGuideErrorMessage } from "~/routes/_dashboard.settings.user-guide._index/user-guide-error";
import { getMockUserGuideList } from "~/routes/_dashboard.settings.user-guide._index/user-guide.mock";
import { USER_GUIDE_FILE_CONFIG } from "~/routes/_dashboard.settings.user-guide._index/user-guide.constants";
import type { ListUserGuides200ResponseDataRecordsInner } from "~/sdk";

type UserGuideRecord = ListUserGuides200ResponseDataRecordsInner;

type UserGuideListProps = {
  onEdit: (guide: UserGuideRecord) => void;
  onDelete: (guide: UserGuideRecord, isOnlyRecordOnPage: boolean) => void;
};

const openFile = (url: string) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

const UserGuideList = ({ onEdit, onDelete }: UserGuideListProps) => {
  const { params, updatePaginationParams } = useUserGuideSearchParams();
  const { has, hasAny } = usePermission();
  const { page, pageSize, search, format, mockUserGuides } = params;
  const hasActiveFilters = Boolean(search.trim()) || format !== "ALL";
  const isMockMode = import.meta.env.DEV && mockUserGuides;
  const query = useQuery({
    ...queries.userGuides.list({
      page,
      pageSize,
      search: search || undefined,
      format: format === "ALL" ? undefined : format,
    }),
    enabled: !isMockMode,
  });
  const data = isMockMode
    ? getMockUserGuideList({
        page,
        pageSize,
        search: search || undefined,
        format: format === "ALL" ? undefined : format,
      })
    : query.data;

  const canUpdate = has(Permission.SETTINGS_USER_GUIDE_UPDATE);
  const canDelete = has(Permission.SETTINGS_USER_GUIDE_DELETE);
  const canManage = hasAny([
    Permission.SETTINGS_USER_GUIDE_CREATE,
    Permission.SETTINGS_USER_GUIDE_UPDATE,
    Permission.SETTINGS_USER_GUIDE_DELETE,
  ]);

  const columns: TableProps<UserGuideRecord>["columns"] = [
    {
      title: "GUIDE TITLE",
      dataIndex: "title",
      width: canManage ? "44%" : "60%",
      render: (title: string, record) => (
        <div className="flex items-start gap-4">
          <div
            className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg"
            style={{ color: "#22a45d", backgroundColor: "#f1faf5" }}
          >
            <GuideBookIcon />
          </div>
          <div className="min-w-0">
            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-subtitle-2 font-semibold text-neutral-90">
              {title}
            </p>
            <p className="mt-0.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-body-1 text-neutral-50">
              {record.description}
            </p>
          </div>
        </div>
      ),
    },
    {
      title: "FORMAT",
      key: "format",
      width: "12%",
      render: (_, record) => (
        <div className="flex flex-wrap gap-2">
          {record.PdfUpload && (
            <span
              className="inline-flex rounded-full border px-2.5 py-[3px] text-body-2 font-semibold"
              style={{
                color: USER_GUIDE_FILE_CONFIG.pdf.color,
                backgroundColor: USER_GUIDE_FILE_CONFIG.pdf.backgroundColor,
                borderColor: USER_GUIDE_FILE_CONFIG.pdf.borderColor,
              }}
            >
              {USER_GUIDE_FILE_CONFIG.pdf.badgeLabel}
            </span>
          )}
          {record.VideoUpload && (
            <span
              className="inline-flex rounded-full border px-2.5 py-[3px] text-body-2 font-semibold"
              style={{
                color: USER_GUIDE_FILE_CONFIG.video.color,
                backgroundColor: USER_GUIDE_FILE_CONFIG.video.backgroundColor,
                borderColor: USER_GUIDE_FILE_CONFIG.video.borderColor,
              }}
            >
              {USER_GUIDE_FILE_CONFIG.video.badgeLabel}
            </span>
          )}
        </div>
      ),
    },
    ...(canManage
      ? ([
          {
            title: "VISIBLE TO",
            key: "visibleToRoles",
            width: "16%",
            render: (_: unknown, record: UserGuideRecord) =>
              record.VisibleToRoles.length ? (
                <div className="flex flex-wrap gap-1">
                  {record.VisibleToRoles.map((role) => (
                    <span
                      key={role.id}
                      title={`${role.name} (${role.roleType})`}
                      className="max-w-full truncate rounded-full border border-green-100 bg-green-50 px-2.5 py-0.5 text-body-1 font-medium text-green-700"
                    >
                      {role.name}
                    </span>
                  ))}
                </div>
              ) : (
                <Tooltip
                  title="Only users with User Guide create, edit, or delete access can see this guide."
                  trigger={["hover", "focus"]}
                >
                  <span
                    tabIndex={0}
                    className="inline-flex cursor-help items-center gap-1 border-b border-dashed border-neutral-40 text-body-1 text-neutral-70"
                  >
                    Guide editors only
                    <InfoIcon className="size-4" aria-hidden="true" />
                  </span>
                </Tooltip>
              ),
          },
        ] satisfies TableProps<UserGuideRecord>["columns"])
      : []),
    {
      title: "UPDATED",
      key: "updatedAt",
      width: "11%",
      align: "center",
      className: "text-neutral-60",
      render: (_, record) =>
        dayjs(record.updatedAt ?? record.createdAt).format("YYYY-MM-DD"),
    },
    {
      title: canManage ? "ACTIONS" : "FILES",
      key: "actions",
      width: "17%",
      align: "center",
      render: (_, record) => {
        const menuItems = [
          ...(canUpdate
            ? [
                {
                  key: "edit",
                  icon: <Edit2Icon className="size-4" />,
                  label: "Edit guide & files",
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  key: "delete",
                  icon: <DeleteIcon className="size-4" />,
                  danger: true,
                  label: "Delete guide",
                },
              ]
            : []),
        ];

        return (
          <div className="flex items-center justify-center gap-2">
            {(record.PdfUpload || canUpdate) && (
              <Button
                title={record.PdfUpload ? "View PDF" : "Add PDF"}
                aria-label={record.PdfUpload ? "View PDF" : "Add PDF"}
                size="small"
                variant="outlined"
                disabled={!record.PdfUpload && !canUpdate}
                className={cn(
                  !record.PdfUpload && "border-dashed!",
                  !record.PdfUpload &&
                    canUpdate &&
                    "text-neutral-60! hover:border-primary! hover:text-primary!",
                )}
                style={
                  record.PdfUpload
                    ? {
                        color: USER_GUIDE_FILE_CONFIG.pdf.color,
                        borderColor: USER_GUIDE_FILE_CONFIG.pdf.borderColor,
                      }
                    : undefined
                }
                icon={
                  record.PdfUpload ? (
                    <PdfFileIcon
                      className="size-4"
                      style={{ color: USER_GUIDE_FILE_CONFIG.pdf.color }}
                    />
                  ) : (
                    <AddIcon className="size-4" />
                  )
                }
                onClick={() => {
                  if (record.PdfUpload) {
                    openFile(record.PdfUpload.url);
                  } else {
                    onEdit(record);
                  }
                }}
              />
            )}
            {(record.VideoUpload || canUpdate) && (
              <Button
                title={record.VideoUpload ? "View video" : "Add video"}
                aria-label={record.VideoUpload ? "View video" : "Add video"}
                size="small"
                variant="outlined"
                disabled={!record.VideoUpload && !canUpdate}
                className={cn(
                  !record.VideoUpload && "border-dashed!",
                  !record.VideoUpload &&
                    canUpdate &&
                    "text-neutral-60! hover:border-primary! hover:text-primary!",
                )}
                style={
                  record.VideoUpload
                    ? {
                        color: USER_GUIDE_FILE_CONFIG.video.color,
                        borderColor: USER_GUIDE_FILE_CONFIG.video.borderColor,
                      }
                    : undefined
                }
                icon={
                  record.VideoUpload ? (
                    <PlayIcon
                      className="size-4"
                      style={{ color: USER_GUIDE_FILE_CONFIG.video.color }}
                    />
                  ) : (
                    <AddIcon className="size-4" />
                  )
                }
                onClick={() => {
                  if (record.VideoUpload) {
                    openFile(record.VideoUpload.url);
                  } else {
                    onEdit(record);
                  }
                }}
              />
            )}
            {hasAny([
              Permission.SETTINGS_USER_GUIDE_UPDATE,
              Permission.SETTINGS_USER_GUIDE_DELETE,
            ]) && (
              <Dropdown
                placement="bottomRight"
                trigger={["click"]}
                menu={{
                  items: menuItems,
                  onClick: ({ key }) => {
                    if (key === "edit") onEdit(record);
                    if (key === "delete")
                      onDelete(record, (data?.data.length ?? 0) === 1);
                  },
                }}
              >
                <Button
                  title="More actions"
                  aria-label="More user guide actions"
                  size="small"
                  color="default"
                  variant="outlined"
                  icon={<MoreVerticalIcon className="size-4" />}
                />
              </Dropdown>
            )}
          </div>
        );
      },
    },
  ];

  if (query.isError && !isMockMode) {
    return (
      <div className="section py-6">
        <Alert
          showIcon
          type="error"
          message="Unable to load user guides"
          description={getUserGuideErrorMessage(query.error)}
          action={
            <Button size="small" onClick={() => query.refetch()}>
              Try Again
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="section py-6">
      {isMockMode && (
        <Alert
          className="mb-4"
          showIcon
          type="info"
          message="Development mock data is active"
          description="Search, format filters, long text, and pagination are using 25 local records. Remove mockUserGuides=1 from the URL to use the backend API."
        />
      )}
      <Table
        rowKey="id"
        tableLayout="fixed"
        loading={!isMockMode && query.isPending}
        columns={columns}
        dataSource={data?.data ?? []}
        locale={{
          emptyText: (
            <Empty
              description={
                hasActiveFilters
                  ? "No user guides match the current filters."
                  : canManage
                    ? "No user guides available yet."
                    : "No guides are available to your role yet."
              }
            />
          ),
        }}
        pagination={{
          total: data?.total,
          pageSize,
          current: page,
          simple: true,
          showQuickJumper: true,
          onChange: (page, pageSize) =>
            updatePaginationParams({ page, pageSize }),
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 900 }}
      />
    </div>
  );
};

export default UserGuideList;
