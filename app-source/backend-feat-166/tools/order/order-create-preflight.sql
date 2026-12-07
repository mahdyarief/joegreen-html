-- Order create/split preflight for the existing schema in ddl.txt.
-- Select the target application database in your SQL client before running.
-- Read-only: this file does not change orders, PO references, or counters.
-- Run sections 1-3 and 7 first. Sections 4-6 are optional samples (at most 50 rows).
-- Approved limits: PO base 25, final PO 35 characters, 20 trucks, 50 item rows.

-- 1. Confirm the selected database.
SELECT DATABASE() AS databaseName;

-- 2. Order header summary. Raw and trimmed lengths are reported separately.
SELECT
    COUNT(*) AS totalOrders,
    COALESCE(SUM(CASE
        WHEN customerPoNumber IS NOT NULL AND TRIM(customerPoNumber) <> ''
        THEN 1 ELSE 0
    END), 0) AS ordersWithPo,
    COALESCE(MAX(CHAR_LENGTH(customerPoNumber)), 0) AS maxPoLength,
    COALESCE(MAX(CHAR_LENGTH(TRIM(customerPoNumber))), 0) AS maxTrimmedPoLength,
    COALESCE(SUM(CASE
        WHEN CHAR_LENGTH(customerPoNumber) > 25 THEN 1 ELSE 0
    END), 0) AS ordersWithPoOver25,
    COALESCE(SUM(CASE
        WHEN CHAR_LENGTH(TRIM(customerPoNumber)) > 25 THEN 1 ELSE 0
    END), 0) AS ordersWithTrimmedPoOver25,
    COALESCE(SUM(CASE
        WHEN CHAR_LENGTH(customerPoNumber) > 35 THEN 1 ELSE 0
    END), 0) AS ordersWithPoOver35,
    COALESCE(SUM(CASE
        WHEN CHAR_LENGTH(TRIM(customerPoNumber)) > 35 THEN 1 ELSE 0
    END), 0) AS ordersWithTrimmedPoOver35,
    COALESCE(SUM(CASE
        WHEN fulfillmentMethod = 'DELIVERY' AND truckCount > 20
        THEN 1 ELSE 0
    END), 0) AS deliveryOrdersWithTrucksOver20,
    MAX(id) AS maxOrderId,
    COALESCE(SUM(CASE
        WHEN id > 2176782335 THEN 1 ELSE 0
    END), 0) AS orderIdsBeyondSixCharacterBase36
FROM tb_order;

-- 3. Item row summary, counting PANEL and ACCESSORY together per order.
-- The existing OrderId-leading index supports the grouped item count.
SELECT
    COUNT(*) AS ordersWithItems,
    COALESCE(MAX(itemCount), 0) AS maxItemRowsPerOrder,
    COALESCE(SUM(CASE WHEN itemCount > 50 THEN 1 ELSE 0 END), 0)
        AS ordersWithItemsOver50
FROM (
    SELECT OrderId, COUNT(*) AS itemCount
    FROM tb_order_item
    GROUP BY OrderId
) AS itemCounts;

-- 4. Optional: inspect PO references whose raw length exceeds the new input limit.
-- No values are truncated or interpreted as already having a generated suffix.
SELECT
    id AS orderId,
    orderCode,
    status,
    fulfillmentMethod,
    customerPoNumber,
    CHAR_LENGTH(customerPoNumber) AS poLength,
    CHAR_LENGTH(TRIM(customerPoNumber)) AS trimmedPoLength
FROM tb_order
WHERE CHAR_LENGTH(customerPoNumber) > 25
ORDER BY id DESC
LIMIT 50;

-- 5. Optional: inspect delivery orders above the new truck limit.
SELECT
    id AS orderId,
    orderCode,
    status,
    truckCount
FROM tb_order
WHERE fulfillmentMethod = 'DELIVERY'
  AND truckCount > 20
ORDER BY id DESC
LIMIT 50;

-- 6. Optional: inspect orders above the new item row limit.
SELECT
    o.id AS orderId,
    o.orderCode,
    o.status,
    itemCounts.itemCount
FROM (
    SELECT OrderId, COUNT(*) AS itemCount
    FROM tb_order_item
    GROUP BY OrderId
    HAVING COUNT(*) > 50
) AS itemCounts
INNER JOIN tb_order AS o ON o.id = itemCounts.OrderId
ORDER BY o.id DESC
LIMIT 50;

-- 7. Check the next auto-increment ID as deleted rows may leave MAX(id) below it.
-- Metadata is advisory; concurrent allocations can change the next ID.
SELECT
    TABLE_SCHEMA AS databaseName,
    AUTO_INCREMENT AS nextOrderId,
    CASE WHEN AUTO_INCREMENT > 2176782335 THEN 1 ELSE 0 END
        AS nextOrderIdBeyondSixCharacterBase36
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'tb_order';
