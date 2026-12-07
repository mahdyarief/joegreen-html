import { Request, Response, NextFunction } from 'express'
import asyncHandler from 'express-async-handler'
import { unauthorized } from '../helpers/ErrorHelper'
import { authHelper, UserActive } from '../helpers/AuthHelper'
import { STATUS } from '../constants/AppConstants'

/**
 * Helper to clear auth cookie and throw unauthorized
 */
function clearAndThrow(res: Response, messageKey?: string): never {
  res.clearCookie('accessToken')
  throw unauthorized(messageKey)
}

async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const { accessToken } = req.cookies
  const { authorization } = req.headers

  // 1. Extract token from cookie or header
  let token: string | undefined
  if (accessToken) {
    token = accessToken
  } else if (authorization) {
    if (!authorization.startsWith("Bearer ")) {
      clearAndThrow(res)
    }
    token = authorization.replace("Bearer ", "")
  }

  if (!token) {
    clearAndThrow(res)
  }

  // 2. Verify JWT
  let payload: { sub: string }
  try {
    payload = authHelper.verifyToken(token)
  } catch (err) {
    clearAndThrow(res)
  }

  const userId = payload.sub

  // 3. Get session and context from cache
  let { session, context } = await authHelper.getFullUserState(userId)

  // 4. If session not cached, refresh from DB
  if (!session) {
    session = await authHelper.refreshSession(userId)

    if (!session) {
      // Account not found in DB
      await authHelper.invalidateUserSession(userId)
      clearAndThrow(res)
    }
  }

  // 5. Check if account is active
  if (session.status !== STATUS.ACTIVE) {
    await authHelper.invalidateUserSession(userId)
    clearAndThrow(res, 'AccountInactive')
  }

  // 6. Set user info for downstream handlers
  const userActive: UserActive = {
    id: userId,
    status: session.status,
    RoleId: session.RoleId,
    roleName: session.roleName,
    CustomerId: session.CustomerId,
    activeProjectId: context?.activeProjectId,
    projects: session.projects,
  }
  res.locals.userActive = userActive

  next()
}

// Export wrapped with asyncHandler - no need to wrap in routers
export default asyncHandler(authMiddleware)
