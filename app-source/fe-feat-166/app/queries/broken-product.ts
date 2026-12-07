import { createQueryKeys } from "@lukemorales/query-key-factory";

type BrokenProductFilters = {
  page?: string;
  limit?: string;
  keyword?: string;
  status?: string;
};

const dummyBrokenProducts: any[] = [
  {
    id: "1",
    date: "03-11-2025",
    batchId: "Batch-A003",
    bundleId: "B003",
    itemCode: "PX10064076004200W30",
    productCode: "100 x 64 x 7 x 600 mm (W30)",
    productName: "JOE Green Wall Panel - Custom Solid (N)",
    totalBroken: 50,
    piecesPerBundle: 5,
    replacementFile: "Replacement_1.pdf",
    status: "Approved",
  },
];

export const brokenProduct = createQueryKeys("brokenProduct", {
  list: (filters?: BrokenProductFilters) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      await new Promise((r) => setTimeout(r, 300));

      let result = [...dummyBrokenProducts];

      if (filters?.keyword) {
        const keyword = filters.keyword.toLowerCase();

        result = result.filter(
          (item) =>
            item.batchId.toLowerCase().includes(keyword) ||
            item.productCode.toLowerCase().includes(keyword) ||
            item.productName.toLowerCase().includes(keyword),
        );
      }

      return {
        data: result,
        total: result.length,
      };
    },
  }),

  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      await new Promise((r) => setTimeout(r, 300));
      return dummyBrokenProducts.find((item) => item.id === id) ?? null;
    },
  }),
});
