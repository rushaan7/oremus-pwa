export function getMissalReadingKey(
  date: Date,
  season: string,
  weekOfSeason: number,
): string {
  const normalizedSeason = season.toLowerCase();
  const isSunday = date.getDay() === 0;
  const dayOfMonth = date.getDate();

  if (normalizedSeason.includes("advent")) {
    if (
      date.getMonth() === 11 &&
      dayOfMonth >= 17 &&
      dayOfMonth <= 24 &&
      !isSunday
    ) {
      return `advent-dec-${dayOfMonth}`;
    }
    if (isSunday) {
      return `advent-${Math.min(4, Math.max(1, weekOfSeason))}-sunday`;
    }
    return "not-indexed";
  }
  if (normalizedSeason.includes("christmas")) {
    return date.getMonth() === 11 && dayOfMonth === 25
      ? "christmas-day"
      : "not-indexed";
  }
  if (normalizedSeason.includes("lent")) {
    return isSunday && weekOfSeason === 1 ? "lent-1-sunday" : "not-indexed";
  }
  if (normalizedSeason.includes("easter")) {
    return isSunday && weekOfSeason === 1 ? "easter-sunday" : "not-indexed";
  }
  return isSunday ? "ordinary-sunday" : "not-indexed";
}
