/**
 * CreateNoteUseCase - Create a new note
 */
import { v4 as uuidv4 } from 'uuid'
import { validate, validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateNoteSchema } from '../../schemas/NoteSchema'

interface CreateNoteResult {
    id: string
}

export class CreateNoteUseCase {
    async execute(input: unknown): Promise<CreateNoteResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(CreateNoteSchema, input)

        const { Note } = DB_PRIMARY

        // 2. Create note
        const id = uuidv4()
        await Note.create({
            id,
            title: dto.title,
            content: dto.content || null,
        })

        return { id }
    }
}

// Singleton export
export const createNoteUseCase = new CreateNoteUseCase()
