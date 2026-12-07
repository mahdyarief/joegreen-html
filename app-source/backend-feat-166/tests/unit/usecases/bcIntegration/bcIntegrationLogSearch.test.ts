import { describe, expect, it } from 'vitest'

import { BC_INTEGRATION_RUN } from '../../../../src/constants/AppConstants'
import type { BcIntegrationLogListQueryDto } from '../../../../src/schemas/BcIntegrationSchema'
import {
    BcIntegrationLogListQuerySchema,
} from '../../../../src/schemas/BcIntegrationSchema'
import { buildBcIntegrationLogWhere } from '../../../../src/usecases/bcIntegration/logCenter/BcIntegrationLogCenterHelpers'

function parseQuery(query: Record<string, unknown>): BcIntegrationLogListQueryDto {
    return BcIntegrationLogListQuerySchema.parse(query)
}

describe('BC Integration Log scoped search', () => {
    describe('query schema', () => {
        it('defaults searchField to ALL for backward compatibility', () => {
            const dto = parseQuery({ search: ' 105 ' })

            expect(dto.search).toBe('105')
            expect(dto.searchField).toBe(BC_INTEGRATION_RUN.SEARCH_FIELD.ALL)
        })

        it.each(Object.values(BC_INTEGRATION_RUN.SEARCH_FIELD))(
            'accepts the %s search field',
            (searchField) => {
                expect(parseQuery({ searchField }).searchField).toBe(searchField)
            }
        )

        it('rejects an unsupported search field', () => {
            expect(() => parseQuery({ searchField: 'ORDER_NO' })).toThrow()
        })
    })

    describe('WHERE clause builder', () => {
        it('preserves broad matching for ALL', () => {
            const result = buildBcIntegrationLogWhere(parseQuery({ search: '105' }))

            expect(result.whereSql).toContain('CAST(r.id AS CHAR) = :searchExact')
            expect(result.whereSql).toContain('r.sourceId LIKE :searchContains')
            expect(result.whereSql).toContain('r.referenceId LIKE :searchContains')
            expect(result.whereSql).toContain('r.queueJobId LIKE :searchContains')
            expect(result.whereSql).toContain('r.lastErrorCode LIKE :searchContains')
            expect(result.whereSql).toContain('r.lastErrorMessage LIKE :searchContains')
            expect(result.replacements).toEqual({
                searchExact: '105',
                searchContains: '%105%',
            })
        })

        it('uses an exact primary-key comparison for RUN_ID', () => {
            const result = buildBcIntegrationLogWhere(parseQuery({
                search: '105',
                searchField: BC_INTEGRATION_RUN.SEARCH_FIELD.RUN_ID,
            }))

            expect(result.whereSql).toContain('r.id = :searchExact')
            expect(result.whereSql).not.toContain('LIKE')
            expect(result.replacements).toEqual({ searchExact: '105' })
        })

        it('returns no matches for a non-numeric RUN_ID search', () => {
            const result = buildBcIntegrationLogWhere(parseQuery({
                search: 'run-105',
                searchField: BC_INTEGRATION_RUN.SEARCH_FIELD.RUN_ID,
            }))

            expect(result.whereSql).toBe('WHERE 1 = 0')
            expect(result.replacements).toEqual({})
        })

        it.each([
            [BC_INTEGRATION_RUN.SEARCH_FIELD.SOURCE_ID, 'r.sourceId'],
            [BC_INTEGRATION_RUN.SEARCH_FIELD.REFERENCE_ID, 'r.referenceId'],
        ])('uses prefix matching for %s', (searchField, column) => {
            const result = buildBcIntegrationLogWhere(parseQuery({
                search: '105',
                searchField,
            }))

            expect(result.whereSql).toContain(`${column} LIKE :searchPrefix`)
            expect(result.replacements).toEqual({ searchPrefix: '105%' })
        })

        it('uses contains matching for QUEUE_JOB_ID', () => {
            const result = buildBcIntegrationLogWhere(parseQuery({
                search: 'repeat:bc-sync',
                searchField: BC_INTEGRATION_RUN.SEARCH_FIELD.QUEUE_JOB_ID,
            }))

            expect(result.whereSql).toContain('r.queueJobId LIKE :searchContains')
            expect(result.replacements).toEqual({ searchContains: '%repeat:bc-sync%' })
        })

        it('searches error code and message for ERROR', () => {
            const result = buildBcIntegrationLogWhere(parseQuery({
                search: 'NotFound',
                searchField: BC_INTEGRATION_RUN.SEARCH_FIELD.ERROR,
            }))

            expect(result.whereSql).toContain('r.lastErrorCode LIKE :searchContains')
            expect(result.whereSql).toContain('r.lastErrorMessage LIKE :searchContains')
            expect(result.replacements).toEqual({ searchContains: '%NotFound%' })
        })

        it('keeps user input in replacements instead of interpolating it into SQL', () => {
            const search = "105%' OR 1=1 --"
            const result = buildBcIntegrationLogWhere(parseQuery({
                search,
                searchField: BC_INTEGRATION_RUN.SEARCH_FIELD.SOURCE_ID,
            }))

            expect(result.whereSql).not.toContain(search)
            expect(result.replacements).toEqual({ searchPrefix: `${search}%` })
        })
    })
})
