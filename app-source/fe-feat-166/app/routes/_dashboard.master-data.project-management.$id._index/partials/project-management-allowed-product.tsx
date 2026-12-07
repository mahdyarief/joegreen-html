import { QuestionCircleOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Input, Select, Switch, Table, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import { apiClient } from "~/api/client";
import CloseCircleBoldIcon from "~/assets/close-circle-bold-icon";
import SearchIcon from "~/assets/search-icon";
import Card from "~/components/card";
import { usePermission } from "~/lib/permission";
import { capitalize, cn } from "~/lib/utils";
import { queries } from "~/queries";
import type {
  V1ProjectsIdAllowedProductsGet200ResponseDataRecordsInner,
} from "~/sdk";

const categoryOptions = [
  { label: "Panel", value: "PANEL" },
  { label: "Accessory", value: "ACCESSORY" },
];

const bsoLineStatusColumnTitle = (
  <div className="flex items-center gap-1">
    <span>STATUS</span>
    <Tooltip
      title={
        <div className="space-y-1">
          <div>
            <strong>ACTIVE:</strong> line still exists from the latest BC Project
            sync/import and can be used for SO.
          </div>
          <div>
            <strong>INACTIVE:</strong> line is kept for visibility/history but
            is not selectable for SO.
          </div>
        </div>
      }
    >
      <QuestionCircleOutlined className="cursor-help text-xs text-white/90" />
    </Tooltip>
  </div>
);

const getBsoLineStatusTag = (status?: string) =>
  status === "INACTIVE" ? (
    <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-neutral-70">
      <span className="size-1.5 rounded-full bg-neutral-60" />
      <span className="text-xs font-medium leading-none">Inactive</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-green-700">
      <span className="size-1.5 rounded-full bg-green-700" />
      <span className="text-xs font-medium leading-none">Active</span>
    </span>
  );

const ListOfProducts = ({
  projectId,
  isAllowedList,
  disabled = false,
  bsoLinked = false,
}: {
  projectId: string;
  isAllowedList: boolean;
  disabled?: boolean;
  bsoLinked?: boolean;
}) => {
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const [openSelection, setOpenSelection] = useState(false);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
  });

  const updateSearch = useDebouncedCallback((value: string) => {
    setSearch(value);
  }, 500);

  const { data, isPending } = useQuery(
    queries.projects.listAllowedProduct({
      id: projectId,
      page: pagination.page,
      pageSize: pagination.pageSize,
      search,
      category: category || undefined,
      isAllowed: isAllowedList ? "true" : undefined,
    }),
  );

  const selectedRowKeys =
    data?.data?.filter((item) => item.isAllowed).map((item) => item.id!) ?? [];

  const markAsSelfCollectionMutation = useMutation({
    mutationFn: async (payload: {
      ProductMasterId: string;
      selfCollectionEnabled: boolean;
    }) => {
      await apiClient.project.v1ProjectsIdAllowedProductsSelfCollectionPatch({
        id: projectId,
        v1ProjectsIdAllowedProductsSelfCollectionPatchRequest: {
          items: [payload],
        },
      });
    },
    onMutate: async (payload) => {
      await queryClient.cancelQueries({
        queryKey: queries.projects.listAllowedProduct._def,
      });

      const previousData = queryClient.getQueriesData({
        queryKey: queries.projects.listAllowedProduct._def,
      });

      queryClient.setQueriesData(
        { queryKey: queries.projects.listAllowedProduct._def },
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            data: old.data.map((item: any) =>
              item.id === payload.ProductMasterId
                ? {
                    ...item,
                    selfCollectionEnabled: payload.selfCollectionEnabled,
                  }
                : item,
            ),
          };
        },
      );

      return { previousData };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: queries.projects.listAllowedProduct._def,
      });
    },
  });
  const allowedProductsMutation = useMutation({
    mutationFn: async (checkedProductIds: {
      add: string[];
      remove: string[];
    }) => {
      await apiClient.project.v1ProjectsIdAllowedProductsPatch({
        id: projectId,
        v1ProjectsIdAllowedProductsPatchRequest: {
          add: checkedProductIds.add,
          remove: checkedProductIds.remove,
        },
      });
    },
    onMutate: async ({ add, remove }) => {
      await queryClient.cancelQueries({
        queryKey: queries.projects.listAllowedProduct._def,
      });

      const previousData = queryClient.getQueriesData({
        queryKey: queries.projects.listAllowedProduct._def,
      });

      queryClient.setQueriesData(
        { queryKey: queries.projects.listAllowedProduct._def },
        (old: any) => {
          if (!old) return old;
          return {
            ...old,
            data: old.data.map((item: any) => ({
              ...item,
              isAllowed: add.includes(String(item.id))
                ? true
                : remove.includes(String(item.id))
                  ? false
                  : item.isAllowed,
            })),
          };
        },
      );

      return { previousData };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: queries.projects.listAllowedProduct._def,
      });
    },
  });

  return (
    <Card
      title={isAllowedList ? "Allowed Products" : "List of Product"}
      className="grid gap-4"
      separator
    >
      <div className="flex items-center gap-4 -mt-2!">
        <div className="flex flex-1 gap-4 items-center">
          <Input
            placeholder="Search code, name"
            prefix={<SearchIcon />}
            allowClear
            onChange={(e) => updateSearch(e.target.value)}
            onFocus={() => {
              if (!openSelection && !isAllowedList) {
                setOpenSelection(true);
              }
            }}
          />
          <Select
            placeholder="All Category"
            options={categoryOptions}
            allowClear
            value={category}
            rootClassName="w-[200px]!"
            onChange={(value) => {
              if (!openSelection && !isAllowedList) {
                setOpenSelection(true);
              }
              setCategory(value);
            }}
          />
        </div>
        {openSelection && !isAllowedList && !bsoLinked && (
          <Button
            size="middle"
            variant="outlined"
            icon={<CloseCircleBoldIcon className="size-5" />}
            onClick={() => setOpenSelection(false)}
          />
        )}
      </div>
      {openSelection || isAllowedList ? (
        <Table
          rowKey="id"
          loading={isPending}
          columns={[
            {
              title: "#",
              dataIndex: "no",
              width: 48,
              render: (_, __, index) =>
                (pagination.page - 1) * pagination.pageSize + index + 1,
            },
            {
              title: "PRODUCT MASTER CODE",
              dataIndex: "code",
            },
            {
              title: "PRODUCT NAME",
              dataIndex: "name",
            },
            {
              title: "CATEGORY",
              dataIndex: "category",
              render: (category, record) => (
                <div
                  className={cn(
                    "inline-flex items-center gap-2 px-2.5 py-1 rounded-full border ",
                    record.category === "PANEL" && "text-green-700",
                    record.category === "ACCESSORY" && "text-blue-500",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      record.category === "PANEL" && "bg-green-700",
                      record.category === "ACCESSORY" && "bg-blue-500",
                    )}
                  />
                  <span className="text-xs font-medium leading-none">
                    {capitalize(category)}
                  </span>
                </div>
              ),
            },
            {
              title: "DIMENSION",
              dataIndex: "displaySpecification",
              className: "text-neutral-60",
            },
            ...(!isAllowedList
              ? []
              : ([
                  {
                    title: "BSO LINES",
                    dataIndex: "bsoLineCount",
                    render: (count) => count ?? 0,
                  },
                ] as ColumnsType<V1ProjectsIdAllowedProductsGet200ResponseDataRecordsInner>)),
            ...(!isAllowedList
              ? []
              : ([
                  {
                    title: "SELF COLLECTION",
                    key: "selfCollection",
                    render: (_value, record) => {
                      return (
                        <Switch
                          disabled={disabled}
                          checked={record.selfCollectionEnabled}
                          loading={
                            markAsSelfCollectionMutation.isPending &&
                            markAsSelfCollectionMutation.variables
                              .ProductMasterId === record.id
                          }
                          onChange={() => {
                            markAsSelfCollectionMutation.mutate(
                              {
                                ProductMasterId: record.id!,
                                selfCollectionEnabled:
                                  !record.selfCollectionEnabled,
                              },
                              {
                                onSuccess: () => {
                                  notification.success({
                                    message: "Allowed Product Updated",
                                    description:
                                      "Allowed product self collection updated successfully",
                                  });
                                },
                                onError: () => {
                                  notification.error({
                                    message: "Error",
                                    description:
                                      "Failed to update self collection status",
                                  });
                                },
                              },
                            );
                          }}
                        />
                      );
                    },
                  },
                ] as ColumnsType<V1ProjectsIdAllowedProductsGet200ResponseDataRecordsInner>)),
          ]}
          rowSelection={
            disabled || bsoLinked
              ? undefined
              : {
                  selectedRowKeys: selectedRowKeys,
                  getCheckboxProps: () => ({
                    disabled: allowedProductsMutation.isPending,
                  }),
                  onChange(currentSelectedRowKeys) {
                    const previouslySelected = new Set(selectedRowKeys);
                    const currentlySelected = new Set(
                      currentSelectedRowKeys.map(String),
                    );

                    const add = currentSelectedRowKeys
                      .filter((key) => !previouslySelected.has(String(key)))
                      .map(String);
                    const remove = [...previouslySelected]
                      .filter((key) => !currentlySelected.has(String(key)))
                      .map(String);

                    allowedProductsMutation.mutate(
                      { add, remove },
                      {
                        onSuccess: () => {
                          let messageTitle = "";
                          let messageText = "";
                          if (add.length > 0) {
                            messageTitle = "Product Added";
                            messageText = "Product added to allowed products";
                          }
                          if (remove.length > 0) {
                            messageTitle = "Product Removed";
                            messageText =
                              "Product removed from allowed products";
                          }
                          notification.success({
                            message: messageTitle,
                            description: messageText,
                          });
                        },
                        onError: () => {
                          notification.error({
                            message: "Error",
                            description: "Failed to update allowed products",
                          });
                        },
                      },
                    );
                  },
                }
          }
          dataSource={data?.data ?? []}
          expandable={
            isAllowedList
              ? {
                  rowExpandable: (record) =>
                    Boolean(record.bsoLineSummary?.length),
                  expandedRowRender: (record) => (
                    <div className="px-3 py-3">
                      <Table
                        rowKey={(line) =>
                          `${line.bcBlanketOrderNo}-${line.bcBlanketOrderLineNo}`
                        }
                        className={cn(
                          "[&_.ant-table-thead>tr>th]:!py-2.5",
                          "[&_.ant-table-tbody>tr>td]:!py-3",
                          "[&_.ant-table-tbody>tr:last-child>td]:!border-b-0",
                        )}
                        pagination={false}
                        columns={[
                          {
                            title: "BSO No",
                            dataIndex: "bcBlanketOrderNo",
                          },
                          {
                            title: "BSO Line No",
                            dataIndex: "bcBlanketOrderLineNo",
                          },
                          {
                            title: "BC Item No",
                            dataIndex: "bcBlanketOrderLineItemNo",
                            render: (value) => value ?? "-",
                          },
                          {
                            title: "Length",
                            dataIndex: "lengthMm",
                            render: (value) => (value ? `${value} mm` : "-"),
                          },
                          {
                            title: bsoLineStatusColumnTitle,
                            dataIndex: "status",
                            render: (value) => getBsoLineStatusTag(value),
                          },
                        ]}
                        dataSource={record.bsoLineSummary ?? []}
                      />
                    </div>
                  ),
                }
              : undefined
          }
          pagination={{
            total: data?.total,
            pageSize: pagination.pageSize,
            current: pagination.page,
            simple: true,
            showQuickJumper: false,
            onChange: (page, pageSize) =>
              setPagination({
                page,
                pageSize,
              }),
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          }}
          scroll={{ y: isAllowedList ? undefined : 250, x: 1200 }}
        />
      ) : (
        <div className="pt-6 text-center text-neutral-70">
          {bsoLinked
            ? "Allowed products are generated from the linked BC Blanket Sales Order."
            : "Click the search field above to browse and add products"}
        </div>
      )}
    </Card>
  );
};

const AllowedProductTableList = ({
  projectId,
  bsoLinked = false,
}: {
  projectId: string;
  bsoLinked?: boolean;
}) => {
  const { has } = usePermission();
  const isAllowedManageAllowedProduct = has(
    "master_data.project.manage_allowed_product",
  );
  return (
    <div className="section py-6 grid gap-6">
      {isAllowedManageAllowedProduct && !bsoLinked && (
        <ListOfProducts
          projectId={projectId}
          isAllowedList={false}
          bsoLinked={bsoLinked}
        />
      )}
      <ListOfProducts
        projectId={projectId}
        isAllowedList
        disabled={!isAllowedManageAllowedProduct}
        bsoLinked={bsoLinked}
      />
    </div>
  );
};

export default AllowedProductTableList;
