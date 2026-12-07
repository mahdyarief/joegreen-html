import { Input, Select } from "antd";
import { useEffect, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import SearchIcon from "~/assets/search-icon";
import { stockInStatusOptions } from "~/lib/production-planning";
import useInventoriesQrGeneratorSearchParams from "~/routes/_dashboard.inventories.qr-generator._index/hooks/useInventoriesQrGeneratorSearchParams";

const QRListFilter = () => {
  const { params, requestedStatus, updateParams } = useInventoriesQrGeneratorSearchParams();
  const { search } = params;
  const [keyword, setKeyword] = useState(search);

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("search", value);
  }, 500);

  useEffect(() => {
    setKeyword(search);
    updateKeyword.cancel();
  }, [search, updateKeyword]);

  useEffect(() => () => updateKeyword.cancel(), [updateKeyword]);

  return (
    <div className="section py-5 border-b bg-white">
      <div className="flex flex-wrap gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <Input
            variant="filled"
            value={keyword}
            aria-label="Search production plans"
            placeholder="Search production plans"
            prefix={<SearchIcon className="size-6" />}
            allowClear
            onChange={(e) => {
              setKeyword(e.target.value);
              updateKeyword(e.target.value);
            }}
          />
        </div>
        <Select
          variant="filled"
          aria-label="Stock In status"
          className="w-full sm:w-56"
          value={requestedStatus ?? ""}
          options={[{ value: "", label: "All Stock In statuses" }, ...stockInStatusOptions]}
          onChange={(value) => updateParams("stockInStatus", value)}
        />
      </div>
    </div>
  );
};

export default QRListFilter;
