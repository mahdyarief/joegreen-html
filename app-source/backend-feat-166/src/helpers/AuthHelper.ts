/**
 * AuthHelper - JWT and session/context cache management
 * 
 * Uses 2 Redis keys:
 * - auth:session:{userId} - Auth data including projects (TTL: 5 min)
 * - auth:context:{userId} - User context like activeProjectId (TTL: = JWT, preserved)
 */
import jwt from 'jsonwebtoken'
import config from '../config/AllConfig'
import { cacheHelper } from './CacheHelper'
import { CACHE_KEYS } from './cache/CacheKeyRegistry'

const { ACCESS_KEY, ACCESS_EXP } = config.env

// Session TTL: 5 minutes (frequent refresh from DB)
const SESSION_CACHE_TTL = 300

/**
 * Parse ACCESS_EXP to seconds (e.g., "1d" -> 86400)
 */
function getDurationSeconds(exp: string): number {
    if (exp.endsWith('d')) return parseInt(exp) * 24 * 60 * 60
    if (exp.endsWith('h')) return parseInt(exp) * 60 * 60
    if (exp.endsWith('m')) return parseInt(exp) * 60
    return parseInt(exp)
}

function getAccessExpSeconds(): number {
    return getDurationSeconds(ACCESS_EXP)
}

// Context TTL matches JWT TTL (preserved until logout)
const CONTEXT_CACHE_TTL = getAccessExpSeconds()

interface JwtPayload {
    sub: string
    iat?: number
    exp?: number
}

// Project info stored in session
export interface ProjectInfo {
    id: string
    code: string
    name: string
    bsoStatus: string
}

// Session: auth data that can be rebuilt from DB
export interface UserSession {
    status: string
    RoleId: string
    roleName: string
    CustomerId?: string
    projects: ProjectInfo[]  // Full project info, not just IDs
}

// Context: user choices that should be preserved
export interface UserContext {
    activeProjectId?: string
}

// Combined for res.locals
export interface UserActive {
    id: string
    status: string
    RoleId: string
    roleName: string
    CustomerId?: string
    activeProjectId?: string
    projects: ProjectInfo[]
}

/**
 * Invalidation Strategy Matrix
 * 
 * | Event | Action | Effect |
 * |-------|--------|--------|
 * | **Login** | setUserSession + invalidateContext | Fresh start, clear previous choices |
 * | **Logout** | invalidateUserSession | Clear both session and context |
 * | **Update Account** | invalidateSession | Force refresh from DB on next request |
 * | **Assign Project** | invalidateSession | User gets new project immediately |
 * | **Update Project** | TTL Expiry (max 5m) | User sees changes after delay (acceptable) |
 * | **Unauthorized** | invalidateUserSession | Security cleanup |
 */
class AuthHelper {
    // ============ JWT Methods ============
    /**
     * Generate JWT access token
     */
    generateToken(userId: string): string {
        return jwt.sign({ sub: userId }, ACCESS_KEY, { expiresIn: ACCESS_EXP as jwt.SignOptions['expiresIn'] })
    }

    /**
     * Generate JWT access token with custom expiry
     */
    generateTokenWithExpiry(userId: string, expiresIn: string): string {
        return jwt.sign({ sub: userId }, ACCESS_KEY, { expiresIn: expiresIn as jwt.SignOptions['expiresIn'] })
    }

    /**
     * Verify JWT and return payload
     * Throws if invalid
     */
    verifyToken(token: string): JwtPayload {
        return jwt.verify(token, ACCESS_KEY) as JwtPayload
    }

    /**
     * Get token expiry in milliseconds (for cookie)
     */
    getTokenExpiryMs(): number {
        return getAccessExpSeconds() * 1000
    }

    /**
     * Get token expiry in milliseconds from custom duration string
     */
    getTokenExpiryMsByExp(exp: string): number {
        return getDurationSeconds(exp) * 1000
    }

    // ============ Session Methods (TTL: 5 min) ============

    async setUserSession(userId: string, data: UserSession): Promise<void> {
        await cacheHelper.set(CACHE_KEYS.authLegacy.session(userId), data, SESSION_CACHE_TTL)
    }

    async getUserSession(userId: string): Promise<UserSession | null> {
        return await cacheHelper.get(CACHE_KEYS.authLegacy.session(userId))
    }

    async invalidateSession(userId: string): Promise<void> {
        await cacheHelper.delete(CACHE_KEYS.authLegacy.session(userId))
    }

    /**
     * Build session from DB and cache it
     * Call this when session cache miss or after account updates
     */
    async refreshSession(userId: string): Promise<UserSession | null> {
        const { Account, Role, Project, ProjectAccount } = DB_PRIMARY

        const account = await Account.findByPk(userId, {
            attributes: ['status', 'RoleId', 'CustomerId'],
            include: [
                {
                    model: Role,
                    as: 'Role',
                    attributes: ['name'],
                    required: true,
                },
            ],
        })

        if (!account) {
            await this.invalidateSession(userId)
            return null
        }

        let projects: ProjectInfo[] = []
        if (account.CustomerId) {
            const assignments = await ProjectAccount.findAll({
                where: { AccountId: userId },
                attributes: ['ProjectId'],
                include: [{
                    model: Project,
                    as: 'Project',
                    attributes: ['id', 'code', 'name', 'bsoStatus'],
                    where: { status: 'ACTIVE' },
                    required: true,
                }],
            })
            projects = assignments
                .filter((a: any) => a.Project)
                .map((a: any) => ({
                    id: a.Project.id,
                    code: a.Project.code,
                    name: a.Project.name,
                    bsoStatus: a.Project.bsoStatus,
                }))
        }

        const session: UserSession = {
            status: account.status,
            RoleId: account.RoleId,
            roleName: account.Role?.name || '',
            CustomerId: account.CustomerId || undefined,
            projects,
        }

        await this.setUserSession(userId, session)
        return session
    }

    // ============ Context Methods (TTL: = JWT) ============

    async setUserContext(userId: string, data: UserContext): Promise<void> {
        await cacheHelper.set(CACHE_KEYS.authLegacy.context(userId), data, CONTEXT_CACHE_TTL)
    }

    async getUserContext(userId: string): Promise<UserContext | null> {
        return await cacheHelper.get(CACHE_KEYS.authLegacy.context(userId))
    }

    async invalidateContext(userId: string): Promise<void> {
        await cacheHelper.delete(CACHE_KEYS.authLegacy.context(userId))
    }

    async setActiveProject(userId: string, projectId: string): Promise<void> {
        await this.setUserContext(userId, { activeProjectId: projectId })
    }

    // ============ Combined Methods ============

    /**
     * Full invalidation (logout) - clear both session and context
     */
    async invalidateUserSession(userId: string): Promise<void> {
        await Promise.all([
            this.invalidateSession(userId),
            this.invalidateContext(userId),
        ])
    }

    /**
     * Get combined session + context for auth middleware
     */
    async getFullUserState(userId: string): Promise<{ session: UserSession | null; context: UserContext | null }> {
        const [session, context] = await Promise.all([
            this.getUserSession(userId),
            this.getUserContext(userId),
        ])
        return { session, context }
    }
}

export const authHelper = new AuthHelper()
