import { cn } from "~/lib/utils";

const tagColors = {
  orange: {
    color: "#F29600",
    backgroundColor: "#f4efe8",
  },
  green: {
    color: "#14804A",
    backgroundColor: "#eff6f3",
  },
  red: {
    color: "#F2575A",
    backgroundColor: "#f2eaec",
  },
  blue: {
    color: "#00A9FF",
    backgroundColor: "#e8f0f5",
  },
  lime: {
    color: "#A5C300",
    backgroundColor: "#f0f2e8",
  },
  purple: {
    color: "#6155F5",
    backgroundColor: "rgba(97,85,245,0.1)",
  },
  default: { color: "#27273E", backgroundColor: "#F4F4F4" },
};

export type TagColor = keyof typeof tagColors;

const Tag = ({
  color = "default",
  children,
  className,
  dot = true,
}: {
  color?: TagColor;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}) => {
  const statusConfig = tagColors[color];
  return (
    <span
      className={cn(
        "px-2.5 py-[3px] rounded-full text-body-2 font-semibold inline-flex items-center gap-1.5 border",
        className,
      )}
      style={{
        color: statusConfig.color,
        backgroundColor: statusConfig.backgroundColor,
      }}
    >
      {dot && (
        <span
          className="size-1.5 shrink-0 rounded-full"
          style={{
            backgroundColor: statusConfig.color,
          }}
        />
      )}
      {children}
    </span>
  );
};

export default Tag;
