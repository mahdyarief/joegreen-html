import { useMutation } from "@tanstack/react-query";
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  type UploadFile,
} from "antd";
import axios from "axios";
import { apiClient } from "~/api/client";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import Card from "~/components/card";
import UploadFormItem from "~/components/upload-form-item";
import { formatNumber } from "~/lib/utils";
import {
  V1ProductMastersIdGet200ResponseDataStatusEnum,
  V1ProductMastersPostRequestCategoryEnum,
  V1ProductMastersPostRequestPanelTypeEnum,
  V1ProductMastersPostRequestStatusEnum,
  V1ProductMastersPostRequestWiredCodeEnum,
  V1ProductMastersPostRequestWireTypeEnum,
  type V1UploadPresignedUrlPostRequest,
  type V1ProductMastersIdGet200ResponseData,
} from "~/sdk";

interface ProductFields {
  name: string;
  masterCode?: string;
  dimension?: string;
  panelType?: V1ProductMastersPostRequestPanelTypeEnum | null;
  thicknessMm?: number;
  diameterMm?: number;
  hollowCount?: number;
  widthMm?: number;
  wireType: V1ProductMastersPostRequestWireTypeEnum;
  wiredCode?: V1ProductMastersPostRequestWiredCodeEnum | null;
  category: V1ProductMastersPostRequestCategoryEnum;
  status?: V1ProductMastersIdGet200ResponseDataStatusEnum;
  dryWeightPerM2?: number;
  minLengthMm?: number;
  maxLengthMm?: number;
  unitOfMeasure: string;
  notes?: string;
  unitWeightKg?: number;
  displaySpecification?: string;
  imageUpload: UploadFile[];
}

interface ProductFormProps {
  initialValues?: Partial<ProductFields>;
  productionParameters?: Pick<V1ProductMastersIdGet200ResponseData,
    "concreteDensityKgPerM3" | "minPcsPerBundle" | "maxPcsPerBundle">;
  onSubmit?: (
    values: Omit<ProductFields, "imageUpload"> & {
      ImageUploadId?: string | null;
    },
  ) => void;
  loading?: boolean;
  lockDimensions?: boolean;
  lockBcSourceFields?: boolean;
}

const PATTERN_WIRE_TYPES: V1ProductMastersPostRequestWireTypeEnum[] = [
  V1ProductMastersPostRequestWireTypeEnum.Wired,
  V1ProductMastersPostRequestWireTypeEnum.VShape,
  V1ProductMastersPostRequestWireTypeEnum.Twelve,
  V1ProductMastersPostRequestWireTypeEnum.Rear,
];

const FIXED_WIRE_TYPES: V1ProductMastersPostRequestWireTypeEnum[] = [
  V1ProductMastersPostRequestWireTypeEnum.NonWire,
  V1ProductMastersPostRequestWireTypeEnum.NonWireV,
  V1ProductMastersPostRequestWireTypeEnum.NonWireVGroove,
];

const WIRE_TYPE_OPTIONS = [
  {
    label: "Wired",
    value: V1ProductMastersPostRequestWireTypeEnum.Wired,
  },
  {
    label: "V Shape",
    value: V1ProductMastersPostRequestWireTypeEnum.VShape,
  },
  {
    label: "Twelve",
    value: V1ProductMastersPostRequestWireTypeEnum.Twelve,
  },
  {
    label: "Rear",
    value: V1ProductMastersPostRequestWireTypeEnum.Rear,
  },
  {
    label: "Non Wire",
    value: V1ProductMastersPostRequestWireTypeEnum.NonWire,
  },
  {
    label: "Non Wire - V Edge",
    value: V1ProductMastersPostRequestWireTypeEnum.NonWireV,
  },
  {
    label: "Non Wire - V Groove",
    value: V1ProductMastersPostRequestWireTypeEnum.NonWireVGroove,
  },
];

const WIRE_THICKNESS_OPTIONS = [
  {
    label: "3 mm (30)",
    value: V1ProductMastersPostRequestWiredCodeEnum._30,
  },
  {
    label: "4.5 mm (45)",
    value: V1ProductMastersPostRequestWiredCodeEnum._45,
  },
  {
    label: "5.4 mm (54)",
    value: V1ProductMastersPostRequestWiredCodeEnum._54,
  },
  {
    label: "6 mm (60)",
    value: V1ProductMastersPostRequestWiredCodeEnum._60,
  },
];

const formatPanelTypeLabel = (
  panelType: V1ProductMastersPostRequestPanelTypeEnum,
) =>
  panelType
    .split("_")
    .map((segment) =>
      /^(X\d|XS|UL)$/.test(segment)
        ? segment
        : segment.charAt(0) + segment.slice(1).toLowerCase(),
    )
    .join(" ");

const isPatternWireType = (
  wireType?: V1ProductMastersPostRequestWireTypeEnum | null,
) => Boolean(wireType && PATTERN_WIRE_TYPES.includes(wireType));

const isFixedWireType = (
  wireType?: V1ProductMastersPostRequestWireTypeEnum | null,
) => Boolean(wireType && FIXED_WIRE_TYPES.includes(wireType));

const ProductForm = ({
  initialValues,
  productionParameters,
  onSubmit,
  loading = false,
  lockDimensions = false,
  lockBcSourceFields = false,
}: ProductFormProps) => {
  const { notification } = App.useApp();

  const [form] = Form.useForm<ProductFields>();
  const category = Form.useWatch("category", form) ?? "";
  const isStatusInactive = initialValues?.status === "INACTIVE";
  const disabledForm = !onSubmit || isStatusInactive;
  const isEdit = Boolean(initialValues?.name);
  const isPanel = category === "PANEL";
  const isAccessory = category === "ACCESSORY";
  const lockPanelIdentityFields = lockDimensions || lockBcSourceFields;
  const formInitialValues =
    initialValues?.wireType &&
      isFixedWireType(initialValues.wireType) &&
      !initialValues.wiredCode
      ? {
        ...initialValues,
        wiredCode: V1ProductMastersPostRequestWiredCodeEnum._00,
      }
      : initialValues;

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
    <div className="section py-12">
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={formInitialValues}
        onFinish={async (values) => {
          const initialImageId = initialValues?.imageUpload?.[0]?.uid;
          const currentImage = values.imageUpload?.[0];
          let ImageUploadId: string | null | undefined =
            currentImage?.uid === initialImageId
              ? undefined
              : currentImage?.uid;

          if (currentImage?.originFileObj) {
            const response = await uploadMutation.mutateAsync(
              {
                presignedPayload: {
                  contentType: currentImage.originFileObj.type,
                  originalName: currentImage.originFileObj.name,
                  fileSize: currentImage.originFileObj.size,
                  context: "product-master:image",
                },
                file: currentImage.originFileObj as File,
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
            ImageUploadId = response?.id;
          } else if (initialImageId && !currentImage) {
            ImageUploadId = null;
          }
          onSubmit?.({
            ...values,
            ImageUploadId,
          });
        }}
        className="grid gap-8"
        disabled={disabledForm}
        size="large"
      >
        <Card title="Core Information">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9 ">
            <Form.Item<ProductFields>
              name="name"
              label="Product Name"
              rules={[{ required: true }]}
            >
              <Input
                placeholder="Enter Product’s Name"
                disabled={lockBcSourceFields || disabledForm}
              />
            </Form.Item>
            <Form.Item<ProductFields>
              name="category"
              label="Category"
              rules={[{ required: true }]}
            >
              <Select
                placeholder="Select Product’s Category"
                options={[
                  {
                    label: "Panel",
                    value: V1ProductMastersPostRequestCategoryEnum.Panel,
                  },
                  {
                    label: "Accessories",
                    value: V1ProductMastersPostRequestCategoryEnum.Accessory,
                  },
                ]}
                suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
                disabled={isEdit || lockBcSourceFields}
              />
            </Form.Item>
            {isAccessory && (
              <Form.Item<ProductFields>
                name="displaySpecification"
                label="Dimension"
                rules={[{ required: true }]}
              >
                <Input
                  placeholder="e.g. 50pc/kit"
                  disabled={lockBcSourceFields || disabledForm}
                />
              </Form.Item>
            )}

            <Form.Item<ProductFields>
              name="status"
              label="Status"
              style={{ marginBottom: 0 }}
              rules={[{ required: true }]}
            >
              <Select
                placeholder="Select Product’s Status"
                options={[
                  {
                    label: "Published",
                    value: V1ProductMastersPostRequestStatusEnum.Published,
                  },
                  {
                    label: "Draft",
                    value: V1ProductMastersPostRequestStatusEnum.Draft,
                  },
                  ...(isEdit
                    ? [
                      {
                        label: "Inactive",
                        value: "INACTIVE",
                      },
                    ]
                    : []),
                ]}
                disabled={!onSubmit}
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
                }}
                uploadProps={{ accept: "image/png, image/jpeg" }}
              />
            </div>
          </div>
        </Card>
        {isPanel && (
          <>
            <Card title="Dimension Components">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-9 ">
                <Form.Item<ProductFields>
                  name="panelType"
                  label="Panel Type"
                  rules={[{ required: true }]}
                >
                  <Select
                    placeholder="Select Panel Type"
                    options={Object.values(
                      V1ProductMastersPostRequestPanelTypeEnum,
                    ).map((type) => ({
                      label: formatPanelTypeLabel(type),
                      value: type,
                    }))}
                    suffixIcon={
                      <ArrowDownBoldIcon className="text-neutral-60" />
                    }
                    disabled={lockPanelIdentityFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="thicknessMm"
                  label="Thickness (mm)"
                  rules={[{ required: true }]}
                >
                  <InputNumber
                    placeholder="e.g. 100"
                    style={{ width: "100%" }}
                    min={0}
                    max={999}
                    disabled={lockPanelIdentityFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="diameterMm"
                  label="Diameter (mm)"
                  rules={[{ required: true }]}
                >
                  <InputNumber
                    placeholder="e.g. 64"
                    style={{ width: "100%" }}
                    min={0}
                    max={255}
                    disabled={lockPanelIdentityFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="hollowCount"
                  label="Number of Hollow"
                  rules={[{ required: true }]}
                >
                  <InputNumber
                    placeholder="e.g. 7"
                    style={{ width: "100%" }}
                    min={0}
                    max={99}
                    disabled={lockPanelIdentityFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="widthMm"
                  label="Width (mm)"
                  rules={[{ required: true }]}
                >
                  <InputNumber
                    placeholder="e.g. 600"
                    style={{ width: "100%" }}
                    min={0}
                    max={999}
                    disabled={lockPanelIdentityFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="wireType"
                  label="Wired/Non Wire"
                  rules={[
                    {
                      required: true,
                    },
                  ]}
                >
                  <Select
                    placeholder="Select"
                    options={WIRE_TYPE_OPTIONS}
                    suffixIcon={
                      <ArrowDownBoldIcon className="text-neutral-60" />
                    }
                    onChange={(
                      value: V1ProductMastersPostRequestWireTypeEnum,
                    ) => {
                      form.setFieldValue(
                        "wiredCode",
                        isFixedWireType(value)
                          ? V1ProductMastersPostRequestWiredCodeEnum._00
                          : null,
                      );
                    }}
                    disabled={lockPanelIdentityFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields> dependencies={["wireType"]} noStyle>
                  {({ getFieldValue }) => {
                    const wireType = getFieldValue("wireType");
                    const requiresThickness = isPatternWireType(wireType);
                    if (!requiresThickness) return null;

                    return (
                      <Form.Item<ProductFields>
                        name="wiredCode"
                        label="Wired Thickness (mm)"
                        style={{ marginBottom: 0 }}
                        rules={[{ required: requiresThickness }]}
                      >
                        <Select
                          placeholder="Select Wired Thickness"
                          disabled={
                            lockPanelIdentityFields ||
                            disabledForm
                          }
                          options={WIRE_THICKNESS_OPTIONS}
                          suffixIcon={
                            <ArrowDownBoldIcon className="text-neutral-60" />
                          }
                        />
                      </Form.Item>
                    );
                  }}
                </Form.Item>
              </div>
            </Card>
            <Card
              title={
                <span>
                  Panel Configuration{" "}
                  <span className="text-base font-normal text-neutral-60">
                    {productionParameters ? "(Weight, Length & Production)" : "(Weight & Length)"}
                  </span>
                </span>
              }
            >
              <Alert
                className="mb-6!"
                message={
                  <div>
                    Panel weight is calculated using dry weight per square
                    meter. <br />
                    Formula:{" "}
                    <span className="italic">
                      item_weight = dry_weight/m² x width x length x quantity
                    </span>
                  </div>
                }
                showIcon
                type="warning"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9 ">
                <Form.Item<ProductFields>
                  name="dryWeightPerM2"
                  label="Dry Weight/m² (kg/m²)"
                  rules={[{ required: true }]}
                >
                  <InputNumber
                    placeholder="e.g. 12.5"
                    style={{ width: "100%" }}
                    min={0}
                    disabled={lockBcSourceFields || disabledForm}
                  />
                </Form.Item>
                {productionParameters && <>
                  <Form.Item
                    label="Concrete Density (kg/m³)"
                    extra={productionParameters.concreteDensityKgPerM3 == null
                      ? <span className="text-amber-700">Concrete volume cannot be calculated until density is configured.</span>
                      : "Used to calculate concrete volume."}
                  >
                    <Input disabled value={productionParameters.concreteDensityKgPerM3 == null
                      ? "Not configured" : formatNumber(productionParameters.concreteDensityKgPerM3)} />
                  </Form.Item>
                  <Form.Item label="Minimum PCS per Bundle" extra="Target minimum; a smaller remainder is allowed.">
                    <Input disabled value={productionParameters.minPcsPerBundle == null
                      ? "Not configured" : formatNumber(productionParameters.minPcsPerBundle, { maximumFractionDigits: 0 })} />
                  </Form.Item>
                  <Form.Item label="Maximum PCS per Bundle" extra="Thickness-based maximum reference for production planning.">
                    <Input disabled value={productionParameters.maxPcsPerBundle == null
                      ? "Not configured" : formatNumber(productionParameters.maxPcsPerBundle, { maximumFractionDigits: 0 })} />
                  </Form.Item>
                </>}
                <Form.Item<ProductFields>
                  label="Length Step (mm)"
                  extra="Fixed at 50mm increments"
                >
                  <Input value={50} disabled />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="minLengthMm"
                  label="Minimum Length (mm)"
                  rules={[
                    { required: true, message: "Please enter minimum length" },
                    {
                      validator: (_, value) => {
                        if (value && value % 50 !== 0) {
                          return Promise.reject(
                            new Error("Value must be in increments of 50"),
                          );
                        }
                        return Promise.resolve();
                      },
                    },
                  ]}
                  extra="Minimum length customer can order"
                >
                  <InputNumber
                    placeholder="e.g. 500"
                    step={50}
                    style={{ width: "100%" }}
                    min={0}
                    disabled={lockBcSourceFields || disabledForm}
                  />
                </Form.Item>
                <Form.Item<ProductFields>
                  name="maxLengthMm"
                  label="Maximum Length (mm)"
                  rules={[
                    { required: true, message: "Please enter maximum length" },
                    {
                      validator: (_, value) => {
                        if (value && value % 50 !== 0) {
                          return Promise.reject(
                            new Error("Value must be in increments of 50"),
                          );
                        }
                        return Promise.resolve();
                      },
                    },
                  ]}
                  extra="Maximum length customer can order"
                >
                  <InputNumber
                    placeholder="e.g. 3300"
                    step={50}
                    style={{ width: "100%" }}
                    min={0}
                    disabled={lockBcSourceFields || disabledForm}
                  />
                </Form.Item>
              </div>
            </Card>
          </>
        )}
        <Card title="Logistics">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-9 ">
            <Form.Item<ProductFields>
              name="unitOfMeasure"
              label="Unit of Measure"
              style={{ marginBottom: 0 }}
              rules={[{ required: true }]}
            >
              <Input
                placeholder="e.g. PC, ROLL, BOX"
                disabled={(lockBcSourceFields && isPanel) || disabledForm}
              />
            </Form.Item>
            {!isPanel && (
              <Form.Item<ProductFields>
                name="unitWeightKg"
                label="Unit Weight (KG)"
                style={{ marginBottom: 0 }}
                rules={[
                  { required: true },
                  {
                    validator: (_, value) => {
                      if (value !== undefined && value <= 0) {
                        return Promise.reject(
                          new Error("Unit Weight must be greater than 0"),
                        );
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <InputNumber
                  placeholder="Enter Unit Weight"
                  style={{ width: "100%" }}
                  min={0}
                  disabled={disabledForm}
                />
              </Form.Item>
            )}
          </div>
        </Card>
        <Card title="Optional">
          <Form.Item<ProductFields>
            name="notes"
            label="Notes"
            style={{ marginBottom: 0 }}
          >
            <Input.TextArea placeholder="Enter Notes" />
          </Form.Item>
        </Card>
        <div className="flex justify-end">
          <Button
            htmlType="submit"
            loading={loading || uploadMutation.isPending}
            className="w-[138px]!"
            variant="solid"
            color="default"
            disabled={!onSubmit}
          >
            Save
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default ProductForm;
