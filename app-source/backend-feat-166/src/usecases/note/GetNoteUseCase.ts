/**
 * GetNoteUseCase - Get a single note by ID
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { NoteModel } from '../../models/NoteModel'

export class GetNoteUseCase {
    async execute(id: string): Promise<NoteModel> {
        const { Note } = DB_PRIMARY

        const note = await Note.findByPk(id)

        if (!note) {
            throw entityNotFound('Note')
        }

        return note
    }
}

// Singleton export
export const getNoteUseCase = new GetNoteUseCase()
