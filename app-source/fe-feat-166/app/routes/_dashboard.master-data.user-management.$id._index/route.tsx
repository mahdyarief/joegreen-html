import { useQuery } from "@tanstack/react-query";
import { href, useParams } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import UserForm from "../_dashboard.master-data.user-management.add/user-form";

const MasterDataDetailUserPage = () => {
  const { id } = useParams<{ id: string }>();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.users.detail(id || ""),
    enabled: !!id,
  });

  return (
    <>
      <Meta title="Detail User" />
      <PageTitle title={data?.fullName ?? ""} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "USER MANAGEMENT",
            href: href("/master-data/user-management"),
          },
          { title: data?.fullName ?? "" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <UserForm
          initialValues={{
            fullName: data?.fullName,
            email: data?.email,
            RoleId: data?.RoleId,
            status: data?.status,
          }}
        />
      )}
    </>
  );
};

export default withPermission(
  MasterDataDetailUserPage,
  "master_data.account.read",
);
