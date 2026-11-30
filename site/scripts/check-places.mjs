// fails when a build of the published docs isn't whole, or leaks into another.
//
//   node site/scripts/check-places.mjs           site/published, as site/scripts/place-build.mjs filled it
//   node site/scripts/check-places.mjs <folder>  another folder filled the same way
//
// site/versions.json says which builds there are and where: main's, each
// release at its own place, and the newest release once more at the root.
// for each of them:
//   - its start page exists;
//   - no file has an address left to move: moving it again changes nothing
//     (html, css and scripts alike, so a path inside a bundle counts too);
//   - every href and src of every page stays inside its own place and names a
//     file that is there. so main's pages link only into main's place, a
//     release's only into its own, and the root neither into main's nor into
//     a release's. the ways across are the switcher's script and list, and
//     the pieces of a page that name other places on purpose (the note across
//     the top, the tables of the versions page); those are checked to lead
//     somewhere;
//   - every page loads the switcher;
//   - every page of the newest release at the root has a canonical link to
//     the same page at the release's own address;
//   - every page of main asks search engines not to list it.
// and the switcher's script and its list are at the root, and so is a versions
// page: the newest release's own, or main's copy standing in for it, which is
// checked as main's page.
// stdlib only.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, ORIGIN, OWN, STAND_IN, VERSIONS_PAGE, addressOf, copies, placeOf, placesOf, problems, relocate, whereIs, withoutPlaces } from '../versions.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const DIST = resolve(process.argv[2] ?? join(ROOT, 'site/published'));
const TEXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.txt', '.xml', '.svg', '.webmanifest']);
const SKIP = /^(mailto:|tel:|javascript:|data:|blob:)/;
const CANONICAL = /<link\b(?=[^>]*\brel=["']?canonical\b)[^>]*>/i;
const NOINDEX = /<meta\b(?=[^>]*\bname=["']?robots\b)[^>]*\bnoindex\b[^>]*>/i;
const SWITCHER = new RegExp(`<script\\b[^>]*\\bsrc="${BASE}${OWN[0].replace('.', '\\.')}"`);

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
function report(summary) {
  console.error(errors.map((e) => `  ✗ ${e}`).join('\n'));
  console.error(`\n${summary}`);
  process.exit(1);
}

const data = JSON.parse(readFileSync(join(ROOT, 'site/versions.json'), 'utf8'));
for (const problem of problems(data)) fail('site/versions.json', problem);
if (errors.length) report('site/versions.json is wrong.');
if (!existsSync(DIST)) {
  console.error(`${DIST} is missing: put the builds in it first (npm run site:place).`);
  process.exit(1);
}
const { places } = data;
const builds = copies(data);

/** the place a path under the base is in: "v/0.4.0/", "next/", or "" for the root. */
const placeAt = (rel) => whereIs(rel, places)?.prefix ?? null;
const isOwn = (rel) => OWN.includes(rel);
const canonicalOf = (html) => /\bhref="([^"]*)"/.exec(CANONICAL.exec(html)?.[0] ?? '')?.[1];
const under = (path) => relative(DIST, path).split(sep).join('/');

function walk(dir, keep, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, keep, found);
    else if (keep(path)) found.push(path);
  }
  return found;
}

/** the file an address is served from, or null. */
function fileFor(pathname) {
  if (!pathname.startsWith(BASE)) return null;
  const rel = decodeURIComponent(pathname.slice(BASE.length));
  const candidates = rel === '' || rel.endsWith('/') ? [join(DIST, rel, 'index.html')] : [join(DIST, rel), join(DIST, rel, 'index.html')];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
}

/** every href and src of a page that names this site, as [written, url]. */
function links(html, pageUrl) {
  // inline scripts and json can hold strings that look like attributes.
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (s) => (/\ssrc=/.test(s.slice(0, s.indexOf('>'))) ? s.slice(0, s.indexOf('>') + 1) : ''));
  const found = [];
  for (const m of markup.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const raw = m[1].replace(/&amp;/g, '&');
    if (!raw || SKIP.test(raw)) continue;
    let url = null;
    try {
      url = new URL(raw, pageUrl);
    } catch {
      // unreadable: counted as a link that leads nowhere.
    }
    if (!url || url.origin === ORIGIN) found.push([raw, url]);
  }
  return found;
}

let pageCount = 0;
let linkCount = 0;

/** one page: its links stay in `place`, and the pieces that name other places lead somewhere. */
function checkPage(rel, whole, place) {
  pageCount++;
  const pageUrl = new URL(addressOf(rel, ''), ORIGIN);
  for (const [raw, url] of links(withoutPlaces(whole).replace(CANONICAL, ''), pageUrl)) {
    linkCount++;
    // a place on the page itself: it goes nowhere else.
    if (url && url.pathname === pageUrl.pathname) continue;
    const to = url && url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length) : null;
    if (to === null) fail(rel, `${raw} points outside ${BASE}`);
    else if (!isOwn(to) && placeAt(to) !== place) fail(rel, `${raw} leaves ${BASE}${place}`);
    else if (!fileFor(url.pathname)) fail(rel, `no page at ${url.pathname}`);
  }
  for (const [raw, url] of links(placesOf(whole), pageUrl)) {
    linkCount++;
    if (!url || !fileFor(url.pathname)) fail(rel, `${raw} leads nowhere`);
  }
  if (/<head\b/i.test(whole) && !SWITCHER.test(whole)) fail(rel, "doesn't load the version switcher");
}

for (const build of builds) {
  const name = `${BASE}${build.place} (${build.version ?? 'main'})`;
  const dir = join(DIST, build.place);
  if (!existsSync(join(dir, 'index.html'))) {
    fail(name, 'its start page is missing');
    continue;
  }
  // the root holds the other places and the switcher's own files: they are not part of its build.
  for (const file of walk(dir, (path) => placeAt(under(path)) === build.place && !isOwn(under(path)))) {
    const rel = under(file);
    if (!TEXT.has(extname(file)) || rel.startsWith(`${build.place}pagefind/`)) continue;
    const isPage = file.endsWith('.html');
    const whole = readFileSync(file, 'utf8');
    // main's versions page standing in for this build's: checked below, as main's.
    if (isPage && whole.endsWith(STAND_IN)) continue;
    const text = isPage ? withoutPlaces(whole).replace(CANONICAL, '') : whole;
    if (relocate(text, { to: build.place, places }) !== text) fail(rel, `still has an address outside ${BASE}${build.place}`);
    if (!isPage) continue;
    checkPage(rel, whole, build.place);
    if (build.at === 'newest') {
      const wanted = ORIGIN + addressOf(rel.slice(build.place.length), placeOf(places, build.version));
      if (canonicalOf(whole) !== wanted) fail(rel, `its canonical link is ${canonicalOf(whole) ?? 'missing'}, not ${wanted}`);
    }
    if (build.at === 'unreleased' && !NOINDEX.test(whole)) fail(rel, "is unreleased work, and doesn't ask search engines not to list it");
  }
}

// ---- the switcher's own files, and the versions page the notes lead to -------
for (const own of OWN) {
  if (!existsSync(join(DIST, own))) fail(`${BASE}${own}`, 'is missing at the root');
}
const listed = `${places.newest}${VERSIONS_PAGE}index.html`;
if (!existsSync(join(DIST, listed))) {
  fail(`${BASE}${places.newest}${VERSIONS_PAGE}`, 'is missing: the notes lead to it');
} else {
  const whole = readFileSync(join(DIST, listed), 'utf8');
  if (whole.endsWith(STAND_IN)) {
    // main's copy: outside its tables it links into main's place, and it is the page of this address.
    checkPage(listed, whole, places.unreleased);
    const wanted = ORIGIN + BASE + places.newest + VERSIONS_PAGE;
    if (canonicalOf(whole) !== wanted) fail(listed, `its canonical link is ${canonicalOf(whole) ?? 'missing'}, not ${wanted}`);
    if (NOINDEX.test(whole)) fail(listed, 'stands in at the root, and asks search engines not to list it');
  }
}

if (errors.length) report(`${errors.length} wrong in ${builds.length} builds.`);
console.log(
  `${builds.length} builds (${builds.map((b) => `${BASE}${b.place} is ${b.version ?? 'main'}`).join(', ')}): ` +
    `${pageCount} pages and ${linkCount} links stay inside their place and resolve.`,
);
