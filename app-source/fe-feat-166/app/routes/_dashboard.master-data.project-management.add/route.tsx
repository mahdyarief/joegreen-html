import { Button, Result } from "antd";
import { href, useNavigate } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";

const MasterDataAddProjectPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Meta title="Add Project Disabled" />
      <PageTitle title="Add Project" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "PROJECT MANAGEMENT",
            href: href("/master-data/project-management"),
          },
          { title: "ADD NEW PROJECT" },
        ]}
      />

      <div className="section bg-white py-12">
        <Result
          status="info"
          title="Project Creation Is Managed From Business Central"
          subTitle="Projects are imported from BC Blanket Sales Orders. Use Import From BC or Sync Projects From BC on Project Management."
          extra={
            <Button
              type="primary"
              onClick={() =>
                navigate(href("/master-data/project-management"), {
                  replace: true,
                })
              }
            >
              Back to Project Management
            </Button>
          }
        />
      </div>
    </>
  );
};

export default withPermission(
  MasterDataAddProjectPage,
  "master_data.project.read",
);
