import { useQuery } from "@tanstack/react-query";
import React from "react";
import Loading from "~/components/loading";
import ModalSelectProject from "~/components/modal-select-project";
import { useAuth } from "~/providers/auth-provider";
import { queries } from "~/queries";
import type { V1ProfileGet200ResponseData } from "~/sdk";

interface ProjectContextType {
  activeProject: V1ProfileGet200ResponseData["activeProject"];
  projects: V1ProfileGet200ResponseData["projects"];
}

let ProjectContext = React.createContext<ProjectContextType>(null!);

function ProjectProvider({ children }: { children: React.ReactNode }) {
  const { data, isPending } = useQuery(queries.users.profile());
  const { user } = useAuth();
  const isInternal = user?.permissionType === "INTERNAL";

  if (isPending && !data) {
    return <Loading />;
  }
  if (isInternal) {
    return (
      <ProjectContext.Provider value={{ activeProject: null, projects: [] }}>
        {children}
      </ProjectContext.Provider>
    );
  }
  if (data?.projectContextRequired) {
    return <ModalSelectProject open onCancel={() => {}} />;
  }

  if (data?.activeProject) {
    return (
      <ProjectContext.Provider
        value={{ activeProject: data.activeProject, projects: data.projects }}
      >
        {children}
      </ProjectContext.Provider>
    );
  }

  return (
    <ProjectContext.Provider value={{ activeProject: null, projects: [] }}>
      {children}
    </ProjectContext.Provider>
  );
}

export default ProjectProvider;

export const useSelectedProject = () => React.useContext(ProjectContext);
