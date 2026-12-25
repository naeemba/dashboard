import { defineConfig } from 'vite';

// The sandbox's thread, which the runner starts from a file on disk for each agent
// (start-in-sandbox.ts). The library is bundled in: `node` cannot read the copy inside the asar.
export default defineConfig({
  build: {
    lib: {
      entry: 'src/main/sandbox/sandbox-runtime-worker.mts',
      fileName: () => 'sandbox-runtime-worker.mjs',
      formats: ['es'],
    },
    // Some of the library's own packages call `require`, which an ES module has only when it makes one:
    // the bundle does so for node.
    rolldownOptions: { platform: 'node' },
  },
});
