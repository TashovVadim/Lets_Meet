/**
 * Design tokens extracted from the Let's Meet mockups.
 * Single source of truth for colors and typography across the app.
 */

export const colors = {
  /** Primary action color (buttons, active tabs, links) */
  primary: "#4F5BED",
  primaryPressed: "#3D48D8",
  primarySoft: "#EEF0FE",

  /** Backgrounds */
  background: "#F8F9FC",
  surface: "#FFFFFF",
  surfaceMuted: "#F1F3F9",

  /** Text */
  text: "#1A1D2E",
  textSecondary: "#6B7189",
  textMuted: "#9AA0B5",

  /** Borders */
  border: "#E5E8F0",
  borderActive: "#4F5BED",

  /** Status */
  success: "#18A05E",
  successSoft: "#E9F8F0",
  warning: "#F2762E",
  warningSoft: "#FEF0E6",
  danger: "#D64545",
  dangerSoft: "#FDECEC",

  /** Avatar palette (profile screen) */
  avatarBlue: "#4F5BED",
  avatarOrange: "#F0623D",
  avatarPurple: "#8B4FD6",
  avatarGreen: "#1E9E6A",
} as const;

/** Mapping of meeting statuses to badge colors (light + text). */
export const statusColors: Record<
  string,
  { bg: string; text: string }
> = {
  voting: { bg: colors.warningSoft, text: colors.warning },
  scheduled: { bg: colors.successSoft, text: colors.success },
  past: { bg: colors.surfaceMuted, text: colors.textSecondary },
  cancelled: { bg: colors.dangerSoft, text: colors.danger },
};

export const shadows = {
  card: {
    shadowColor: "#1A1D2E",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
} as const;

export const typography = {
  /** Large screen titles ("Встречи", "Приглашения", "Профиль") */
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
  },
  /** Section headers ("Варианты места", "Даты и время") */
  heading: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },
  /** Card titles ("Планы на пятницу") */
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  body: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },
  caption: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.textSecondary,
  },
  /** Buttons */
  button: {
    fontSize: 16,
    fontWeight: "700",
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;
