/**
 * DeleteNoteUseCase - Delete a note by ID
 */
import { entityNotFound, } from '../../helpers/ErrorHelper'

export class DeleteNoteUseCase {
    async execute(id: string): Promise<void> {
        const { Note } = DB_PRIMARY

        // 1. Check if note exists
        const note = await Note.findByPk(id)
        if (!note) {
            throw entityNotFound('Note')
        }

        // 2. Delete note
        await note.destroy()
    }
}

// Singleton export
export const deleteNoteUseCase = new DeleteNoteUseCase()
