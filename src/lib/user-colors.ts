// Color palette for user avatars and identification.
// Restricted to dark shades so white initials always pass contrast.
export const USER_COLORS = [
  "#1d4ed8", // blue-700
  "#7e22ce", // purple-700
  "#15803d", // green-700
  "#c2410c", // orange-700
  "#b91c1c", // red-700
  "#0f766e", // teal-700
  "#4338ca", // indigo-700
  "#b45309", // amber-700
  "#be185d", // pink-700
  "#0e7490", // cyan-700
  "#047857", // emerald-700
  "#be123c", // rose-700
  "#0369a1", // sky-700
  "#6d28d9", // violet-700
];

/** The same name always gets the same color, whatever its casing. */
export const getUserColor = (userName: string): string => {
  let hash = 0;
  for (const char of userName.toLowerCase().trim()) {
    hash = (hash * 31 + char.codePointAt(0)!) | 0;
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
};

/** One or two letters. Splits by character, so emoji names stay intact. */
export const getUserInitials = (userName: string): string =>
  userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
