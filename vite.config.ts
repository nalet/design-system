import { resolve } from 'node:path';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';
import { styleParts } from './tools/style-parts.ts';

// Copy the generated token stylesheet into dist so the "./tokens.css" export
// (-> dist/tokens.css) resolves for consumers. tokens.css is emitted by
// `node tokens/build.mjs` (runs before vite via the build/prebuild scripts).
function copyTokensCss(): Plugin {
  return {
    name: 'nalet-copy-tokens-css',
    apply: 'build',
    closeBundle() {
      const src = resolve(__dirname, 'src/styles/tokens.css');
      const outDir = resolve(__dirname, 'dist');
      mkdirSync(outDir, { recursive: true });
      copyFileSync(src, resolve(outDir, 'tokens.css'));
    },
  };
}

// dist/parts/<Component>.css: the styles of one component and of what it is made
// of, for an app that doesn't want all of styles.css. each sheet they import is
// written once, under dist/css/, so a bundler takes it once however many parts
// name it.
function writeStyleParts(): Plugin {
  const src = resolve(__dirname, 'src');
  return {
    name: 'nalet-style-parts',
    apply: 'build',
    generateBundle(_options, bundle) {
      // the package alone: storybook builds with this config too.
      const entry = resolve(src, 'index.ts');
      if (!Object.values(bundle).some((out) => out.type === 'chunk' && out.isEntry && out.facadeModuleId === entry)) return;
      const parts = styleParts(src);
      for (const sheet of new Set([...parts.values()].flat())) {
        this.emitFile({ type: 'asset', fileName: `css/${sheet}`, source: readFileSync(resolve(src, sheet), 'utf8') });
      }
      for (const [name, sheets] of parts) {
        const source = sheets.map((sheet) => `@import '../css/${sheet}';\n`).join('');
        this.emitFile({ type: 'asset', fileName: `parts/${name}.css`, source });
      }
    },
  };
}

// dist/canvas.css: the styles of the canvas entry. a sheet of its own, not a
// part of styles.css: no module imports it, so an app without a canvas gets
// none of it.
function writeCanvasStyles(): Plugin {
  const src = resolve(__dirname, 'src');
  return {
    name: 'nalet-canvas-styles',
    apply: 'build',
    generateBundle(_options, bundle) {
      const entries = Object.values(bundle).flatMap((out) => (out.type === 'chunk' && out.isEntry ? [out.facadeModuleId] : []));
      const canvas = entries.indexOf(resolve(src, 'patterns/Canvas/index.ts'));
      if (canvas < 0) return;
      // styles.css is written entry by entry, in this order: an entry that came
      // before the main one would move the rules it shares to the top.
      const main = entries.indexOf(resolve(src, 'index.ts'));
      if (canvas < main) this.error('the main entry must be built first, or styles.css changes its order');
      this.emitFile({ type: 'asset', fileName: 'canvas.css', source: readFileSync(resolve(src, 'patterns/Canvas/canvas.css'), 'utf8') });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    dts({
      include: ['src'],
      exclude: ['**/*.stories.tsx', '**/*.test.ts', '**/*.test.tsx', 'src/test/**'],
      rollupTypes: false,
    }),
    copyTokensCss(),
    writeStyleParts(),
    writeCanvasStyles(),
  ],
  build: {
    target: 'es2021',
    // one stylesheet for the whole library, whatever the modules are.
    cssCodeSplit: false,
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        tokens: resolve(__dirname, 'src/tokens.ts'),
        'patterns/Canvas/index': resolve(__dirname, 'src/patterns/Canvas/index.ts'),
      },
      formats: ['es'],
      // goes out as assets/index.css (assetFileNames below).
      cssFileName: 'index',
    },
    rollupOptions: {
      // never bundle the host's React or icon library
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'lucide-react',
        // the canvas's graph library: a dependency, bundled by the app.
        /^@xyflow\//,
      ],
      output: {
        // a module stays a file of its own, so an app's bundle takes the ones it
        // uses (package.json marks the scripts as free of side effects).
        preserveModules: true,
        preserveModulesRoot: 'src',
        assetFileNames: 'assets/[name][extname]',
        // a module's file is named after its source, as its types are. a
        // stylesheet is a module too, emptied and never written, and would take
        // the name first: Select.tsx beside Select.css would become Select2.js.
        entryFileNames: ({ facadeModuleId }) => (facadeModuleId?.endsWith('.css') ? '[name].style.js' : '[name].js'),
      },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
