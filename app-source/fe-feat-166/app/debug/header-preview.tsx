import { Button, List, Modal } from "antd";
import { useState } from "react";
import { useSearchParams } from "react-router";
import ArrowDownIcon from "~/assets/arrow-down";

const PREVIEW_PROJECTS = [
  { id: "preview-1", name: "Singapore Central Tower Redevelopment - Phase 2" },
  { id: "preview-2", name: "Jakarta Riverside Residential Complex" },
  { id: "preview-3", name: "Kuala Lumpur Green Industrial Park" },
  { id: "preview-4", name: "East Coast Logistics Hub" },
];

/** Append ?headerPreview=multi-project&previewAppTarget=staging-my in local dev. */
export const useHeaderPreview = () => {
  const [searchParams] = useSearchParams();
  const enabled =
    import.meta.env.DEV && searchParams.get("headerPreview") === "multi-project";

  return {
    enabled,
    target: enabled ? searchParams.get("previewAppTarget") : null,
    companyName: enabled
      ? "JoeGreen Construction International (Preview Customer)"
      : null,
  };
};

/** Development-only visual fixture. Never calls the real project-context API. */
export const PreviewProjectSwitcher = () => {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(PREVIEW_PROJECTS[0].id);
  const selectedProject = PREVIEW_PROJECTS.find(
    (project) => project.id === selectedId,
  );

  return (
    <>
      <Button
        shape="round"
        size="small"
        variant="filled"
        color="primary"
        className="max-w-[108px] px-3! text-neutral-90 sm:max-w-[180px] lg:max-w-[240px] lg:px-4!"
        title={selectedProject?.name}
        icon={<ArrowDownIcon width={18} height={18} />}
        iconPosition="end"
        onClick={() => setOpen(true)}
      >
        <span className="block min-w-0 truncate">{selectedProject?.name}</span>
      </Button>
      <Modal
        open={open}
        title="Preview projects"
        footer={null}
        onCancel={() => setOpen(false)}
      >
        <List
          rowKey="id"
          dataSource={PREVIEW_PROJECTS}
          renderItem={(project) => (
            <List.Item>
              <Button
                block
                type={project.id === selectedId ? "primary" : "text"}
                onClick={() => {
                  setSelectedId(project.id);
                  setOpen(false);
                }}
              >
                <span className="truncate">{project.name}</span>
              </Button>
            </List.Item>
          )}
        />
      </Modal>
    </>
  );
};
