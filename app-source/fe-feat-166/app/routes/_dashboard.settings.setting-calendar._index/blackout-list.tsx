import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  Form,
  Input,
  message,
  Popconfirm,
  Space,
  Spin,
  Switch,
  Table,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";
import { apiClient } from "~/api/client";
import DeleteIcon from "~/assets/delete-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import { queries } from "~/queries";
import {
  type V1DeliveryBlackoutsGet200ResponseDataRecordsInner,
  V1DeliveryBlackoutsIdPatchRequestStatusEnum,
  type V1DeliveryBlackoutsIdPutRequest,
  type V1DeliveryBlackoutsPostRequest,
  V1DeliveryBlackoutsPostRequestStatusEnum,
  type V1SystemSettingsIdPutRequest,
} from "~/sdk";
import useCalenderSearchParams from "./hooks/useCalenderSearchParams";
import ModalFormBlackout from "./partials/modal-form-blackout";
import { Can } from "~/components/can";
import { usePermission } from "~/lib/permission";

const { Text, Title } = Typography;
const DELIVERY_LEADTIME_KEY = "delivery.leadTimeDays";
const COLLECTION_LEADTIME_KEY = "collection.leadTimeDays";

const BlackoutSettingsList = () => {
  const queryClient = useQueryClient();
  const { has } = usePermission();
  const isAllowedManageSystemSetting = has("settings.system_setting.manage");
  const isAllowedUpdateDeliveryBlackout = has(
    "settings.delivery_blackout.update",
  );
  const { params, updatePaginationParams } = useCalenderSearchParams();
  const { search, pageSize, page, status } = params;

  const [blackoutModalOpen, setBlackoutModalOpen] = useState(false);
  const [editingBlackout, setEditingBlackout] =
    useState<V1DeliveryBlackoutsGet200ResponseDataRecordsInner | null>(null);

  const [leadtimeForm] = Form.useForm<{ value: number }>();
  const [selfCollectionForm] = Form.useForm<{ value: number }>();
  const [loadingLeadtime, setLoadingLeadtime] = useState(false);
  const [loadingSelfCollection, setLoadingSelfCollection] = useState(false);

  const { data: leadTimes } = useQuery({
    ...queries.systemSetting.orderLeadTimes(),
  });

  const deliveryLeadtime = leadTimes?.find(
    (setting) => setting.key === DELIVERY_LEADTIME_KEY,
  );
  const collectionLeadtime = leadTimes?.find(
    (setting) => setting.key === COLLECTION_LEADTIME_KEY,
  );

  useEffect(() => {
    if (deliveryLeadtime?.value !== undefined) {
      leadtimeForm.setFieldsValue({ value: Number(deliveryLeadtime.value) });
    }

    if (collectionLeadtime?.value !== undefined) {
      selfCollectionForm.setFieldsValue({
        value: Number(collectionLeadtime.value),
      });
    }
  }, [collectionLeadtime, deliveryLeadtime, leadtimeForm, selfCollectionForm]);

  const updateLeadtimeMutation = useMutation({
    mutationFn: (payload: V1SystemSettingsIdPutRequest & { id: string }) => {
      const { id, ...body } = payload;
      return apiClient.systemSetting.v1SystemSettingsIdPut({
        id,
        v1SystemSettingsIdPutRequest: body,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queries.systemSetting.orderLeadTimes().queryKey,
      });
      message.success("Leadtime updated successfully");
    },
    onError: () => {
      message.error("Failed to update leadtime");
    },
  });

  const handleUpdateLeadtime = async (values: { value: number }) => {
    if (!deliveryLeadtime?.id || !deliveryLeadtime.key) {
      message.error("Leadtime not found");
      return;
    }

    try {
      setLoadingLeadtime(true);
      await updateLeadtimeMutation.mutateAsync({
        id: String(deliveryLeadtime.id),
        key: deliveryLeadtime.key,
        value: String(values.value),
        valueType: deliveryLeadtime.valueType ?? "STRING",
        status: deliveryLeadtime.status ?? "ACTIVE",
      });
    } finally {
      setLoadingLeadtime(false);
    }
  };

  const handleUpdateSelfCollection = async (values: { value: number }) => {
    if (!collectionLeadtime?.id || !collectionLeadtime.key) {
      message.error("Collection leadtime not found");
      return;
    }

    try {
      setLoadingSelfCollection(true);
      await updateLeadtimeMutation.mutateAsync({
        id: String(collectionLeadtime.id),
        key: collectionLeadtime.key,
        value: String(values.value),
        valueType: collectionLeadtime.valueType ?? "STRING",
        status: collectionLeadtime.status ?? "ACTIVE",
      });
    } finally {
      setLoadingSelfCollection(false);
    }
  };

  const { data: blackoutList, isLoading } = useQuery({
    ...queries.deliveryBlackouts.list({ page: 1, pageSize: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: V1DeliveryBlackoutsPostRequest) =>
      apiClient.deliveryBlackout.v1DeliveryBlackoutsPost({
        v1DeliveryBlackoutsPostRequest: payload,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queries.deliveryBlackouts.list({ page: 1, pageSize: 100 })
          .queryKey,
      });
      setBlackoutModalOpen(false);
      message.success("Blackout created successfully");
    },
    onError: () => {
      message.error("Failed to create blackout");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: V1DeliveryBlackoutsPostRequest & { id: string }) => {
      const putPayload: V1DeliveryBlackoutsIdPutRequest = {
        type: payload.type,
        startDate: payload.startDate,
        endDate: payload.endDate,
        reason: payload.reason,
        status:
          payload.status ?? V1DeliveryBlackoutsPostRequestStatusEnum.Active,
      };

      return apiClient.deliveryBlackout.v1DeliveryBlackoutsIdPut({
        id: payload.id,
        v1DeliveryBlackoutsIdPutRequest: putPayload,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queries.deliveryBlackouts.list({ page: 1, pageSize: 100 })
          .queryKey,
      });

      message.success("Blackout updated successfully");

      setBlackoutModalOpen(false);
      setEditingBlackout(null);
    },

    onError: () => {
      message.error("Failed to update blackout");
    },
  });

  const patchStatusMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      status: V1DeliveryBlackoutsIdPatchRequestStatusEnum;
    }) =>
      apiClient.deliveryBlackout.v1DeliveryBlackoutsIdPatch({
        id: payload.id,
        v1DeliveryBlackoutsIdPatchRequest: {
          status: payload.status,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queries.deliveryBlackouts.list({ page: 1, pageSize: 100 })
          .queryKey,
      });
      message.success("Status updated");
    },
    onError: () => {
      message.error("Failed to update status");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) =>
      apiClient.deliveryBlackout.v1DeliveryBlackoutsIdDelete({
        id: String(id),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queries.deliveryBlackouts.list({ page: 1, pageSize: 100 })
          .queryKey,
      });
      message.success("Blackout deleted successfully");
    },
    onError: () => {
      message.error("Failed to delete blackout");
    },
  });

  const handleToggleStatus = (
    record: V1DeliveryBlackoutsGet200ResponseDataRecordsInner,
    checked: boolean,
  ) => {
    if (!record.id) return;

    patchStatusMutation.mutate({
      id: String(record.id),
      status: checked
        ? V1DeliveryBlackoutsIdPatchRequestStatusEnum.Active
        : V1DeliveryBlackoutsIdPatchRequestStatusEnum.Inactive,
    });
  };

  const handleSubmitBlackout = (payload: V1DeliveryBlackoutsPostRequest) => {
    if (editingBlackout?.id) {
      updateMutation.mutate({
        ...payload,
        id: String(editingBlackout.id),
      });
    } else {
      createMutation.mutate(payload);
    }
  };

  const columns: ColumnsType<V1DeliveryBlackoutsGet200ResponseDataRecordsInner> =
    [
      {
        title: "Type",
        dataIndex: "type",
        key: "type",
        render: (value) => (value === "HOLIDAY" ? "Holiday" : "Operational"),
      },
      {
        title: "Start Date",
        dataIndex: "startDate",
        key: "startDate",
        render: (value) =>
          new Date(value).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          }),
      },
      {
        title: "End Date",
        dataIndex: "endDate",
        key: "endDate",
        render: (value) =>
          new Date(value).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          }),
      },
      {
        title: "Reason",
        dataIndex: "reason",
        key: "reason",
        render: (value) => value || "-",
      },
      {
        title: "Status",
        key: "status",
        align: "center",
        render: (_, record) => (
          <Switch
            checked={record.status === "ACTIVE"}
            checkedChildren="Active"
            unCheckedChildren="Inactive"
            loading={patchStatusMutation.isPending}
            onChange={(checked) => handleToggleStatus(record, checked)}
            disabled={!isAllowedUpdateDeliveryBlackout}
          />
        ),
      },
      {
        title: "Actions",
        key: "actions",
        align: "center",
        width: 120,
        render: (_, record) => (
          <Space>
            <Can permission="settings.delivery_blackout.update">
              <Button
                title="Edit"
                size="small"
                color="primary"
                variant="outlined"
                icon={<Edit2Icon className="size-4" />}
                onClick={() => {
                  setEditingBlackout(record);
                  setBlackoutModalOpen(true);
                }}
              />
            </Can>
            <Can permission="settings.delivery_blackout.delete">
              <Popconfirm
                title="Delete blackout date"
                description="Are you sure you want to delete this blackout date?"
                okText="Yes"
                cancelText="No"
                onConfirm={() => {
                  if (record.id) {
                    deleteMutation.mutate(record.id);
                  }
                }}
              >
                <Button
                  title="Delete"
                  size="small"
                  danger
                  icon={<DeleteIcon className="size-4" />}
                />
              </Popconfirm>
            </Can>
          </Space>
        ),
      },
    ];

  return (
    <div className="section py-6 flex flex-col gap-8">
      <div>
        <Card bordered>
          <div className="border-b pb-4">
            <Title level={4} className="mb-0">
              Lead Time Settings
            </Title>
          </div>

          <div className="pt-4 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <Text strong>Delivery</Text>

              <Form
                form={leadtimeForm}
                className="mt-2"
                onFinish={handleUpdateLeadtime}
                disabled={!isAllowedManageSystemSetting}
              >
                <div className="flex items-start gap-3">
                  <Form.Item
                    name="value"
                    rules={[{ required: true, message: "Required" }]}
                    className="mb-0 flex-1"
                  >
                    <Input type="number" min={0} />
                  </Form.Item>
                  {isAllowedManageSystemSetting && (
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={loadingLeadtime}
                      className="h-10 px-5 font-semibold"
                    >
                      SAVE
                    </Button>
                  )}
                </div>

                <Text type="secondary" className="mt-2 block text-xs">
                  Minimum number of days required between order date and
                  delivery date
                </Text>
              </Form>
            </div>

            <div>
              <Text strong>Self Collection</Text>

              <Form
                form={selfCollectionForm}
                className="mt-2"
                onFinish={handleUpdateSelfCollection}
                disabled={!isAllowedManageSystemSetting}
              >
                <div className="flex items-start gap-3">
                  <Form.Item
                    name="value"
                    rules={[{ required: true, message: "Required" }]}
                    className="mb-0 flex-1"
                  >
                    <Input type="number" min={0} />
                  </Form.Item>
                  {isAllowedManageSystemSetting && (
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={loadingSelfCollection}
                      className="h-10 px-5 font-semibold"
                    >
                      SAVE
                    </Button>
                  )}
                </div>

                <Text type="secondary" className="mt-2 block text-xs">
                  Minimum number of days required between order date and
                  collection date
                </Text>
              </Form>
            </div>
          </div>
        </Card>
      </div>
      <Can permission="settings.delivery_blackout.read">
        <Card
          bordered
          title={
            <div className="flex justify-between items-center py-5">
              <div>
                <Title level={3} className="mb-0">
                  Blackout Dates
                </Title>
                <Text type="secondary">
                  Dates when delivery is not available
                </Text>
              </div>
              <Can permission="settings.delivery_blackout.create">
                <Button
                  type="primary"
                  onClick={() => setBlackoutModalOpen(true)}
                >
                  Add Blackout Date
                </Button>
              </Can>
            </div>
          }
        >
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spin size="large" />
            </div>
          ) : (
            <Table
              rowKey="id"
              columns={columns}
              dataSource={blackoutList?.data ?? []}
              pagination={{
                total: blackoutList?.total,
                pageSize,
                current: page,
                simple: true,
                showQuickJumper: true,
                onChange: (page, pageSize) =>
                  updatePaginationParams({
                    page,
                    pageSize,
                  }),
                showTotal: (total, range) =>
                  `${range[0]}-${range[1]} of ${total}`,
              }}
              loading={deleteMutation.isPending}
            />
          )}
        </Card>
      </Can>
      <ModalFormBlackout
        open={blackoutModalOpen}
        onClose={() => {
          setBlackoutModalOpen(false);
          setEditingBlackout(null);
        }}
        onSubmit={handleSubmitBlackout}
        initialData={editingBlackout}
        loading={createMutation.isPending || updateMutation.isPending}
      />
    </div>
  );
};

export default BlackoutSettingsList;
