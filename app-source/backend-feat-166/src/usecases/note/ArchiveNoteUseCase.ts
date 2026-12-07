/**
 * ArchiveNoteUseCase - Archive a single note
 * Demonstrates: Simple usecase
 */
import { entityNotFound } from '../../helpers/ErrorHelper'

export class ArchiveNoteUseCase {
    async execute(id: string): Promise<void> {
        const { Note } = DB_PRIMARY

        // 1. Check if note exists
        const note = await Note.findByPk(id)
        if (!note) {
            throw entityNotFound('Note')
        }

        // 2. Archive note
        await note.update({ archived: true })
    }
}

// Singleton export
export const archiveNoteUseCase = new ArchiveNoteUseCase()
