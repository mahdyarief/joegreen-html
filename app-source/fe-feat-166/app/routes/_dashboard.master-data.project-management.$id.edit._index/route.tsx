import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import ProjectManagementForm from "../_dashboard.master-data.project-management.add/project-management-form";
import type { V1ProjectsIdPutRequest } from "~/sdk";

const MasterDataEditProjectPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const updateProjectMutation = useMutation({
    mutationFn: (payload: V1ProjectsIdPutRequest) => {
      return apiClient.project.v1ProjectsIdPut({
        id,
        v1ProjectsIdPutRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.projects.list().queryKey,
        queries.projects.detail(id).queryKey,
      ],
    },
  });

  const { data, isPending, isSuccess } = useQuery({
    ...queries.projects.detail(id),
    enabled: !!id,
  });

  return (
    <>
      <Meta title="Edit Project" />
      <PageTitle title="Edit Project" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "PROJECT MANAGEMENT",
            href: href("/master-data/project-management"),
          },
          { title: "EDIT PROJECT" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <ProjectManagementForm
          loading={updateProjectMutation.isPending}
          initialValues={{
            code: data?.code,
            name: data?.name,
            customer: data?.Customer
              ? {
                  label: `${data.Customer.name} - ${data.Customer.company}`,
                  value: data?.Customer?.id ?? "",
                }
              : undefined,
            status: data?.status,
            siteAddress: data?.siteAddress,
            notes: data?.notes ?? "",
            postalCode: data?.postalCode ?? "",
            shipToContact: data?.shipToContact ?? "",
          }}
          identityLocked
          showBcSyncOverwriteHint={Boolean(data?.externalKey)}
          onSubmit={(values) => {
            updateProjectMutation.mutate(
              {
                status: values.status,
                siteAddress: values.siteAddress,
                notes: values.notes,
                postalCode: values.postalCode,
                shipToContact: values.shipToContact,
              },
              {
                onSuccess: () => {
                  notification.success({
                    message: "Project Updated Successfully",
                    description: "The project information has been updated.",
                  });
                  navigate(href("/master-data/project-management"));
                },
                onError: (error) => {
                  notification.error({
                    message: "Error Updating Project",
                    description: error
                      ? (error.response?.data?.message ?? error.message)
                      : "Failed to update project. Please try again.",
                  });
                },
              },
            );
          }}
        />
      )}
    </>
  );
};

export default withPermission(
  MasterDataEditProjectPage,
  "master_data.project.update",
);
