// Which stylesheets each component needs, read from the import statements under
// src/. The build writes them out as dist/parts/<Component>.css, for an app that
// wants the styles of what it draws and no more.
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, relative, resolve, sep } from 'node:path';

/** Every part starts with these: the tokens, and the sizes of touch and tv screens. */
export const BASE = ['styles/tokens.css', 'styles/screens.css'];

/** A module's imports and re-exports that are still there once it is compiled, in order. */
function imported(file: string): { from: string; reexport: boolean }[] {
  const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  const statements = code.matchAll(/^(import|export)\s+(type\s+)?(?:[\w*{}\s,]+?\s+from\s+)?'(\.[^']*)'/gm);
  return [...statements].filter((m) => !m[2]).map((m) => ({ from: m[3], reexport: m[1] === 'export' }));
}

function find(from: string, request: string): string {
  const at = resolve(dirname(from), request.replace(/\?.*$/, ''));
  const found = [at, `${at}.ts`, `${at}.tsx`, resolve(at, 'index.ts')].find(
    (path) => existsSync(path) && /\.(tsx?|css|json|mjs)$/.test(path),
  );
  if (!found) throw new Error(`${from} imports '${request}', which is not there`);
  return found;
}

/** The module and everything it imports, each after what it imports itself: the order the one file has them. */
export function modulesOf(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  if (!/\.tsx?$/.test(file)) return [file];
  return [...imported(file).flatMap((i) => modulesOf(find(file, i.from), seen)), file];
}

/** The part a module's styles go out under: its folder, or in lib/ its own name. */
function partName(src: string, file: string): string {
  const [top, folder] = relative(src, file).split(sep);
  return top === 'lib' ? basename(file).replace(/\.tsx?$/, '') : top === 'brand' || top === 'components' || top === 'patterns' ? folder : '';
}

/**
 * For each part, the stylesheets it needs, as paths under src/, in the order
 * the one stylesheet has them. A part is a component the entry hands out and
 * that has styles.
 */
export function styleParts(src: string): Map<string, string[]> {
  const entry = resolve(src, 'index.ts');
  const styles = (files: string[]) =>
    files.filter((f) => f.endsWith('.css')).map((f) => relative(src, f).split(sep).join('/'));
  const order = styles(modulesOf(entry));
  const needs = new Map<string, Set<string>>();
  for (const { from, reexport } of imported(entry)) {
    if (!reexport) continue;
    const file = find(entry, from);
    const name = partName(src, file);
    if (!name) continue;
    const sheets = styles(modulesOf(file)).filter((s) => !BASE.includes(s));
    if (!sheets.length) continue;
    const all = needs.get(name) ?? new Set<string>();
    sheets.forEach((s) => all.add(s));
    needs.set(name, all);
  }
  return new Map(
    [...needs].map(([name, sheets]) => [name, order.filter((s) => BASE.includes(s) || sheets.has(s))]),
  );
}
