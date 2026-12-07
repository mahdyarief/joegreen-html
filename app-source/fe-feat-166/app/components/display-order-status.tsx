import Tag, { type TagColor } from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { useAuth } from "~/providers/auth-provider";
import { V1OrdersGet200ResponseDataRecordsInnerStatusEnum } from "~/sdk";

const DisplayOrderStatus = ({
  status,
}: {
  status: V1OrdersGet200ResponseDataRecordsInnerStatusEnum;
}) => {
  const { user } = useAuth();
  const isInternal = user?.permissionType === "INTERNAL";
  let color = "default" as TagColor;
  switch (status) {
    case "order_created":
      color = "green";
      break;
    case "order_rejected_by_admin":
    case "order_rejected_by_customer":
    case "order_cancelled":
      color = "red";
      break;
    case "order_sent":
      color = "orange";
      break;
    case "order_confirmed":
      color = "blue";
      break;
    case "on_delivery":
      color = "lime";
      break;
    case "delivered":
      color = "green";
      break;
    default:
      color = "default";
      break;
  }
  return (
    <Tag color={color} className="whitespace-nowrap">
      {isInternal && status === "order_sent"
        ? "Incoming Order"
        : capitalize(status)}
    </Tag>
  );
};

export default DisplayOrderStatus;
