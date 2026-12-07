import { Button } from "antd";
import { useState } from "react";
import AddIcon from "~/assets/add-icon";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import AdjustmentList from "./adjustment-list";
import AdjustmentListFilter from "./adjustment-list-filter";
import AddAdjustmentModal from "./partials/modal-add-adjustment";

const AdjustmentPage = () => {
  const [openAddAdjustment, setOpenAddAdjustment] = useState(false);

  return (
    <>
      <Meta title="Adjustment" description="Set recutting and crushing Items" />
      <PageTitle
        title="Adjustment"
        description="Set recutting and crushing Items"
        action={
          <Can permission="inventory.repacking.create">
            <Button
              size="middle"
              icon={<AddIcon className="size-4" />}
              onClick={() => setOpenAddAdjustment(true)}
              variant="solid"
              color="default"
            >
              Add Adjustment
            </Button>
          </Can>
        }
      />
      <AdjustmentListFilter />
      <AdjustmentList />
      <AddAdjustmentModal
        open={openAddAdjustment}
        onClose={() => setOpenAddAdjustment(false)}
      />
    </>
  );
};

export default withPermission(AdjustmentPage, "inventory.repacking.read");
