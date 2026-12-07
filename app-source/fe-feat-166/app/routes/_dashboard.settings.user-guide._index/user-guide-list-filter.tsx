import { Form, Input, Select } from "antd";
import { useEffect, useState } from "react";
import { useDebouncedCallback } from "use-debounce";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import SearchIcon from "~/assets/search-icon";
import { USER_GUIDE_SEARCH_MAX_LENGTH } from "~/routes/_dashboard.settings.user-guide._index/user-guide.constants";
import useUserGuideSearchParams from "~/routes/_dashboard.settings.user-guide._index/hooks/useUserGuideSearchParams";

const formatOptions = [
  { label: "All Formats", value: "ALL" },
  { label: "PDF", value: "pdf" },
  { label: "Video", value: "video" },
  { label: "PDF & Video", value: "both" },
];

const UserGuideListFilter = () => {
  const { params, updateParams } = useUserGuideSearchParams();
  const [search, setSearch] = useState(params.search);
  const updateSearch = useDebouncedCallback((value: string) => {
    updateParams("search", value, { replace: true });
  }, 500);

  useEffect(() => {
    updateSearch.cancel();
    setSearch(params.search);
  }, [params.search, updateSearch]);

  return (
    <div className="section border-b bg-white py-5">
      <Form
        variant="filled"
        className="flex flex-wrap items-center gap-4"
      >
        <Form.Item className="mb-0! flex-1 min-w-[240px]">
          <Input
            allowClear
            maxLength={USER_GUIDE_SEARCH_MAX_LENGTH}
            value={search}
            placeholder="Search by guide title"
            prefix={<SearchIcon className="size-6 text-neutral-60" />}
            onChange={(event) => {
              setSearch(event.target.value);
              updateSearch(event.target.value);
            }}
          />
        </Form.Item>
        <Form.Item className="mb-0!">
          <Select
            className="w-[210px]!"
            value={params.format}
            options={formatOptions}
            suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            onChange={(value) =>
              updateParams("format", value, { replace: true })
            }
          />
        </Form.Item>
      </Form>
    </div>
  );
};

export default UserGuideListFilter;
