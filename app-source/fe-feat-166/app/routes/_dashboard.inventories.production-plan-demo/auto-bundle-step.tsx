import { Alert, Button, Empty, Table, Tag } from "antd";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import SectionHeading from "./section-heading";
import LineDimension from "./line-dimension";
import InfoHint from "./info-hint";
import { HeaderHint } from "~/components/production-planning-preview";
import {
  planningSourceLabel, type BundleGroup, type BundleResult,
} from "~/lib/production-plan-demo-bundles";

type Props = {
  real?: boolean;
  result: BundleResult | null;
  error: string | null;
  onProcess: () => void;
  blocked: boolean;
};

export default function AutoBundleStep({ result, error, onProcess, blocked, real = false }: Props) {
  return <section className="ppd-section">
    <SectionHeading title="Auto Bundle" action={<Button variant="solid" color="default" onClick={onProcess} disabled={blocked}>Process Auto Bundle</Button>} />
    {error && <Alert className="ppd-alert" type="error" showIcon message={error} />}
    {blocked && <Alert className="ppd-alert" type="warning" showIcon message="Planning sources are not ready" description="Review the due date and selected sources." />}
    <Table<BundleGroup>
      pagination={false} rowKey="id" size="middle" scroll={{ x: 1080, y: 480 }} dataSource={result?.groups ?? []}
      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No bundle results" /> }}
      columns={[
        { title: "Source / Product", width: 300, render: (_, { line }) => <div><strong>{planningSourceLabel(line)}</strong><div>{line.snapProductName}</div><div className="ppd-secondary">{line.itemCode ?? line.snapProductCode}</div></div> },
        { title: "Product Dimension", width: 260, render: (_, { line }) => <LineDimension line={line} /> },
        { title: "Length (mm)", width: 140, align: "right", render: (_, { line }) => formatNumber(line.lengthMm) },
        { title: real ? <HeaderHint label="Bundles" hint="Number of bundles in this group. Total PCS = Bundles × PCS per Bundle." /> : "Bundles", dataIndex: "bundleCount", width: 110, align: "right", render: (value: number) => formatNumber(value) },
        { title: "PCS / Bundle", width: 140, align: "right", render: (_, row) => <>{formatNumber(row.pcsPerBundle)}{row.pcsPerBundle < row.line.minPcsPerBundle! && <div><InfoHint label="Remainder" title="Below the target minimum to preserve Qty to Plan."><Tag color="gold">Remainder</Tag></InfoHint></div>}</> },
        { title: "Total PCS", width: 130, align: "right", render: (_, row) => formatNumber(row.bundleCount * row.pcsPerBundle) },
      ]}
      summary={result ? () => <Table.Summary><Table.Summary.Row>
        <Table.Summary.Cell index={0} colSpan={3}><strong>Total</strong></Table.Summary.Cell>
        <Table.Summary.Cell index={3} align="right"><strong>{formatNumber(result.totalBundles)}</strong></Table.Summary.Cell>
        <Table.Summary.Cell index={4} />
        <Table.Summary.Cell index={5} align="right"><strong>{formatNumber(result.totalPcs)}</strong></Table.Summary.Cell>
      </Table.Summary.Row></Table.Summary> : undefined}
    />
  </section>;
}
