import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { apiClient } from "~/api/client";
import { useSelectedProject } from "~/providers/project-provider";

type UseProjectDeepLinkParamResult = {
  isSyncingProject: boolean;
  projectAccessDenied: boolean;
  requestedProjectId?: string;
};

const useProjectDeepLinkParam = (
  paramName: string,
): UseProjectDeepLinkParamResult => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { activeProject, projects } = useSelectedProject();
  const handledProjectIdRef = useRef<string | null>(null);

  const requestedProjectId = searchParams.get(paramName) ?? undefined;
  const accessibleProjectIds = useMemo(
    () =>
      new Set(
        [
          activeProject?.id,
          ...(projects?.map((project) => project.id) ?? []),
        ].filter((projectId): projectId is string => Boolean(projectId)),
      ),
    [activeProject?.id, projects],
  );
  const isSameProject = requestedProjectId === activeProject?.id;
  const projectAccessDenied = Boolean(
    requestedProjectId && !accessibleProjectIds.has(requestedProjectId),
  );

  const removeProjectParam = () => {
    const params = new URLSearchParams(location.search);
    params.delete(paramName);

    const nextSearch = params.toString();
    navigate(
      `${location.pathname}${nextSearch ? `?${nextSearch}` : ""}${location.hash}`,
      { replace: true },
    );
  };

  const setProjectContextMutation = useMutation({
    mutationFn: async (ProjectId: string) => {
      await apiClient.auth.v1AuthSetContextPost({
        v1AuthSetContextPostRequest: {
          ProjectId,
        },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      removeProjectParam();
    },
  });

  useEffect(() => {
    if (!requestedProjectId) {
      handledProjectIdRef.current = null;
      return;
    }

    if (isSameProject) {
      removeProjectParam();
      return;
    }

    if (projectAccessDenied) {
      return;
    }

    if (handledProjectIdRef.current === requestedProjectId) {
      return;
    }

    handledProjectIdRef.current = requestedProjectId;
    setProjectContextMutation.mutate(requestedProjectId);
  }, [requestedProjectId, isSameProject, projectAccessDenied]);

  return {
    isSyncingProject: Boolean(
      requestedProjectId &&
        !isSameProject &&
        !projectAccessDenied &&
        (setProjectContextMutation.isPending ||
          handledProjectIdRef.current !== requestedProjectId),
    ),
    projectAccessDenied:
      projectAccessDenied || setProjectContextMutation.isError,
    requestedProjectId,
  };
};

export default useProjectDeepLinkParam;
