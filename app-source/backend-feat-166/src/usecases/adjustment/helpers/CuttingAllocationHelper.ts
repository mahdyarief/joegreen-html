import { badRequest } from '../../../helpers/ErrorHelper'

interface CuttingResultInput {
    lengthMm: number
    totalPieces: number
}

interface ValidateCuttingAllocationParams {
    sourceLengthMm: number
    sourcePieces: number
    results: CuttingResultInput[]
}

export interface CuttingAllocationSummary {
    sourceTotalLengthMm: number
    resultUsedLengthMm: number
    offcutLengthMm: number
}

/**
 * Validate whether requested output pieces can be cut from the scanned source pieces.
 *
 * The algorithm uses first-fit decreasing:
 * - expand requested result pieces into individual lengths;
 * - sort larger cuts first;
 * - place every cut into one remaining source panel length.
 *
 * This catches invalid cases where aggregate length may look acceptable but the cuts cannot
 * fit into real source panels, for example one 3000 mm result from 2000 mm source pieces.
 */
export function validateCuttingAllocation(
    params: ValidateCuttingAllocationParams
): CuttingAllocationSummary {
    const { sourceLengthMm, sourcePieces, results } = params
    const sourceTotalLengthMm = sourceLengthMm * sourcePieces
    const outputPieces: number[] = []

    // Step 1: expand result totals into concrete output piece lengths.
    for (const result of results) {
        if (result.lengthMm > sourceLengthMm) {
            throw badRequest('AdjustmentResultLengthExceedsSource')
        }

        for (let i = 0; i < result.totalPieces; i += 1) {
            outputPieces.push(result.lengthMm)
        }
    }

    // Step 2: validate aggregate usage before checking per-source-piece allocation.
    const resultUsedLengthMm = outputPieces.reduce((sum, lengthMm) => sum + lengthMm, 0)
    const offcutLengthMm = sourceTotalLengthMm - resultUsedLengthMm

    if (offcutLengthMm < 0) {
        throw badRequest('AdjustmentCuttingAllocationInvalid')
    }

    const remainingPanels = Array(sourcePieces).fill(sourceLengthMm)
    outputPieces.sort((a, b) => b - a)

    // Step 3: allocate larger output cuts first to avoid accepting impossible cut plans.
    for (const outputLength of outputPieces) {
        const panelIndex = remainingPanels.findIndex((remainingLength) => remainingLength >= outputLength)
        if (panelIndex < 0) {
            throw badRequest('AdjustmentCuttingAllocationInvalid')
        }

        remainingPanels[panelIndex] -= outputLength
        remainingPanels.sort((a, b) => b - a)
    }

    return {
        sourceTotalLengthMm,
        resultUsedLengthMm,
        offcutLengthMm,
    }
}
