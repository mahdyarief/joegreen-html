/**
 * LoginMobileUseCase - Authenticate user and generate JWT for mobile clients
 */
import config from '../../config/AllConfig'
import { PERMISSION_CODE } from '../../constants/permissions'
import { authHelper } from '../../helpers/AuthHelper'
import { badRequest } from '../../helpers/ErrorHelper'
import { passwordHelper } from '../../helpers/PasswordHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { LoginSchema } from '../../schemas/AuthSchema'
import { STATUS } from '../../constants/AppConstants'

interface LoginMobileResult {
    accessToken: string
    expiresIn: number
    user: {
        id: string
        email: string
        fullName: string
        RoleId: string
        roleName: string
    }
}

export class LoginMobileUseCase {
    async execute(input: unknown): Promise<LoginMobileResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(LoginSchema, input)
        const { Account, Role } = DB_PRIMARY

        // 2. Find account by email (include password for verification)
        const account = await Account.scope('withPassword').findOne({
            where: { email: dto.email },
            include: [{ model: Role, as: 'Role' }],
        })

        // 3. Validate credentials
        if (!account) {
            throw badRequest('InvalidCredentials')
        }
        const isPasswordValid = await passwordHelper.verify(dto.password, account.password)
        if (!isPasswordValid) {
            throw badRequest('InvalidCredentials')
        }

        // 4. Check account status
        if (account.status !== STATUS.ACTIVE) {
            throw badRequest('AccountInactive')
        }

        // 5. Mobile login only for internal accounts (CustomerId must be null)
        if (account.CustomerId) {
            throw badRequest('AccessDenied')
        }

        // 6. Permission gate for mobile login
        const hasMobilePermission = await permissionCheckHelper.hasAny(account.RoleId, [
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT,
        ])
        if (!hasMobilePermission) {
            throw badRequest('AccessDenied')
        }

        // 7. Cache session and clear context for mobile auth flow
        await authHelper.setUserSession(account.id, {
            status: account.status,
            RoleId: account.RoleId,
            roleName: account.Role?.name || '',
            CustomerId: account.CustomerId || undefined,
            projects: [],
        })
        await authHelper.invalidateContext(account.id)

        // 8. Generate mobile token
        const accessToken = authHelper.generateTokenWithExpiry(account.id, config.env.ACCESS_EXP_MOBILE)
        const expiresIn = Math.floor(authHelper.getTokenExpiryMsByExp(config.env.ACCESS_EXP_MOBILE) / 1000)

        return {
            accessToken,
            expiresIn,
            user: {
                id: account.id,
                email: account.email,
                fullName: account.fullName,
                RoleId: account.RoleId,
                roleName: account.Role?.name || '',
            },
        }
    }
}

export const loginMobileUseCase = new LoginMobileUseCase()
