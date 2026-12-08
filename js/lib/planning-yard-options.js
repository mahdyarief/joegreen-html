export function planningYardOption(yard, { historical = false } = {}) {
  return { id: yard.id, code: yard.code, name: yard.name,
    lanes: yard.lanes.filter(lane => historical || lane.laneStatus !== "MISSING_FROM_BC").map(lane => ({
      id: lane.BcResourceId, BcResourceId: lane.BcResourceId, laneCode: lane.no,
      capacityMm: Math.round((lane.capacityMeters ?? 0) * 1000), otherUsedMm: 0,
      ready: lane.laneStatus === "CONFIGURED" && lane.capacityMeters > 0, status: lane.laneStatus,
    })),
  };
}
