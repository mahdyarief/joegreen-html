import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal, Radio } from "antd";
import { useEffect, useState } from "react";
import { apiClient } from "~/api/client";
import Loading from "~/components/loading";
import { cn } from "~/lib/utils";
import { queries } from "~/queries";

interface ModalSelectProjectProps {
  open: boolean;
  onCancel: () => void;
  onSuccess?: () => void;
}

const ModalSelectProject = ({
  open,
  onCancel,
  onSuccess,
}: ModalSelectProjectProps) => {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    ...queries.users.profile(),
    enabled: !!open,
  });
  const [selectedProject, setSelectedProject] = useState<string | null>(null);

  const selectProjectMutation = useMutation({
    mutationFn: async (ProjectId: string) => {
      const response = await apiClient.auth.v1AuthSetContextPost({
        v1AuthSetContextPostRequest: {
          ProjectId,
        },
      });
      return response.data.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queries.users.profile().queryKey,
      });
    },
  });

  const disabledClose = !data?.activeProject;

  useEffect(() => {
    if (open && data?.activeProject?.id) {
      setSelectedProject(data.activeProject.id);
    }
  }, [open, data?.activeProject?.id]);

  return (
    <Modal
      destroyOnHidden
      open={open}
      onCancel={onCancel}
      maskClosable={!disabledClose}
      closable={!disabledClose}
      title="Select Project"
      cancelButtonProps={{
        style: { display: !data?.activeProject ? "none" : "inline-flex" },
      }}
      afterOpenChange={(open) => {
        if (!open) {
          setSelectedProject(null);
        }
      }}
      okText="Confirm"
      okButtonProps={{
        disabled: !selectedProject,
      }}
      onOk={() => {
        selectProjectMutation.mutate(selectedProject ?? "", {
          onSuccess: () => onSuccess?.() ?? onCancel(),
        });
      }}
      confirmLoading={selectProjectMutation.isPending}
    >
      {isPending && <Loading />}
      {data && data.projects && data.projects?.length > 0 && (
        <Radio.Group
          value={selectedProject}
          onChange={(value) => {
            setSelectedProject(value.target.value);
          }}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          {data?.projects.map((project) => (
            <Radio
              key={project.id}
              value={project.id}
              className={cn(
                "px-4! py-6! border rounded-xl flex-1 [&:has(:checked)]:border-primary [&:has(:checked)]:shadow-sm text-lg",
              )}
              style={{ marginInlineEnd: 0 }}
            >
              <span className="font-semibold">
                {project.name}{" "}
                <span className="text-neutral-60">({project.code})</span>
              </span>
            </Radio>
          ))}
        </Radio.Group>
      )}
    </Modal>
  );
};

export default ModalSelectProject;
