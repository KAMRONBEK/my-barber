import type { ConfigContext } from 'expo/config';

/**
 * Expo config. Loads YANDEX_MAPKIT_API_KEY from .env at prebuild time and wires
 * the expo-yandex-mapkit config plugin (MapKit pods on iOS, SDK + minSdk on
 * Android). A build-time apiKey auto-initializes MapKit at startup — no
 * AppDelegate / AndroidManifest edits and no runtime initialize() call needed.
 */
export default ({ config }: ConfigContext) => {
  // Sourced from EAS environment variables (`eas env:pull`); the stored name is
  // YANDEX_MAPS_API_KEY. Falls back to a MapKit-specific alias if ever set.
  const yandexMapKitApiKey =
    process.env.YANDEX_MAPS_API_KEY ?? process.env.YANDEX_MAPKIT_API_KEY ?? '';

  if (!yandexMapKitApiKey) {
    console.warn(
      '[app.config] YANDEX_MAPS_API_KEY is not set — the Yandex map will render empty until a key is provided.',
    );
  }

  // The config plugin rejects an empty apiKey, so only pass it when set;
  // otherwise register the plugin bare (key can be supplied at runtime via
  // initialize(), or by a build with YANDEX_MAPS_API_KEY present).
  const yandexMapKitPlugin = yandexMapKitApiKey
    ? (['expo-yandex-mapkit', { apiKey: yandexMapKitApiKey }] as const)
    : ('expo-yandex-mapkit' as const);

  const plugins: NonNullable<typeof config.plugins> = [
    [
      'expo-image-picker',
      {
        photosPermission:
          'Allow My Barber Shop to access your photos so you can set a profile picture.',
        // Photos come from the gallery only; nothing records or films.
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    // Sign-in is a password and a token; no Face ID prompt exists.
    ['expo-secure-store', { faceIDPermission: false }],
    'react-native-map-link',
    yandexMapKitPlugin as string | [string, unknown],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Allow My Barber Shop to use your location to show nearby barbers on the map.',
        // Location is read only while the app is open.
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
      },
    ],
  ];

  // Plugins from app.json stay, except the ones configured again above.
  const pluginName = (plugin: (typeof plugins)[number]) =>
    Array.isArray(plugin) ? plugin[0] : plugin;
  const configured = new Set(plugins.map(pluginName));
  const fromAppJson = (config.plugins ?? []).filter((p) => !configured.has(pluginName(p)));

  return { ...config, plugins: [...fromAppJson, ...plugins] };
};
