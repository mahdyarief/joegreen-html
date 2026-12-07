import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { getProductSource } from "~/lib/product-source";
import { queries } from "~/queries";
import ProductForm from "~/routes/_dashboard.master-data.product.add/product-form";
import {
  V1ProductMastersIdPutRequestWiredCodeEnum,
  type V1ProductMastersIdPutRequest,
} from "~/sdk";

const MasterDataEditProductPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const updateProductMutation = useMutation({
    mutationFn: (payload: V1ProductMastersIdPutRequest) => {
      return apiClient.productMaster.v1ProductMastersIdPut({
        id,
        v1ProductMastersIdPutRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.products.list._def,
        queries.products.detail(id).queryKey,
      ],
    },
  });

  const { data, isPending, isSuccess } = useQuery({
    ...queries.products.detail(id),
    enabled: !!id,
  });
  const source = getProductSource(data?.source);

  return (
    <>
      <Meta title="Edit Product" />
      <PageTitle title="Edit Product" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "PRODUCT",
            href: href("/master-data/product"),
          },
          { title: "EDIT PRODUCT" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <>
          <ProductForm
            loading={isPending || updateProductMutation.isPending}
            productionParameters={data}
            initialValues={{
              category: data?.category,
              name: data?.name,
              status: data?.status,
              panelType: data?.panelType ?? null,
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
            lockDimensions={data?.everPublished}
            lockBcSourceFields={source.isBcLinked}
            onSubmit={(values) => {
              let payload = {
                status: values.status,
                notes: values.notes,
                ImageUploadId: values.ImageUploadId,
              } as V1ProductMastersIdPutRequest;

              if (source.isBcLinked && values.category === "ACCESSORY") {
                payload = {
                  ...payload,
                  unitOfMeasure: values.unitOfMeasure,
                  unitWeightKg: values.unitWeightKg,
                };
              }

              if (!source.isBcLinked) {
                payload = {
                  ...payload,
                  name: values.name,
                  unitOfMeasure: values.unitOfMeasure,
                };

                if (values.category === "PANEL") {
                  payload = {
                    ...payload,
                    dryWeightPerM2: values.dryWeightPerM2,
                    minLengthMm: values.minLengthMm,
                    maxLengthMm: values.maxLengthMm,
                  };
                  if (!data?.everPublished) {
                    payload = {
                      ...payload,
                      panelType: values.panelType!,
                      thicknessMm: values.thicknessMm,
                      diameterMm: values.diameterMm,
                      hollowCount: values.hollowCount,
                      widthMm: values.widthMm,
                      wireType: values.wireType,
                      wiredCode:
                        values.wiredCode ??
                        V1ProductMastersIdPutRequestWiredCodeEnum._00,
                    };
                  }
                }
                if (values.category === "ACCESSORY") {
                  payload = {
                    ...payload,
                    displaySpecification: values.displaySpecification,
                    unitWeightKg: values.unitWeightKg,
                  };
                }
              }

              if (data?.status === "INACTIVE") {
                payload = { status: values.status };
              }
              updateProductMutation.mutate(payload, {
                onSuccess: () => {
                  notification.success({
                    message: "Product Updated Successfully",
                    description: "The product information has been updated.",
                  });
                  navigate(href("/master-data/product"));
                },
                onError: (error) => {
                  notification.error({
                    message: "Error Updating Product",
                    description: error
                      ? (error.response?.data?.message ?? error.message)
                      : "Failed to update product. Please try again.",
                  });
                },
              });
            }}
          />
        </>
      )}
    </>
  );
};

export default withPermission(
  MasterDataEditProductPage,
  "master_data.product_master.update",
);
