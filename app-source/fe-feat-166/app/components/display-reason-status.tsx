const statusColorMap: Record<string, { color: string; backgroundColor: string }> = {
  "Water Damage": { color: "#ffffff", backgroundColor: "#3B82F6" },
  Dent: { color: "#ffffff", backgroundColor: "#10B981" },
  Crack: { color: "#ffffff", backgroundColor: "#F59E0B" },
  Other: { color: "#ffffff", backgroundColor: "#EF4444" },
  Handling: { color: "#ffffff", backgroundColor: "#8B5CF6" },
};

const DisplayReason = ({ status }: { status: string }) => {
  const statusConfig = statusColorMap[status.trim()] || { color: "#000000", backgroundColor: "#D1D5DB" };

  return (
    <span
      className="px-3 py-1 rounded-full text-xs font-medium inline-block"
      style={{
        color: statusConfig.color,
        backgroundColor: statusConfig.backgroundColor,
      }}
    >
      {status}
    </span>
  );
};

export default DisplayReason;
