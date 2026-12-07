import { useMutation } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import {
  V1ProductMastersPostRequestWiredCodeEnum,
  type V1ProductMastersPostRequest,
} from "~/sdk";
import ProductForm from "./product-form";

const MasterDataAddProductPage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const createProductMutation = useMutation({
    mutationFn: (payload: V1ProductMastersPostRequest) => {
      return apiClient.productMaster.v1ProductMastersPost({
        v1ProductMastersPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.products.list._def],
    },
  });

  return (
    <>
      <Meta title="Add New Product" />
      <PageTitle title="Add New Product" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "PRODUCT",
            href: href("/master-data/product"),
          },
          { title: "ADD NEW PRODUCT" },
        ]}
      />

      <ProductForm
        onSubmit={(values) => {
          let payload = {
            name: values.name,
            status: values.status,
            category: values.category,
            unitOfMeasure: values.unitOfMeasure,
            notes: values.notes,
            ImageUploadId: values.ImageUploadId || undefined,
          } as V1ProductMastersPostRequest;
          if (values.category === "PANEL") {
            payload = {
              ...payload,
              panelType: values.panelType!,
              category: values.category,
              thicknessMm: values.thicknessMm,
              diameterMm: values.diameterMm,
              hollowCount: values.hollowCount,
              widthMm: values.widthMm,
              wireType: values.wireType,
              wiredCode:
                values.wiredCode ??
                V1ProductMastersPostRequestWiredCodeEnum._00,
              dryWeightPerM2: Number(values.dryWeightPerM2),
              lengthStepMm: 50,
              minLengthMm: values.minLengthMm,
              maxLengthMm: values.maxLengthMm,
            };
          }
          if (values.category === "ACCESSORY") {
            payload = {
              ...payload,
              displaySpecification: values.displaySpecification,
              unitWeightKg: values.unitWeightKg,
            };
          }
          createProductMutation.mutate(payload, {
            onSuccess: () => {
              notification.success({
                message: "Product Created Successfully",
                description: "The new Product has been added to the system.",
              });
              navigate(href("/master-data/product"));
            },
            onError: (error) => {
              notification.error({
                message: "Error Creating Product",
                description: error
                  ? (error.response?.data?.message ?? error.message)
                  : "Failed to create Product.",
              });
            },
          });
        }}
        initialValues={{
          category: "PANEL",
          status: "DRAFT",
        }}
        loading={createProductMutation.isPending}
      />
    </>
  );
};

export default withPermission(
  MasterDataAddProductPage,
  "master_data.product_master.create",
);
