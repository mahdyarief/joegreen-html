import { Card, Tooltip } from "antd";

interface TotalCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  iconBg?: string;
}

const TotalCard: React.FC<TotalCardProps> = ({
  icon,
  label,
  value,
  iconBg = "bg-green-100",
}) => {
  return (
    <Card>
      <div className="flex items-center gap-4">
        <div
          className={`${iconBg} p-2 rounded-md flex items-center justify-center`}
        >
          {icon}
        </div>

        <div>
          <div className="text-sm">{label}</div>
          <Tooltip title={value}>
            <div className="text-xl font-bold max-w-[250px] truncate">
              {value}
            </div>
          </Tooltip>
        </div>
      </div>
    </Card>
  );
};

export default TotalCard;
