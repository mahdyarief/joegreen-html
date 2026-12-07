/**
 * GenerateProjectCode Integration Tests
 * Tests for project code sequence generation including concurrent access and year rollover
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { generateProjectCodeUseCase } from '../../../../src/usecases/project'
import { cleanTablesAndReseed } from '../../../setup'

describe('GenerateProjectCode', () => {
    beforeEach(async () => {
        // Reset sequence to 0 before each test
        await cleanTablesAndReseed('tb_sequence')
    })

    // ============================================
    // FORMAT & BASIC GENERATION
    // ============================================
    describe('Format', () => {
        it('should generate code in correct format PRJ-YYYY-NNNN', async () => {
            const { sequelize } = (global as any).DB_PRIMARY
            const currentYear = new Date().getFullYear()

            const code = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })

            // Format: PRJ-2026-0001
            expect(code).toMatch(/^PRJ-\d{4}-\d{4}$/)
            expect(code).toContain(`PRJ-${currentYear}-`)
        })

        it('should pad sequence numbers to 4 digits', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const code = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })

            // Should be padded: PRJ-2026-0001, not PRJ-2026-1
            expect(code).toMatch(/-\d{4}$/)
            expect(code.endsWith('-0001')).toBe(true)
        })

        it('should include current year in code', async () => {
            const { sequelize } = (global as any).DB_PRIMARY
            const currentYear = new Date().getFullYear()

            const code = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })
            // console.log("code:", code)

            expect(code).toContain(`-${currentYear}-`)
        })
    })

    // ============================================
    // SEQUENTIAL GENERATION
    // ============================================
    describe('Sequential', () => {
        it('should generate sequential codes', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const code1 = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })
            const code2 = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })
            const code3 = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })

            // Extract sequence numbers (last 4 digits)
            const num1 = parseInt(code1.split('-')[2])
            const num2 = parseInt(code2.split('-')[2])
            const num3 = parseInt(code3.split('-')[2])

            expect(num2).toBe(num1 + 1)
            expect(num3).toBe(num2 + 1)
        })

        it('should not skip numbers in sequence', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const codes: string[] = []
            for (let i = 0; i < 5; i++) {
                const code = await sequelize.transaction(async (t: any) => {
                    return await generateProjectCodeUseCase.execute(t)
                })
                codes.push(code)
            }
            // console.log("codes:", codes)

            // Extract all sequence numbers and verify they are consecutive
            const numbers = codes.map(c => parseInt(c.split('-')[2]))
            for (let i = 1; i < numbers.length; i++) {
                expect(numbers[i]).toBe(numbers[i - 1] + 1)
            }
        })
    })

    // ============================================
    // CONCURRENT ACCESS (RACE CONDITION)
    // ============================================
    describe('Concurrent', () => {
        it('should generate unique codes under concurrent calls', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            // Generate 10 codes concurrently
            const promises = Array(10).fill(null).map(() =>
                sequelize.transaction(async (t: any) => {
                    return await generateProjectCodeUseCase.execute(t)
                })
            )

            const codes = await Promise.all(promises)
            // console.log("Concurrent:", codes)

            // All codes should be unique
            const uniqueCodes = new Set(codes)
            expect(uniqueCodes.size).toBe(10)

            // All should have valid format
            codes.forEach(code => {
                expect(code).toMatch(/^PRJ-\d{4}-\d{4}$/)
            })
        })

        it('should not have duplicates under heavy concurrent load', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            // Generate 20 codes concurrently
            const promises = Array(20).fill(null).map(() =>
                sequelize.transaction(async (t: any) => {
                    return await generateProjectCodeUseCase.execute(t)
                })
            )

            const codes = await Promise.all(promises)
            // console.log("Concurrent-20:", codes)


            // All codes should be unique (no duplicates)
            const uniqueCodes = new Set(codes)
            expect(uniqueCodes.size).toBe(codes.length)
        })
    })

    // ============================================
    // YEAR ROLLOVER (Period-based isolation)
    // ============================================
    describe('Year Rollover', () => {
        it('should use current year in generated code regardless of previous years', async () => {
            const { sequelize } = (global as any).DB_PRIMARY
            const currentYear = new Date().getFullYear()
            const previousYear = currentYear - 1
            const previousPeriod = String(previousYear)

            // Manually insert a sequence entry for previous year with high value
            await sequelize.query(
                `INSERT INTO tb_sequence (name, period, currentValue) 
                 VALUES ('project_code', :previousPeriod, 999)
                 ON DUPLICATE KEY UPDATE currentValue = 999`,
                { replacements: { previousPeriod }, raw: true }
            )

            // Generate code for current year
            const code = await sequelize.transaction(async (t: any) => {
                return await generateProjectCodeUseCase.execute(t)
            })

            // Should be for current year (previous year value doesn't affect it)
            expect(code).toContain(`PRJ-${currentYear}-`)
            // Sequence should be 1 (reseeded to 0, then incremented to 1)
            const seqNum = parseInt(code.split('-')[2])
            expect(seqNum).toBe(1)
        })

        it('should not mix sequences between different years', async () => {
            const { sequelize } = (global as any).DB_PRIMARY
            const currentYear = new Date().getFullYear()
            const previousYear = currentYear - 1
            const previousPeriod = String(previousYear)
            const currentPeriod = String(currentYear)

            // Insert previous year sequence with known value
            await sequelize.query(
                `INSERT INTO tb_sequence (name, period, currentValue) 
                 VALUES ('project_code', :previousPeriod, 50)
                 ON DUPLICATE KEY UPDATE currentValue = 50`,
                { replacements: { previousPeriod }, raw: true }
            )

            // Generate 3 codes for current year
            for (let i = 0; i < 3; i++) {
                await sequelize.transaction(async (t: any) => {
                    return await generateProjectCodeUseCase.execute(t)
                })
            }

            // Verify previous year's sequence is still at 50 (untouched)
            const [prevYearResult] = await sequelize.query(
                `SELECT currentValue FROM tb_sequence WHERE name = 'project_code' AND period = :previousPeriod`,
                { replacements: { previousPeriod }, type: (sequelize as any).QueryTypes.SELECT }
            )
            expect(prevYearResult?.currentValue).toBe(50)

            // Verify current year's sequence is at 3 (3 codes generated)
            const [currYearResult] = await sequelize.query(
                `SELECT currentValue FROM tb_sequence WHERE name = 'project_code' AND period = :currentPeriod`,
                { replacements: { currentPeriod }, type: (sequelize as any).QueryTypes.SELECT }
            )
            expect(currYearResult?.currentValue).toBe(3)
        })
    })
})
