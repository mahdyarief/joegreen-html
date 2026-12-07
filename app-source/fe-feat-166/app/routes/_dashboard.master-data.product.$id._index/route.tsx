import { useQuery } from "@tanstack/react-query";
import { href, useParams } from "react-router";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import ProductForm from "~/routes/_dashboard.master-data.product.add/product-form";

const MasterDataDetailProductPage = () => {
  const { id } = useParams<{ id: string }>();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.products.detail(id || ""),
    enabled: !!id,
  });
  return (
    <>
      <Meta title="Detail Product" />
      <PageTitle title={data?.name ?? ""} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "PRODUCT",
            href: href("/master-data/product"),
          },
          { title: data?.name ?? "" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <>
          <ProductForm
            loading={isPending}
            productionParameters={data}
            initialValues={{
              category: data?.category,
              name: data?.name,
              status: data?.status,
              panelType: data?.panelType,
              thicknessMm: data?.thicknessMm ?? undefined,
              diameterMm: data?.diameterMm ?? undefined,
              hollowCount: data?.hollowCount ?? undefined,
              widthMm: data?.widthMm ?? undefined,
              wireType: data?.wireType ?? "NON_WIRE",
              wiredCode: data?.wiredCode,
              dryWeightPerM2: data?.dryWeightPerM2 ?? undefined,
              minLengthMm: data?.minLengthMm ?? undefined,
              maxLengthMm: data?.maxLengthMm ?? undefined,
              unitOfMeasure: data?.unitOfMeasure ?? "",
              notes: data?.notes ?? "",
              unitWeightKg: data?.unitWeightKg ?? undefined,
              imageUpload: data?.ImageUpload
                ? [
                    {
                      uid: data?.ImageUpload?.id ?? "",
                      name: data?.ImageUpload?.originalName ?? "",
                      url: data?.ImageUpload?.url,
                      status: "done",
                    },
                  ]
                : [],
              displaySpecification: data?.displaySpecification ?? "",
            }}
          />
        </>
      )}
    </>
  );
};

export default withPermission(
  MasterDataDetailProductPage,
  "master_data.product_master.read",
);
