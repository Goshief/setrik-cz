/** Escapes a CSV cell and neutralizes spreadsheet formula prefixes. */
export function safeCsvCell(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${text.replaceAll('"', '""')}"`;
}
