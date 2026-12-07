import { V1StockMovementsGet200ResponseDataRecordsInnerMovementTypeEnum } from "~/sdk";

const statusColors = {
  [V1StockMovementsGet200ResponseDataRecordsInnerMovementTypeEnum.In]: {
    color: "#14804A",
    backgroundColor: "#dcfce7",
  },
  [V1StockMovementsGet200ResponseDataRecordsInnerMovementTypeEnum.Out]: {
    color: "#1e40b7",
    backgroundColor: "#dbeafe",
  },
};

const DisplayTypeStatus = ({
  status,
}: {
  status: V1StockMovementsGet200ResponseDataRecordsInnerMovementTypeEnum;
}) => {
  const statusConfig = statusColors[status];

  if (!statusConfig) {
    return (
      <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
        {status}
      </span>
    );
  }

  return (
    <span
      className="px-2.5 py-[3px] rounded-full text-body-2 font-semibold inline-flex items-center gap-1.5"
      style={{
        color: statusConfig.color,
        backgroundColor: statusConfig.backgroundColor,
      }}
    >
      {status}
    </span>
  );
};

export default DisplayTypeStatus;
