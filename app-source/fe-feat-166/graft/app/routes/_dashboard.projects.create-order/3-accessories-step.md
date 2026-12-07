# app/routes/_dashboard.projects.create-order/3-accessories-step.tsx

- AccessoriesFields · type · L25-L32 — type AccessoriesFields = { items: (V1OrdersAvailableProductsGet200ResponseDataRecordsInner & { id: string; quantity: number; totalWeight: number; })[]; totalWeight: number; };
- DescriptionCell · function · L34-L36 — function DescriptionCell({ value }: { value?: string | null })
- WeightField · function · L38-L54 — function WeightField({ index, weight }: { index: number; weight: number })
- ListOfAccessories · function · L56-L209 — ListOfAccessories = ({ readOnly = false, selfCollection, projectId, totalPanelItemCount, }: { readOnly?: boolean; selfCollection: boolean; projectId?: string; totalPanelItemCount: number; })
- onChange · method · L134-L159 — onChange(selectedRowKeys, selectedRows)
- ChosenAccessories · function · L211-L461 — ChosenAccessories = ({ repeatLoadCount, readOnly = false, preserveSavedWeights = false, truck, totalPanelWeight, selfCollection, totalPanelItemCount, }: { readOnly?: boolean; preserveSavedWeights?: boolean; repeatLoadCount?: number; truck: TruckToleranceValues; totalPanelWeight: number; selfCollection: boolean; totalPanelItemCount: number; })
- render · method · L310-L352 — render(_value, record, index)
- SelectAccessoriesStep · function · L463-L547 — SelectAccessoriesStep = ({ repeatLoadCount, readOnly = false, preserveSavedWeights = false, initialValues, onBackClick, truck, totalPanelWeight, selfCollection, projectId, totalPanelItemCount, }: { readOnly?: boolean; preserveSavedWeights?: boolean; repeatLoadCount?: number; initialValues?: AccessoriesFields; onBackClick: (values: AccessoriesFields) => void; truck: TruckToleranceValues; totalPanelWeight: number; selfCollection: boolean; projectId?: string; totalPanelItemCount: number; })
