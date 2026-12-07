/**
 * MockQueueManager - no-op queue manager for tests
 */
type MockQueueJob = {
    data?: unknown
}

const mockQueueJobsByStatus: Record<string, MockQueueJob[]> = {
    waiting: [],
    active: [],
    delayed: [],
}

export function setMockQueueJobsByStatus(jobsByStatus: Record<string, MockQueueJob[]>) {
    Object.keys(mockQueueJobsByStatus).forEach(status => {
        mockQueueJobsByStatus[status] = []
    })

    Object.entries(jobsByStatus).forEach(([status, jobs]) => {
        mockQueueJobsByStatus[status] = jobs
    })
}

export function resetMockQueueJobs() {
    setMockQueueJobsByStatus({})
}

export const mockQueueManager = {
    getQueue: () => ({
        add: async () => ({}),
        addBulk: async () => [],
        getJob: async () => null,
        getJobs: async (statuses: string[]) => {
            return statuses.flatMap(status => mockQueueJobsByStatus[status] || [])
        },
        isPaused: async () => false,
        getJobCounts: async () => ({
            active: 0,
            completed: 0,
            delayed: 0,
            failed: 0,
            paused: 0,
            prioritized: 0,
            waiting: 0,
        }),
        pause: async () => { },
        resume: async () => { },
        drain: async () => { },
        clean: async () => [],
        obliterate: async () => { },
    }),
    addJobToQueue: async () => { },
    addBulkJobs: async () => { },
    getQueueStatus: async () => ({
        isPaused: false,
        active: 0,
        completed: 0,
        delayed: 0,
        failed: 0,
        paused: 0,
        prioritized: 0,
        waiting: 0,
    }),
    controlQueue: async () => { },
    drainQueue: async () => { },
    cleanQueue: async () => { },
    obliterateQueue: async () => { },
    enqueueAfterCommit: () => { },
    enqueueSilentlyAfterCommit: () => { },
}

export const mockMultiQueueManager = {
    addJobs: async () => { },
}
