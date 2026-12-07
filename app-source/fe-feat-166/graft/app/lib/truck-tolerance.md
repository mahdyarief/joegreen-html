# app/lib/truck-tolerance.ts

- TruckToleranceValues · type · L1-L6 — type TruckToleranceValues = { maxLoadTon?: number | null; belowToleranceTon?: number | null; aboveToleranceTon?: number | null; truckCount?: number | null; };
- roundWeightKg · function · L10-L11 — roundWeightKg = (value: number)
- normalizeTonValue · function · L13-L21 — normalizeTonValue = (value?: number | null)
- normalizeTruckCount · function · L23-L29 — normalizeTruckCount = (value?: number | null)
- getTruckToleranceBoundsTon · function · L31-L58 — getTruckToleranceBoundsTon = ({ maxLoadTon, belowToleranceTon, aboveToleranceTon, truckCount, }: TruckToleranceValues)
- getTruckToleranceBoundsKg · function · L60-L69 — getTruckToleranceBoundsKg = (truck: TruckToleranceValues)
- getTruckWeightValidation · function · L71-L105 — getTruckWeightValidation = ({ totalWeightKg, ...truck }: TruckToleranceValues & { totalWeightKg?: number | null; })
