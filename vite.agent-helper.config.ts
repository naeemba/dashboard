import { defineConfig } from 'vite';

// `git` and `gh` as an agent in the sandbox finds them (src/main/door/door.ts), run by `node` there and
// unpacked from the asar beside the commands. A .js name and CommonJS, as theirs.
export default defineConfig({
  build: {
    lib: {
      entry: 'src/main/door/agent-helper-cli-entry.ts',
      fileName: () => 'agent-helper-cli-entry.js',
      formats: ['cjs'],
    },
  },
});
