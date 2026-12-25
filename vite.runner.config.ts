import { defineConfig } from 'vite';
import { buildVersionDefine } from './vite.build-version';

// The runner, run by `node` and not by Electron, and unpacked from the asar beside the commands. An ES
// module for the reason vite.screen-host.config.ts gives: it finds the sandbox's thread beside itself by
// import.meta.
export default defineConfig({
  define: buildVersionDefine,
  build: {
    lib: {
      entry: 'src/main/runner/runner-entry.ts',
      fileName: () => 'runner-entry.mjs',
      formats: ['es'],
    },
  },
});
