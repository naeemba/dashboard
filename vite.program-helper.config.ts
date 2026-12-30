import { defineConfig, mergeConfig } from 'vite';
import mainConfig from './vite.main.config';

// The program helper, a process of Electron's own that main.ts starts from the path beside main. The name is
// that path, so it is fixed here rather than left to Forge's [name].cjs.
export default mergeConfig(
  mainConfig,
  defineConfig({
    build: {
      lib: {
        entry: 'src/main/app/program-helper-entry.ts',
        fileName: () => 'program-helper.js',
        formats: ['cjs'],
      },
    },
  }),
);
