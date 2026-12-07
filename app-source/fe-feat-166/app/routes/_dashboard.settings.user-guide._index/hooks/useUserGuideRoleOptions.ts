import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "use-debounce";
import { queries } from "~/queries";
import type { ListUserGuides200ResponseDataRecordsInner } from "~/sdk";

type VisibleRoles = ListUserGuides200ResponseDataRecordsInner["VisibleToRoles"];

const roleOption = (role: VisibleRoles[number]) => ({
  value: role.id,
  label: `${role.name} (${role.roleType})`,
});

export const useUserGuideRoleOptions = (
  open: boolean,
  selectedRoles: VisibleRoles = [],
  selectedRoleIds: string[] = [],
) => {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 400);
  const knownOptionsRef = useRef(
    new Map<string, ReturnType<typeof roleOption>>(),
  );
  const query = useQuery({
    ...queries.userGuides.visibleRoles(debouncedSearch),
    enabled: open,
  });

  useEffect(() => {
    if (!open) {
      setSearch("");
      knownOptionsRef.current.clear();
    }
  }, [open]);

  useEffect(() => {
    for (const role of query.data ?? []) {
      knownOptionsRef.current.set(role.id, roleOption(role));
    }
  }, [query.data]);

  const options = useMemo(() => {
    const byId = new Map<string, ReturnType<typeof roleOption>>();
    for (const role of selectedRoles) byId.set(role.id, roleOption(role));
    for (const id of selectedRoleIds) {
      const option = knownOptionsRef.current.get(id);
      if (option) byId.set(id, option);
    }
    for (const role of query.data ?? []) byId.set(role.id, roleOption(role));
    return [...byId.values()];
  }, [query.data, selectedRoles, selectedRoleIds]);

  return {
    options,
    setSearch,
    isFetching: query.isFetching,
    isError: query.isError,
  };
};
