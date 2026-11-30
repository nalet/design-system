// every release keeps its documentation, at an address of its own.
//
// site/versions.json is the one place that says which build is published
// where, as paths under the site's base:
//
//   places.newest      ""              the newest release; the root moves on with every release
//   places.unreleased  "next/"         the build of main
//   places.release     "v/{version}/"  each release, the newest too; it never changes
//
// and it lists the releases, newest first: version, tag, date, and kind, which
// is how the tag builds. "guidelines" is the astro site with the react subsite
// in react/; "storybook" is the storybook alone, as the site was until 0.3.0.
//
// every build is made for the root and moved to its place by `relocate`,
// which rewrites its addresses. nothing else knows a place by name:
// site/scripts/place-build.mjs, the checks, the switcher and the versions page
// read `places`, so which build sits where is a change of that block.
//
// every build keeps all of its pages, the versions page too. only the
// switcher's script and its list belong to no build: see OWN.
//
// no imports, and no reading of files: the scripts, the pages and the tests
// pass the data in. site/versions.test.ts checks every function here.

export const BASE = '/design-system/';
export const ORIGIN = 'https://nalet.github.io';

/**
 * the page that lists every version, inside a build. every build that has it
 * keeps its own copy, like any other page; the note's "all versions" leads to
 * the copy in the newest release's place.
 */
export const VERSIONS_PAGE = 'get-started/versions/';

/**
 * the mark on main's copy of the versions page where it stands in for the
 * newest release's: a release from before the page existed has none, and the
 * notes still need the list. it goes when a release that has the page takes
 * the place.
 */
export const STAND_IN = '<!--ds-stand-in-->';

/**
 * the switcher's own addresses, relative to the base: its script and its
 * list. they belong to no version. main's build makes them, and they are
 * published once, at the root, so a page of any release loads the script and
 * the list as they are today.
 */
export const OWN = ['versions.js', 'versions.json'];

/**
 * marks around a piece of a page that names other builds' places on purpose:
 * the note across the top of a page, the tables of the versions page. moving
 * the page leaves them as they are, and the checks don't count their links as
 * the page's own.
 */
export const PLACES_START = '<!--ds-places-->';
export const PLACES_END = '<!--/ds-places-->';
const PLACES_BLOCK = /<!--ds-places-->[\s\S]*?<!--\/ds-places-->/g;

/** a page without the pieces that name other builds' places. */
export const withoutPlaces = (html) => html.replace(PLACES_BLOCK, '');
/** those pieces alone. */
export const placesOf = (html) => (html.match(PLACES_BLOCK) ?? []).join('');

const KINDS = ['guidelines', 'storybook'];
/** a character that continues a path segment. */
const SEGMENT = /[\w.~%-]/;
/** a character an address can't follow: what stands before it belongs to the same url. */
const INSIDE_URL = /[\w.~%@/-]/;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bare = (place) => place.replace(/\/$/, '');
const numbers = (version) => version.split('.').map(Number);

/** what is wrong with the data, as a list of sentences; empty when it is right. */
export function problems(data) {
  const found = [];
  const places = data?.places ?? {};
  for (const key of ['unreleased', 'newest', 'release']) {
    if (typeof places[key] !== 'string') found.push(`places.${key} is missing`);
    else if (places[key] !== '' && !places[key].endsWith('/')) found.push(`places.${key} must end with a slash`);
  }
  if (typeof places.release === 'string' && places.release.split('{version}').length !== 2) {
    found.push('places.release must name {version} once');
  }
  if (found.length === 0 && places.unreleased === places.newest) found.push('places.unreleased and places.newest are the same place');
  const versions = Array.isArray(data?.versions) ? data.versions : [];
  if (versions.length === 0) found.push('versions lists no release');
  versions.forEach((v, i) => {
    const name = v.version ?? `entry ${i + 1}`;
    const plain = /^\d+\.\d+\.\d+$/;
    if (!plain.test(v.version ?? '')) found.push(`${name}: version must be three numbers, such as 0.4.0`);
    if (v.tag !== `v${v.version}`) found.push(`${name}: tag must be v${v.version}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.released ?? '')) found.push(`${name}: released must be a date, such as 2026-11-06`);
    if (!KINDS.includes(v.kind)) found.push(`${name}: kind must be one of ${KINDS.join(', ')}`);
    const next = versions[i + 1];
    if (next && plain.test(v.version ?? '') && plain.test(next.version ?? '')) {
      const [a, b] = [numbers(v.version), numbers(next.version)];
      if ((a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) <= 0) found.push(`${name}: the releases are listed newest first, each once`);
    }
  });
  return found;
}

/** a release's own place: placeOf(places, '0.4.0') -> "v/0.4.0/". */
export const placeOf = (places, version) => places.release.replace('{version}', version);

/**
 * every build the site publishes, and where: main's, each release at its own
 * place, and the newest release once more at the place that moves.
 *
 * @returns {{ at: 'unreleased' | 'release' | 'newest', place: string, version: string | null, tag?: string, released?: string, kind?: string }[]}
 */
export function copies(data) {
  const [newest] = data.versions;
  return [
    { at: 'unreleased', place: data.places.unreleased, version: null },
    ...data.versions.map((v) => ({ ...v, at: 'release', place: placeOf(data.places, v.version) })),
    ...(newest ? [{ ...newest, at: 'newest', place: data.places.newest }] : []),
  ];
}

/** the address of a built file: "patterns/top-bar/index.html" at "v/0.4.0/" is /design-system/v/0.4.0/patterns/top-bar/. */
export const addressOf = (file, place, base = BASE) => base + place + file.replace(/(^|\/)index\.html$/, '$1');

/**
 * which build a path belongs to, and the page's path inside that build; null
 * when it is in none. self-contained on purpose: the switcher inlines its
 * source.
 *
 * @param {string} rel  the path after the base: "v/0.4.0/patterns/top-bar/"
 * @param {{ unreleased: string, newest: string, release: string }} places
 * @returns {{ build: 'release' | 'newest' | 'unreleased', version: string | null, prefix: string, rest: string } | null}
 */
export function whereIs(rel, places) {
  var cut = places.release.split('{version}');
  if (rel.indexOf(cut[0]) === 0) {
    var m = /^\d+\.\d+\.\d+[0-9A-Za-z.+-]*/.exec(rel.slice(cut[0].length));
    var end = m ? cut[0].length + m[0].length : 0;
    if (m && rel.indexOf(cut[1], end) === end) {
      end += cut[1].length;
      return { build: 'release', version: m[0], prefix: rel.slice(0, end), rest: rel.slice(end) };
    }
  }
  // the longer prefix first: the place at the root holds whatever is left.
  var moving = places.newest.length > places.unreleased.length ? ['newest', 'unreleased'] : ['unreleased', 'newest'];
  for (var i = 0; i < moving.length; i++) {
    var prefix = places[moving[i]];
    if (rel.indexOf(prefix) === 0) return { build: moving[i], version: null, prefix: prefix, rest: rel.slice(prefix.length) };
  }
  return null;
}

/**
 * a built file's text, moved from one place to another: every address that
 * points into the build gets the new prefix, and every other url stays.
 *
 * an address is the base where a url can start: after a quote, a bracket, an
 * equals sign or a space (href, src, srcset, css url(), a string in a script,
 * a meta refresh), or after this site's own origin. the base inside a longer
 * url is not one: github.com/nalet/design-system/, a release's download,
 * @nalet/design-system/tokens.css. text has no way to tell a link from a
 * mention, so a mention moves too, and stays true: "served at
 * /design-system/next/react/".
 *
 * moving away from the root leaves alone what already lives somewhere else:
 * the other builds' places, the target itself (so a second run changes
 * nothing), and the switcher's own addresses. a piece between PLACES_START
 * and PLACES_END is never touched.
 *
 * @param {string} text
 * @param {object} move
 * @param {string} move.to        where it goes: "v/0.4.0/", "next/", "current/", or "" for the root
 * @param {string} [move.from]    where it was built for; "" (the root) unless said
 * @param {{ unreleased: string, newest: string, release: string }} move.places
 * @param {string} [move.base]
 * @param {string} [move.origin]
 * @param {string[]} [move.own]
 * @returns {string}
 */
export function relocate(text, { from = '', to, places, base = BASE, origin = ORIGIN, own = OWN }) {
  if (from === to) return text;
  const root = bare(base);
  const host = origin.replace(/^[a-z]+:/, '');
  const path = (place) => root + (place ? '/' + bare(place) : '');
  // a slash may be written "\/" inside a script's string or pattern.
  const address = new RegExp(path(from).split('/').map(escapeRe).join('(?:\\\\?/)') + '(?![\\w.~%-])', 'g');
  // a place counts with or without its last slash: "/design-system/next" is main's start page too.
  const under = (rel, place) => place !== '' && rel.startsWith(bare(place)) && !SEGMENT.test(rel.charAt(bare(place).length));
  const cut = places.release.split('{version}').map(escapeRe);
  const released = new RegExp(`^${cut[0]}\\d+\\.\\d+\\.\\d+[0-9A-Za-z.+-]*${bare(cut[1])}(?![\\w.~%-])`);
  const stays = (rel) =>
    under(rel, to) ||
    released.test(rel) ||
    under(rel, places.unreleased) ||
    under(rel, places.newest) ||
    own.some((o) => rel.startsWith(o) && !SEGMENT.test(rel.charAt(o.length)));
  const move = (piece) =>
    piece.replace(address, (match, offset) => {
      const escaped = match[0] === '\\';
      const before = piece[offset - 1];
      // "/\/design-system\//": the slash before an escaped one opens a pattern, it isn't part of a path.
      const opensPattern = escaped && before === '/' && piece[offset - 2] !== '\\';
      if (before !== undefined && !opensPattern && INSIDE_URL.test(before)) {
        if (piece.slice(Math.max(0, offset - host.length), offset) !== host) return match;
        const lead = piece[offset - host.length - 1];
        if (lead !== undefined && lead !== ':' && INSIDE_URL.test(lead)) return match;
      }
      if (from === '') {
        const raw = piece.slice(offset + match.length, offset + match.length + 200);
        const tail = escaped ? raw.replace(/\\\//g, '/') : raw;
        if (tail[0] === '/' && stays(tail.slice(1))) return match;
      }
      return escaped ? path(to).replace(/\//g, '\\/') : path(to);
    });
  let moved = '';
  let last = 0;
  for (const block of text.matchAll(PLACES_BLOCK)) {
    moved += move(text.slice(last, block.index)) + block[0];
    last = block.index + block[0].length;
  }
  return moved + move(text.slice(last));
}

/**
 * a page with one canonical link: the one it has is replaced, or one is added
 * to its head. the copy of the newest release at the place that moves names
 * the same page at the release's own address, so the two are one page to a
 * search engine.
 */
export function withCanonical(html, href) {
  const tag = `<link rel="canonical" href="${href.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`;
  const had = /<link\b(?=[^>]*\brel=["']?canonical\b)[^>]*>/i;
  if (had.test(html)) return html.replace(had, () => tag);
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, () => `${tag}</head>`);
  return html;
}

/**
 * a page that asks search engines not to list it: main's pages are unreleased
 * work. a page that says so already stays as it is; another word to the
 * robots is replaced.
 */
export function withNoindex(html) {
  const tag = '<meta name="robots" content="noindex">';
  const had = /<meta\b(?=[^>]*\bname=["']?robots\b)[^>]*>/i;
  const has = had.exec(html);
  if (has) return /\bnoindex\b/i.test(has[0]) ? html : html.replace(had, () => tag);
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, () => `${tag}</head>`);
  return html;
}
