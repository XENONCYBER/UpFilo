export const formatTime = (timestamp: number) =>
  new Date(timestamp).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * Whole local calendar days from `timestamp` to now.
 * Subtracting 24 hours is wrong across midnight and across a DST change:
 * yesterday evening is still "today" by that count, and the day after a
 * spring-forward can label the day before yesterday as "Yesterday".
 */
function calendarDaysBefore(timestamp: number, now = Date.now()) {
  const then = new Date(timestamp);
  const today = new Date(now);
  const thenDay = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((todayDay - thenDay) / 86_400_000);
}

/** "2:14 PM" today, "3d ago" this week, a date after that. */
export const formatRelativeDate = (timestamp: number) => {
  const days = calendarDaysBefore(timestamp);
  if (days <= 0) return formatTime(timestamp);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const isSameDay = (a: number, b: number) =>
  new Date(a).toDateString() === new Date(b).toDateString();

export const formatDayLabel = (timestamp: number) => {
  const days = calendarDaysBefore(timestamp);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  const date = new Date(timestamp);
  return date.toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
};

/** Must match generateCustomId in convex/workspaces.ts. */
export const toWorkspaceSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

/** The message of an error, unless it is Convex's internal wrapper text. */
export const errorMessage = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message : "";
  return message && !message.startsWith("[CONVEX") ? message : fallback;
};
