import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import type {
  StockMovementApiV1StockMovementsGetRequest,
  StockMovementApiV1StockMovementsStockMovementIdBcProductionEntryRetryPostRequest,
  StockMovementApiV1StockMovementsStockMovementIdUndoPostRequest,
} from "~/sdk";
import { apiClient } from "~/api/client";

export type UndoStockMovementBody =
  StockMovementApiV1StockMovementsStockMovementIdUndoPostRequest["v1StockMovementsStockMovementIdUndoPostRequest"];

export const stockMovement = createQueryKeys("stockMovement", {
  undoPreview: (stockMovementId: number) => ({
    queryKey: [stockMovementId],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.stockMovement
        .v1StockMovementsStockMovementIdUndoPreviewGet(
          { stockMovementId },
          { signal },
        );
      const result = response.data.data;
      if (!result) throw new Error("Undo preview is unavailable.");
      return result;
    },
  }),
  list: (filters?: StockMovementApiV1StockMovementsGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.stockMovement.v1StockMovementsGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        search: filters?.search,
        itemId: filters?.itemId,
        movementType: filters?.movementType,
        refType: filters?.refType,
        refId: filters?.refId,
        createdAt: filters?.createdAt,
        timezone: filters?.timezone,
      });

      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
});

export async function undoStockMovement(
  input: StockMovementApiV1StockMovementsStockMovementIdUndoPostRequest,
) {
  const response = await apiClient.stockMovement
    .v1StockMovementsStockMovementIdUndoPost(input);
  const result = response.data.data;
  if (!result) throw new Error("The undo result could not be confirmed.");
  return result;
}

export async function retryBcProductionEntry(
  stockMovementId: StockMovementApiV1StockMovementsStockMovementIdBcProductionEntryRetryPostRequest["stockMovementId"],
) {
  const response =
    await apiClient.stockMovement.v1StockMovementsStockMovementIdBcProductionEntryRetryPost(
      {
        stockMovementId,
      },
    );

  return response.data.data;
}
