import { href, useParams } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import CustomerForm from "../_dashboard.master-data.customer-management.add/customer-form";
import CustomerManagementDetailFilter from "./customer-management-detail-list-filter";
import { useQuery } from "@tanstack/react-query";
import Loading from "~/components/loading";
import useCustomerManagementTabs from "~/routes/_dashboard.master-data.customer-management.$id._index/hooks/useCustomerManagementTabs";
import CustomerManagementUsers from "~/routes/_dashboard.master-data.customer-management.$id._index/users";
import CustomerManagementProjects from "~/routes/_dashboard.master-data.customer-management.$id._index/projects";

const MasterDataDetailCustomerPage = () => {
  const { has } = usePermission();
  const { id = "" } = useParams<{ id: string }>();
  const { currentTab } = useCustomerManagementTabs();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.customers.detail(id),
    enabled: !!id,
  });

  return (
    <>
      <Meta title="Detail Customer" />
      <PageTitle title={data?.company ?? ""} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "CUSTOMER MANAGEMENT",
            href: href("/master-data/customer-management"),
          },
          { title: data?.company?.toUpperCase() ?? "" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <>
          <CustomerManagementDetailFilter
            totalProject={data?.projectCount ?? 0}
            totalUser={data?.accountCount ?? 0}
          />
          {currentTab === "Overview" && (
            <>
              <CustomerForm
                initialValues={{
                  registrationNumber: data?.registrationNumber,
                  businessRegistrationNumber: data?.businessRegistrationNumber,
                  name: data?.name,
                  company: data?.company,
                  email: data?.email ?? "",
                  status: data?.status,
                  phone: data?.phone ?? "",
                  postalCode: data?.postalCode ?? "",
                  fullAddress: data?.fullAddress ?? "",
                  otherDetails: data?.otherDetails ?? "",
                }}
              />
            </>
          )}
          {currentTab === "Projects" &&
            has("master_data.customer.read_projects") && (
              <CustomerManagementProjects
                customerId={id}
                customerName={data?.company ?? ""}
              />
            )}
          {currentTab === "Users" && has("master_data.customer.read_users") && (
            <CustomerManagementUsers customerId={id} />
          )}
        </>
      )}
    </>
  );
};

export default withPermission(
  MasterDataDetailCustomerPage,
  "master_data.customer.read",
);
