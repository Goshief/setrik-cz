export function safeNextPath(nextRaw: string | null | undefined): string {
  const value = (nextRaw ?? "").trim();

  if (!value) return "/hledani";
  if (!value.startsWith("/")) return "/hledani";
  if (value.startsWith("//")) return "/hledani";

  return value;
}
