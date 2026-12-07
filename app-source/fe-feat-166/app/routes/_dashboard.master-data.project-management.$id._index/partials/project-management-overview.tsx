import { Col, Divider, Row } from "antd";
import dayjs from "dayjs";
import { href, Link } from "react-router";
import FolderMinusIcon from "~/assets/folder-minus-icon";
import Card from "~/components/card";
import Tag from "~/components/tag";
import { capitalize } from "~/lib/utils";
import {
  getProjectBsoStatusColor,
  getProjectBsoStatusLabel,
} from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";
import type { V1ProjectsIdGet200ResponseData } from "~/sdk";

interface ProjectManagementDetailProps {
  data?: V1ProjectsIdGet200ResponseData;
}

const ProjectDetailLabelValue = ({
  label,
  value,
}: {
  label: string;
  value?: React.ReactNode;
}) => {
  return (
    <div className="grid grid-cols-[220px_12px_1fr] items-start gap-x-2 text-neutral-90 font-medium py-1">
      <div className="flex items-center gap-3.5">
        <span>{label}</span>
      </div>

      <span>:</span>

      <span className="wrap-break-words">{value || "-"}</span>
    </div>
  );
};

const ProjectManagementDetail = ({ data }: ProjectManagementDetailProps) => {
  return (
    <div className="section bg-white py-12 space-y-6">
      <Card
        title="Project Information"
        icon={<FolderMinusIcon className="size-5" />}
        className="space-y-6"
        separator
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue label="PROJECT CODE" value={data?.code} />
          </Col>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue
              label="BSO NO"
              value={data?.bcBlanketOrderNo}
            />
          </Col>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue
              label="BSO STATUS"
              value={
                <Tag color={getProjectBsoStatusColor(data?.bsoStatus)}>
                  {getProjectBsoStatusLabel(data?.bsoStatus)}
                </Tag>
              }
            />
          </Col>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue label="PROJECT NAME" value={data?.name} />
          </Col>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue
              label="CUSTOMER"
              value={
                <Link
                  to={href("/master-data/customer-management/:id", {
                    id: data?.Customer?.id!,
                  })}
                >{`${data?.Customer?.name} - ${data?.Customer?.company}`}</Link>
              }
            />
          </Col>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue
              label="STATUS"
              value={
                <Tag color={data?.status === "ACTIVE" ? "green" : "red"}>
                  {capitalize(data?.status ?? "")}
                </Tag>
              }
            />
          </Col>
          <Col xs={24}>
            <ProjectDetailLabelValue
              label="SITE ADDRESS"
              value={data?.siteAddress}
            />
          </Col>
          <Col xs={24}>
            <ProjectDetailLabelValue
              label="POSTAL CODE"
              value={data?.postalCode}
            />
          </Col>
          <Col xs={24}>
            <ProjectDetailLabelValue
              label="SHIP-TO CONTACT"
              value={data?.shipToContact}
            />
          </Col>
          <Col xs={24}>
            <ProjectDetailLabelValue label="NOTES" value={data?.notes} />
          </Col>
          <Divider style={{ margin: 0 }} />
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue
              label="CREATED AT"
              value={
                data?.createdAt
                  ? dayjs(data.createdAt).format("DD MMM YYYY HH:mm")
                  : undefined
              }
            />
          </Col>
          <Col xs={24} md={12}>
            <ProjectDetailLabelValue
              label="UPDATED AT"
              value={
                data?.updatedAt
                  ? dayjs(data.updatedAt).format("DD MMM YYYY HH:mm")
                  : undefined
              }
            />
          </Col>
        </Row>
      </Card>
    </div>
  );
};

export default ProjectManagementDetail;
