import { useQuery } from "@tanstack/react-query";
import { href, useParams } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import CustomerUserForm from "~/routes/_dashboard.master-data.customer-management.$id.users.add/customer-user-form";

const MasterDataCustomerManagementDetailUserPage = () => {
  const { id = "", userId = "" } = useParams<{ id: string; userId: string }>();

  const queryCustomer = useQuery({
    ...queries.customers.detail(id),
    enabled: !!id,
  });

  const { data, isPending, isSuccess } = useQuery({
    ...queries.users.detail(userId),
    enabled: !!userId,
  });

  return (
    <>
      <Meta title="Detail User" />
      <PageTitle title={data?.fullName ?? ""} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "CUSTOMER MANAGEMENT",
            href: href("/master-data/customer-management"),
          },
          {
            title: queryCustomer.data?.company?.toUpperCase() ?? "",
            href: `${href("/master-data/customer-management/:id", { id })}?tab=Users`,
          },
          { title: data?.fullName?.toUpperCase() ?? "" },
        ]}
      />
      {(isPending || queryCustomer.isPending) && <Loading />}
      {isSuccess && (
        <>
          <CustomerUserForm
            customerId={id}
            initialValues={{
              fullName: data?.fullName,
              email: data?.email,
              RoleId: data?.RoleId,
              status: data?.status,
              ProjectIds: data?.Projects
                ? data.Projects.map((project) => project.id!)
                : null,
            }}
          />
        </>
      )}
    </>
  );
};

export default withPermission(
  MasterDataCustomerManagementDetailUserPage,
  "master_data.customer.read",
);
