import { useSearchParams } from "react-router";
const DEFAULT_ORDER_BY = "createdAt";
const DEFAULT_ORDER = "ASC" as const;

const useOrderListSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = searchParams.get("page") ?? "1";
  const pageSize = searchParams.get("pageSize") ?? "10";
  const search = searchParams.get("search") ?? undefined;
  const companyName = searchParams.get("companyName") ?? undefined;
  const projectName = searchParams.get("projectName") ?? undefined;
  const rawOrder = searchParams.get("order");
  const rawOrderBy = searchParams.get("orderBy");
  const order =
    rawOrder === "ASC" || rawOrder === "DESC" ? rawOrder : DEFAULT_ORDER;
  const orderBy = rawOrderBy ?? DEFAULT_ORDER_BY;

  const status = searchParams.get("status") ?? undefined;
  const orderType = searchParams.get("orderType") ?? undefined;

  const updateParams = (key: string, value?: string) => {
    const params = new URLSearchParams(searchParams);
    if (!value || value === "") {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.set("page", "1");
    setSearchParams(params);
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
  const updateSorterParams = ({
    page,
    pageSize,
    order,
    orderBy,
  }: {
    order: "ASC" | "DESC" | undefined;
    orderBy: string | undefined;
    page: number;
    pageSize: number;
  }) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", page.toString());
    params.set("pageSize", pageSize.toString());
    params.set("order", order ?? DEFAULT_ORDER);
    params.set("orderBy", orderBy ?? DEFAULT_ORDER_BY);
    setSearchParams(params);
  };

  return {
    params: {
      pageSize: Number(pageSize),
      page: Number(page),
      search,
      status,
      orderType,
      order: order?.toUpperCase(),
      orderBy,
      projectName,
      companyName,
    },
    updateSorterParams,
    updateParams,
    updatePaginationParams,
  };
};

export default useOrderListSearchParams;
