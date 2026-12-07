import type { Request, Response, NextFunction } from 'express'
import express from 'express'
import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import jsonParseErrorMiddleware from '../../../src/middlewares/JsonParseErrorMiddleware'
import { langHelper } from '../../../src/helpers/LangHelper'

/** Exercise the error boundary without loading app.ts or starting services. */
function invoke(error: unknown) {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() }
    const next = vi.fn()
    jsonParseErrorMiddleware(error, {} as Request, res as unknown as Response, next as NextFunction)
    return { res, next }
}

/** Feed the installed parser an in-memory request without opening an HTTP listener. */
async function parseJson(body: string): Promise<{ error: unknown; body: unknown }> {
    const request = Object.assign(Readable.from([Buffer.from(body)], { objectMode: false }), {
        headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(body)) },
        method: 'POST', url: '/v1/stock-movements/movement-codes/backfill',
    }) as unknown as Request
    return new Promise((resolve) => {
        express.json()(request, {} as Response, (error?: unknown) => resolve({ error, body: request.body }))
    })
}

describe('JSON parser error boundary', () => {
    it.each(['null', 'true', '"primitive"', '{invalid'])('maps actual parser rejection to 400: %s', async (body) => {
        const parsed = await parseJson(body)
        expect(parsed.error).toMatchObject({ type: 'entity.parse.failed', status: 400 })
        const { res, next } = invoke(parsed.error)
        expect(res.status).toHaveBeenCalledWith(400)
        expect(next).not.toHaveBeenCalled()
    })

    it.each(['{}', '{"limit":"100"}', '[]'])('leaves parsed JSON for route/schema validation: %s', async (body) => {
        const parsed = await parseJson(body)
        expect(parsed.error).toBeUndefined()
        expect(parsed.body).toEqual(JSON.parse(body))
    })

    it('returns 400 without exposing parser details or the rejected body', () => {
        const error = Object.assign(new SyntaxError('private payload in parser message'), {
            type: 'entity.parse.failed', status: 400, body: 'private request body',
        })
        const { res, next } = invoke(error)
        expect(res.status).toHaveBeenCalledWith(400)
        expect(res.json).toHaveBeenCalledWith({ message: langHelper.t('InvalidJsonBody') })
        expect(JSON.stringify(res.json.mock.calls)).not.toContain('private')
        expect(next).not.toHaveBeenCalled()
    })

    it.each([
        new SyntaxError('unrelated syntax error'),
        { isApiError: true, num: 422, message: 'Schema validation failed' },
        { type: 'entity.too.large', status: 413 },
        { type: 'entity.parse.failed', status: 500 },
        null,
    ])('forwards unrelated errors unchanged: %j', (error) => {
        const { res, next } = invoke(error)
        expect(next).toHaveBeenCalledWith(error)
        expect(res.status).not.toHaveBeenCalled()
        expect(res.json).not.toHaveBeenCalled()
    })
})
