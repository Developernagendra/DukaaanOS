/**
 * Safe CSV Serializer for DukaanOS Reports.
 * Implements strict defense against CSV Formula Injection (CWE-1236).
 */

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value);

  // Strip control characters except newline and tab
  str = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

  // CSV Formula Injection mitigation:
  // If first character is =, +, -, @, tab, or carriage return, prepend a single quote (')
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // Escape internal double quotes by doubling them
  str = str.replace(/"/g, '""');

  return `"${str}"`;
}

export function buildCsvString(headers: string[], rows: (string | number | null | undefined)[][]): string {
  // UTF-8 BOM for Excel compatibility
  const BOM = '\uFEFF';
  const headerLine = headers.map(sanitizeCsvCell).join(',');
  const rowLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return BOM + [headerLine, ...rowLines].join('\r\n');
}
