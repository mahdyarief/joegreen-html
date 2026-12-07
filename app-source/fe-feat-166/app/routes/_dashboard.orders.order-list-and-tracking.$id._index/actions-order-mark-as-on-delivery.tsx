import { useMutation } from "@tanstack/react-query";
import { App, Button, Form, Modal, type UploadFile } from "antd";
import axios from "axios";
import { useState } from "react";
import { apiClient } from "~/api/client";
import TruckFastIcon from "~/assets/truck-fast-icon";
import UploadFormItem from "~/components/upload-form-item";
import { queries } from "~/queries";
import type { V1UploadPresignedUrlPostRequest } from "~/sdk";

interface ActionsOrderMarkAsOnDeliveryFields {
  attachment: UploadFile[];
}
const ActionsOrderMarkAsOnDelivery = ({ orderId }: { orderId: string }) => {
  const { notification } = App.useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm<ActionsOrderMarkAsOnDeliveryFields>();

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

  const markAsOnDeliveryMutation = useMutation({
    mutationFn: async (deliveryOrderFileId: string) => {
      await apiClient.order.v1OrdersOrderIdMarkOnDeliveryPost({
        orderId,
        v1OrdersOrderIdMarkOnDeliveryPostRequest: {
          deliveryOrderFileId,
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
    uploadMutation.isPending || markAsOnDeliveryMutation.isPending;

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
          MARK AS ON DELIVERY
        </Button>
      </div>

      <Modal
        style={{ maxWidth: 480 }}
        title="MARK AS ON DELIVERY"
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
            className="rounded-full!"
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
                    context: "order:delivery-order",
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
              if (response?.id) {
                markAsOnDeliveryMutation.mutate(response.id, {
                  onSuccess: () => {
                    notification.success({
                      message: "Order Marked as On Delivery",
                      description:
                        "Order has been marked as on delivery successfully.",
                    });
                    form.resetFields();
                    setIsModalOpen(false);
                  },
                });
              }
            }}
          >
            Save
          </Button>
        }
      >
        <p className="text-neutral-60 text-body-1 mb-6">
          <span className="text-destructive">*</span>Upload Delivery Order to
          change order status to “On Delivery”
        </p>
        <Form form={form} layout="vertical" requiredMark={false}>
          <UploadFormItem
            formItemProps={{
              name: "attachment",
              label: "Delivery Order",
              placeholder: isUploading
                ? "Uploading..."
                : "Upload Delivery Order",
            }}
            uploadProps={{ accept: "application/pdf" }}
          />
        </Form>
      </Modal>
    </>
  );
};

export default ActionsOrderMarkAsOnDelivery;
