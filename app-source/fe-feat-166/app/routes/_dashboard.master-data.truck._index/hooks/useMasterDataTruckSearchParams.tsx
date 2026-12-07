import { useSearchParams, type NavigateOptions } from "react-router";

const useMasterDataTruckSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("page") ?? "1";
  const pageSize = searchParams.get("pageSize") ?? "10";
  const status = searchParams.get("status") ?? "ALL";
  const size = searchParams.get("size") ?? "ALL";

  const updateParams = (
    key: string,
    value?: string,
    navigateOpts?: NavigateOptions,
  ) => {
    const params = new URLSearchParams(searchParams);
    if (!value || value === "ALL") {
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
      status,
      size,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useMasterDataTruckSearchParams;
