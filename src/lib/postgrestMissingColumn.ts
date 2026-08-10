function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}

export function getPostgrestMissingColumn(error: unknown): string | null {
  const message = getErrorMessage(error);

  const columnMissingMatch = message.match(
    /column\s+(?:(?:"?[a-z0-9_]+"?)\.)?"?([a-z0-9_]+)"?\s+does not exist/i,
  );
  if (columnMissingMatch?.[1]) return columnMissingMatch[1];

  const schemaCacheMatch = message.match(
    /Could not find the '([^']+)' column/i,
  );
  if (schemaCacheMatch?.[1]) return schemaCacheMatch[1];

  return null;
}
