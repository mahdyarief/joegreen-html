import { useSearchParams, type NavigateOptions } from "react-router";

const useMasterDataRoleManagementSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("page") ?? "1";
  const pageSize = searchParams.get("pageSize") ?? "10";
  const search = searchParams.get("search") ?? "";
  const roleType = searchParams.get("roleType") ?? "ALL";

  const updateParams = (
    key: string,
    value?: string,
    navigateOpts?: NavigateOptions,
  ) => {
    const params = new URLSearchParams(searchParams);
    if (!value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.set("page", "1");
    setSearchParams(params, navigateOpts);
  };

  const updatePaginationParams = ({
    page,
    pageSize,
  }: {
    page: number;
    pageSize: number;
  }) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", page.toString());
    params.set("pageSize", pageSize.toString());
    setSearchParams(params);
  };

  return {
    params: {
      page: Number(page),
      pageSize: Number(pageSize),
      search,
      roleType,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useMasterDataRoleManagementSearchParams;
