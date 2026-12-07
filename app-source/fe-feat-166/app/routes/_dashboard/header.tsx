import { useMutation, useQuery } from "@tanstack/react-query";
import {
  App,
  Avatar,
  Badge,
  Button,
  Dropdown,
  Empty,
  Grid,
  Layout,
  List,
  Popover,
  Skeleton,
} from "antd";
import { useState } from "react";
import { useNavigate } from "react-router";
import ArrowDownIcon from "~/assets/arrow-down";
import BellIcon from "~/assets/bell-icon";
import MenuIcon from "~/assets/menu-icon";
import ModalSelectProject from "~/components/modal-select-project";
import { useAuth } from "~/providers/auth-provider";
import { useSelectedProject } from "~/providers/project-provider";
import { queries } from "~/queries";
import { apiClient } from "~/api/client";
import Tag from "~/components/tag";
import AppEnvironmentBadge from "~/components/app-environment-badge";
import { PreviewProjectSwitcher, useHeaderPreview } from "~/debug/header-preview";
const { Header } = Layout;

const { useBreakpoint } = Grid;

function SelectProject() {
  const { activeProject, projects } = useSelectedProject();
  const [openModalSelectProject, setOpenModalSelectProject] = useState(false);
  const hasMoreThanOneProject = (projects?.length ?? 0) > 1;
  const projectName = activeProject?.name;

  return (
    <>
      <Button
        shape="round"
        size="small"
        variant="filled"
        color="primary"
        className="max-w-[108px] px-3! text-neutral-90 sm:max-w-[180px] lg:max-w-[240px] lg:px-4!"
        title={projectName}
        icon={
          hasMoreThanOneProject ? (
            <ArrowDownIcon width={18} height={18} />
          ) : null
        }
        iconPosition="end"
        onClick={() => {
          if (hasMoreThanOneProject) setOpenModalSelectProject(true);
        }}
      >
        <span className="block min-w-0 truncate">{projectName}</span>
      </Button>
      <ModalSelectProject
        open={openModalSelectProject}
        onCancel={() => setOpenModalSelectProject(false)}
      />
    </>
  );
}
function NotificationButton() {
  const [open, setOpen] = useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.lg;
  const navigate = useNavigate();
  const { data, isPending } = useQuery(
    queries.notification.list({
      page: 1,
      pageSize: 20,
    }),
  );
  const records = data?.data ?? [];

  const { data: unreadData } = useQuery(queries.notification.unRead());
  const unreadTotal = unreadData?.count ?? 0;

  const handlePopoverOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
  };

  const markAsReadMutation = useMutation({
    mutationFn: (id: number) => {
      return apiClient.notification.v1NotificationsReadPatch({
        v1NotificationsReadPatchRequest: { id },
      });
    },
    meta: {
      invalidates: [
        queries.notification.list().queryKey,
        queries.notification.unRead().queryKey,
      ],
    },
  });

  return (
    <Popover
      open={open}
      onOpenChange={handlePopoverOpenChange}
      content={
        <>
          {isPending ? (
            <Skeleton active />
          ) : records.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No notifications"
            />
          ) : (
            <List
              size="small"
              dataSource={records}
              renderItem={(notif) => (
                <List.Item
                  style={{
                    padding: "12px 0",
                    backgroundColor: notif.isRead ? "transparent" : "#f5f5f5",
                    borderRadius: 4,
                    marginBottom: 4,
                    cursor: "pointer",
                  }}
                  onClick={() => {
                    setOpen(false);
                    navigate("/notifications");
                  }}
                >
                  <div>
                    <b>{notif.title}</b>
                    <div style={{ fontSize: 12, color: "#666" }}>
                      {notif.message}
                    </div>
                    <div style={{ fontSize: 10, color: "#999" }}>
                      {notif.createdAt
                        ? new Date(notif.createdAt).toLocaleString()
                        : "-"}
                    </div>
                  </div>
                </List.Item>
              )}
            />
          )}

          <Button
            block
            size="middle"
            style={{ marginTop: 8 }}
            onClick={() => {
              const unreadNotifications = records.filter(
                (r): r is typeof r & { id: number } =>
                  !r.isRead && typeof r.id === "number",
              );
              unreadNotifications.forEach((notif) => {
                markAsReadMutation.mutate(notif.id);
              });
              setOpen(false);
              navigate("/notifications");
            }}
          >
            View All
          </Button>
        </>
      }
      placement={isMobile ? "bottom" : "bottomLeft"}
      trigger={["click"]}
      overlayStyle={{
        minWidth: 280,
        maxWidth: 480,
        maxHeight: "70vh",
        overflowY: "auto",
        padding: isMobile ? 16 : 24,
      }}
    >
      <Badge dot={unreadTotal > 0} offset={[-8, 8]}>
        <Button
          size="small"
          type="text"
          style={{ borderColor: "#F1F2F3", height: 48, width: 48 }}
          icon={<BellIcon width={24} height={24} />}
        />
      </Badge>
    </Popover>
  );
}

const DashboardHeader = ({
  collapsed,
  onClickCollapsed,
}: {
  collapsed: boolean;
  onClickCollapsed: (collapsed: boolean) => void;
}) => {
  const { notification } = App.useApp();
  const preview = useHeaderPreview();

  const { user, signout } = useAuth();
  const isExternalUser = user?.permissionType === "EXTERNAL";
  const { data: profile } = useQuery({
    ...queries.users.profile(),
    enabled: isExternalUser && !preview.enabled,
  });

  const companyName = preview.companyName ?? profile?.Customer?.company?.trim();

  return (
    <Header className="flex items-center justify-between gap-2 border-b px-2! sm:px-6! lg:px-12!">
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Button
          size="small"
          type="text"
          icon={<MenuIcon className="size-8" />}
          onClick={() => onClickCollapsed(!collapsed)}
        />
        <AppEnvironmentBadge previewTarget={preview.target} />
      </div>
      <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-4 lg:gap-6">
        {(isExternalUser || preview.enabled) && companyName && (
          <Tag color="blue" className="hidden max-w-[240px] p-2 xl:inline-flex 2xl:max-w-[300px]">
            <span className="truncate" title={companyName}>
              {companyName}
            </span>
          </Tag>
        )}
        {preview.enabled ? (
          <PreviewProjectSwitcher />
        ) : isExternalUser ? (
          <SelectProject />
        ) : null}
        <NotificationButton />
        <Dropdown
          placement="bottomRight"
          arrow
          menu={{
            items: [
              {
                key: "logOut",
                label: "Log Out",
              },
            ],
            onClick: (e) => {
              if (e.key === "logOut") {
                signout(() => {
                  notification.success({
                    message: "You have been logged out",
                    description: "You can now safely close this window",
                  });
                });
              }
            },
          }}
        >
          <div className="flex items-center gap-2.5 cursor-pointer">
            <Avatar src={user?.avatar} size={48} className="shrink-0" />
            <div className="hidden min-w-0 max-w-[150px] flex-col lg:flex xl:max-w-[180px]">
              <span className="truncate font-semibold text-base" title={user?.fullName}>
                {user?.fullName}
              </span>
              <span className="truncate text-xs text-neutral-90" title={user?.roleName}>
                {user?.roleName}
              </span>
            </div>
          </div>
        </Dropdown>
      </div>
    </Header>
  );
};

export default DashboardHeader;
