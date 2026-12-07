import type { ReactNode } from "react";
import { Tooltip } from "antd";

export default function InfoHint({ label, title, children }: {
  label: string;
  title: string;
  children: ReactNode;
}) {
  return <Tooltip title={title} trigger={["hover", "focus", "click"]}>
    <span tabIndex={0} className="ppd-hint" aria-label={label}>{children}</span>
  </Tooltip>;
}
