/**
 * AdMob integration readiness configuration.
 * Phase 1 keeps ads disabled and avoids remote network calls.
 * In a later phase, `react-native-google-mobile-ads` can read these unit IDs
 * and respect offline/consent state.
 */
export interface AdMobConfig {
  enabled: boolean;
  androidAppIdPlaceholder: string;
  bannerUnitIdPlaceholder: string;
}

export const AD_MOB_CONFIG: AdMobConfig = {
  enabled: false,
  androidAppIdPlaceholder: "ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY",
  bannerUnitIdPlaceholder: "ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ",
};
