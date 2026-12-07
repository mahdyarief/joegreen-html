import type { ReactNode } from "react";
import { Segmented } from "antd";
import { useLocation, useSearchParams } from "react-router";

type TabItem = { key: string; label: string; children: ReactNode };

export default function PlanningDetailTabs({ items }: { items: TabItem[] }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const selected = items.find((item) => item.key === params.get("tab")) ?? items[0];
  if (!selected) return null;

  return <>
    <div className="section py-5 border-b bg-white">
      <div className="overflow-x-auto">
        <Segmented aria-label="Production planning detail sections"
          style={{ minWidth: "max-content" }}
          options={items.map((item) => ({ value: item.key, label: item.label }))}
          value={selected.key}
          onChange={(value) => setParams((current) => {
            const next = new URLSearchParams(current);
            if (value === items[0].key) next.delete("tab");
            else next.set("tab", value);
            return next;
          }, { replace: true, preventScrollReset: true, state: location.state })}
        />
      </div>
    </div>
    <div className="section py-6">{selected.children}</div>
  </>;
}
