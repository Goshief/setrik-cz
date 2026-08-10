const PRAGUE_TIME_ZONE = "Europe/Prague";

/** Datum produktových pravidel Šetříku; intervaly nabídek jsou kalendářní dny v ČR. */
export function dateYmdInPrague(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    throw new TypeError("Invalid date");
  }
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: PRAGUE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  const year = value("year");
  const month = value("month");
  const day = value("day");
  if (!year || !month || !day) throw new Error("Unable to format Prague date");
  return `${year}-${month}-${day}`;
}

export function todayYmdInPrague(): string {
  return dateYmdInPrague(new Date());
}
