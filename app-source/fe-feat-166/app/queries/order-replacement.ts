import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type { OrderReplacementClaimApiV1ReplacementClaimsGetRequest } from "~/sdk";

export const orderReplacement = createQueryKeys("orderReplacement", {
  list: (filters?: OrderReplacementClaimApiV1ReplacementClaimsGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response =
        await apiClient.replacementClaim.v1ReplacementClaimsGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  detail: (replacementClaimId: string) => ({
    queryKey: [replacementClaimId],
    queryFn: async () => {
      const response =
        await apiClient.replacementClaim.v1ReplacementClaimsReplacementClaimIdGet(
          { replacementClaimId },
        );
      return response.data.data;
    },
  }),
});
