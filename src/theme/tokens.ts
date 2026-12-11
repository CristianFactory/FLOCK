export interface FlockPalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  primary: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  onPrimary: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
}

export const LIGHT_PALETTE: FlockPalette = {
  background: "#FAF8F4",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  surfaceMuted: "#F2EFE8",
  border: "#E4DFD4",
  primary: "#1B4D3E",
  primarySoft: "#E6EFEA",
  accent: "#42B883",
  accentSoft: "#E3F5EC",
  text: "#122620",
  textSecondary: "#3E544C",
  textMuted: "#6F807A",
  onPrimary: "#FAF8F4",
  warning: "#B87A14",
  warningSoft: "#FDF3DF",
  danger: "#C0392B",
  dangerSoft: "#FCEAE8",
  success: "#238C5C",
  successSoft: "#E3F5EC",
};

export const DARK_PALETTE: FlockPalette = {
  background: "#0C1814",
  surface: "#13241E",
  surfaceElevated: "#192E27",
  surfaceMuted: "#1A2E27",
  border: "#253E35",
  primary: "#42B883",
  primarySoft: "#16382B",
  accent: "#42B883",
  accentSoft: "#16382B",
  text: "#F5F2EB",
  textSecondary: "#C5D2CC",
  textMuted: "#869B93",
  onPrimary: "#0A1A14",
  warning: "#E2A83B",
  warningSoft: "#332712",
  danger: "#E56B5E",
  dangerSoft: "#381B18",
  success: "#42B883",
  successSoft: "#16382B",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;
