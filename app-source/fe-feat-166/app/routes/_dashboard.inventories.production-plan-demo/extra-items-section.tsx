import { formatPlanningMeters } from "~/lib/production-planning-format";
import { Button, Table } from "antd";
import type { TableColumnsType } from "antd";
import DeleteIcon from "~/assets/delete-icon";
import { extraUsageMm, type ExtraItem } from "~/lib/production-plan-demo-extras";
import { summarizeConcreteVolume } from "~/lib/production-plan-demo-summary";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import SectionHeading from "./section-heading";
import ConcreteVolumeCell from "./concrete-volume-cell";

/** One row is one lane/product/length bundle, never merged across lanes. */
export default function ExtraItemsSection({ rows, onRemove, showVolume = false, real = false }: {
  rows: ExtraItem[]; onRemove?: (id: string) => void; showVolume?: boolean; real?: boolean;
}) {
  if (rows.length === 0) return null;

  const volumes = new Map(summarizeConcreteVolume(rows, real).rows.map((row) => [row.line.id, row]));
  const columns: TableColumnsType<ExtraItem> = [
    { title: "Lane", dataIndex: "laneCode", width: 100 },
    { title: "Product / Item Code", width: 260, render: (_, row) => <div className="ppd-extra-product"><strong>{row.snapProductName}</strong><div className="ppd-secondary">{row.itemCode}</div></div> },
    { title: "Product Dimension", width: 220, render: (_, row) => row.snapDisplaySpecification ?? "-" },
    { title: "Length (mm)", width: 130, align: "right", render: (_, row) => formatNumber(row.lengthMm) },
    { title: "Bundles", width: 100, align: "right", render: () => "1" },
    { title: "PCS / Bundle", width: 120, align: "right", render: (_, row) => formatNumber(row.quantity) },
    { title: "Used (m)", width: 120, align: "right", render: (_, row) => formatPlanningMeters(extraUsageMm(row)) },
  ];
  if (showVolume) columns.push({ title: "Concrete Volume (m³)", width: 240, align: "right", render: (_, row) => {
    const result = volumes.get(row.id);
    return <ConcreteVolumeCell volumeM3={result?.volumeM3 ?? null} error={result?.error ?? null} isDensityEstimated={result?.isDensityEstimated} />;
  } });
  if (onRemove) columns.push({ title: "Action", width: 88, align: "center", className: "ppd-extra-actions", render: (_, row) =>
    <Button danger type="text" size="small" title="Delete Row" aria-label={`Delete extra ${row.itemCode} from ${row.laneCode}`}
      onClick={() => onRemove(row.id)} icon={<DeleteIcon className="size-5" />} />,
  });
  const tableWidth = columns.reduce((sum, column) => sum + Number(column.width), 0);
  return <section className="ppd-section">
    <SectionHeading title="Extra Items" />
    <Table<ExtraItem> className="ppd-extra-table" rowKey="id" dataSource={rows} pagination={false} size="middle" tableLayout="fixed"
      scroll={{ x: tableWidth, y: 380 }} columns={columns} />
  </section>;
}
