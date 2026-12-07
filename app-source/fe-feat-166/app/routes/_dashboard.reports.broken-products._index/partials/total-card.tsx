import { Card } from "antd";

interface TotalCardProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  iconBg?: string;
}

const TotalCard: React.FC<TotalCardProps> = ({ icon, label, value, iconBg = "bg-green-100" }) => {
  return (
    <Card className="h-full min-w-0" styles={{ body: { padding: 16 } }}>
      <div className="flex items-center gap-3 min-w-0">
        <div
          aria-hidden="true"
          className={`${iconBg} size-10 rounded-md shrink-0 flex items-center justify-center [&>svg]:block [&>svg]:size-5!`}
        >
          {icon}
        </div>

        <div className="min-w-0 flex flex-col gap-1">
          <div className="text-sm leading-5 break-words">{label}</div>
          <div className="text-2xl leading-8 font-bold break-all">{typeof value === "number" ? value.toLocaleString() : value}</div>
        </div>
      </div>
    </Card>
  );
};

export default TotalCard;
