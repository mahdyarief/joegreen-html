// Pure OpenAPI definitions shared by generation and contract tests; importing must not run a generator.
const progressProperties = {
  bundles: {
    type: 'integer', nullable: false, minimum: 0, maximum: Number.MAX_SAFE_INTEGER,
    description: 'Unique valid bundles with a qualifying normal, non-undone BATCH movement in this direction. Repeated movements count once.', example: 3,
  },
  status: {
    type: 'string', nullable: false, enum: ['NOT_STARTED', 'PARTIAL', 'FULL', 'NOT_APPLICABLE'],
    description: 'Backend-derived milestone status. Empty batch is NOT_STARTED; a nonempty batch with no valid bundles is NOT_APPLICABLE. Independent from BC status and physical stock.', example: 'PARTIAL',
  },
  statusLabel: {
    type: 'string', nullable: false, enum: ['Not Started', 'Partial', 'Full', 'N/A'],
    description: 'Backend display label for status, in the same enum order. Do not derive a separate FE status.', example: 'Partial',
  },
}

const itemExample = {
  id: '0198f2c1-9300-7000-8000-000000000004', itemCode: 'PC10064076003000W30',
  ProductMasterId: '0198f2c1-9300-7000-8000-000000000005', lengthMm: 3000,
  ProductMaster: {
    id: '0198f2c1-9300-7000-8000-000000000005', category: 'PANEL',
    name: 'Joe Green Wall Panel', displaySpecification: '100 x 64 x 7 x 600 mm (W30)',
  },
}

const batchExample = {
  id: '0198f2c1-9300-7000-8000-000000000003', batchCode: 'BATCH-26100001',
  Item: itemExample, createdAt: '2026-10-01T01:00:00.000Z',
  totalBundles: 5, totalPieces: 25, validBundles: 4, validPieces: 20,
  invalidBundles: 1, invalidPieces: 5,
  stockIn: { bundles: 3, pieces: 15, status: 'PARTIAL', statusLabel: 'Partial' },
  lastStockInAt: '2026-10-02T07:00:00.000Z',
}

module.exports = {
  QrBatchProgress: {
    type: 'object', nullable: false, required: ['bundles', 'status', 'statusLabel'],
    description: 'One unique-bundle direction milestone; divide bundles by the parent validBundles for a counter. IN survives later OUT and OUT survives re-IN unless its qualifying scan is undone. No adjustment or compensation movements.',
    example: { bundles: 3, status: 'PARTIAL', statusLabel: 'Partial' },
    properties: progressProperties,
  },
  StockReportStockInProgress: {
    type: 'object', nullable: false, required: ['bundles', 'pieces', 'status', 'statusLabel'],
    description: 'Cumulative qualifying Stock In through the selected end-date cutoff, including earlier scans. Denominators are parent validBundles/validPieces at that cutoff.',
    example: batchExample.stockIn,
    properties: {
      ...progressProperties,
      pieces: {
        type: 'integer', nullable: false, minimum: 0, maximum: Number.MAX_SAFE_INTEGER,
        description: 'PCS in the qualifying unique valid bundles; never sum repeated scan quantities for one bundle.', example: 15,
      },
    },
  },
  StockReportItem: {
    type: 'object', nullable: false, required: ['id', 'itemCode', 'ProductMasterId', 'lengthMm', 'ProductMaster'],
    description: 'Existing QR Batch item/product summary shape. Display metadata is current persisted data, not historical name snapshots.',
    example: itemExample,
    properties: {
      id: { type: 'string', format: 'uuid', nullable: false, description: 'Item UUID', example: itemExample.id },
      itemCode: { type: 'string', nullable: false, maxLength: 40, description: 'Concrete stock item code', example: itemExample.itemCode },
      ProductMasterId: { type: 'string', format: 'uuid', nullable: false, description: 'Product Master UUID', example: itemExample.ProductMasterId },
      lengthMm: { type: 'integer', nullable: true, description: 'Panel length in millimetres; null for items without a panel length', example: 3000 },
      ProductMaster: {
        type: 'object', nullable: false, required: ['id', 'category', 'name', 'displaySpecification'],
        description: 'Current persisted product identity and display specification, including retained historical references',
        example: itemExample.ProductMaster,
        properties: {
          id: { type: 'string', format: 'uuid', nullable: false, description: 'Product Master UUID', example: itemExample.ProductMasterId },
          category: { type: 'string', nullable: false, enum: ['PANEL', 'ACCESSORY'], description: 'Product category', example: 'PANEL' },
          name: { type: 'string', nullable: false, description: 'Current persisted product name', example: itemExample.ProductMaster.name },
          displaySpecification: { type: 'string', nullable: true, description: 'Current display specification, or null when unavailable', example: itemExample.ProductMaster.displaySpecification },
        },
      },
    },
  },
  StockReportSummary: {
    type: 'object', nullable: false,
    required: ['plannedBundles', 'scannedInBundles', 'notScannedBundles', 'percentageScanned'],
    description: 'Selected-period activity comparison across all pages, not same-batch completion or physical backlog. Eligibility/undo are evaluated at the end-date cutoff.',
    example: { plannedBundles: 4, scannedInBundles: 6, notScannedBundles: 0, percentageScanned: 150 },
    properties: {
      plannedBundles: {
        type: 'integer', nullable: false, minimum: 0, maximum: Number.MAX_SAFE_INTEGER,
        description: 'Cutoff-eligible bundles whose batch was created inside the selected period, including adjustment result batches. No opening backlog.', example: 4,
      },
      scannedInBundles: {
        type: 'integer', nullable: false, minimum: 0, maximum: Number.MAX_SAFE_INTEGER,
        description: 'Distinct cutoff-eligible bundle IDs with qualifying normal IN inside the selected period, including older batches. Excludes scans undone by cutoff, compensation and adjustment movements.', example: 6,
      },
      notScannedBundles: {
        type: 'integer', nullable: false, minimum: 0, maximum: Number.MAX_SAFE_INTEGER,
        description: 'max(plannedBundles - scannedInBundles, 0); period shortfall, not the physical unscanned remainder of newly created batches.', example: 0,
      },
      percentageScanned: {
        type: 'number', nullable: true, minimum: 0,
        description: 'scannedInBundles / plannedBundles * 100, rounded to 2 decimal places with no 100% cap. Null whenever plannedBundles is zero, even with scans; FE displays a dash.', example: 150,
      },
    },
  },
  StockReportBatch: {
    type: 'object', nullable: false,
    required: ['id', 'batchCode', 'Item', 'createdAt', 'totalBundles', 'totalPieces', 'validBundles', 'validPieces', 'invalidBundles', 'invalidPieces', 'stockIn', 'lastStockInAt'],
    description: 'One batch created or with qualifying IN in the period. Progress is cumulative at cutoff; original totals are never reduced by adjustment.',
    example: batchExample,
    properties: {
      id: { type: 'string', format: 'uuid', nullable: false, description: 'QR Batch UUID', example: batchExample.id },
      batchCode: { type: 'string', nullable: false, maxLength: 30, description: 'QR batch code', example: batchExample.batchCode },
      Item: { $ref: '#/components/schemas/StockReportItem' },
      createdAt: { type: 'string', format: 'date-time', nullable: false, description: 'Batch creation timestamp in UTC ISO', example: batchExample.createdAt },
      totalBundles: { type: 'integer', nullable: false, minimum: 0, description: 'Stored original bundle total, unchanged by invalidation', example: 5 },
      totalPieces: { type: 'integer', nullable: false, minimum: 0, description: 'Stored original PCS total, unchanged by invalidation', example: 25 },
      validBundles: { type: 'integer', nullable: false, minimum: 0, description: 'Actual bundles eligible at cutoff; denominator for the Stock In bundle counter', example: 4 },
      validPieces: { type: 'integer', nullable: false, minimum: 0, description: 'PCS of bundles eligible at cutoff; denominator for the Stock In PCS counter', example: 20 },
      invalidBundles: { type: 'integer', nullable: false, minimum: 0, description: 'Actual bundles invalidated by cutoff; future invalidations do not count', example: 1 },
      invalidPieces: { type: 'integer', nullable: false, minimum: 0, description: 'PCS of bundles invalidated by cutoff', example: 5 },
      stockIn: { $ref: '#/components/schemas/StockReportStockInProgress' },
      lastStockInAt: {
        type: 'string', format: 'date-time', nullable: true,
        description: 'Latest eligible normal IN timestamp WITHIN the selected period, in UTC ISO. Null when none qualifies, even if earlier scans contribute to cumulative progress.',
        example: batchExample.lastStockInAt,
      },
    },
  },
  StockReportBatchList: {
    type: 'object', nullable: false, required: ['count', 'records', 'page', 'pageSize', 'pageNum'],
    description: 'Server-paged unique batches ordered createdAt DESC, id DESC; page/count are live reads, not an atomic frozen snapshot.',
    example: { count: 1, records: [batchExample], page: 1, pageSize: 10, pageNum: 1 },
    properties: {
      count: { type: 'integer', nullable: false, minimum: 0, maximum: Number.MAX_SAFE_INTEGER, description: 'Matching unique batches across all pages', example: 1 },
      records: { type: 'array', nullable: false, description: 'One row per selected batch, not daily duplicates', example: [batchExample], items: { $ref: '#/components/schemas/StockReportBatch' } },
      page: { type: 'integer', nullable: false, minimum: 1, description: 'Requested one-based page, preserved for beyond-last requests', example: 1 },
      pageSize: { type: 'integer', nullable: false, minimum: 1, maximum: 100, description: 'Requested or default page size', example: 10 },
      pageNum: { type: 'integer', nullable: false, minimum: 0, description: 'Ceiling of count/pageSize; zero for no matches', example: 1 },
    },
  },
}
