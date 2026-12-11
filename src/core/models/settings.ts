import type { CurrencyCode, DateFormatPreference, ManagementMode } from "./common";
import { DEFAULT_EGG_PRICING, type EggPricingConfig } from "./economy";

export type SupportedLocale = "es" | "fr" | "en" | "eu";

export type ThemePreference = "light" | "dark" | "system";

export type WeightUnitPreference = "kg" | "g" | "lb";

export interface AppSettings {
  farmName: string;
  locale: SupportedLocale;
  theme: ThemePreference;
  currency: CurrencyCode;
  dateFormat: DateFormatPreference;
  weightUnit: WeightUnitPreference;
  defaultFeedThreshold: number;
  customExpenseCategories: string[];
  customFeedTypes: string[];
  defaultManagementMode: ManagementMode;
  eggPricing: EggPricingConfig;
  demoDataEnabled: boolean;
  schemaVersion: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  farmName: "",
  locale: "es",
  theme: "system",
  currency: "EUR",
  dateFormat: "DD/MM/YYYY",
  weightUnit: "kg",
  defaultFeedThreshold: 5,
  customExpenseCategories: [],
  customFeedTypes: [],
  defaultManagementMode: "hybrid",
  eggPricing: DEFAULT_EGG_PRICING,
  demoDataEnabled: true,
  schemaVersion: 7,
};
