import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../helpers/LangHelper'

/**
 * Map body-parser JSON syntax/strict-mode rejection to a safe HTTP 400 response.
 * Mount on /v1 before the API error handler; valid JSON schema failures remain 422.
 * Do not expose the parser's error text/body or reinterpret unrelated errors.
 */
export default function jsonParseErrorMiddleware(
    error: unknown,
    _req: Request,
    res: Response,
    next: NextFunction
): void {
    if (typeof error === 'object' && error !== null &&
        'type' in error && error.type === 'entity.parse.failed' &&
        'status' in error && error.status === 400) {
        res.status(400).json({ message: langHelper.t('InvalidJsonBody') })
        return
    }
    next(error)
}
