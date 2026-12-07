import { useMutation } from "@tanstack/react-query";
import { App, Button, Form, Modal, type UploadFile } from "antd";
import axios from "axios";
import { useState } from "react";
import { apiClient } from "~/api/client";
import TruckFastIcon from "~/assets/truck-fast-icon";
import UploadFormItem from "~/components/upload-form-item";
import { queries } from "~/queries";
import type { V1UploadPresignedUrlPostRequest } from "~/sdk";

interface ActionsOrderMarkAsDeliveredFields {
  attachment: UploadFile[];
}

const ActionsOrderMarkAsDelivered = ({ orderId }: { orderId: string }) => {
  const { notification } = App.useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm<ActionsOrderMarkAsDeliveredFields>();

  const uploadMutation = useMutation({
    mutationFn: async (payload: {
      presignedPayload: V1UploadPresignedUrlPostRequest;
      file: File;
    }) => {
      const response = await apiClient.upload.v1UploadPresignedUrlPost({
        v1UploadPresignedUrlPostRequest: payload.presignedPayload,
      });
      if (response.data.data?.presignedUrl) {
        await axios.put(response.data.data.presignedUrl, payload.file, {
          headers: {
            "Content-Type": payload.presignedPayload.contentType,
          },
        });
        return { id: response.data.data.id };
      }
      return null;
    },
  });

  const markAsDeliveredMutation = useMutation({
    mutationFn: async (proofOfDeliveryFileId: string) => {
      await apiClient.order.v1OrdersOrderIdMarkDeliveredPost({
        orderId,
        v1OrdersOrderIdMarkDeliveredPostRequest: {
          actualDeliveryDate: new Date().toISOString(),
          proofOfDeliveryFileId,
        },
      });
    },
    meta: {
      invalidates: [
        queries.orders.detail(orderId).queryKey,
        queries.orders.list().queryKey,
      ],
    },
  });

  const isUploading =
    uploadMutation.isPending || markAsDeliveredMutation.isPending;

  return (
    <>
      <div className="flex justify-end">
        <Button
          size="large"
          variant="solid"
          color="default"
          icon={<TruckFastIcon className="size-5" />}
          onClick={() => {
            setIsModalOpen(true);
          }}
        >
          MARK AS DELIVERED
        </Button>
      </div>

      <Modal
        style={{ maxWidth: 480 }}
        title="MARK AS DELIVERED"
        centered
        open={isModalOpen}
        onCancel={() => {
          form.resetFields();
          setIsModalOpen(false);
        }}
        okText="Save"
        confirmLoading={isUploading}
        footer={
          <Button
            block
            loading={isUploading}
            shape="round"
            variant="solid"
            color="default"
            onClick={async () => {
              const values = await form.validateFields();
              const response = await uploadMutation.mutateAsync(
                {
                  presignedPayload: {
                    contentType: values.attachment[0]!.originFileObj!.type,
                    originalName: values.attachment[0].originFileObj!.name,
                    fileSize: values.attachment[0].originFileObj!.size,
                    context: "order:proof-of-delivery",
                    entityId: orderId,
                  },
                  file: values.attachment[0]!.originFileObj as File,
                },
                {
                  onError: (error) => {
                    notification.error({
                      message: "Upload Failed",
                      description:
                        error.response?.data?.message ??
                        "Something went wrong, please try again.",
                    });
                  },
                },
              );
              if (response?.id)
                markAsDeliveredMutation.mutate(response.id, {
                  onSuccess: () => {
                    notification.success({
                      message: "Order Marked as Delivered",
                      description:
                        "Order has been marked as delivered successfully.",
                    });
                    form.resetFields();
                    setIsModalOpen(false);
                  },
                });
            }}
          >
            Save
          </Button>
        }
      >
        <p className="text-neutral-60 text-body-1 mb-6">
          <span className="text-destructive">*</span>Upload Proof of Delivery to
          change order status to “Delivered”
        </p>
        <Form form={form} layout="vertical" requiredMark={false}>
          <UploadFormItem
            formItemProps={{
              name: "attachment",
              label: "Proof of Delivery",
              placeholder: isUploading
                ? "Uploading..."
                : "Upload Proof of Delivery",
            }}
            uploadProps={{ accept: "image/png, image/jpeg, application/pdf" }}
          />
        </Form>
      </Modal>
    </>
  );
};

export default ActionsOrderMarkAsDelivered;
