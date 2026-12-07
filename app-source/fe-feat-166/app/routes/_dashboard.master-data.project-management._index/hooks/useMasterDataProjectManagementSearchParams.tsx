import { useSearchParams, type NavigateOptions } from "react-router";
import { PROJECT_BSO_STATUS } from "../project-bso-status";

const useMasterDataProjectManagementSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("page") ?? "1";
  const pageSize = searchParams.get("pageSize") ?? "10";
  const keyword = searchParams.get("keyword") ?? "";
  const status = searchParams.get("status") ?? "ALL";
  const bsoStatus =
    searchParams.get("bsoStatus") ?? PROJECT_BSO_STATUS.IN_PROGRESS;
  const customer = searchParams.get("customer") ?? null;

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
      keyword,
      status,
      bsoStatus,
      customer: customer
        ? {
            label: customer.split("__")[0],
            value: customer.split("__")[1],
          }
        : null,
    },
    updateParams,
    updatePaginationParams,
  };
};

export default useMasterDataProjectManagementSearchParams;
