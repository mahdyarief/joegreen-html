export function formatLaneLabel(laneCode, yardCode) {
  const prefix = `${yardCode}-`;
  return yardCode && laneCode?.startsWith(prefix) ? laneCode.slice(prefix.length) : laneCode;
}
