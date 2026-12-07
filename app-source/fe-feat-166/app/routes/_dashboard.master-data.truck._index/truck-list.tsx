import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Table, type TableProps } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import DeleteIcon from "~/assets/delete-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { Can } from "~/components/can";
import ConfirmAction from "~/components/confirm-action";
import Tag, { type TagColor } from "~/components/tag";
import ZoomImage from "~/components/zoom-image";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import useMasterDataTruckSearchParams from "~/routes/_dashboard.master-data.truck._index/hooks/useMasterDataTruckSearchParams";

const TruckList = () => {
  const { params, updatePaginationParams } = useMasterDataTruckSearchParams();
  const { pageSize, page, status, size } = params;
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { data, isPending } = useQuery({
    ...queries.trucks.list({
      page,
      pageSize,
      status: status !== "ALL" ? status : undefined,
      size: size !== "ALL" ? size : undefined,
    }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.truck.v1TrucksIdDelete({
        id,
      });
      return response.data;
    },
    meta: {
      invalidates: [queries.trucks.list._def],
    },
  });

  const columns: TableProps<
    NonNullable<typeof data>["data"][number]
  >["columns"] = [
    {
      title: "SIZE",
      dataIndex: "size",
      render(value, record) {
        return (
          <div className="flex gap-4 items-center">
            <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
              <ZoomImage src={record.ImageUpload?.url} alt="truck-image" />
            </div>
            {capitalize(value)}
          </div>
        );
      },
    },
    {
      title: "MAXIMUM LOAD (Ton)",
      dataIndex: "maxLoadTon",
    },
    {
      title: "BELOW TOLERANCE (Ton)",
      dataIndex: "belowToleranceTon",
    },
    {
      title: "ABOVE TOLERANCE (Ton)",
      dataIndex: "aboveToleranceTon",
    },
    {
      title: "STATUS",
      dataIndex: "status",
      render: (value, record) => {
        let color = "default" as TagColor;
        switch (record.status) {
          case "ACTIVE":
            color = "green";
            break;
          default:
            color = "default";
            break;
        }
        return <Tag color={color}>{capitalize(value)}</Tag>;
      },
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 100,
      align: "center",
      render: (_, record) => (
        <div className="flex items-center justify-center gap-2">
          <Button
            title="Detail"
            size="small"
            color="primary"
            variant="outlined"
            icon={<EyeOutlineIcon className="size-4" />}
            onClick={() => {
              if (record.id) {
                navigate(href(`/master-data/truck/:id`, { id: record.id }));
              }
            }}
          />
          <Can permission="master_data.truck.update">
            <Button
              title="Edit"
              size="small"
              color="primary"
              variant="outlined"
              icon={<Edit2Icon className="size-4" />}
              onClick={() => {
                if (record.id) {
                  navigate(
                    href(`/master-data/truck/:id/edit`, { id: record.id }),
                  );
                }
              }}
            />
          </Can>
          <Can permission="master_data.truck.delete">
            <ConfirmAction
              action="delete"
              onConfirm={() => {
                deleteMutation.mutate(String(record.id), {
                  onSuccess: () => {
                    notification.success({
                      message: "Truck Deleted Successfully",
                      description: "The truck has been deleted.",
                    });
                  },
                  onError: (error) => {
                    const message =
                      error.response?.data?.message ?? error.message;
                    notification.error({
                      message: "Unable to Delete Truck",
                      description:
                        message || "Failed to delete truck. Please try again.",
                    });
                  },
                });
              }}
            >
              <Button
                title="Delete"
                size="small"
                color="danger"
                variant="outlined"
                icon={<DeleteIcon className="size-4" />}
                loading={
                  deleteMutation.isPending &&
                  String(record.id) === deleteMutation.variables
                }
              />
            </ConfirmAction>
          </Can>
        </div>
      ),
    },
  ];

  return (
    <div className="section py-6">
      <Table
        rowKey="id"
        loading={isPending}
        columns={columns}
        dataSource={data?.data ?? []}
        pagination={{
          total: data?.total,
          pageSize,
          current: page,
          simple: true,
          showQuickJumper: true,
          onChange: (page, pageSize) =>
            updatePaginationParams({
              page,
              pageSize,
            }),
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 1000 }}
      />
    </div>
  );
};

export default TruckList;
