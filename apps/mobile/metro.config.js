const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Keep Expo's defaults and append the workspace root so Metro can resolve
// symlinked workspace packages (@my-barber/*).
config.watchFolders = [
  ...(config.watchFolders ?? []),
  workspaceRoot,
];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = false;

// Expo turns inlineRequires off. With it on, a module is loaded the first time it
// is used instead of all at once at launch (Shopify measured 17% faster launch).
config.transformer = {
  ...config.transformer,
  getTransformOptions: async () => ({
    transform: {
      experimentalImportSupport: true,
      inlineRequires: true,
    },
  }),
};

module.exports = config;
