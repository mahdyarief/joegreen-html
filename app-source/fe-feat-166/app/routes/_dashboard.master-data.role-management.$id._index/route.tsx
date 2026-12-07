import { useQuery } from "@tanstack/react-query";
import { href, useParams } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import RoleForm from "~/routes/_dashboard.master-data.role-management.add/role-form";

const MasterDataDetailRolePage = () => {
  const { id = "" } = useParams<{ id: string }>();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.roles.detail(id),
    enabled: !!id,
  });

  return (
    <>
      <Meta title={data?.name ?? "Role"} />
      <PageTitle title={data?.name ?? "Role"} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "ROLE MANAGEMENT",
            href: href("/master-data/role-management"),
          },
          { title: data?.name?.toUpperCase() ?? "Role" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <RoleForm
          initialValues={{
            name: data?.name,
            permissions: data?.PermissionIds ?? [],
            roleType: data?.roleType,
          }}
        />
      )}
    </>
  );
};

export default withPermission(
  MasterDataDetailRolePage,
  "master_data.role.read",
);
