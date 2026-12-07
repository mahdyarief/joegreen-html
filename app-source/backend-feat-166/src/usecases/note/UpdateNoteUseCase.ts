/**
 * UpdateNoteUseCase - Update an existing note
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UpdateNoteSchema } from '../../schemas/NoteSchema'

export class UpdateNoteUseCase {
    async execute(id: string, input: unknown): Promise<void> {
        // 1. Validate input
        const dto = validateAllOrThrow(UpdateNoteSchema, input)

        const { Note } = DB_PRIMARY

        // 2. Check if note exists
        const note = await Note.findByPk(id)
        if (!note) {
            throw entityNotFound('Note')
        }

        // 3. Update note
        await note.update({
            title: dto.title,
            content: dto.content,
        })
    }
}

// Singleton export
export const updateNoteUseCase = new UpdateNoteUseCase()
