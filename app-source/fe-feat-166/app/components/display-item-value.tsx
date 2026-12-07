import { cn } from "~/lib/utils";

const DisplayItemValue = ({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) => {
  return (
    <div className={cn("pb-2 print:pb-1", className)}>
      <div className="text-body-1 text-neutral-50">{label}</div>
      <div className="text-subtitle-2 text-neutral-90 font-bold">{value}</div>
    </div>
  );
};

export default DisplayItemValue;
