import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { FlockAppProvider, useFlockApp } from "../core/state/FlockAppContext";
import { I18nProvider } from "../i18n/I18nProvider";
import { FlockThemeProvider, useFlockTheme } from "../theme/ThemeProvider";

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppShell() {
  const { ready, settings } = useFlockApp();

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  return (
    <FlockThemeProvider preference={settings.theme}>
      <I18nProvider locale={settings.locale}>
        <ThemedStack />
      </I18nProvider>
    </FlockThemeProvider>
  );
}

function ThemedStack() {
  const { palette, resolvedScheme } = useFlockTheme();

  return (
    <>
      <StatusBar style={resolvedScheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <FlockAppProvider>
      <AppShell />
    </FlockAppProvider>
  );
}
