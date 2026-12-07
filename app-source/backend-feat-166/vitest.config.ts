import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
    test: {
        globals: true,
        testTimeout: 30000,
        hookTimeout: 30000,
        projects: [
            {
                test: {
                    name: 'unit',
                    environment: 'node',
                    include: ['tests/unit/**/*.test.ts'],
                    // Each file owns its dependency mocks; shared module caches can bypass them.
                    isolate: true,
                    fileParallelism: false,
                    setupFiles: ['./tests/setupEnv.ts'],
                },
            },
            {
                test: {
                    name: 'integration',
                    environment: 'node',
                    testTimeout: 30000,
                    hookTimeout: 30000,
                    include: ['tests/integration/**/*.test.ts'],
                    setupFiles: ['./tests/setupEnv.ts', './tests/setup.ts'],
                    fileParallelism: false,
                },
            },
        ],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
            include: ['src/**/*.ts'],
            exclude: ['src/types/**', 'src/**/*.d.ts'],
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
})


