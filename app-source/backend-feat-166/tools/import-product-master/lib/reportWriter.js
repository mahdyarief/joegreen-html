const fs = require('fs')
const path = require('path')

/**
 * Escape value for CSV output.
 * @param {unknown} value - Raw value to serialize.
 * @returns {string} CSV-safe string.
 */
function csvEscape(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Ensure directory exists.
 * @param {string} dirPath - Directory path.
 */
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
  }
}

/**
 * Create CSV report writer.
 * @param {string} filePath - Output file path.
 * @param {string[]} headers - CSV header names.
 * @returns {{writeRow: (row: Record<string, unknown>) => void, close: () => void}}
 */
function createReportWriter(filePath, headers) {
  ensureDir(path.dirname(filePath))
  const stream = fs.createWriteStream(filePath, { flags: 'w' })
  stream.write(headers.map(csvEscape).join(',') + '\n')

  return {
    /**
     * Write a CSV row using provided headers.
     * @param {Record<string, unknown>} row - Row data keyed by header.
     */
    writeRow(row) {
      const line = headers.map((h) => csvEscape(row[h])).join(',')
      stream.write(line + '\n')
    },
    /**
     * Close stream.
     */
    close() {
      stream.end()
    },
  }
}

module.exports = {
  createReportWriter,
}
