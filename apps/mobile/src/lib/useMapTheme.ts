import { useColorScheme } from 'react-native';
import { useAppearanceStore } from './appearance';
import { WARM_DARK_MAP_STYLE } from './maps';

/**
 * Map look that follows the app theme, so the status bar, titles and the pin
 * stay readable over the map in both themes.
 */
export function useMapTheme(): { nightMode: boolean; mapStyle: string } {
  const system = useColorScheme();
  const mode = useAppearanceStore((s) => s.mode);
  const dark = (mode === 'system' ? system : mode) === 'dark';
  // An empty string clears a style set earlier.
  return { nightMode: dark, mapStyle: dark ? WARM_DARK_MAP_STYLE : '' };
}
