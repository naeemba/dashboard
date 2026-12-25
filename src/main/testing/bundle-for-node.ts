import { builtinModules } from 'node:module';
import path from 'node:path';
import { build } from 'vite';

const repository = path.resolve(import.meta.dirname, '../../..');
const NODE_MODULES = new Set(builtinModules);

// Bundles as Forge makes them with these files. It adds only what stays outside a bundle for node.
export async function bundleForNode(configFiles: string[], outDir: string): Promise<void> {
  for (const configFile of configFiles) {
    await build({
      configFile: path.join(repository, configFile), root: repository, logLevel: 'error',
      // As Forge resolves a package: its files for node, which can be others than the ones for a browser.
      resolve: { conditions: ['node'], mainFields: ['module', 'jsnext:main', 'jsnext'] },
      build: { outDir, emptyOutDir: false, target: 'node22', rolldownOptions: { external: (name) => name.startsWith('node:') || NODE_MODULES.has(name) } },
    });
  }
}
