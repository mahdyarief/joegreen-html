import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { App, Button, Modal } from "antd";
import { apiClient } from "~/api/client";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { Permission, withPermission } from "~/lib/permission";
import UserGuideList from "~/routes/_dashboard.settings.user-guide._index/user-guide-list";
import UserGuideListFilter from "~/routes/_dashboard.settings.user-guide._index/user-guide-list-filter";
import UserGuideFormModal, {
  type UserGuideFormSubmit,
} from "~/routes/_dashboard.settings.user-guide._index/user-guide-form-modal";
import useUserGuideSearchParams from "~/routes/_dashboard.settings.user-guide._index/hooks/useUserGuideSearchParams";
import { getUserGuideErrorMessage } from "~/routes/_dashboard.settings.user-guide._index/user-guide-error";
import { queries } from "~/queries";
import type { ListUserGuides200ResponseDataRecordsInner } from "~/sdk";

const PAGE_DESCRIPTION =
  "Each topic can carry a PDF manual and a training video. Open, watch, or download for offline use.";

const UserGuidePage = () => {
  const { notification } = App.useApp();
  const saveLockRef = useRef(false);
  const deleteLockRef = useRef(false);
  const {
    params,
    updatePaginationParams,
    hasInvalidParams,
    canonicalizeParams,
  } = useUserGuideSearchParams();
  const [formState, setFormState] = useState<{
    open: boolean;
    guide: ListUserGuides200ResponseDataRecordsInner | null;
  }>({ open: false, guide: null });
  const [deleteState, setDeleteState] = useState<{
    guide: ListUserGuides200ResponseDataRecordsInner;
    isOnlyRecordOnPage: boolean;
  } | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (submission: UserGuideFormSubmit) => {
      if (submission.mode === "create") {
        return apiClient.userGuide.createUserGuide({
          createUserGuideRequest: submission.payload,
        });
      }
      return apiClient.userGuide.patchUserGuide({
        id: submission.id,
        patchUserGuideRequest: submission.payload,
      });
    },
    meta: { invalidates: [queries.userGuides.list._def] },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.userGuide.deleteUserGuide({ id }),
    meta: { invalidates: [queries.userGuides.list._def] },
  });

  useEffect(() => {
    if (hasInvalidParams) canonicalizeParams();
  }, [canonicalizeParams, hasInvalidParams]);

  const handleSave = (submission: UserGuideFormSubmit) => {
    if (import.meta.env.DEV && params.mockUserGuides) {
      notification.info({
        message: "Mock Data Mode",
        description: "Save is disabled while development mock data is active.",
      });
      return;
    }
    if (saveLockRef.current) return;
    saveLockRef.current = true;

    saveMutation.mutate(submission, {
      onSuccess: () => {
        notification.success({
          message:
            submission.mode === "create"
              ? "Guide Created Successfully"
              : "Guide Updated Successfully",
        });
        setFormState({ open: false, guide: null });
      },
      onError: (error) => {
        notification.error({
          message: "Unable to Save Guide",
          description: getUserGuideErrorMessage(error),
        });
      },
      onSettled: () => {
        saveLockRef.current = false;
      },
    });
  };

  const handleDelete = () => {
    if (!deleteState || deleteLockRef.current) return;
    if (import.meta.env.DEV && params.mockUserGuides) {
      notification.info({
        message: "Mock Data Mode",
        description: "Delete is disabled while development mock data is active.",
      });
      setDeleteState(null);
      return;
    }
    deleteLockRef.current = true;

    deleteMutation.mutate(deleteState.guide.id, {
      onSuccess: () => {
        notification.success({ message: "Guide Deleted Successfully" });
        if (deleteState.isOnlyRecordOnPage && params.page > 1) {
          updatePaginationParams({
            page: params.page - 1,
            pageSize: params.pageSize,
          });
        }
        setDeleteState(null);
      },
      onError: (error) => {
        notification.error({
          message: "Unable to Delete Guide",
          description: getUserGuideErrorMessage(error),
        });
      },
      onSettled: () => {
        deleteLockRef.current = false;
      },
    });
  };

  const openForm = (
    guide: ListUserGuides200ResponseDataRecordsInner | null,
  ) => {
    if (import.meta.env.DEV && params.mockUserGuides) {
      notification.info({
        message: "Mock Data Mode",
        description:
          "Create and edit are disabled while development mock data is active.",
      });
      return;
    }
    setFormState({ open: true, guide });
  };

  return (
    <>
      <Meta
        title="User Guide"
        description={PAGE_DESCRIPTION}
      />
      <PageTitle
        title="User Guide"
        description={PAGE_DESCRIPTION}
        action={
          <Can permission={Permission.SETTINGS_USER_GUIDE_CREATE}>
            <Button
              size="middle"
              icon={<AddIcon className="size-4" />}
              variant="solid"
              color="default"
              onClick={() => openForm(null)}
            >
              Upload Guide
            </Button>
          </Can>
        }
      />
      <UserGuideListFilter />
      <UserGuideList
        onEdit={openForm}
        onDelete={(guide, isOnlyRecordOnPage) =>
          setDeleteState({ guide, isOnlyRecordOnPage })
        }
      />
      <UserGuideFormModal
        open={formState.open}
        guide={formState.guide}
        saving={saveMutation.isPending}
        onClose={() => setFormState({ open: false, guide: null })}
        onSubmit={handleSave}
      />
      <Modal
        open={Boolean(deleteState)}
        title="Delete User Guide"
        okText="Delete Guide"
        cancelText="Cancel"
        okButtonProps={{ danger: true }}
        cancelButtonProps={{ disabled: deleteMutation.isPending }}
        confirmLoading={deleteMutation.isPending}
        onOk={handleDelete}
        onCancel={() => setDeleteState(null)}
        maskClosable={!deleteMutation.isPending}
        keyboard={!deleteMutation.isPending}
        closable={!deleteMutation.isPending}
      >
        <p>
          Are you sure you want to delete
          {deleteState ? ` “${deleteState.guide.title}”` : " this guide"}? This
          action cannot be undone.
        </p>
      </Modal>
    </>
  );
};

export default withPermission(
  UserGuidePage,
  Permission.SETTINGS_USER_GUIDE_READ,
);
