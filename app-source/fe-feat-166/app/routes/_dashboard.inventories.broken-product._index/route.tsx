import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { Button } from "antd";
import AddIcon from "~/assets/add-icon";
import { href, useNavigate } from "react-router";
import BrokenProductList from "./broken-product-list";
import BrokenProductFilter from "./broken-product-list-filter";
import BrokenProductModal from "./partials/modal-broken-product";
import { useState } from "react";

const BrokenProductPage = () => {
  const navigate = useNavigate();
  const [openBrokenProduct, setOpenBrokenProduct] = useState(false);

  return (
    <>
      <Meta
        title="Broken Product"
        description="Track, manage, and process all orders in one place."
      />

      <PageTitle
        title="Broken Product"
        description="Track, manage, and process all orders in one place."
        action={
          <Button
            size="middle"
            icon={<AddIcon className="size-4" />}
            onClick={() => setOpenBrokenProduct(true)}
            variant="solid"
            color="default"
          >
            Add Broken Product
          </Button>
        }
      />

      <BrokenProductFilter />

      <BrokenProductList />

      {/* Modal */}
      <BrokenProductModal
        open={openBrokenProduct}
        onClose={() => setOpenBrokenProduct(false)}
      />
    </>
  );
};

export default BrokenProductPage;
