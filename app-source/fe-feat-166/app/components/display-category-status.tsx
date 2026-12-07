import type {
  V1ItemsGet200ResponseDataRecordsInnerProductMasterCategoryEnum as CategoryEnum,
} from "~/sdk";

type Props = {
  status?: CategoryEnum;
};

const statusColors: Record<
  CategoryEnum,
  { color: string; backgroundColor: string }
> = {
  PANEL: {
    color: "#1D4ED8",
    backgroundColor: "#DBEAFE",
  },
  ACCESSORY: {
    color: "#27273E",
    backgroundColor: "#F4F4F4",
  },
};

const DisplayCategoryStatus = ({ status }: Props) => {
  if (!status) {
    return (
      <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
        -
      </span>
    );
  }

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

export default DisplayCategoryStatus;
