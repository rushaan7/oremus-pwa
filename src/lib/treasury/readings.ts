export function getMissalReadingKey(
  date: Date,
  season: string,
  weekOfSeason: number,
): string {
  const normalizedSeason = season.toLowerCase();
  if (normalizedSeason.includes("advent")) {
    const decemberDate = date.getDate();
    if (
      date.getMonth() === 11 &&
      decemberDate >= 17 &&
      decemberDate <= 24 &&
      date.getDay() !== 0
    ) {
      return `advent-dec-${decemberDate}`;
    }
    return `advent-${Math.min(4, Math.max(1, weekOfSeason))}-sunday`;
  }
  if (normalizedSeason.includes("christmas")) return "christmas-day";
  if (normalizedSeason.includes("lent")) return "lent-1-sunday";
  if (normalizedSeason.includes("easter")) return "easter-sunday";
  return "ordinary-sunday";
}
