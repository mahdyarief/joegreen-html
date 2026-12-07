/**
 * ListNotesUseCase - List notes with pagination and search
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListNotesQuerySchema } from '../../schemas/NoteSchema'
import { NoteModel } from '../../models/NoteModel'

interface ListNotesResult {
    count: number
    records: NoteModel[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListNotesUseCase {
    async execute(query: unknown): Promise<ListNotesResult> {
        // 1. Validate query params
        const dto = validate(ListNotesQuerySchema, query)

        const { Note } = DB_PRIMARY

        // 2. Build where clause
        const where: any = {}
        if (dto.search) {
            where.title = { [Op.like]: `%${dto.search}%` }
        }

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [records, count] = await Promise.all([
            Note.findAll({
                where,
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            Note.count({ where }),
        ])

        const pageNum = Math.ceil(count / pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

// Singleton export
export const listNotesUseCase = new ListNotesUseCase()
