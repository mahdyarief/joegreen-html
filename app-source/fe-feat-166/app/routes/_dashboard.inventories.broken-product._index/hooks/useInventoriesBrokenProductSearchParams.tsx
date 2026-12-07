import { useSearchParams } from "react-router";

const useInventoriesBrokenProductSearchParams = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const keyword = searchParams.get("keyword") ?? "";
  const page = searchParams.get("page") ?? "1";
  const limit = searchParams.get("limit") ?? "10";
  const status = searchParams.get("status") ?? "";

  const updateParams = (key: string, value?: string) => {
    const params = new URLSearchParams(searchParams);

    if (!value || value === "All") {
      params.delete(key);
    } else {
      params.set(key, value);
    }

    params.set("page", "1");
    setSearchParams(params);
  };

  return {
    params: { keyword, page, limit, status },
    updateParams,
  };
};

export default useInventoriesBrokenProductSearchParams;
