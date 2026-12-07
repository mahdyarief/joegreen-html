import { Button, Result } from "antd";
import { href, useNavigate } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";

const MasterDataAddCustomerPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Meta title="Add Customer Disabled" />
      <PageTitle title="Add Customer" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "CUSTOMER MANAGEMENT",
            href: href("/master-data/customer-management"),
          },
          { title: "ADD CUSTOMER" },
        ]}
      />

      <div className="section bg-white py-12">
        <Result
          status="info"
          title="Customer Creation Is Disabled"
          subTitle="Customer data is managed from Business Central. Use Import From BC on the customer list to add customers."
          extra={
            <Button
              type="primary"
              onClick={() =>
                navigate(href("/master-data/customer-management"), {
                  replace: true,
                })
              }
            >
              Back to Customer List
            </Button>
          }
        />
      </div>
    </>
  );
};

export default withPermission(
  MasterDataAddCustomerPage,
  "master_data.customer.read",
);
