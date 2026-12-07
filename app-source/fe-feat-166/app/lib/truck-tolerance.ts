export type TruckToleranceValues = {
  maxLoadTon?: number | null;
  belowToleranceTon?: number | null;
  aboveToleranceTon?: number | null;
  truckCount?: number | null;
};

const TON_TO_KG = 1000;

export const roundWeightKg = (value: number) =>
  Math.round(value * 100) / 100;

const normalizeTonValue = (value?: number | null) => {
  const normalizedValue = Number(value ?? 0);

  if (!Number.isFinite(normalizedValue) || normalizedValue < 0) {
    return 0;
  }

  return normalizedValue;
};

const normalizeTruckCount = (value?: number | null) => {
  const normalizedValue = Number(value);

  return Number.isInteger(normalizedValue) && normalizedValue >= 1
    ? normalizedValue
    : 1;
};

export const getTruckToleranceBoundsTon = ({
  maxLoadTon,
  belowToleranceTon,
  aboveToleranceTon,
  truckCount,
}: TruckToleranceValues) => {
  const normalizedMaxLoadTon = normalizeTonValue(maxLoadTon);
  const normalizedBelowToleranceTon = normalizeTonValue(belowToleranceTon);
  const normalizedAboveToleranceTon = normalizeTonValue(aboveToleranceTon);
  const normalizedTruckCount = normalizeTruckCount(truckCount);
  const aggregateMaxLoadTon =
    normalizedMaxLoadTon * normalizedTruckCount;

  return {
    maxLoadTon: normalizedMaxLoadTon,
    belowToleranceTon: normalizedBelowToleranceTon,
    aboveToleranceTon: normalizedAboveToleranceTon,
    truckCount: normalizedTruckCount,
    aggregateMaxLoadTon,
    lowerBoundTon: Math.max(
      normalizedMaxLoadTon - normalizedBelowToleranceTon,
      0,
    ) * normalizedTruckCount,
    upperBoundTon:
      (normalizedMaxLoadTon + normalizedAboveToleranceTon) *
      normalizedTruckCount,
  };
};

export const getTruckToleranceBoundsKg = (truck: TruckToleranceValues) => {
  const boundsTon = getTruckToleranceBoundsTon(truck);

  return {
    ...boundsTon,
    maxLoadKg: boundsTon.aggregateMaxLoadTon * TON_TO_KG,
    lowerBoundKg: boundsTon.lowerBoundTon * TON_TO_KG,
    upperBoundKg: boundsTon.upperBoundTon * TON_TO_KG,
  };
};

export const getTruckWeightValidation = ({
  totalWeightKg,
  ...truck
}: TruckToleranceValues & {
  totalWeightKg?: number | null;
}) => {
  const boundsKg = getTruckToleranceBoundsKg(truck);
  const totalWeightValue = Number(totalWeightKg ?? 0);
  const normalizedTotalWeightKg =
    Number.isFinite(totalWeightValue) && totalWeightValue > 0
      ? roundWeightKg(totalWeightValue)
      : 0;

  return {
    ...boundsKg,
    totalWeightKg: normalizedTotalWeightKg,
    isUnderLowerBound: normalizedTotalWeightKg < boundsKg.lowerBoundKg,
    isOverUpperBound: normalizedTotalWeightKg > boundsKg.upperBoundKg,
    isWithinTolerance:
      normalizedTotalWeightKg >= boundsKg.lowerBoundKg &&
      normalizedTotalWeightKg <= boundsKg.upperBoundKg,
    missingToLowerBoundKg: Math.max(
      boundsKg.lowerBoundKg - normalizedTotalWeightKg,
      0,
    ),
    remainingToUpperBoundKg: Math.max(
      boundsKg.upperBoundKg - normalizedTotalWeightKg,
      0,
    ),
    overUpperBoundKg: Math.max(
      normalizedTotalWeightKg - boundsKg.upperBoundKg,
      0,
    ),
  };
};
