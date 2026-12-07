import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import ProductContributionList from "./product-contribution-list";
import ProductContributionListFilter from "./product-contribution-list-filter";
import { withPermission } from "~/lib/permission";

const ProductContributionPage = () => {
  return (
    <div>
      <Meta
        title="Product Contribution"
        description="Identify products that contribute most to order volume."
      />

      <PageTitle
        title="Product Contribution"
        description="Identify products that contribute most to order volume."
      />

      <ProductContributionListFilter />

      <ProductContributionList />
    </div>
  );
};

export default withPermission(
  ProductContributionPage,
  "reports.product_contribution.read",
);
