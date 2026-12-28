// What an app gets of the built package. Run it after `npm run build`:
//   node tools/check-package.mjs [dist folder]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, process.argv[2] ?? 'dist');
const external = [/^react($|\/)/, /^react-dom($|\/)/, 'lucide-react'];
let failed = false;
const check = (what, ok, found = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${found ? `: ${found}` : ''}`);
  failed ||= !ok;
};

/** An app of this one module, bundled: its script and its stylesheet. */
async function app(code) {
  const result = await build({
    configFile: false,
    root,
    logLevel: 'error',
    plugins: [
      {
        name: 'app',
        resolveId: (id) => (id === 'virtual:app' ? '\0app' : null),
        load: (id) => (id === '\0app' ? code : null),
      },
    ],
    build: { write: false, minify: false, rollupOptions: { input: 'virtual:app', external, preserveEntrySignatures: 'strict' } },
  });
  const output = [result].flat().flatMap((r) => r.output);
  return {
    js: output.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n'),
    css: output.filter((o) => o.fileName.endsWith('.css')).map((o) => String(o.source)).join('\n'),
  };
}

const entry = `${dist}/index.js`;

// one component brings its own script, not the library's.
const one = await app(`export { Select } from '${entry}';`);
check('an app of one component has its script', one.js.includes('nc-select'));
const others = ['nc-dt__', 'nc-topbar', 'nc-multiselect', 'nc-tile', 'nc-worklist'].filter((c) => one.js.includes(c));
check('and no other component', others.length === 0, others.join(' '));

// the one entry still hands out everything, to node as well as to a bundler.
const all = Object.keys(await import(pathToFileURL(entry).href));
const wanted = [...readFileSync(`${root}/src/index.ts`, 'utf8').matchAll(/^export \{([^}]*)\}/gm)]
  .flatMap((m) => m[1].split(',').map((name) => name.trim()))
  .filter(Boolean);
const missing = wanted.filter((name) => !all.includes(name));
check(`the entry hands out all ${wanted.length} named exports`, missing.length === 0, missing.join(' '));

// the one stylesheet is where it was.
check('the one stylesheet is there', existsSync(`${dist}/assets/index.css`));

// the canvas is an entry of its own: nothing of it or of its graph library is
// reached from the main one, so an app without a canvas carries none of it.
function reached(file, seen = new Set(), bare = new Set()) {
  if (seen.has(file)) return { seen, bare };
  seen.add(file);
  for (const [, spec] of readFileSync(file, 'utf8').matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"\n;]*?(?:from\s*)?["']([^"']+)["']/g)) {
    if (spec.startsWith('.')) reached(resolve(dirname(file), spec), seen, bare);
    else bare.add(spec);
  }
  return { seen, bare };
}
const main = reached(entry);
const carried = [...main.seen, ...main.bare].filter((m) => /patterns\/Canvas|@xyflow/.test(m));
check('the main entry reaches nothing of the canvas', carried.length === 0, carried.join(' '));
const sheet = existsSync(`${dist}/assets/index.css`) ? readFileSync(`${dist}/assets/index.css`, 'utf8') : '';
check('nor does the one stylesheet', !sheet.includes('nc-canvas') && !sheet.includes('react-flow'));

const canvas = await app(`export * from '${dist}/patterns/Canvas/index.js'; import '${dist}/canvas.css';`);
check('the canvas entry has the canvas and its graph library', canvas.js.includes('nc-canvas') && canvas.js.includes('react-flow'));
check('and its stylesheet brings the library’s', canvas.css.includes('.nc-canvas') && canvas.css.includes('.react-flow'));

// a part brings the styles of its component and of what that is made of.
const parts = existsSync(`${dist}/parts`) ? readdirSync(`${dist}/parts`) : [];
check('there are parts', parts.length > 0, `${parts.length}`);
if (parts.length) {
  const some = await app(`import '${dist}/parts/FilterBar.css'; import '${dist}/parts/Select.css';`);
  const lacking = ['.nc-filterbar', '.nc-multiselect', '.nc-checkbox', '.nc-input', '.nc-btn', '.nc-select', '--bg', 'data-nc-screen'].filter(
    (c) => !some.css.includes(c),
  );
  check('the filter bar’s part has what the bar is made of', lacking.length === 0, lacking.join(' '));
  const extra = ['.nc-dt__', '.nc-tile ', '.nc-worklist'].filter((c) => some.css.replace(/\[data-nc-screen[^{]*\{[^}]*\}/g, '').includes(c));
  check('and no component it is not made of', extra.length === 0, extra.join(' '));
}

process.exit(failed ? 1 : 0);
