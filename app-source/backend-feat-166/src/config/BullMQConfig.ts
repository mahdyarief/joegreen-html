import { DefaultJobOptions } from "bullmq";

const {
    QUEUE_RETRY_DELAY,
    QUEUE_MAX_RETRY,
    QUEUE_BACKOFF,
    QUEUE_FAIL_TTL_SECONDS,
    QUEUE_DEFAULT_DELAY,
} = process.env;

const defaultConfig: DefaultJobOptions = {
    // Jumlah maksimum percobaan ulang (retry) jika job mengalami kegagalan.
    // Nilai default adalah 3 jika environment variable QUEUE_MAX_RETRY tidak tersedia.
    attempts: Number(QUEUE_MAX_RETRY || 3),

    // Menghapus job dari Redis secara otomatis setelah job berhasil diproses (completed).
    removeOnComplete: true,

    // Menghapus job yang gagal setelah waktu tertentu (dalam detik).
    // Dalam contoh ini, defaultnya adalah 604800 detik (7 hari),
    // yang berarti job gagal akan disimpan selama 7 hari sebelum dihapus dari Redis.
    removeOnFail: {
        age: Number(QUEUE_FAIL_TTL_SECONDS || 604800),
    },

    // Delay default (ms).
    // Default 500 → buffer kecil untuk cegah race condition (replica/cache).
    // Set 0 jika yakin aman dengan afterCommit.
    delay: Number(QUEUE_DEFAULT_DELAY || 500),

    // Konfigurasi retry dengan strategi backoff.
    backoff: {
        // Jenis strategi backoff yang digunakan.
        // Nilai 'exponential' berarti waktu tunggu antar percobaan ulang akan meningkat secara eksponensial.
        // Misalnya, jika delay = 5000 (ms), maka retry ke-1 = 5 detik, ke-2 = 10 detik, ke-3 = 20 detik, dst.
        // Alternatifnya, dapat menggunakan 'fixed', yang menggunakan delay tetap di setiap retry.
        type: QUEUE_BACKOFF || "exponential",

        // Waktu tunggu dasar (dalam milidetik) sebelum percobaan ulang dilakukan.
        // Nilai default adalah 5000 milidetik (5 detik).
        // Untuk backoff jenis 'exponential', nilai ini akan digunakan sebagai basis perkalian eksponensial.
        delay: Number(QUEUE_RETRY_DELAY || 5000),
    },
};

// Heavier job config (QR batch export)
const qrBatchExportConfig: DefaultJobOptions = {
    ...defaultConfig,
    attempts: 3,
    backoff: {
        type: "exponential",
        delay: 10000,
    },
};

// Lightweight cleanup job config
const cleanupConfig: DefaultJobOptions = {
    ...defaultConfig,
    attempts: 2,
    backoff: {
        type: "fixed",
        delay: 30000, // 30 seconds between retries
    },
};

const bcPullSyncConfig: DefaultJobOptions = {
    ...defaultConfig,
    attempts: 2,
    backoff: {
        type: "exponential",
        delay: 30000,
    },
};

const bcCustomerImportConfig: DefaultJobOptions = {
    ...bcPullSyncConfig,
    removeOnComplete: {
        age: 300,
        count: 1000,
    },
};

const bcItemImportConfig: DefaultJobOptions = {
    ...bcCustomerImportConfig,
};

const bcProjectImportConfig: DefaultJobOptions = {
    ...bcCustomerImportConfig,
};

const bcPushOutboxConfig: DefaultJobOptions = {
    ...defaultConfig,
    attempts: 1,
    backoff: {
        type: "exponential",
        delay: 10000,
    },
};

export const QUEUE_NAMES = {
    // QR batch export
    QR_BATCH_EXPORT_PDF: "QR_BATCH_EXPORT_PDF",
    // Sample scheduled job
    SAMPLE_SCHEDULED_JOB: "SAMPLE_SCHEDULED_JOB",
    // Upload cleanup (orphan removal)
    UPLOAD_CLEANUP: "UPLOAD_CLEANUP",
    // Business Central / Navision integration
    BC_MASTER_PULL_SYNC: "BC_MASTER_PULL_SYNC",
    BC_CUSTOMER_IMPORT: "BC_CUSTOMER_IMPORT",
    BC_ITEM_IMPORT: "BC_ITEM_IMPORT",
    BC_PROJECT_IMPORT: "BC_PROJECT_IMPORT",
    BC_BSO_PULL_SYNC: "BC_BSO_PULL_SYNC",
    BC_PROD_ORDER_PULL_SYNC: "BC_PROD_ORDER_PULL_SYNC",
    BC_RESOURCE_PULL_SYNC: "BC_RESOURCE_PULL_SYNC",
    BC_PUSH_OUTBOX: "BC_PUSH_OUTBOX",
} as const;

export type TypeQueueName = keyof typeof QUEUE_NAMES;

/**
 * bullMQSettings — tiap queue bisa override defaultConfig
 */
const bullMQSettings: Record<TypeQueueName, DefaultJobOptions> = {
    // QR batch export
    [QUEUE_NAMES.QR_BATCH_EXPORT_PDF]: qrBatchExportConfig,
    // Sample scheduled job
    [QUEUE_NAMES.SAMPLE_SCHEDULED_JOB]: defaultConfig,
    // Upload cleanup
    [QUEUE_NAMES.UPLOAD_CLEANUP]: cleanupConfig,
    // Business Central / Navision integration
    [QUEUE_NAMES.BC_MASTER_PULL_SYNC]: bcPullSyncConfig,
    [QUEUE_NAMES.BC_CUSTOMER_IMPORT]: bcCustomerImportConfig,
    [QUEUE_NAMES.BC_ITEM_IMPORT]: bcItemImportConfig,
    [QUEUE_NAMES.BC_PROJECT_IMPORT]: bcProjectImportConfig,
    [QUEUE_NAMES.BC_BSO_PULL_SYNC]: bcPullSyncConfig,
    [QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC]: bcPullSyncConfig,
    [QUEUE_NAMES.BC_RESOURCE_PULL_SYNC]: bcPullSyncConfig,
    [QUEUE_NAMES.BC_PUSH_OUTBOX]: bcPushOutboxConfig,
};

export default bullMQSettings;
