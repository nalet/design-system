// puts one build of the docs at its place in the folder that is published.
//
//   node site/scripts/place-build.mjs unreleased --out site/published
//   node site/scripts/place-build.mjs 0.4.0 --checkout ../v0.4.0 --out site/published
//   node site/scripts/place-build.mjs 0.4.0 --checkout ../v0.4.0 --out site/published --built
//
//   unreleased   main's build, as `npm run site:build` and `npm run site:react`
//                left it in site/dist
//   <version>    a release listed in site/versions.json, built here from
//   --checkout   a checkout of its tag with its dependencies installed (npm ci)
//   --built      the checkout holds its build already: only place it
//   --out        the folder that is published. start with an empty one: a
//                place is emptied before a build goes in, but the root can't be.
//                put the releases in before main: see 7.
//
// the places are site/versions.json's. today main goes to <out>/next/, every
// release to <out>/v/<version>/, and the newest release once more to <out>/
// itself. run it from a checkout of main with its tokens built
// (npm run build-tokens): the note's style takes its values from them.
//
// what it does:
//   1. builds a release the way its kind builds. "guidelines": the tokens,
//      the astro site into site/dist, the storybook into site/dist/react.
//      "storybook": the tokens and the storybook. a storybook takes its base
//      from STORYBOOK_BASE_PATH: it is built for the release's own place, or
//      for the root when the release is the newest and goes to two places.
//   2. for each place the build goes to: copies it, and moves every address in
//      it there (`relocate` in site/versions.mjs). the copy at the root keeps
//      its addresses.
//   3. takes the switcher's script and its list out. they belong to no
//      version: main's are put at the root, a release's are dropped.
//   4. gives every page of the newest release at the root a canonical link to
//      the same page at the release's own address, and asks search engines
//      not to list main's pages: they are unreleased work.
//   5. writes the note and the switcher's script tag into every page, unless
//      the page loads the switcher itself. the note keeps a place for the
//      select where the page's own bar has none.
//   6. builds the search index of a guidelines site with the build's own
//      pagefind, after all of that and with nothing else in the folder: its
//      results stay inside the copy.
//   7. for main: where the newest release's place has no versions page, as
//      with a release from before that page existed, main's copy stands in
//      there, marked as that. a release that has the page writes its own over it.
// stdlib only.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, ORIGIN, OWN, STAND_IN, VERSIONS_PAGE, addressOf, copies, placeOf, problems, relocate, withCanonical, withNoindex } from '../versions.mjs';
import { FRAME, note, scriptTag, style } from '../switcher.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TEXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.txt', '.xml', '.svg', '.webmanifest']);

function stop(message) {
  console.error(`place-build: ${message}`);
  process.exit(1);
}

// ---- what to place ---------------------------------------------------------
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const checkoutArg = flag('--checkout');
const outArg = flag('--out');
const built = args.includes('--built');
const what = args.find((a) => !a.startsWith('--'));
if (!what || !outArg || (what !== 'unreleased' && !checkoutArg)) {
  stop('usage: node site/scripts/place-build.mjs unreleased --out <dir>\n       node site/scripts/place-build.mjs <version> --checkout <dir> --out <dir> [--built]');
}
const out = resolve(outArg);

const data = JSON.parse(readFileSync(join(ROOT, 'site/versions.json'), 'utf8'));
const wrong = problems(data);
if (wrong.length) stop(`site/versions.json: ${wrong.join('; ')}`);
const { places } = data;
const [newest] = data.versions;
const mine = copies(data).filter((c) => (what === 'unreleased' ? c.at === 'unreleased' : c.version === what));
if (mine.length === 0) stop(`site/versions.json lists no version ${what}`);
const entry = mine.find((c) => c.at === 'release') ?? null;
const kind = entry ? entry.kind : 'guidelines';
const checkout = entry ? resolve(checkoutArg) : ROOT;

const TOKENS = join(ROOT, 'src/styles/tokens.css');
if (!existsSync(TOKENS)) stop('src/styles/tokens.css is missing: run `npm run build-tokens` first');
const css = style(readFileSync(TOKENS, 'utf8'));

// ---- 1. build a release ----------------------------------------------------
function run(command, commandArgs, env = {}) {
  console.log(`\n$ ${command} ${commandArgs.join(' ')}`);
  const done = spawnSync(command, commandArgs, { cwd: checkout, stdio: 'inherit', env: { ...process.env, ...env } });
  if (done.status !== 0) stop(`${command} ${commandArgs[0]} failed in ${checkout}`);
}
const bin = (name) => join(checkout, 'node_modules/.bin', name);

const output = join(checkout, kind === 'guidelines' ? 'site/dist' : 'storybook-static');
// where the storybook's own files are, inside the build, and the place it is built for.
const storybookIn = kind === 'guidelines' ? 'react/' : '';
const storybookFor = !entry || mine.length > 1 ? '' : entry.place;

if (entry) {
  if (!existsSync(join(checkout, 'package.json'))) stop(`${checkout} is not a checkout`);
  const has = JSON.parse(readFileSync(join(checkout, 'package.json'), 'utf8')).version;
  if (has !== entry.version) stop(`${checkout} is version ${has}, not ${entry.version}: check out ${entry.tag}`);
  if (!built) {
    if (!existsSync(join(checkout, 'node_modules'))) stop(`${checkout} has no node_modules: run \`npm ci\` in it first`);
    const storybook = (dir) =>
      run(bin('storybook'), ['build', '--quiet', '--output-dir', dir], {
        STORYBOOK_BASE_PATH: BASE + storybookFor + storybookIn,
        STORYBOOK_DISABLE_TELEMETRY: '1',
      });
    run('npm', ['run', 'build-tokens']);
    if (kind === 'guidelines') {
      // a build that is a release says so in its footer: see site/src/data/site.ts.
      run(bin('astro'), ['build', '--root', 'site'], { ASTRO_TELEMETRY_DISABLED: '1', PUBLIC_SITE_RELEASE: entry.version });
      storybook('site/dist/react');
    } else {
      storybook('storybook-static');
    }
  }
}
if (!existsSync(join(output, 'index.html'))) {
  stop(`${output} has no index.html: ${entry ? 'the build left nothing to place' : 'run `npm run site:build` and `npm run site:react` first'}`);
}
const canvas = join(output, storybookIn, 'iframe.html');
if (!existsSync(canvas) || !readFileSync(canvas, 'utf8').includes(`"${BASE}${storybookFor}${storybookIn}assets/`)) {
  stop(`the storybook in ${output} isn't built for ${BASE}${storybookFor}${storybookIn}: build it again${built ? ', without --built' : ''}`);
}
if (out === output || out.startsWith(output + sep)) stop(`--out can't be ${out}: that is the build itself`);

// ---- 2. to 6. place it -----------------------------------------------------
function walk(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, found);
    else found.push(path);
  }
  return found;
}

/** rewrites every text file under dir; returns how many changed. */
function rewrite(dir, change) {
  let changed = 0;
  for (const file of walk(dir)) {
    if (!TEXT.has(extname(file))) continue;
    const text = readFileSync(file, 'utf8');
    const next = change(text, relative(dir, file).split(sep).join('/'));
    if (next === text) continue;
    writeFileSync(file, next);
    changed++;
  }
  return changed;
}

const loadsSwitcher = new RegExp(`<script\\b[^>]*\\bsrc="${BASE}${OWN[0].replace('.', '\\.')}"`);
/** a storybook's frame fills the window; a story's canvas is shown inside it and gets no note. */
const isFrame = (html) => html.includes('sb-manager/') && /\bid="root"/.test(html);
const isCanvas = (html) => /\bid="storybook-root"/.test(html);
/** the versions page, as a file of a build. */
const versionsFile = `${VERSIONS_PAGE}index.html`;

for (const copy of mine) {
  const name = `${entry ? entry.version : 'main'} at ${BASE}${copy.place}`;
  const stage = mkdtempSync(join(tmpdir(), 'ds-place-'));
  cpSync(output, stage, { recursive: true });
  // a search index made before the move is of no use after it.
  rmSync(join(stage, 'pagefind'), { recursive: true, force: true });

  const moved = rewrite(stage, (text) => relocate(text, { to: copy.place, places }));

  // the switcher's own: main's are published at the root; where main is the root, they are there already.
  const own = mkdtempSync(join(tmpdir(), 'ds-own-'));
  for (const file of entry || copy.place !== '' ? OWN : []) {
    if (!existsSync(join(stage, file))) continue;
    if (!entry) cpSync(join(stage, file), join(own, file));
    rmSync(join(stage, file));
  }
  // main's versions page as it stands in for the newest release's: moved like the rest of main, at the root's address.
  const standIn =
    !entry && existsSync(join(stage, versionsFile))
      ? withCanonical(readFileSync(join(stage, versionsFile), 'utf8'), ORIGIN + BASE + places.newest + VERSIONS_PAGE) + STAND_IN
      : null;

  const pages = rewrite(stage, (html, file) => {
    if (!file.endsWith('.html')) return html;
    let page = html;
    if (copy.at === 'newest') page = withCanonical(page, ORIGIN + addressOf(file, placeOf(places, entry.version)));
    if (copy.at === 'unreleased') page = withNoindex(page);
    if (/<body\b/i.test(page) && !isCanvas(page)) {
      const line = note({
        at: copy.at,
        entry,
        newest,
        places,
        base: BASE,
        path: addressOf(file, '', ''),
        app: isFrame(page),
        select: !/\bdata-ds-versions\b/.test(page),
      });
      // a storybook's frame fills the window: its body is told to make room for the note.
      if (isFrame(page)) page = page.replace(/<body\b/i, () => `<body ${FRAME}`);
      // after the skip link when the page starts with one, so that stays the first stop.
      page = page.replace(/<body\b[^>]*>(\s*<a\b[^>]*\bclass="[^"]*\bds-skip\b[^"]*"[^>]*>[\s\S]*?<\/a>)?/i, (start) => start + line);
      page = page.replace(/<\/head>/i, () => `<style>${css}</style></head>`);
    }
    if (!loadsSwitcher.test(page)) page = page.replace(/<\/head>/i, () => `${scriptTag(BASE)}</head>`);
    return page;
  });

  if (kind === 'guidelines') run(bin('pagefind'), ['--site', stage, '--output-subdir', 'pagefind']);

  const dir = join(out, copy.place);
  // the root holds the other places: it is never emptied.
  if (copy.place !== '') rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(stage, dir, { recursive: true });
  for (const file of OWN) {
    if (existsSync(join(own, file))) cpSync(join(own, file), join(out, file));
  }
  const there = join(out, places.newest, versionsFile);
  if (standIn !== null && (!existsSync(there) || readFileSync(there, 'utf8').endsWith(STAND_IN))) {
    mkdirSync(dirname(there), { recursive: true });
    writeFileSync(there, standIn);
    console.log(`\nmain's versions page stands in at ${BASE}${places.newest}${VERSIONS_PAGE}: the newest release has none`);
  }
  rmSync(stage, { recursive: true, force: true });
  rmSync(own, { recursive: true, force: true });
  if (!existsSync(join(dir, 'index.html'))) stop(`${dir} has no start page`);
  console.log(`\n${name}: addresses moved in ${moved} files, the note and the switcher in ${pages} pages, in ${relative(process.cwd(), dir) || '.'}`);
}
