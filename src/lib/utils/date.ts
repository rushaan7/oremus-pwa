/** Format a civil date cleanly for the editorial Today header without network dependency. */
export function formatCivilDate(date: Date = new Date()): {
  weekday: string;
  monthDayYear: string;
  dateKey: string;
  suggestedHourLabel: string;
  suggestedHourSlug: "lauds" | "terce" | "sext" | "none" | "vespers" | "compline";
} {
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(
    date,
  );
  const monthDayYear = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const dateKey = `${year}-${month}-${day}`;

  const hour = date.getHours();
  if (hour >= 4 && hour < 8) {
    return {
      weekday,
      monthDayYear,
      dateKey,
      suggestedHourLabel: "Morning Prayer (Lauds)",
      suggestedHourSlug: "lauds",
    };
  }
  if (hour >= 8 && hour < 11) {
    return {
      weekday,
      monthDayYear,
      dateKey,
      suggestedHourLabel: "Mid-Morning Prayer (Terce)",
      suggestedHourSlug: "terce",
    };
  }
  if (hour >= 11 && hour < 14) {
    return {
      weekday,
      monthDayYear,
      dateKey,
      suggestedHourLabel: "Midday Prayer (Sext)",
      suggestedHourSlug: "sext",
    };
  }
  if (hour >= 14 && hour < 17) {
    return {
      weekday,
      monthDayYear,
      dateKey,
      suggestedHourLabel: "Mid-Afternoon Prayer (None)",
      suggestedHourSlug: "none",
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      weekday,
      monthDayYear,
      dateKey,
      suggestedHourLabel: "Evening Prayer (Vespers)",
      suggestedHourSlug: "vespers",
    };
  }
  return {
    weekday,
    monthDayYear,
    dateKey,
    suggestedHourLabel: "Night Prayer (Compline)",
    suggestedHourSlug: "compline",
  };
}
