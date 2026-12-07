# Order Preflight

Open [`order-create-preflight.sql`](order-create-preflight.sql) in your MySQL or
MariaDB client and select the target application database. Run sections 1-3 for
the summaries, and section 7 for the next auto-increment ID. Run the optional
sample sections only when the corresponding summary reports affected orders.

The script checks the existing schema without requiring feature migrations:

- Customer PO references longer than 25 characters, before and after trimming.
- Final PO references longer than 35 characters; these block column narrowing.
- Delivery orders with more than 20 trucks.
- Orders with more than 50 item rows, combining panels and accessories.
- Order IDs outside the capacity of a six-character base36 representation.
- The next auto-increment ID, including gaps left by deleted orders.

Every statement is read-only. No PO is shortened and no sequence is reset.
Optional samples are limited to 50 rows. Exact summaries scan the relevant
orders and grouped item rows; run this as a one-off audit, not in a request path.

Share the selected environment name and summary results first. These results
describe one application database and do not prove uniqueness across databases
or against existing Business Central records.

## Interpreting Results

Legacy references above 25 are not automatically invalid: 25 is the new editable
base limit, while saved final references allow 35. Legacy PO remains readonly with
no automatic adoption. Final references above 35 block column narrowing; orders
above 20 trucks/50 rows can fail edit validation. Review affected data explicitly,
without truncating PO values or inventing limit exemptions.

Check the correct `ORDER_PO_ENV_CODE` for each deployment and next-ID capacity.
See [Order Flow](../../docs/order/order_flow_specification.md) for feature/config rules.

## Migration Safety

`20261008000001` adds nullable base/suffix and narrows final PO to 35. It aborts
on overlength references, with no backfill/truncation. Pause order writes between
preflight and ALTER; MySQL/MariaDB DDL rollback is not assumed. Back up before down
migration: it widens final PO to 50 but drops the new columns and their values.

## Suffix Unique Index

`20261008000002-add-unique-customer-po-suffix-to-tb_order.js` is a separate migration;
the original column migration is unchanged. It checks duplicate non-null suffixes
before adding `idx_order_customer_po_suffix_unique`. Null legacy values are allowed.
No data is repaired automatically.

Once the suffix column exists, this optional read-only audit reports up to 50 groups:

```sql
SELECT customerPoSuffix, COUNT(*) AS orderCount
FROM tb_order
WHERE customerPoSuffix IS NOT NULL
GROUP BY customerPoSuffix
HAVING COUNT(*) > 1
LIMIT 50;
```

Pause order writes for the duplicate check and index creation. Review duplicates
before retrying; dropping the index on rollback retains all PO columns/data.
