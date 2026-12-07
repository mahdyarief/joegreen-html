import dotenv from 'dotenv'
import path from 'path'

// Load test environment variables before any imports use config/env
dotenv.config({ path: path.resolve(process.cwd(), 'env', 'test.env'), quiet: true })

// Tests use an isolated application DB and mock BC; never inherit a production PO identity.
process.env.ORDER_PO_ENV_CODE = 'DID'
