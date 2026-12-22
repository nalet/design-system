import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE, modulesOf, styleParts } from './style-parts';

const src = resolve(__dirname, '../src');
const parts = styleParts(src);
const files = readdirSync(src, { recursive: true }).map((f) => String(f).split(sep).join('/'));

/** the block of a class: "nc-btn" of "nc-btn--lg", "nc-select-list" of "nc-select-list__row". */
const blockOf = (cls: string) => cls.split(/__|--/)[0];

/** which sheets style a block in its own right: a selector that starts with it. */
const homes = new Map<string, Set<string>>();
for (const sheet of files.filter((f) => f.endsWith('.css') && f !== 'styles/screens.css')) {
  const css = readFileSync(join(src, sheet), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const rule of css.matchAll(/([^{}]+)\{/g)) {
    for (const selector of rule[1].split(',')) {
      const first = selector.trim().replace(/^(\[data-nc-screen[^\]]*\]\s*)+/, '').match(/^\.(nc-[a-z0-9_-]+)/i);
      if (first) homes.set(blockOf(first[1]), (homes.get(blockOf(first[1])) ?? new Set()).add(sheet));
    }
  }
}

describe('the stylesheets of one component', () => {
  it('has a part for every component with styles, each starting with the base', () => {
    expect([...parts.keys()]).toEqual(expect.arrayContaining(['FilterBar', 'MultiSelect', 'Select', 'TopBar']));
    for (const list of parts.values()) expect(list.slice(0, BASE.length)).toEqual(BASE);
  });

  it('gives a filter bar the sheets of what it is made of, each after the ones it overrides', () => {
    const list = parts.get('FilterBar')!;
    expect(new Set(list.slice(BASE.length))).toEqual(
      new Set([
        'components/Input/Input.css',
        'components/Select/Select.css',
        // a button draws a spinner while it is loading.
        'components/Spinner/Spinner.css',
        'components/Button/Button.css',
        'components/Checkbox/Checkbox.css',
        'lib/a11y.css',
        'components/MultiSelect/MultiSelect.css',
        'components/FilterBar/FilterBar.css',
      ]),
    );
    expect(list[list.length - 1]).toBe('components/FilterBar/FilterBar.css');
    expect(list.indexOf('components/MultiSelect/MultiSelect.css')).toBeGreaterThan(list.indexOf('components/Checkbox/Checkbox.css'));
  });

  // a component that draws another's class without importing it would look
  // right with the one stylesheet and wrong with its part.
  it.each([...parts.keys()])('styles every class %s draws', (name) => {
    const list = parts.get(name)!;
    const modules = files
      .filter((f) => /\.tsx$/.test(f) && !/\.(test|stories)\.tsx$/.test(f))
      .filter((f) => f.split('/')[1]?.replace(/\.tsx$/, '') === name)
      .map((f) => join(src, f));
    const drawn = new Set(
      modules
        .flatMap((f) => modulesOf(f))
        .filter((f) => /\.tsx?$/.test(f))
        .flatMap((f) => {
          const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
          // the names a class is given by, not the ".nc-…" of a search for one the app passes in.
          return [...code.matchAll(/['"` ]nc-[a-z0-9]+(?:-[a-z0-9]+)*/g)].map((m) => blockOf(m[0].slice(1)));
        }),
    );
    expect(modules.length).toBeGreaterThan(0);
    const unstyled = [...drawn].filter((block) => {
      const home = homes.get(block);
      return home && ![...home].some((sheet) => list.includes(sheet));
    });
    expect(unstyled).toEqual([]);
  });
});
