import { useQuery } from "@tanstack/react-query";
import { href, useParams, useSearchParams } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import AllowedProductTableList from "./partials/project-management-allowed-product";
import CustomerUsersTableList from "./partials/project-management-customer-users";
import ProjectManagementDetail from "./partials/project-management-overview";
import ProjectManagementDetailFilter from "./project-management-detail-filter";

const MasterDataDetailProjectPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const selectedTab = searchParams.get("tab") || "overview";
  const { has } = usePermission();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.projects.detail(id),
    enabled: !!id,
  });

  return (
    <>
      <Meta title="Detail Project" />
      <PageTitle title={data?.name ?? ""} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "PROJECT MANAGEMENT",
            href: href("/master-data/project-management"),
          },
          { title: data?.name?.toUpperCase() ?? "" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <>
          <ProjectManagementDetailFilter
            totalProducts={data?.allowedProductCount ?? 0}
            totalUsers={data?.accountCount ?? 0}
          />
          {selectedTab === "overview" && (
            <ProjectManagementDetail data={data} />
          )}
          {selectedTab === "customer-users" &&
            data &&
            has("master_data.project.read_customer_users") && (
              <CustomerUsersTableList data={data} />
            )}
          {selectedTab === "allowed-products" &&
            has("master_data.project.read_allowed_product") && (
              <AllowedProductTableList
                projectId={id}
                bsoLinked={Boolean(data?.externalKey)}
              />
            )}
        </>
      )}
    </>
  );
};

export default withPermission(
  MasterDataDetailProjectPage,
  "master_data.project.read",
);
