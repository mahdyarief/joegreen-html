/**
 * DeleteRoleUseCase - Backward-compatible wrapper for role soft delete.
 */
import { softDeleteRoleUseCase } from './SoftDeleteRoleUseCase'

export class DeleteRoleUseCase {
    async execute(id: string): Promise<void> {
        await softDeleteRoleUseCase.execute(id)
    }
}

// Singleton export
export const deleteRoleUseCase = new DeleteRoleUseCase()
