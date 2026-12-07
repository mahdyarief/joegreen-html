import { CloudDownloadOutlined, SyncOutlined } from "@ant-design/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Tooltip } from "antd";
import { useEffect, useRef, useState } from "react";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import { enqueueBcCustomerSync } from "~/queries/bc-integration";
import { queries } from "~/queries";
import CustomerList from "./customer-list";
import CustomerListFilter from "./customer-list-filter";
import BcCustomerImportModal from "./bc-customer-import-modal";

const SYNC_SUCCESS_COOLDOWN_MS = 30_000;

const MasterDataCustomerManagementPage = () => {
  const { notification } = App.useApp();
  const syncCooldownTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [isSyncSuccessCooldown, setIsSyncSuccessCooldown] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const { has } = usePermission();
  const canSyncFromBc = has("settings.system_setting.manage");
  const syncStatusQuery = useQuery({
    ...queries.bcIntegration.customerSyncStatus(),
    enabled: canSyncFromBc,
  });
  const enqueueSyncMutation = useMutation({
    mutationFn: enqueueBcCustomerSync,
    meta: {
      invalidates: [
        queries.bcIntegration.customerSyncStatus().queryKey,
        queries.customers.list._def,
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
        title="Customer List"
        description="View and manage customer information, history, and interactions seamlessly."
      />
      <PageTitle
        title="Customer List"
        description="View and manage customer information, history, and interactions seamlessly."
        action={
          <div className="flex items-center gap-2">
            <Can permission="settings.system_setting.manage">
              <Tooltip title="Select specific customers from Business Central">
                <Button
                  size="middle"
                  icon={<CloudDownloadOutlined />}
                  onClick={() => setIsImportModalOpen(true)}
                >
                  Import From BC
                </Button>
              </Tooltip>
              <Tooltip title="Pull all customers from Business Central">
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
                            message: "Customer sync queued",
                            description:
                              "Customer sync from BC has been added to the queue.",
                          });
                        },
                        onError: (error) => {
                          const message =
                            error.response?.data?.message ?? error.message;
                          notification.error({
                            message: "Unable to queue customer sync",
                            description:
                              message ||
                              "Failed to queue customer sync. Please try again.",
                          });
                        },
                      });
                    }}
                  >
                    Sync From BC
                  </Button>
                </span>
              </Tooltip>
            </Can>
          </div>
        }
      />
      <BcCustomerImportModal
        open={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
      <CustomerListFilter />
      <CustomerList />
    </>
  );
};

export default withPermission(
  MasterDataCustomerManagementPage,
  "master_data.customer.read",
);
