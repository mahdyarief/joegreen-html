import { Button } from "antd";
import { href, useNavigate } from "react-router";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import TruckList from "~/routes/_dashboard.master-data.truck._index/truck-list";
import TruckListFilter from "~/routes/_dashboard.master-data.truck._index/truck-list-filter";

const MasterDataTruckPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <Meta
        title="Truck"
        description="Control access, roles, and permissions to keep your system secure."
      />
      <PageTitle
        title="Truck"
        description="Control access, roles, and permissions to keep your system secure."
        action={
          <Can permission="master_data.truck.create">
            <Button
              size="middle"
              icon={<AddIcon className="size-4" />}
              onClick={() => navigate(href("/master-data/truck/add"))}
              variant="solid"
              color="default"
            >
              Add New Truck
            </Button>
          </Can>
        }
      />
      <TruckListFilter />
      <TruckList />
    </>
  );
};

export default withPermission(MasterDataTruckPage, "master_data.truck.read");
