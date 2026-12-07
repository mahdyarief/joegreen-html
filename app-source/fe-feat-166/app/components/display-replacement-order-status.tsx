import Tag, { type TagColor } from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { V1ReplacementClaimsGet200ResponseDataRecordsInnerStatusEnum } from "~/sdk";

const DisplayReplacementOrderStatus = ({
  status,
}: {
  status: V1ReplacementClaimsGet200ResponseDataRecordsInnerStatusEnum;
}) => {
  let color = "default" as TagColor;
  switch (status) {
    case "UNDER_REVIEW":
      color = "purple";
      break;
    case "APPROVED":
      color = "green";
      break;
    case "REJECTED":
    case "CANCELLED":
      color = "red";
      break;
    case "SUBMITTED":
      color = "lime";
      break;
    default:
      color = "default";
      break;
  }
  return (
    <Tag color={color} className="whitespace-nowrap">
      {capitalize(status)}
    </Tag>
  );
};

export default DisplayReplacementOrderStatus;
