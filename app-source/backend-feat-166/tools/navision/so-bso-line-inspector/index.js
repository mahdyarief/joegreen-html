const fs = require('node:fs')
const path = require('node:path')
const readline = require('node:readline/promises')
const { stdin: input, stdout: output } = require('node:process')

const HTTP_ENV_PATH = path.resolve(__dirname, '../../../docs/navision/http/.env')
const BSO_LINES_FIELD = 'actJGPBSOLines'

function parseEnvFile(filePath) {
  const env = {}
  const content = fs.readFileSync(filePath, 'utf8')

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const separatorIndex = trimmed.indexOf('=')
    if (separatorIndex === -1) continue

    const key = trimmed.slice(0, separatorIndex).trim()
    const value = trimmed.slice(separatorIndex + 1).trim()
    env[key] = value
  }

  return env
}

function requireEnv(env, key) {
  const value = env[key] || process.env[key]
  if (!value) {
    throw new Error(`${key} is required. Fill docs/navision/http/.env first.`)
  }

  return value
}

function parsePositiveNumber(value, label, required = true) {
  const trimmed = String(value || '').trim()
  if (!trimmed && !required) return null

  const numeric = Number(trimmed)
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new Error(`${label} must be a positive number`)
  }

  return numeric
}

function parseRequiredString(value, label) {
  const trimmed = String(value || '').trim()
  if (!trimmed) {
    throw new Error(`${label} is required`)
  }

  return trimmed
}

function round(value, precision = 6) {
  return Number(value.toFixed(precision))
}

function getFirstPresent(row, keys) {
  for (const key of keys) {
    const value = row[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value
    }
  }

  return null
}

function getNumberField(row, keys) {
  const value = getFirstPresent(row, keys)
  if (value === null) return null

  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function getStringField(row, keys) {
  const value = getFirstPresent(row, keys)
  return value === null ? null : String(value).trim()
}

function getLineNo(row) {
  return getNumberField(row, [
    'lineNo',
    'lineNumber',
    'blanketOrderLineNo',
    'blanketSalesOrderLineNo',
    'documentLineNo',
  ])
}

function getLineCollection(bso) {
  const lines = bso[BSO_LINES_FIELD]
  if (Array.isArray(lines)) return lines
  if (lines && Array.isArray(lines.value)) return lines.value
  return []
}

function deriveProductMasterCode(itemCode) {
  if (!itemCode || !/^PC[A-Z0-9]{17,}$/i.test(itemCode)) return null

  return `PX${itemCode.slice(2, 12)}XXXX${itemCode.slice(16)}`
}

function classifyLine(line) {
  const itemCode = getStringField(line, ['itemNo', 'itemCode', 'no', 'itemNumber'])
  const uomCode = getStringField(line, ['uom', 'uomCode', 'unitOfMeasure', 'baseUOM'])
  const uom2ndCode = getStringField(line, ['uom2nd', 'uom2ndCode', 'unitOfMeasure2nd'])
  const widthMm = getNumberField(line, ['width', 'widthMm'])
  const lengthMm = getNumberField(line, ['length', 'lengthMm'])
  const looksLikePanel = Boolean(
    uom2ndCode ||
      (uomCode && uomCode.toUpperCase() === 'M2') ||
      (itemCode && /^P[A-Z]/i.test(itemCode) && widthMm && lengthMm),
  )

  return looksLikePanel ? 'PANEL' : 'ACCESSORY'
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options)
  const text = await response.text()

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text}`)
  }

  if (!text.trim()) return null

  try {
    return JSON.parse(text)
  } catch (_error) {
    return text.trim()
  }
}

async function getAccessToken(config) {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: config.scope,
  })

  const response = await requestJson(
    `https://login.microsoftonline.com/${config.tenantId}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
  )

  if (!response?.access_token) {
    throw new Error('OAuth response did not include access_token')
  }

  return response.access_token
}

function buildConfig() {
  if (!fs.existsSync(HTTP_ENV_PATH)) {
    throw new Error(`Env file not found: ${HTTP_ENV_PATH}`)
  }

  const env = parseEnvFile(HTTP_ENV_PATH)
  const tenantId = requireEnv(env, 'BC_TENANT_ID')
  const environment = requireEnv(env, 'BC_ENVIRONMENT')
  const companyId = requireEnv(env, 'BC_SALES_COMPANY_ID')

  return {
    tenantId,
    environment,
    companyId,
    clientId: requireEnv(env, 'BC_CLIENT_ID'),
    clientSecret: requireEnv(env, 'BC_CLIENT_SECRET'),
    scope: requireEnv(env, 'BC_SCOPE'),
    bcBaseUrl: `https://api.businesscentral.dynamics.com/v2.0/${tenantId}/${environment}`,
    bcApiBaseUrl: `https://api.businesscentral.dynamics.com/v2.0/${tenantId}/${environment}/api/appCentric/actJGP/v2.0/companies(${companyId})`,
  }
}

async function loadBso(config, token, bsoNo) {
  const filter = encodeURIComponent(`no eq '${bsoNo.replace(/'/g, "''")}'`)
  const url = `${config.bcApiBaseUrl}/actJGPBSOs?$filter=${filter}&$expand=${BSO_LINES_FIELD}`
  const response = await requestJson(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  })

  const bso = response?.value?.[0]
  if (!bso) {
    throw new Error(`BSO not found: ${bsoNo}`)
  }

  return bso
}

async function loadAvailability(config, token, bsoNo, lineNo) {
  const url = `${config.bcBaseUrl}/ODataV4/JGPIntegrationMgt_fnGetBSOLineLineAvailability?company=${config.companyId}`
  const response = await requestJson(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      blanketOrderNo: bsoNo,
      blanketOrderLineNo: lineNo,
    }),
  })

  const rawValue = typeof response === 'object' && response !== null ? response.value : response
  const numeric = Number(rawValue)
  if (!Number.isFinite(numeric)) {
    throw new Error(`Availability response is not numeric: ${JSON.stringify(response)}`)
  }

  return numeric
}

function formatLineInfo({ bsoNo, lineNo, requestedQty, line, type }) {
  const itemCode = getStringField(line, ['itemNo', 'itemCode', 'no', 'itemNumber'])
  const productMaster =
    getStringField(line, ['productMasterCode', 'productCode', 'masterItemNo']) ||
    deriveProductMasterCode(itemCode)
  const description = getStringField(line, ['description', 'itemDescription', 'description2'])
  const widthMm = getNumberField(line, ['width', 'widthMm'])
  const lengthMm = getNumberField(line, ['length', 'lengthMm'])
  const uomCode = getStringField(line, ['uom', 'uomCode', 'unitOfMeasure', 'baseUOM'])
  const uom2ndCode = getStringField(line, ['uom2nd', 'uom2ndCode', 'unitOfMeasure2nd'])

  console.log('SO BSO Line Inspector\n')
  console.log('Input')
  console.log(`- BSO No: ${bsoNo}`)
  console.log(`- BSO Line No: ${lineNo}`)
  console.log(`- Requested: ${requestedQty ?? '-'}${requestedQty ? (type === 'PANEL' ? ' PC' : '') : ''}`)

  console.log('\nLine Info')
  console.log(`- Type: ${type}`)
  console.log(`- Item Code: ${itemCode || '-'}`)
  console.log(`- Product Master: ${productMaster || '-'}`)
  console.log(`- Description: ${description || '-'}`)
  if (type === 'PANEL') {
    console.log(`- Width: ${widthMm ?? '-'} mm`)
    console.log(`- Length: ${lengthMm ?? '-'} mm`)
  }
  console.log(`- Primary UOM: ${uomCode || '-'}`)
  console.log(`- Secondary UOM: ${uom2ndCode || '-'}`)

  return {
    itemCode,
    productMaster,
    description,
    widthMm,
    lengthMm,
    uomCode,
    uom2ndCode,
  }
}

function printPanelQuantity({ bsoNo, lineNo, requestedPcs, availability, lineInfo }) {
  if (!lineInfo.widthMm || !lineInfo.lengthMm) {
    console.log('\nConversion')
    console.log('- Cannot calculate panel M2 because width/length is missing from BC line.')
    console.log(`- Raw line keys: ${Object.keys(lineInfo.rawLine || {}).join(', ')}`)
    return
  }

  const widthM = lineInfo.widthMm / 1000
  const lengthM = lineInfo.lengthMm / 1000
  const areaPerPcs = widthM * lengthM
  const availablePcs = Math.floor(availability / areaPerPcs)

  console.log('\nConversion')
  console.log('- Formula: widthM * lengthM')
  console.log(`- Formula Value: ${round(widthM)} * ${round(lengthM)}`)
  console.log(`- 1 PC = ${round(areaPerPcs)} M2`)

  console.log('\nAvailability')
  console.log(`- Available from BC: ${round(availability)} ${lineInfo.uomCode || 'M2'}`)
  console.log(`- Available PC: floor(${round(availability)} / ${round(areaPerPcs)})`)
  console.log(`- Available PC: ${availablePcs} PC`)

  if (requestedPcs == null) {
    console.log('\nRequested')
    console.log('- Not provided')
    console.log('\nBC Payload Suggestion')
    console.log('- Provide requested PC to generate payload quantity and quantity2nd')
    return
  }

  const requestedM2 = requestedPcs * areaPerPcs
  const shortagePcs = Math.max(requestedPcs - availablePcs, 0)

  console.log('\nRequested')
  console.log(`- Requested PC: ${requestedPcs} PC`)
  console.log(`- Requested M2: ${requestedPcs} * ${round(areaPerPcs)}`)
  console.log(`- Requested M2: ${round(requestedM2)} M2`)
  console.log(`- Enough: ${shortagePcs === 0}`)
  console.log(`- Shortage: ${shortagePcs} PC`)

  console.log('\nBC Payload Suggestion')
  console.log(JSON.stringify({
    blanketOrderNo: bsoNo,
    blanketOrderLineNo: lineNo,
    quantity: round(requestedM2),
    uomCode: lineInfo.uomCode || 'M2',
    quantity2nd: requestedPcs,
    uom2ndCode: lineInfo.uom2ndCode || 'PC',
  }, null, 2))
}

function printAccessoryQuantity({ bsoNo, lineNo, requestedQty, availability, lineInfo }) {
  const uomCode = lineInfo.uomCode || 'PCS'

  console.log('\nAvailability')
  console.log(`- Available from BC: ${round(availability)} ${uomCode}`)

  if (requestedQty == null) {
    console.log('\nRequested')
    console.log('- Not provided')
    console.log('\nBC Payload Suggestion')
    console.log('- Provide requested qty to generate payload quantity')
    return
  }

  const shortageQty = Math.max(requestedQty - availability, 0)

  console.log('\nRequested')
  console.log(`- Requested Qty: ${requestedQty} ${uomCode}`)
  console.log(`- Enough: ${shortageQty === 0}`)
  console.log(`- Shortage: ${round(shortageQty)} ${uomCode}`)

  console.log('\nBC Payload Suggestion')
  console.log(JSON.stringify({
    blanketOrderNo: bsoNo,
    blanketOrderLineNo: lineNo,
    quantity: requestedQty,
    uomCode,
  }, null, 2))
}

async function inspect(params) {
  const config = buildConfig()
  const token = await getAccessToken(config)
  const bso = await loadBso(config, token, params.bsoNo)
  const lines = getLineCollection(bso)
  const line = lines.find(candidate => getLineNo(candidate) === params.lineNo)

  if (!line) {
    throw new Error(`Line ${params.lineNo} not found in ${params.bsoNo}. Available lines: ${lines.map(getLineNo).filter(Boolean).join(', ')}`)
  }

  const availability = await loadAvailability(config, token, params.bsoNo, params.lineNo)
  const type = classifyLine(line)
  const lineInfo = {
    ...formatLineInfo({
      bsoNo: params.bsoNo,
      lineNo: params.lineNo,
      requestedQty: params.requestedQty,
      line,
      type,
    }),
    rawLine: line,
  }

  if (type === 'PANEL') {
    printPanelQuantity({
      bsoNo: params.bsoNo,
      lineNo: params.lineNo,
      requestedPcs: params.requestedQty,
      availability,
      lineInfo,
    })
    return
  }

  printAccessoryQuantity({
    bsoNo: params.bsoNo,
    lineNo: params.lineNo,
    requestedQty: params.requestedQty,
    availability,
    lineInfo,
  })
}

async function readPipedValues() {
  const chunks = []
  for await (const chunk of input) chunks.push(chunk)
  const values = Buffer.concat(chunks)
    .toString('utf8')
    .split(/\r?\n/)
    .map(value => value.trim())

  return {
    bsoNo: parseRequiredString(values[0], 'BSO No'),
    lineNo: parsePositiveNumber(values[1], 'BSO Line No'),
    requestedQty: parsePositiveNumber(values[2], 'Requested qty', false),
  }
}

async function readInteractiveValues() {
  const rl = readline.createInterface({ input, output })

  try {
    return {
      bsoNo: parseRequiredString(await rl.question('BSO No: '), 'BSO No'),
      lineNo: parsePositiveNumber(await rl.question('BSO Line No: '), 'BSO Line No'),
      requestedQty: parsePositiveNumber(
        await rl.question('Requested qty/PCS (optional, press enter to skip): '),
        'Requested qty',
        false,
      ),
    }
  } finally {
    rl.close()
  }
}

async function main() {
  const params = input.isTTY ? await readInteractiveValues() : await readPipedValues()
  await inspect(params)
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`)
  process.exitCode = 1
})
