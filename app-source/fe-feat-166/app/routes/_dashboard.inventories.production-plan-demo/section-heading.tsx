import type { ReactNode } from "react";
import { AppstoreOutlined, CalendarOutlined, ProfileOutlined, UnorderedListOutlined, BarChartOutlined, CheckSquareOutlined } from "@ant-design/icons";

const icons: Record<string, ReactNode> = {
  "Planning Information": <CalendarOutlined />,
  "Sales Order Lines": <ProfileOutlined />,
  "Selected Sales Orders": <ProfileOutlined />,
  "Selected Sources": <ProfileOutlined />,
  "Product Without Sales Order": <AppstoreOutlined />,
  "Extra Items": <AppstoreOutlined />,
  "Auto Bundle": <AppstoreOutlined />,
  "List of Product": <UnorderedListOutlined />,
  "Products": <UnorderedListOutlined />,
  "Lane Visualization": <BarChartOutlined />,
  "Plan Totals": <CheckSquareOutlined />,
};

export default function SectionHeading({ title, badge, action }: { title: string; badge?: ReactNode; action?: ReactNode }) {
  return <div className="ppd-heading ppd-section-heading">
    <div className="ppd-heading-title"><span className="ppd-heading-icon" aria-hidden="true">{icons[title]}</span><h3>{title}</h3>{badge}</div>
    {action}
  </div>;
}
