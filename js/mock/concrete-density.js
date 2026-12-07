// MD-06, workflow/requirement.md. AppConstants.ts CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE
// and ProductionPlanningConstants.ts ESTIMATED_DENSITY_KG_PER_M3.
// PRD-08 and workflow/meeting-summary-2026-12-05.md: initial concrete volume limit per shift.
export const initialShiftVolumeLimitM3 = 80;
export const concreteDensity = {
  fallback: 1000,
  shiftVolumeLimitM3: initialShiftVolumeLimitM3,
  byPanelType: {
    XS: 2370, XS_L_SHAPE: 2370, XS_T_SHAPE: 2370,
    X1: 900, X1_L_SHAPE: 900, X1_T_SHAPE: 900,
    X2: 1300, X2_L_SHAPE: 1300, X2_T_SHAPE: 1300,
    X3: 1600, X3_L_SHAPE: 1600, X3_T_SHAPE: 1600,
  },
};
