import {
    getProductionPlanningConcreteDensityKgPerM3,
    getQrBundleMinPcsByThickness,
    getQrBundleMaxPcsByThickness,
    ITEM,
    ORDER,
    PanelTypeType,
} from "../../constants/AppConstants";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import type { ProductMasterModel } from "../../models/ProductMasterModel";
import { generateItemCode } from "../../helpers/ItemHelper";
import { validatePanelLength } from "../order/helpers/OrderValidationHelper";
import { langHelper } from "../../helpers/LangHelper";
import { badRequest } from "../../helpers/ErrorHelper";
import type {
    PlanningCurrentSource,
    PlanningIssue,
} from "../../types/ProductionPlanningContracts";
import { sourceVolume } from "./PlanningArithmetic";
import { SavedSourceRow } from "./PlanningSavedRead";

export interface CurrentSourceRow extends SavedSourceRow {
    currentOrderId: number | null;
    currentOrderStatus: string | null;
    currentOrderItemId: string | null;
    currentProductId: string | null;
    currentCategory: string | null;
    currentProductStatus: string | null;
    lineProductId: string | null;
    lineCategory: string | null;
    lineLengthMm: number | null;
    lineItemCode: string | null;
    lineWidthMm: number | null;
    lineDryWeightPerM2: string | null;
    quantity: number | null;
    qtyProductionPlanned: number | null;
    currentThicknessMm: number | null;
    currentDiameterMm: number | null;
    currentPanelType: PanelTypeType | null;
    currentMinLengthMm: number | null;
    currentMaxLengthMm: number | null;
    currentLengthStepMm: number | null;
    currentWidthMm: number | null;
    currentDryWeightPerM2: string | null;
    currentHollowCount: number | null;
    currentWireType: ProductMasterModel["wireType"];
    currentWiredCode: ProductMasterModel["wiredCode"];
}

/** Expected domain failures become actionable issues; unexpected computation failures still fail the request. */
function attempt(check: () => void, issue: () => void) {
    try {
        check();
    } catch (error) {
        if (
            (error as { isApiError?: boolean; num?: number })?.isApiError &&
            (error as { num: number }).num === 400
        )
            issue();
        else throw error;
    }
}

/**
 * Resolve live eligibility and metadata for a saved Draft source without changing its snapshots.
 * SO identity/volume inputs come from the saved SO line; technical bundle metadata comes
 * from the current master. Expected invalidation becomes field issues for explicit Reset.
 */
export function currentSource(
    row: CurrentSourceRow,
    index: number,
): { source: PlanningCurrentSource; issues: PlanningIssue[] } {
    const issues: PlanningIssue[] = [],
        path = "draft.sources." + index;
    const add = (key: string, field = "") =>
        issues.push({
            path: path + field,
            message: langHelper.t(
                key,
                key === "PlanningRemainingInsufficient"
                    ? {
                          orderCode: row.orderCode ?? "-",
                          itemCode: row.itemCodeSnapshot,
                          remaining: String(remaining),
                      }
                    : undefined,
            ),
        });
    const so = row.sourceType === P.SOURCE_TYPE.SO;
    const n = (value: number | null) => (value === null ? null : Number(value));
    const length = so ? n(row.lineLengthMm) : Number(row.lengthMm);
    const quantity = so ? n(row.quantity) : null,
        planned = so ? n(row.qtyProductionPlanned) : null;
    const remaining =
        quantity === null || planned === null ? null : quantity - planned;
    const thickness = n(row.currentThicknessMm),
        diameter = n(row.currentDiameterMm);
    const min =
        row.sourceType === P.SOURCE_TYPE.EXTRA
            ? null
            : getQrBundleMinPcsByThickness(thickness);
    const max =
        row.sourceType === P.SOURCE_TYPE.EXTRA
            ? null
            : getQrBundleMaxPcsByThickness(thickness);
    const width = so ? n(row.lineWidthMm) : n(row.currentWidthMm);
    const dry = so ? row.lineDryWeightPerM2 : row.currentDryWeightPerM2;
    const density = getProductionPlanningConcreteDensityKgPerM3(
        row.currentPanelType,
    );
    let itemCode = so ? row.lineItemCode : null;
    if (so) {
        if (
            row.currentOrderId === null ||
            row.currentOrderStatus !== ORDER.STATUS.ORDER_CONFIRMED ||
            row.currentOrderItemId === null ||
            row.lineCategory !== "PANEL" ||
            row.lineProductId?.toLowerCase() !==
                row.ProductMasterId.toLowerCase()
        )
            add("PlanningSourceUnavailable");
        if (remaining !== null && remaining < 0)
            add("PlanningDataInconsistent", ".plannedQty");
        else if (remaining === null)
            add("PlanningSourceUnavailable", ".plannedQty");
        else if (remaining < Number(row.plannedQty))
            add("PlanningRemainingInsufficient", ".plannedQty");
    } else {
        if (
            row.currentProductId === null ||
            row.currentCategory !== "PANEL" ||
            row.currentProductStatus !== "PUBLISHED"
        )
            add("PlanningSourceUnavailable");
        if (row.currentProductId !== null && row.currentCategory === "PANEL")
            attempt(
                () => {
                    if (
                        length === null ||
                        !Number.isInteger(length) ||
                        length < 1 ||
                        length > ITEM.MAX_PANEL_LENGTH_MM
                    )
                        throw badRequest("PlanningSourceUnavailable");
                    validatePanelLength(
                        length,
                        n(row.currentMinLengthMm),
                        n(row.currentMaxLengthMm),
                        n(row.currentLengthStepMm),
                    );
                    itemCode = generateItemCode(
                        {
                            category: row.currentCategory,
                            panelType: row.currentPanelType,
                            thicknessMm: thickness,
                            diameterMm: diameter,
                            hollowCount: row.currentHollowCount,
                            widthMm: row.currentWidthMm,
                            wireType: row.currentWireType,
                            wiredCode: row.currentWiredCode,
                        } as ProductMasterModel,
                        length,
                    );
                },
                () => add("PlanningSourceUnavailable"),
            );
    }
    if (!itemCode?.trim()) add("PlanningItemCodeMissing");
    if (
        row.currentProductId === null ||
        row.currentCategory !== "PANEL" ||
        thickness === null ||
        diameter === null ||
        thickness <= 0 ||
        diameter < 0 ||
        length === null ||
        length <= 0 ||
        (row.sourceType !== P.SOURCE_TYPE.EXTRA &&
            (min === null || max === null))
    )
        add("PlanningSourceMetadataMissing");
    // Missing volume inputs are legal for a Draft; they are not Reset conditions.
    let volume: ReturnType<typeof sourceVolume> = {
        densityUsedKgPerM3: density ?? P.ESTIMATED_DENSITY_KG_PER_M3,
        isDensityEstimated: density === null,
        concreteVolumeM3: null,
        volumeState: P.VOLUME_STATE.PARTIAL,
    };
    if (length !== null && Number.isSafeInteger(length) && length > 0)
        attempt(
            () => {
                volume = sourceVolume({
                    lengthMm: length,
                    plannedQty: Number(row.plannedQty),
                    widthMm: width,
                    dryWeightPerM2: dry,
                    densityKgPerM3: density,
                });
            },
            () => add("PlanningVolumeOverflow"),
        );
    return {
        issues,
        source: {
            ProductionPlanningSourceId: row.id,
            ProductMasterId: so ? row.lineProductId : row.currentProductId,
            itemCode,
            lengthMm: length,
            quantity,
            qtyProductionPlanned: planned,
            qtyRemainingToPlan: remaining,
            thicknessMm: thickness,
            diameterMm: diameter,
            panelType: row.currentPanelType,
            minPcsPerBundle: min,
            maxPcsPerBundle: max,
            minLengthMm: so ? null : n(row.currentMinLengthMm),
            maxLengthMm: so ? null : n(row.currentMaxLengthMm),
            lengthStepMm: so ? null : n(row.currentLengthStepMm),
            widthMm: width,
            dryWeightPerM2: dry,
            concreteDensityKgPerM3: density,
            densityUsedKgPerM3: volume.densityUsedKgPerM3,
            isDensityEstimated: volume.isDensityEstimated,
            concreteVolumeM3: volume.concreteVolumeM3,
        },
    };
}
