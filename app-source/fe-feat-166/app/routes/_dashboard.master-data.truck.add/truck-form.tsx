import { useMutation } from "@tanstack/react-query";
import { App, Button, Form, InputNumber, Select, type UploadFile } from "antd";
import axios from "axios";
import { apiClient } from "~/api/client";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import UploadFormItem from "~/components/upload-form-item";
import { capitalize } from "~/lib/utils";
import {
  V1TrucksPostRequestSizeEnum,
  V1TrucksPostRequestStatusEnum,
  type V1UploadPresignedUrlPostRequest,
} from "~/sdk";

interface TruckFields {
  size: V1TrucksPostRequestSizeEnum;
  status: V1TrucksPostRequestStatusEnum;
  maximumLoad: number;
  belowToleranceTon: number;
  aboveToleranceTon: number;
  imageUpload: UploadFile[];
}

interface TruckFormProps {
  initialValues?: Partial<TruckFields>;
  onSubmit?: (
    values: Omit<TruckFields, "imageUpload"> & { ImageUploadId: string },
  ) => void;
  loading?: boolean;
}

const TruckForm = ({
  initialValues,
  onSubmit,
  loading = false,
}: TruckFormProps) => {
  const [form] = Form.useForm<TruckFields>();
  const disabledForm = !onSubmit;
  const { notification } = App.useApp();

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

  return (
    <div className="section bg-white py-12">
      <Form<TruckFields>
        form={form}
        layout="vertical"
        onFinish={async (values) => {
          let ImageUploadId = initialValues?.imageUpload?.[0]?.uid ?? "";
          if (
            values.imageUpload?.length &&
            values.imageUpload[0].originFileObj
          ) {
            const response = await uploadMutation.mutateAsync(
              {
                presignedPayload: {
                  contentType: values.imageUpload[0]!.originFileObj!.type,
                  originalName: values.imageUpload[0].originFileObj!.name,
                  fileSize: values.imageUpload[0].originFileObj!.size,
                  context: "truck:image",
                },
                file: values.imageUpload[0]!.originFileObj as File,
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
            ImageUploadId = response?.id ?? "";
          }

          onSubmit?.({
            ...values,
            ImageUploadId,
          });
        }}
        initialValues={initialValues}
        requiredMark={false}
        disabled={disabledForm}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9">
          <Form.Item<TruckFields>
            name="size"
            label="Size"
            rules={[
              { required: true, message: "Please enter truck size" },
              { whitespace: true, message: "Truck size cannot be empty" },
            ]}
          >
            <Select
              placeholder="Select Size"
              size="large"
              options={Object.values(V1TrucksPostRequestSizeEnum).map(
                (size) => ({
                  label: capitalize(size),
                  value: size,
                }),
              )}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
          <Form.Item<TruckFields>
            name="maximumLoad"
            label="Maximum Load (Ton)"
            rules={[
              { required: true, message: "Please enter maximum load" },
              {
                type: "number",
                min: 0,
                message: "Maximum load must be a positive number",
              },
            ]}
          >
            <InputNumber
              placeholder="Enter Maximum Load"
              size="large"
              style={{ width: "100%" }}
              min={0}
              max={999}
            />
          </Form.Item>
          <Form.Item<TruckFields>
            name="belowToleranceTon"
            label="Below Tolerance (Ton)"
            rules={[
              { required: true, message: "Please enter below tolerance" },
              {
                type: "number",
                min: 0,
                message: "Below tolerance must be a positive number",
              },
            ]}
          >
            <InputNumber
              placeholder="Enter Below Tolerance"
              size="large"
              style={{ width: "100%" }}
              min={0}
              max={999}
            />
          </Form.Item>
          <Form.Item<TruckFields>
            name="aboveToleranceTon"
            label="Above Tolerance (Ton)"
            rules={[
              { required: true, message: "Please enter above tolerance" },
              {
                type: "number",
                min: 0,
                message: "Above tolerance must be a positive number",
              },
            ]}
          >
            <InputNumber
              placeholder="Enter Above Tolerance"
              size="large"
              style={{ width: "100%" }}
              min={0}
              max={999}
            />
          </Form.Item>
          <Form.Item<TruckFields>
            name="status"
            label="Status"
            rules={[{ required: true, message: "Please select status" }]}
          >
            <Select
              placeholder="Select Status"
              size="large"
              options={Object.values(V1TrucksPostRequestStatusEnum).map(
                (status) => ({
                  label: capitalize(status),
                  value: status,
                }),
              )}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
          <div>
            <UploadFormItem
              formItemProps={{
                name: "imageUpload",
                label: "Image",
                placeholder: uploadMutation.isPending
                  ? "Uploading..."
                  : "Upload Image",
                rules: [{ required: true, message: "Please upload image" }],
              }}
              uploadProps={{ accept: "image/png, image/jpeg" }}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            htmlType="submit"
            loading={loading || uploadMutation.isPending}
            size="large"
            className="w-[138px]!"
            variant="solid"
            color="default"
          >
            Save
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default TruckForm;
