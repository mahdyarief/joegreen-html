/**
 * Test Setup - Initialize database and globals for tests
 */
import { beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { mockStorageProvider } from './mocks/MockStorageProvider'
import { mockEmailService } from './mocks/MockEmailService'
import { mockQueueManager, mockMultiQueueManager, resetMockQueueJobs } from './mocks/MockQueueManager'
import { mockRedisClient, mockRedisManagerFactory } from './mocks/MockRedisCache'
import {
    BC_TEST_MOCK_ERROR_CODE,
    BC_TEST_MOCK_ERROR_MESSAGE,
    MockBcIntegrationError,
    mockBcApiClient,
    resetMockBcApiClient,
} from './mocks/MockBcApiClient'

// Mock queue managers to avoid Redis dependency in tests
vi.mock('../src/queues/QueueManager', () => ({
    default: mockQueueManager,
}))

vi.mock('../src/queues/MultiQueueManager', () => ({
    default: mockMultiQueueManager,
}))

vi.mock('../src/queues', () => ({
    default: {},
}))

// Mock Redis manager for cache/tag invalidation paths in tests
vi.mock('../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)

// Force storage provider to use mock for all tests
vi.mock('../src/helpers/storage', () => ({
    getStorageProvider: () => mockStorageProvider,
    resetStorageProvider: () => mockStorageProvider.reset(),
}))

vi.mock('../src/helpers/storage/StorageFactory', () => ({
    getStorageProvider: () => mockStorageProvider,
    resetStorageProvider: () => mockStorageProvider.reset(),
}))

// Mock email service to avoid sending emails during tests
vi.mock('../src/helpers/email/EmailService', () => ({
    emailService: mockEmailService,
}))

// Mock BC HTTP boundary so integration tests stay offline and deterministic.
vi.mock('../src/helpers/bc/BcApiClient', () => ({
    BcApiClient: vi.fn(() => mockBcApiClient),
    createBcSalesApiClient: () => mockBcApiClient,
    createBcProductionApiClient: () => mockBcApiClient,
}))

vi.mock('../src/helpers/bc/BcIntegrationError', () => ({
    BcIntegrationError: MockBcIntegrationError,
    normalizeBcError: vi.fn(() => ({
        code: BC_TEST_MOCK_ERROR_CODE,
        message: BC_TEST_MOCK_ERROR_MESSAGE,
        isRetryable: true,
    })),
    toBcIntegrationError: vi.fn((error) =>
        error instanceof MockBcIntegrationError
            ? error
            : new MockBcIntegrationError()
    ),
}))
import { Sequelize } from 'sequelize'
import AllModel from '../src/models/AllModel'
import config from '../config/config'
import { ROLE_ID } from '../src/constants/AppConstants'
import { nowSg } from '../src/helpers/TimeHelper'
import { ensureBaseRbacSeed } from './fixtures/rbac'

// Use test environment config (separate database)
const dbConfig = config.test

let sequelize: Sequelize
const TEST_SEEDED_ROLE_IDS = [
    ROLE_ID.ADMIN,
    ROLE_ID.CUSTOMER_CREATOR,
    ROLE_ID.CUSTOMER_APPROVER,
]

beforeAll(async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-19'))

    // Initialize database connection
    sequelize = new Sequelize(
        dbConfig.database!,
        dbConfig.username!,
        dbConfig.password!,
        {
            host: dbConfig.host!,
            port: Number(dbConfig.port!),
            dialect: dbConfig.dialect as any,
            logging: false, // Disable logging in tests
        }
    )

    // Load all models and set to global
    const allModel = new AllModel()
    const models = allModel.load(sequelize)

        // Set global DB_PRIMARY like in app
        ; (global as any).DB_PRIMARY = {
            ...models,
            sequelize,
        }

    // Sync database (ensure tables exist)
    await sequelize.sync()

    // Seed RBAC baseline once for test runtime.
    await ensureBaseRbacSeed()
})

beforeEach(() => {
    // Reset all spies/mocks so each test starts from a clean observation state.
    vi.clearAllMocks()

    // Clear storage mock state between tests
    mockStorageProvider.reset()
    mockRedisClient._reset()
    resetMockQueueJobs()
    resetMockBcApiClient()
})

afterAll(async () => {
    vi.useRealTimers()

    // Close database connection
    if (sequelize) {
        await sequelize.close()
    }
})

// Helper to clean tables between tests
export async function cleanTables(...tableNames: string[]) {
    const { sequelize } = (global as any).DB_PRIMARY
    // Disable FK checks for cleanup
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0', { raw: true })
    for (const table of tableNames) {
        await sequelize.query(`TRUNCATE TABLE ${table}`, { raw: true })
    }
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1', { raw: true })
}

// Helper to clean roles except seeded ones
export async function cleanRolesExceptSeeded() {
    const { sequelize } = (global as any).DB_PRIMARY
    const placeholders = TEST_SEEDED_ROLE_IDS.map(() => '?').join(',')
    await sequelize.query(
        `DELETE FROM tb_role WHERE id NOT IN (${placeholders})`,
        { replacements: TEST_SEEDED_ROLE_IDS, raw: true }
    )
}


/**
 * Reseed sequence table with initial values
 * Call this after cleanup if sequences were truncated
 * Note: Uses period column ('0' for global, 'YYYY' for yearly)
 */
export async function reseedSequences() {
    const { sequelize } = (global as any).DB_PRIMARY
    const period = String(nowSg().getFullYear())

    await sequelize.query(
        `INSERT INTO tb_sequence (name, period, currentValue) VALUES 
        ('customer_registration', '0', 0),
        ('project_code', :period, 0)
        ON DUPLICATE KEY UPDATE currentValue = 0`,
        { replacements: { period }, raw: true }
    )
}

/**
 * Clean and reseed - combines cleanup with sequence restoration
 */
export async function cleanTablesAndReseed(...tableNames: string[]) {
    await cleanTables(...tableNames)

    // Reseed if tb_sequence was cleaned
    if (tableNames.includes('tb_sequence')) {
        await reseedSequences()
    }
}
