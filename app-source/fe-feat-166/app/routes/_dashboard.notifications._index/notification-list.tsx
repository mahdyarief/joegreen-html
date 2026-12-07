import React, { useState } from "react";
import { List, Tag, Pagination } from "antd";
import { useQuery } from "@tanstack/react-query";
import { queries } from "~/queries";

const NotificationList: React.FC = () => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, isLoading } = useQuery(
    queries.notification.list({ page, pageSize }),
  );

  const notifications = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="section py-6">
      <List
        itemLayout="horizontal"
        loading={isLoading}
        dataSource={notifications}
        renderItem={(notification) => (
          <List.Item
            key={notification.id}
            style={{
              backgroundColor: notification.isRead ? "transparent" : "#e6f7ff",
              borderRadius: 4,
              padding: "12px 16px",
              marginBottom: 4,
              cursor: "pointer",
            }}
          >
            <List.Item.Meta
              title={
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">
                    {notification.title}
                  </span>
                  {!notification.isRead && (
                    <Tag color="blue" className="text-xs">
                      New
                    </Tag>
                  )}
                </div>
              }
              description={
                <>
                  <p className="text-xs text-gray-600 mb-1 truncate">
                    {notification.message}
                  </p>
                  <span className="text-xs text-gray-400">
                    {notification.createdAt
                      ? new Date(notification.createdAt).toLocaleString()
                      : "-"}
                  </span>
                </>
              }
            />
          </List.Item>
        )}
      />

      <div className="flex justify-end mt-4">
        <Pagination
          current={page}
          pageSize={pageSize}
          total={total}
          showSizeChanger
          onChange={(p, ps) => {
            setPage(p);
            setPageSize(ps);
          }}
        />
      </div>
    </div>
  );
};

export default NotificationList;
