const statusColors = {
  Approved: {
    color: "#1D4ED8",
    backgroundColor: "#DBEAFE",
  },
  Reported: {
    color: "#27273E",
    backgroundColor: "#F4F4F4",
  },
};

const DisplayStatus = ({ status }: { status: "Approved" | "Reported" }) => {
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

export default DisplayStatus;
