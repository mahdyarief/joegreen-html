import { CloudDownloadOutlined, SyncOutlined } from "@ant-design/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Tooltip } from "antd";
import { useEffect, useRef, useState } from "react";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import { enqueueBcBsoSync } from "~/queries/bc-integration";
import { queries } from "~/queries";
import BcProjectImportModal from "./bc-project-import-modal";
import ProjectListFilter from "./project-list-filter";
import ProjectList from "./project-list";

const SYNC_SUCCESS_COOLDOWN_MS = 30_000;

const MasterDataCustomerManagementPage = () => {
  const { notification } = App.useApp();
  const syncCooldownTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSyncSuccessCooldown, setIsSyncSuccessCooldown] = useState(false);
  const { has } = usePermission();
  const canSyncFromBc = has("settings.system_setting.manage");
  const syncStatusQuery = useQuery({
    ...queries.bcIntegration.bsoSyncStatus(),
    enabled: canSyncFromBc,
  });
  const enqueueSyncMutation = useMutation({
    mutationFn: enqueueBcBsoSync,
    meta: {
      invalidates: [
        queries.bcIntegration.bsoSyncStatus().queryKey,
        queries.projects.list._def,
      ],
    },
  });

  const waitingSyncCount = syncStatusQuery.data?.counts?.waiting ?? 0;
  const activeSyncCount = syncStatusQuery.data?.counts?.active ?? 0;
  const isSyncQueuedOrRunning = waitingSyncCount > 0 || activeSyncCount > 0;

  useEffect(() => {
    return () => {
      if (syncCooldownTimeoutRef.current) {
        clearTimeout(syncCooldownTimeoutRef.current);
      }
    };
  }, []);

  const startSyncSuccessCooldown = () => {
    setIsSyncSuccessCooldown(true);

    if (syncCooldownTimeoutRef.current) {
      clearTimeout(syncCooldownTimeoutRef.current);
    }

    syncCooldownTimeoutRef.current = setTimeout(() => {
      setIsSyncSuccessCooldown(false);
      syncCooldownTimeoutRef.current = null;
    }, SYNC_SUCCESS_COOLDOWN_MS);
  };

  return (
    <>
      <Meta
        title="Project Management"
        description="Manage customer projects and allowed products."
      />
      <PageTitle
        title="Project Management"
        description="Manage customer projects and allowed products."
        action={
          <div className="flex items-center gap-2">
            <Can permission="settings.system_setting.manage">
              <Tooltip title="Select specific projects from Business Central">
                <Button
                  size="middle"
                  icon={<CloudDownloadOutlined />}
                  onClick={() => setIsImportModalOpen(true)}
                >
                  Import From BC
                </Button>
              </Tooltip>
              <Tooltip title="Pull all projects from Business Central">
                <span>
                  <Button
                    size="middle"
                    icon={<SyncOutlined />}
                    disabled={
                      isSyncQueuedOrRunning ||
                      enqueueSyncMutation.isPending ||
                      isSyncSuccessCooldown
                    }
                    loading={enqueueSyncMutation.isPending}
                    onClick={() => {
                      enqueueSyncMutation.mutate(undefined, {
                        onSuccess: () => {
                          startSyncSuccessCooldown();
                          notification.success({
                            message: "Project sync queued",
                            description:
                              "Project sync from BC has been added to the queue.",
                          });
                        },
                        onError: (error) => {
                          const message =
                            error.response?.data?.message ?? error.message;
                          notification.error({
                            message: "Unable to queue project sync",
                            description:
                              message ||
                              "Failed to queue project sync. Please try again.",
                          });
                        },
                      });
                    }}
                  >
                    Sync Projects From BC
                  </Button>
                </span>
              </Tooltip>
            </Can>
          </div>
        }
      />
      <BcProjectImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
      <ProjectListFilter />
      <ProjectList />
    </>
  );
};

export default withPermission(
  MasterDataCustomerManagementPage,
  "master_data.project.read",
);
