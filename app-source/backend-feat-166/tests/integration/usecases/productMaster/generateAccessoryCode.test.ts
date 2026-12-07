/**
 * Integration Tests - generateAccessoryCode
 * Tests for ACCESSORY code generation with database sequence
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { generateAccessoryCode } from '../../../../src/usecases/productMaster/ProductMasterHelper'
import { cleanTablesAndReseed } from '../../../setup'

describe('generateAccessoryCode', () => {
    beforeEach(async () => {
        // Reset sequence to 0 before each test
        await cleanTablesAndReseed('tb_sequence')
    })

    // ============================================
    // FORMAT & BASIC GENERATION
    // ============================================
    describe('Format', () => {
        it('should generate code in correct format 2NNNNNNN', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const code = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })

            // Format: 2 + 7 digits
            expect(code).toMatch(/^2\d{7}$/)
        })

        it('should start from 20000001', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const code = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })

            expect(code).toBe('20000001')
        })

        it('should pad sequence numbers to 7 digits', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const code = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })

            // Should be padded: 20000001
            expect(code.length).toBe(8) // 2 (1) + 7 digits
        })
    })

    // ============================================
    // SEQUENTIAL GENERATION
    // ============================================
    describe('Sequential', () => {
        it('should generate sequential codes', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const code1 = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })
            const code2 = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })
            const code3 = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })

            expect(code1).toBe('20000001')
            expect(code2).toBe('20000002')
            expect(code3).toBe('20000003')
        })

        it('should not skip numbers in sequence', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            const codes: string[] = []
            for (let i = 0; i < 5; i++) {
                const code = await sequelize.transaction(async (t: any) => {
                    return await generateAccessoryCode(t)
                })
                codes.push(code)
            }

            // Extract and verify consecutive numbers
            const numbers = codes.map(c => parseInt(c.replace('2', '')))
            for (let i = 1; i < numbers.length; i++) {
                expect(numbers[i]).toBe(numbers[i - 1] + 1)
            }
        })

        it('should handle large sequence numbers', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            // Manually set sequence to high value
            await sequelize.query(
                `INSERT INTO tb_sequence (name, period, currentValue) 
                 VALUES ('product_master_accessory', '0', 9999998)
                 ON DUPLICATE KEY UPDATE currentValue = 9999998`,
                { raw: true }
            )

            const code1 = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })
            const code2 = await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })

            expect(code1).toBe('29999999')
            expect(code2).toBe('210000000') // 8 digits after overflow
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
                    return await generateAccessoryCode(t)
                })
            )

            const codes = await Promise.all(promises)

            // All codes should be unique
            const uniqueCodes = new Set(codes)
            expect(uniqueCodes.size).toBe(10)

            // All should have valid format
            codes.forEach(code => {
                expect(code).toMatch(/^2\d{7,}$/)
            })
        })

        it('should not have duplicates under heavy concurrent load', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            // Pre-seed the sequence to avoid INSERT race condition
            await sequelize.query(
                `INSERT INTO tb_sequence (name, period, currentValue) 
                 VALUES ('product_master_accessory', '0', 0)
                 ON DUPLICATE KEY UPDATE currentValue = 0`,
                { raw: true }
            )

            // Generate 15 codes concurrently
            const promises = Array(15).fill(null).map(() =>
                sequelize.transaction(async (t: any) => {
                    return await generateAccessoryCode(t)
                })
            )

            const codes = await Promise.all(promises)

            // All codes should be unique
            const uniqueCodes = new Set(codes)
            expect(uniqueCodes.size).toBe(15)
        })
    })

    // ============================================
    // GLOBAL SEQUENCE (NO RESET)
    // ============================================
    describe('Global Sequence', () => {
        it('should use global period (0) for all codes', async () => {
            const { sequelize } = (global as any).DB_PRIMARY

            // Generate a code
            await sequelize.transaction(async (t: any) => {
                return await generateAccessoryCode(t)
            })

            // Verify sequence uses period '0'
            const [result] = await sequelize.query(
                `SELECT period, currentValue FROM tb_sequence WHERE name = 'product_master_accessory'`,
                { type: (sequelize as any).QueryTypes.SELECT }
            )

            expect(result?.period).toBe('0')
            expect(result?.currentValue).toBe(1)
        })
    })
})
