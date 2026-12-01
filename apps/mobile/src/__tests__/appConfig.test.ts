import createConfig from '../../app.config';

type Plugin = string | [string, Record<string, unknown>];

function options(name: string): Record<string, unknown> | undefined {
  const config = createConfig({ config: { name: 'x', slug: 'x', plugins: [] } } as never);
  const found = (config.plugins as Plugin[]).find((p) => (Array.isArray(p) ? p[0] : p) === name);
  return Array.isArray(found) ? found[1] : undefined;
}

describe('native permissions', () => {
  it('asks for the photo library but not the camera or microphone', () => {
    const picker = options('expo-image-picker');
    expect(picker?.photosPermission).toBeTruthy();
    expect(picker?.cameraPermission).toBe(false);
    expect(picker?.microphonePermission).toBe(false);
  });

  it('does not declare Face ID', () => {
    expect(options('expo-secure-store')?.faceIDPermission).toBe(false);
  });

  it('asks for location only while the app is open', () => {
    const location = options('expo-location');
    expect(location?.locationWhenInUsePermission).toBeTruthy();
    expect(location?.locationAlwaysPermission).toBe(false);
    expect(location?.locationAlwaysAndWhenInUsePermission).toBe(false);
  });
});
