import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Progress,
  Select,
  Upload,
} from "antd";
import type { RcFile } from "antd/es/upload";
import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { apiClient } from "~/api/client";
import PdfFileIcon from "~/assets/pdf-file-icon";
import PlayIcon from "~/assets/play-icon";
import TrashIcon from "~/assets/trash-icon";
import { getUserGuideErrorMessage } from "~/routes/_dashboard.settings.user-guide._index/user-guide-error";
import { useUserGuideRoleOptions } from "~/routes/_dashboard.settings.user-guide._index/hooks/useUserGuideRoleOptions";
import {
  USER_GUIDE_FILE_CONFIG,
  type UserGuideFileKind,
} from "~/routes/_dashboard.settings.user-guide._index/user-guide.constants";
import { cn } from "~/lib/utils";
import type {
  CreateUserGuideRequest,
  ListUserGuides200ResponseDataRecordsInner,
  PatchUserGuideRequest,
} from "~/sdk";

type GuideRecord = ListUserGuides200ResponseDataRecordsInner;
type GuideFile = NonNullable<
  GuideRecord["PdfUpload"] | GuideRecord["VideoUpload"]
>;
type PendingUpload = { id: string; name: string };
type SlotState = {
  existing: GuideFile | null;
  pending: PendingUpload | null;
  uploadingName: string | null;
  removed: boolean;
  uploading: boolean;
  progress: number;
};
type FormValues = {
  title: string;
  description: string;
  visibleToRoleIds: string[];
};

export type UserGuideFormSubmit =
  | { mode: "create"; payload: CreateUserGuideRequest }
  | { mode: "edit"; id: string; payload: PatchUserGuideRequest };

type Props = {
  open: boolean;
  guide: GuideRecord | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (submission: UserGuideFormSubmit) => void;
};

const emptySlot = (): SlotState => ({
  existing: null,
  pending: null,
  uploadingName: null,
  removed: false,
  uploading: false,
  progress: 0,
});

const sameRoleIds = (left: string[], right: string[]) =>
  left.length === right.length && left.every((id) => right.includes(id));

const UserGuideFormModal = ({
  open,
  guide,
  saving,
  onClose,
  onSubmit,
}: Props) => {
  const { modal, notification } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const uploadControllersRef = useRef<
    Record<UserGuideFileKind, AbortController | null>
  >({ pdf: null, video: null });
  const discardConfirmationOpenRef = useRef(false);
  const [pdf, setPdf] = useState<SlotState>(emptySlot);
  const [video, setVideo] = useState<SlotState>(emptySlot);
  const visibleToRoleIds = Form.useWatch("visibleToRoleIds", form) ?? [];
  const roleOptions = useUserGuideRoleOptions(
    open,
    guide?.VisibleToRoles,
    visibleToRoleIds,
  );

  useEffect(
    () => () => {
      uploadControllersRef.current.pdf?.abort();
      uploadControllersRef.current.video?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!open) {
      form.resetFields();
      setPdf(emptySlot());
      setVideo(emptySlot());
      return;
    }

    form.setFieldsValue({
      title: guide?.title ?? "",
      description: guide?.description ?? "",
      visibleToRoleIds: guide?.VisibleToRoles.map((role) => role.id) ?? [],
    });
    setPdf({ ...emptySlot(), existing: guide?.PdfUpload ?? null });
    setVideo({ ...emptySlot(), existing: guide?.VideoUpload ?? null });
  }, [form, guide, open]);

  const uploadFile = async (kind: UserGuideFileKind, file: RcFile) => {
    const isPdf = kind === "pdf";
    const config = USER_GUIDE_FILE_CONFIG[kind];
    const extension = file.name.toLowerCase().split(".").pop();

    if (
      extension !== config.extension ||
      (file.type !== "" && file.type !== config.mimeType)
    ) {
      notification.error({
        message: "Unsupported File",
        description: `Only ${config.extension.toUpperCase()} files are allowed.`,
      });
      return;
    }
    if (file.size > config.maxSizeBytes) {
      notification.error({
        message: "File Too Large",
        description: `${config.extension.toUpperCase()} must not exceed ${config.maxSizeLabel}.`,
      });
      return;
    }

    const setSlot = isPdf ? setPdf : setVideo;
    const controller = new AbortController();
    uploadControllersRef.current[kind] = controller;
    setSlot((current) => ({
      ...current,
      uploadingName: file.name,
      uploading: true,
      progress: 0,
    }));

    try {
      const response = await apiClient.upload.v1UploadPresignedUrlPost({
        v1UploadPresignedUrlPostRequest: {
          context: config.context,
          contentType: config.mimeType,
          originalName: file.name,
          fileSize: file.size,
        },
      });
      const upload = response.data.data;
      if (!upload?.id || !upload.presignedUrl) {
        throw new Error("Upload URL was not returned by the server.");
      }

      await axios.put(upload.presignedUrl, file, {
        headers: { "Content-Type": config.mimeType },
        signal: controller.signal,
        onUploadProgress: ({ loaded, total }) => {
          if (uploadControllersRef.current[kind] !== controller) return;
          const progress = total ? Math.round((loaded / total) * 100) : 0;
          setSlot((current) => ({ ...current, progress }));
        },
      });

      if (uploadControllersRef.current[kind] !== controller) return;

      setSlot((current) => ({
        ...current,
        pending: { id: upload.id!, name: file.name },
        uploadingName: null,
        removed: false,
        uploading: false,
        progress: 100,
      }));
    } catch (error) {
      if (uploadControllersRef.current[kind] !== controller) return;
      setSlot((current) => ({
        ...current,
        uploadingName: null,
        uploading: false,
        progress: 0,
      }));
      if (controller.signal.aborted) {
        notification.info({ message: "Upload Cancelled" });
      } else {
        notification.error({
          message: "Upload Failed",
          description: getUserGuideErrorMessage(
            error,
            "Unable to upload the file. Please try again.",
          ),
        });
      }
    } finally {
      if (uploadControllersRef.current[kind] === controller) {
        uploadControllersRef.current[kind] = null;
      }
    }
  };

  const cancelUpload = (kind: UserGuideFileKind) => {
    uploadControllersRef.current[kind]?.abort();
  };

  const closeModal = () => {
    const controllers = uploadControllersRef.current;
    uploadControllersRef.current = { pdf: null, video: null };
    controllers.pdf?.abort();
    controllers.video?.abort();
    onClose();
  };

  const requestClose = () => {
    if (saving || discardConfirmationOpenRef.current) return;

    const values = form.getFieldsValue();
    const hasFormChanges =
      (values.title ?? "") !== (guide?.title ?? "") ||
      (values.description ?? "") !== (guide?.description ?? "") ||
      !sameRoleIds(
        values.visibleToRoleIds ?? [],
        guide?.VisibleToRoles.map((role) => role.id) ?? [],
      );
    const hasUnsavedChanges =
      hasFormChanges ||
      Boolean(pdf.pending || video.pending || pdf.removed || video.removed) ||
      pdf.uploading ||
      video.uploading;

    if (!hasUnsavedChanges) {
      closeModal();
      return;
    }

    discardConfirmationOpenRef.current = true;
    modal.confirm({
      title: "Discard Changes?",
      content:
        "Your unsaved changes and temporary uploads will not be attached to a guide.",
      okText: "Discard",
      cancelText: "Continue Editing",
      okButtonProps: { danger: true },
      onOk: () => {
        discardConfirmationOpenRef.current = false;
        closeModal();
      },
      onCancel: () => {
        discardConfirmationOpenRef.current = false;
      },
    });
  };

  const renderSlot = (kind: UserGuideFileKind, slot: SlotState) => {
    const isPdf = kind === "pdf";
    const config = USER_GUIDE_FILE_CONFIG[kind];
    const setSlot = isPdf ? setPdf : setVideo;
    const currentName =
      slot.uploadingName ?? slot.pending?.name ?? slot.existing?.originalName;
    const isReplacingExistingFile = Boolean(slot.pending && slot.existing);
    const formatLabel = config.label;

    return (
      <div
        className={cn(
          "rounded-2xl border p-4",
          slot.removed
            ? "border-destructive bg-[#fff4f4]"
            : currentName
              ? "border-neutral-30 bg-white"
              : "border-dashed border-neutral-40 bg-neutral-10",
          slot.pending && !slot.removed && "border-green-100 bg-green-50",
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div
              className="flex size-11 shrink-0 items-center justify-center rounded-lg"
              style={{
                color: config.color,
                backgroundColor: config.backgroundColor,
              }}
            >
              {isPdf ? (
                <PdfFileIcon className="size-5" />
              ) : (
                <PlayIcon className="size-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate font-semibold text-neutral-90",
                  slot.removed && "text-destructive line-through",
                )}
                title={currentName}
              >
                {currentName ?? `Upload ${config.displayName}`}
              </p>
              <p
                className={cn(
                  "mt-1 text-body-2 text-neutral-60",
                  slot.removed && "text-destructive",
                )}
              >
                {slot.uploading
                  ? `Uploading ${formatLabel}...`
                  : slot.removed
                    ? `${formatLabel} will be deleted when you save.`
                    : slot.pending
                      ? `${formatLabel} · Ready to save`
                      : currentName
                        ? `${formatLabel} · Uploaded`
                        : `${formatLabel} · maximum ${config.maxSizeLabel}`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
            {slot.uploading && (
              <Button size="small" danger onClick={() => cancelUpload(kind)}>
                Cancel Upload
              </Button>
            )}
            {slot.removed && !slot.uploading && (
              <Button
                size="small"
                aria-label={`Undo ${formatLabel} removal`}
                title={`Undo ${formatLabel} removal`}
                onClick={() =>
                  setSlot((current) => ({ ...current, removed: false }))
                }
              >
                Undo
              </Button>
            )}
            {!slot.uploading && !slot.removed && !slot.pending && (
              <Upload
                accept={`.${config.extension},${config.mimeType}`}
                disabled={saving}
                maxCount={1}
                showUploadList={false}
                beforeUpload={(file) => {
                  void uploadFile(kind, file);
                  return Upload.LIST_IGNORE;
                }}
              >
                <Button size="small" disabled={saving}>
                  {currentName ? "Replace" : "Browse File"}
                </Button>
              </Upload>
            )}
            {currentName && !slot.uploading && !slot.removed && (
              <Button
                size="small"
                danger={!isReplacingExistingFile}
                icon={
                  isReplacingExistingFile ? undefined : (
                    <TrashIcon className="size-4" />
                  )
                }
                aria-label={
                  isReplacingExistingFile
                    ? `Undo ${formatLabel} replacement`
                    : `Remove ${formatLabel}`
                }
                title={
                  isReplacingExistingFile
                    ? `Undo ${formatLabel} replacement`
                    : `Remove ${formatLabel}`
                }
                onClick={() =>
                  setSlot((current) =>
                    current.pending
                      ? { ...current, pending: null, progress: 0 }
                      : { ...current, removed: true },
                  )
                }
              >
                {isReplacingExistingFile ? "Undo" : null}
              </Button>
            )}
          </div>
        </div>
        {slot.uploading && (
          <Progress className="mt-4" percent={slot.progress} size="small" />
        )}
      </div>
    );
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const selectedRoleIds = [...new Set(values.visibleToRoleIds ?? [])];
    const hasPdf = Boolean(pdf.pending || (pdf.existing && !pdf.removed));
    const hasVideo = Boolean(
      video.pending || (video.existing && !video.removed),
    );

    if (!hasPdf && !hasVideo) {
      notification.error({
        message: "Guide File Required",
        description: "Keep or upload at least one PDF or MP4 file.",
      });
      return;
    }

    if (guide) {
      const payload: PatchUserGuideRequest = {
        title: values.title.trim(),
        description: values.description.trim(),
      };
      if (pdf.pending) payload.PdfUploadId = pdf.pending.id;
      else if (pdf.removed) payload.PdfUploadId = null;
      if (video.pending) payload.VideoUploadId = video.pending.id;
      else if (video.removed) payload.VideoUploadId = null;
      const originalRoleIds = guide.VisibleToRoles.map((role) => role.id);
      if (!sameRoleIds(selectedRoleIds, originalRoleIds)) {
        payload.VisibleToRoleIds = selectedRoleIds;
      }
      onSubmit({ mode: "edit", id: guide.id, payload });
      return;
    }

    onSubmit({
      mode: "create",
      payload: {
        title: values.title.trim(),
        description: values.description.trim(),
        PdfUploadId: pdf.pending?.id,
        VideoUploadId: video.pending?.id,
        VisibleToRoleIds: selectedRoleIds,
      },
    });
  };

  const uploading = pdf.uploading || video.uploading;
  const hasAnyFile = Boolean(
    pdf.pending ||
      (pdf.existing && !pdf.removed) ||
      video.pending ||
      (video.existing && !video.removed),
  );

  return (
    <Modal
      open={open}
      title={guide ? "Edit Guide" : "Upload Guide"}
      okText={guide ? "Save Changes" : "Create Guide"}
      cancelText="Cancel"
      width={760}
      onCancel={requestClose}
      onOk={handleSubmit}
      confirmLoading={saving}
      okButtonProps={{
        disabled: uploading || !hasAnyFile,
        size: "large",
        className: "min-w-[138px]",
      }}
      cancelButtonProps={{
        disabled: saving,
        size: "large",
        className: "min-w-[120px]",
      }}
      maskClosable={!saving}
      keyboard={!saving}
      closable={!saving}
      destroyOnHidden
    >
      <Form<FormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={saving}
        size="large"
      >
        <Form.Item<FormValues>
          name="title"
          label="Guide Title"
          rules={[
            { required: true, whitespace: true, message: "Title is required" },
            { max: 150, message: "Title must not exceed 150 characters" },
          ]}
        >
          <Input maxLength={150} placeholder="Enter Guide Title" />
        </Form.Item>
        <Form.Item<FormValues>
          name="description"
          label="Short Description"
          rules={[
            {
              required: true,
              whitespace: true,
              message: "Description is required",
            },
            {
              max: 500,
              message: "Description must not exceed 500 characters",
            },
          ]}
        >
          <Input.TextArea
            autoSize={{ minRows: 4, maxRows: 7 }}
            maxLength={500}
            placeholder="Enter Guide Description"
          />
        </Form.Item>
        <Form.Item<FormValues>
          name="visibleToRoleIds"
          label="Visible to roles"
          extra={
            visibleToRoleIds.length === 0
              ? "Only users with User Guide create, edit, or delete access can see this guide."
              : `${visibleToRoleIds.length} role${visibleToRoleIds.length === 1 ? "" : "s"} selected. Users with User Guide create, edit, or delete access can also see this guide.`
          }
        >
          <Select
            mode="multiple"
            maxCount={100}
            showSearch
            filterOption={false}
            placeholder="Add roles that can view this guide"
            options={roleOptions.options}
            loading={roleOptions.isFetching}
            onSearch={roleOptions.setSearch}
            onSelect={() => roleOptions.setSearch("")}
            notFoundContent={
              roleOptions.isError
                ? "Unable to load roles"
                : roleOptions.isFetching
                  ? "Loading roles..."
                  : "No eligible roles found"
            }
          />
        </Form.Item>
        <div>
          <p className="mb-3 text-subtitle-2 font-medium text-neutral-90">
            Files (PDF and video)
          </p>
          <div className="grid gap-4">
            {renderSlot("pdf", pdf)}
            {renderSlot("video", video)}
          </div>
        </div>
      </Form>
    </Modal>
  );
};

export default UserGuideFormModal;
