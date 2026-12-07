/**
 * BulkArchiveNotesUseCase - Archive multiple notes at once
 * Demonstrates: ORCHESTRATOR pattern (UseCase calling other UseCase)
 */
import { validate, z } from '../../helpers/ZodHelper'
import { archiveNoteUseCase } from './ArchiveNoteUseCase'

// Schema for bulk archive
const BulkArchiveSchema = z.object({
    ids: z.array(z.string().min(1)).min(1, 'IdsRequired'),
})

interface BulkArchiveResult {
    archivedCount: number
    ids: string[]
}

export class BulkArchiveNotesUseCase {
    async execute(input: unknown): Promise<BulkArchiveResult> {
        // 1. Validate input
        const dto = validate(BulkArchiveSchema, input)

        // 2. Archive each note using ArchiveNoteUseCase (ORCHESTRATOR pattern)
        for (const id of dto.ids) {
            await archiveNoteUseCase.execute(id)
        }

        return {
            archivedCount: dto.ids.length,
            ids: dto.ids,
        }
    }
}

// Singleton export
export const bulkArchiveNotesUseCase = new BulkArchiveNotesUseCase()
