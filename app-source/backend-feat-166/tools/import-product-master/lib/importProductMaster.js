const xlsx = require('xlsx')
const {
  generatePanelCode: generatePanelCodeFromHelper,
  generatePanelDisplaySpec: generateDisplaySpecFromHelper,
} = require('../../../dist/usecases/productMaster/ProductMasterHelper')
const { PRODUCT_MASTER } = require('../../../dist/constants/AppConstants')

// Normalized wire type constants.
const WIRE_TYPES = PRODUCT_MASTER.WIRE_TYPE

const VALID_PANEL_TYPES = new Set(Object.keys(PRODUCT_MASTER.PANEL_PREFIX))
const VALID_WIRED_THICKNESS = new Set(['3', '4.5', '6'])

/**
 * Normalize raw cell value into trimmed string.
 * @param {unknown} value - Raw value.
 * @returns {string} Normalized string.
 */
function normalizeString(value) {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

/**
 * Normalize wire type.
 * @param {unknown} raw - Raw cell value.
 * @returns {string|null} Normalized wire type or null if invalid.
 */
function normalizeWireType(raw) {
  const v = normalizeString(raw).toLowerCase().replace(/\s+/g, ' ')
  if (['wired', 'w'].includes(v)) return WIRE_TYPES.WIRED
  if (['nw', 'non wire', 'non-wire', 'nonwire'].includes(v)) return WIRE_TYPES.NON_WIRE
  if (['non wire v', 'non-wire v', 'nonwire v', 'nwv', 'nw v'].includes(v)) return WIRE_TYPES.NON_WIRE_V
  return null
}

/**
 * Normalize wired thickness into wired code.
 * @param {unknown} raw - Raw cell value.
 * @returns {string|null} Wired code or null.
 */
function normalizeWiredThickness(raw) {
  const v = normalizeString(raw)
  if (!v || v === '-') return null
  const normalized = v.replace(',', '.')
  if (!VALID_WIRED_THICKNESS.has(normalized)) return null
  if (normalized === '3') return '30'
  if (normalized === '4.5') return '45'
  if (normalized === '6') return '60'
  return null
}

/**
 * Parse thickness/dia/hollow/width from field with optional T/L prefix.
 * @param {unknown} raw - Raw cell value.
 * @returns {{shape: string|null, thicknessMm: number, diameterMm: number, hollowCount: number, widthMm: number}|null}
 */
function parseThicknessDll(raw) {
  const v = normalizeString(raw)
  const match = v.match(/^(T|L)?(\d{3})\/(\d{2})\/(\d{2})\/(\d{3})$/i)
  if (!match) return null
  const shape = match[1] ? match[1].toUpperCase() : null
  return {
    shape,
    thicknessMm: Number(match[2]),
    diameterMm: Number(match[3]),
    hollowCount: Number(match[4]),
    widthMm: Number(match[5]),
  }
}

/**
 * Parse number from raw input.
 * @param {unknown} raw - Raw value.
 * @returns {number|null} Number or null when invalid/empty.
 */
function parseNumber(raw) {
  const v = normalizeString(raw)
  if (!v) return null
  if (v === '-') return null
  const num = Number(v)
  if (Number.isNaN(num)) return null
  return num
}

/**
 * Generate PANEL product master code via shared helper.
 * @param {{panelType: string, thicknessMm: number, diameterMm: number, hollowCount: number, widthMm: number, wireType: string, wiredCode: string}} input - Normalized fields.
 * @returns {string} Product master code.
 */
function generatePanelCode(input) {
  return generatePanelCodeFromHelper({
    panelType: input.panelType,
    thicknessMm: input.thicknessMm,
    diameterMm: input.diameterMm,
    hollowCount: input.hollowCount,
    widthMm: input.widthMm,
    wireType: input.wireType,
    wiredCode: input.wiredCode,
  })
}

/**
 * Generate PANEL display specification via shared helper.
 * @param {{thicknessMm: number, diameterMm: number, hollowCount: number, widthMm: number, wireType: string, wiredCode: string}} input - Normalized fields.
 * @returns {string} Display specification.
 */
function generateDisplaySpec(input) {
  return generateDisplaySpecFromHelper({
    thicknessMm: input.thicknessMm,
    diameterMm: input.diameterMm,
    hollowCount: input.hollowCount,
    widthMm: input.widthMm,
    wireType: input.wireType,
    wiredCode: input.wiredCode,
  })
}

/**
 * Normalize a single row.
 * @param {Record<string, unknown>} row - Row data by header.
 * @param {number} rowNumber - Row number in sheet (1-based).
 * @param {string} sheetName - Sheet name.
 * @returns {{ok: true, data: Record<string, unknown>, rowNumber: number, sheetName: string, raw: Record<string, unknown>}|{ok: false, errors: string[], rowNumber: number, sheetName: string, raw: Record<string, unknown>}}
 */
function normalizeRow(row, rowNumber, sheetName) {
  const errors = []
  const warnings = []

  const name = normalizeString(row['Product name'])
  if (!name) errors.push('Product name required')

  const panelType = normalizeString(row['Panel Type']).toUpperCase()
  if (!VALID_PANEL_TYPES.has(panelType)) {
    errors.push('Invalid Panel Type')
  }

  const thicknessDll = parseThicknessDll(row['Product thickness dll'])
  if (!thicknessDll) {
    errors.push('Invalid Product thickness dll')
  }

  const wireType = normalizeWireType(row['Wire/non wire'])
  if (!wireType) {
    errors.push('Invalid Wire/non wire')
  }

  const wiredCode = normalizeWiredThickness(row['Wired Thickness'])
  if (wireType === WIRE_TYPES.WIRED && !wiredCode) {
    errors.push('Wired Thickness required for WIRED')
  }

  const minLengthRaw = parseNumber(row['Min Length'])
  const maxLength = parseNumber(row['Max Length'])
  if (minLengthRaw === null) errors.push('Min Length required')
  if (maxLength === null) errors.push('Max Length required')
  const minLengthNormalized = minLengthRaw === 0 ? 50 : minLengthRaw
  if (minLengthRaw === 0) {
    warnings.push('MIN_LENGTH_NORMALIZED_0_TO_50')
  }
  if (
    minLengthNormalized !== null &&
    maxLength !== null &&
    maxLength < minLengthNormalized
  ) {
    errors.push(`Max Length < Min Length (${minLengthNormalized})`)
  }

  let dryWeight = parseNumber(row['Dry weight'])
  if (dryWeight === null) dryWeight = 0

  const remark = normalizeString(row['Remark'])

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      rowNumber,
      sheetName,
      raw: row,
    }
  }

  // Shape is stored in description; not part of code format.
  const shape = thicknessDll.shape
  const description = shape ? `Shape: ${shape}` : null

  const wiredCodeResolved =
    wireType === WIRE_TYPES.WIRED
      ? wiredCode
      : '00'

  const normalized = {
    name,
    panelType,
    wireType,
    wiredCode: wiredCodeResolved,
    thicknessMm: thicknessDll.thicknessMm,
    diameterMm: thicknessDll.diameterMm,
    hollowCount: thicknessDll.hollowCount,
    widthMm: thicknessDll.widthMm,
    minLengthMm: minLengthNormalized,
    normalizationWarnings: warnings,
    maxLengthMm: maxLength,
    dryWeightPerM2: dryWeight,
    notes: remark || null,
    description,
  }

  normalized.code = generatePanelCode(normalized)
  normalized.displaySpecification = generateDisplaySpec(normalized)

  return {
    ok: true,
    data: normalized,
    rowNumber,
    sheetName,
    raw: row,
  }
}

/**
 * Build normalized rows from workbook.
 * @param {import('xlsx').WorkBook} workbook - Parsed workbook.
 * @param {{sheet?: string|null, limit?: number|null}} options - Options.
 * @returns {Array} List of normalized rows.
 */
function buildRowsFromWorkbook(workbook, options) {
  const rows = []
  let validCount = 0
  const requiredHeaders = [
    'Product name',
    'Product thickness dll',
    'Panel Type',
    'Wire/non wire',
    'Min Length',
    'Max Length',
    'Wired Thickness',
    'Dry weight',
  ]

  const sheetNames = options.sheet
    ? workbook.SheetNames.filter((n) => n === options.sheet)
    : workbook.SheetNames

  // Iterate each sheet and normalize rows.
  for (const sheetName of sheetNames) {
    const ws = workbook.Sheets[sheetName]
    if (!ws) continue

    const data = xlsx.utils.sheet_to_json(ws, { header: 1, raw: false })
    if (data.length === 0) continue

    const headers = (data[0] || []).map((h) => normalizeString(h))
    const headerIndex = {}
    headers.forEach((h, idx) => {
      if (h) headerIndex[h] = idx
    })

    // Validate headers before processing rows.
    const missing = requiredHeaders.filter((h) => headerIndex[h] === undefined)
    if (missing.length > 0) {
      rows.push({
        ok: false,
        errors: [`Missing headers: ${missing.join(', ')}`],
        rowNumber: 1,
        sheetName,
        raw: {},
      })
      continue
    }

    for (let i = 1; i < data.length; i++) {
      if (options.limit && validCount >= options.limit) break
      const rowArr = data[i]
      if (!rowArr || rowArr.length === 0) continue

      const row = {}
      for (const h of headers) {
        if (!h) continue
        const idx = headerIndex[h]
        row[h] = rowArr[idx]
      }

      // Skip empty rows.
      const isEmpty = requiredHeaders.every((h) => !normalizeString(row[h]))
      if (isEmpty) continue

      const normalized = normalizeRow(row, i + 1, sheetName)
      rows.push(normalized)
      if (normalized.ok) validCount += 1
    }
  }

  return rows
}

module.exports = {
  buildRowsFromWorkbook,
  normalizeRow,
  generatePanelCode,
  generateDisplaySpec,
  WIRE_TYPES,
}
