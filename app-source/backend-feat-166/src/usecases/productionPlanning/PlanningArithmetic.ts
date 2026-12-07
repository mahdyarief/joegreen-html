import { badRequest, internalError } from "../../helpers/ErrorHelper";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";

const ZERO = BigInt(0);
const SCALE = BigInt(1000000);
const MAX = BigInt(P.VOLUME_MAX.replace(".", ""));

/** Reject unsafe, negative or out-of-storage-range values before arithmetic or JSON projection. */
export function checkedInteger(
    value: number,
    maximum = Number.MAX_SAFE_INTEGER,
): number {
    if (!Number.isSafeInteger(value) || value < 0 || value > maximum)
        throw internalError("PlanningDataInconsistent");
    return value;
}

/** Parse database decimals without a floating-point intermediate. */
function decimal(value: string, places: number): bigint {
    if (!/^\d+(\.\d+)?$/.test(value))
        throw internalError("PlanningDataInconsistent");
    const [whole, fraction = ""] = value.split(".");
    if (fraction.length > places)
        throw internalError("PlanningDataInconsistent");
    return BigInt(whole + fraction.padEnd(places, "0"));
}

/** Serialize scaled m³ within DECIMAL(16,6) bounds without converting through Number. */
function volumeString(value: bigint): string {
    if (value < ZERO || value > MAX) throw badRequest("PlanningVolumeOverflow");
    return (
        (value / SCALE).toString() +
        "." +
        (value % SCALE).toString().padStart(6, "0")
    );
}

export interface VolumeInput {
    lengthMm: number;
    plannedQty: number;
    widthMm: number | null;
    dryWeightPerM2: string | null;
    densityKgPerM3: number | null;
}
export interface PlanningVolume {
    densityUsedKgPerM3: number;
    isDensityEstimated: boolean;
    concreteVolumeM3: string | null;
    volumeState: "COMPLETE" | "PARTIAL";
}

/**
 * Calculate one source's m³ using scaled integers and HALF_UP rounding to six decimals.
 * Missing density uses a labeled estimate; missing/zero width or dry weight retains null.
 * An estimated value remains PARTIAL even when its numeric volume is available.
 */
export function sourceVolume(input: VolumeInput): PlanningVolume {
    checkedInteger(input.lengthMm, 65535);
    checkedInteger(input.plannedQty, 4294967295);
    if (!input.lengthMm || !input.plannedQty)
        throw internalError("PlanningDataInconsistent");
    const estimated = input.densityKgPerM3 === null;
    const density = input.densityKgPerM3 ?? P.ESTIMATED_DENSITY_KG_PER_M3;
    checkedInteger(density, 65535);
    if (!density) throw internalError("PlanningDataInconsistent");
    let volume: string | null = null;
    if (input.widthMm !== null && input.dryWeightPerM2 !== null) {
        checkedInteger(input.widthMm, 65535);
        const dry = decimal(input.dryWeightPerM2, 2);
        if (input.widthMm > 0 && dry > ZERO) {
            // mm² / 1,000,000 -> m²; dry weight carries two decimal places.
            const numerator =
                BigInt(input.lengthMm) *
                BigInt(input.widthMm) *
                BigInt(input.plannedQty) *
                dry;
            const denominator = BigInt(100) * BigInt(density);
            volume = volumeString(
                (numerator * BigInt(2) + denominator) /
                    (denominator * BigInt(2)),
            );
        }
    }
    return {
        densityUsedKgPerM3: density,
        isDensityEstimated: estimated,
        concreteVolumeM3: volume,
        volumeState:
            volume !== null && !estimated
                ? P.VOLUME_STATE.COMPLETE
                : P.VOLUME_STATE.PARTIAL,
    };
}

/** Sum normalized source volumes; partial inputs never become a complete planning total. */
export function totalVolume(
    sources: PlanningVolume[],
): Pick<PlanningVolume, "concreteVolumeM3" | "volumeState"> {
    let total = ZERO;
    let available = false;
    for (const source of sources) {
        if (source.concreteVolumeM3 !== null) {
            total += decimal(source.concreteVolumeM3, 6);
            available = true;
        }
    }
    return {
        concreteVolumeM3: available ? volumeString(total) : null,
        volumeState:
            sources.length > 0 &&
            sources.every((s) => s.volumeState === P.VOLUME_STATE.COMPLETE)
                ? P.VOLUME_STATE.COMPLETE
                : P.VOLUME_STATE.PARTIAL,
    };
}

/** Meter storage has three decimals; never round a lane capacity silently. */
export function capacityMillimeters(meters: string): number {
    const mm = decimal(meters, 3);
    if (mm <= ZERO || mm > BigInt(P.CAPACITY_MAX_MM))
        throw badRequest("PlanningLaneNotConfigured");
    return Number(mm);
}
