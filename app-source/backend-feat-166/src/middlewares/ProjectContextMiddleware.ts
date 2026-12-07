/**
 * ProjectContextMiddleware - Validate customer has active project selected
 * Use after AuthMiddleware on business endpoints that require project context
 */
import { Request, Response, NextFunction } from 'express'
import asyncHandler from 'express-async-handler'
import { accessDenied } from '../helpers/ErrorHelper'
import {
    hasActiveProjectContext,
    isActiveProjectAssigned,
    isInternalAccount,
} from '../helpers/AuthContextHelper'

async function projectContextMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const { userActive } = res.locals

    // Only check for customer accounts
    if (isInternalAccount(userActive)) {
        return next()
    }

    // Check if activeProjectId is set
    if (!hasActiveProjectContext(userActive)) {
        throw accessDenied('ProjectContextRequired')
    }

    // Check if activeProjectId is still in assigned projects
    if (!isActiveProjectAssigned(userActive)) {
        throw accessDenied('ProjectNoLongerAssigned')
    }

    next()
}

export default asyncHandler(projectContextMiddleware)
