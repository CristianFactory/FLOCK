import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import type { ThemePreference } from "../core/models";
import { DARK_PALETTE, LIGHT_PALETTE, type FlockPalette } from "./tokens";

interface ThemeContextValue {
  palette: FlockPalette;
  resolvedScheme: "light" | "dark";
  preference: ThemePreference;
}

const ThemeContext = createContext<ThemeContextValue>({
  palette: LIGHT_PALETTE,
  resolvedScheme: "light",
  preference: "system",
});

interface ThemeProviderProps {
  preference: ThemePreference;
  children: React.ReactNode;
}

export function FlockThemeProvider({ preference, children }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const resolvedScheme: "light" | "dark" =
    preference === "system"
      ? systemScheme === "dark"
        ? "dark"
        : "light"
      : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      palette: resolvedScheme === "dark" ? DARK_PALETTE : LIGHT_PALETTE,
      resolvedScheme,
      preference,
    }),
    [resolvedScheme, preference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useFlockTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
