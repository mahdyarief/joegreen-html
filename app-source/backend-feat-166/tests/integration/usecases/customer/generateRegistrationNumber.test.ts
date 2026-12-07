/**
 * GenerateRegistrationNumber Integration Tests
 * Tests for customer registration number sequence generation including concurrent access
 * Note: Registration number uses GLOBAL sequence (never resets, period = '0')
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { generateRegistrationNumberUseCase } from '../../../../src/usecases/customer'
import { cleanTablesAndReseed } from '../../../setup'

describe('GenerateRegistrationNumber', () => {
    const getSequelize = () => (global as any).DB_PRIMARY.sequelize
    const generateInTransaction = () => {
        const sequelize = getSequelize()
        return sequelize.transaction((t: any) => generateRegistrationNumberUseCase.execute(t))
    }
    const generateConcurrent = async (count: number) => {
        const promises = Array(count).fill(null).map(() => generateInTransaction())
        return Promise.all(promises)
    }

    beforeEach(async () => {
        // Reset sequence to 0 before each test
        await cleanTablesAndReseed('tb_sequence')
    })

    // ============================================
    // FORMAT & BASIC GENERATION
    // ============================================
    describe('Format', () => {
        it('should generate registration number in correct format CUST-NNNN', async () => {
            const regNumber = await generateInTransaction()

            // Format: CUST-0001
            expect(regNumber).toMatch(/^CUST-\d{4}$/)
        })

        it('should pad sequence numbers to 4 digits', async () => {
            const regNumber = await generateInTransaction()

            // Should be padded: CUST-0001, not CUST-1
            expect(regNumber).toMatch(/^\w+-\d{4}$/)
            expect(regNumber.endsWith('-0001')).toBe(true)
        })

        it('should start from 0001', async () => {
            const regNumber = await generateInTransaction()

            expect(regNumber).toBe('CUST-0001')
        })
    })

    // ============================================
    // SEQUENTIAL GENERATION
    // ============================================
    describe('Sequential', () => {
        it('should generate sequential registration numbers', async () => {
            const regNum1 = await generateInTransaction()
            const regNum2 = await generateInTransaction()
            const regNum3 = await generateInTransaction()

            // Extract sequence numbers (last 4 digits)
            const num1 = parseInt(regNum1.split('-')[1])
            const num2 = parseInt(regNum2.split('-')[1])
            const num3 = parseInt(regNum3.split('-')[1])

            expect(num2).toBe(num1 + 1)
            expect(num3).toBe(num2 + 1)
        })

        it('should not skip numbers in sequence', async () => {
            const regNumbers: string[] = []
            for (let i = 0; i < 5; i++) {
                regNumbers.push(await generateInTransaction())
            }

            // Extract all sequence numbers and verify they are consecutive
            const numbers = regNumbers.map(r => parseInt(r.split('-')[1]))
            for (let i = 1; i < numbers.length; i++) {
                expect(numbers[i]).toBe(numbers[i - 1] + 1)
            }
        })

        it('should handle large sequence numbers correctly', async () => {
            const sequelize = getSequelize()

            // Manually set sequence to a high value
            await sequelize.query(
                `INSERT INTO tb_sequence (name, period, currentValue) 
                 VALUES ('customer_registration', '0', 9998)
                 ON DUPLICATE KEY UPDATE currentValue = 9998`,
                { raw: true }
            )

            const regNum1 = await generateInTransaction()
            const regNum2 = await generateInTransaction()

            expect(regNum1).toBe('CUST-9999')
            expect(regNum2).toBe('CUST-10000') // Should handle 5 digits
        })
    })

    // ============================================
    // CONCURRENT ACCESS (RACE CONDITION)
    // ============================================
    describe('Concurrent', () => {
        it('should generate unique registration numbers under concurrent calls', async () => {
            const regNumbers = await generateConcurrent(10)

            // All registration numbers should be unique
            const uniqueRegNumbers = new Set(regNumbers)
            expect(uniqueRegNumbers.size).toBe(10)

            // All should have valid format
            regNumbers.forEach(regNum => {
                expect(regNum).toMatch(/^CUST-\d{4,}$/)
            })
        })

        it('should not have duplicates under heavy concurrent load', async () => {
            const regNumbers = await generateConcurrent(20)

            // All registration numbers should be unique (no duplicates)
            const uniqueRegNumbers = new Set(regNumbers)
            expect(uniqueRegNumbers.size).toBe(regNumbers.length)
        })

        it('should maintain sequence integrity under concurrent load', async () => {
            const regNumbers = await generateConcurrent(15)

            // Extract numbers and sort
            const numbers = regNumbers.map(r => parseInt(r.split('-')[1])).sort((a, b) => a - b)

            // Should be consecutive from 1 to 15
            for (let i = 0; i < numbers.length; i++) {
                expect(numbers[i]).toBe(i + 1)
            }
        })

        it('should handle 100 concurrent requests without duplicates (stress test)', async () => {
            const CONCURRENT_COUNT = 100

            const regNumbers = await generateConcurrent(CONCURRENT_COUNT)

            // All registration numbers should be unique (no duplicates)
            const uniqueRegNumbers = new Set(regNumbers)
            expect(uniqueRegNumbers.size).toBe(CONCURRENT_COUNT)

            // Extract numbers and sort to verify sequence integrity
            const numbers = regNumbers.map(r => parseInt(r.split('-')[1])).sort((a, b) => a - b)

            // Should be consecutive from 1 to 100
            for (let i = 0; i < numbers.length; i++) {
                expect(numbers[i]).toBe(i + 1)
            }

            // Verify all have valid format
            regNumbers.forEach(regNum => {
                expect(regNum).toMatch(/^CUST-\d{4,}$/)
            })
        }, 30000) // 30 second timeout for stress test
    })

    // ============================================
    // GLOBAL SEQUENCE (NO RESET)
    // ============================================
    describe('Global Sequence', () => {
        it('should use global period (0) for all registration numbers', async () => {
            const sequelize = getSequelize()

            // Generate a registration number
            await generateInTransaction()

            // Verify sequence uses period '0'
            const [result] = await sequelize.query(
                `SELECT period, currentValue FROM tb_sequence WHERE name = 'customer_registration'`,
                { type: (sequelize as any).QueryTypes.SELECT }
            )

            expect(result?.period).toBe('0')
            expect(result?.currentValue).toBe(1)
        })

        it('should never reset sequence (global counter)', async () => {
            const sequelize = getSequelize()

            // Generate 5 registration numbers
            for (let i = 0; i < 5; i++) {
                await generateInTransaction()
            }

            // Verify sequence is at 5
            const [result] = await sequelize.query(
                `SELECT currentValue FROM tb_sequence WHERE name = 'customer_registration' AND period = '0'`,
                { type: (sequelize as any).QueryTypes.SELECT }
            )

            expect(result?.currentValue).toBe(5)

            // Generate 3 more
            for (let i = 0; i < 3; i++) {
                await generateInTransaction()
            }

            // Verify sequence continues to 8 (not reset)
            const [result2] = await sequelize.query(
                `SELECT currentValue FROM tb_sequence WHERE name = 'customer_registration' AND period = '0'`,
                { type: (sequelize as any).QueryTypes.SELECT }
            )

            expect(result2?.currentValue).toBe(8)
        })
    })
})
