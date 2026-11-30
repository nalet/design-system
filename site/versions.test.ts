// every release keeps its documentation: site/versions.mjs moves a build to
// its place, site/switcher.mjs is what a reader sees of it. the published
// folder itself is checked by site/scripts/check-places.mjs.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import data from './versions.json';
import {
  BASE,
  ORIGIN,
  OWN,
  PLACES_END,
  PLACES_START,
  VERSIONS_PAGE,
  addressOf,
  copies,
  placeOf,
  placesOf,
  problems,
  relocate,
  whereIs,
  withCanonical,
  withNoindex,
  withoutPlaces,
} from './versions.mjs';
import { MOVED, STORIES_STAY, resolveOld } from './redirects.mjs';
import { STYLE, script, scriptTag, start, style } from './switcher.mjs';

// the tests bring their own list and places, so a release (a new entry in
// site/versions.json) or a swap of the places changes no test. the relocation
// and the switcher take the places as they are published and as they could be.
const places = { unreleased: 'next/', newest: '', release: 'v/{version}/' };
const mainAtRoot = { unreleased: '', newest: 'current/', release: 'v/{version}/' };
const releases = [
  { version: '0.4.0', tag: 'v0.4.0', released: '2026-11-06', kind: 'guidelines' },
  { version: '0.3.0', tag: 'v0.3.0', released: '2026-10-17', kind: 'storybook' },
  { version: '0.2.0', tag: 'v0.2.0', released: '2026-10-02', kind: 'storybook' },
];
const list = { places, versions: releases };
const to040 = (text: string) => relocate(text, { to: 'v/0.4.0/', places });
const toNext = (text: string) => relocate(text, { to: 'next/', places });

describe('site/versions.json', () => {
  it('is right', () => {
    expect(problems(data)).toEqual([]);
  });

  it('keeps every release it had, each with its tag, its date and how it builds', () => {
    const has = data.versions.map((v) => `${v.version} ${v.tag} ${v.released} ${v.kind}`);
    for (const release of releases) expect(has).toContain(`${release.version} ${release.tag} ${release.released} ${release.kind}`);
  });

  it("publishes main's build, every release at its own place, and the newest once more at the place that moves", () => {
    const published = copies(data).map((c) => `${c.place} ${c.version ?? 'main'} ${c.at}`);
    expect(published).toContain(`${data.places.unreleased} main unreleased`);
    expect(published).toContain(`${data.places.newest} ${data.versions[0].version} newest`);
    for (const v of data.versions) expect(published).toContain(`${placeOf(data.places, v.version)} ${v.version} release`);
    expect(published).toHaveLength(data.versions.length + 2);
    expect(new Set(copies(data).map((c) => c.place)).size).toBe(published.length);
  });
});

describe('a list of versions', () => {
  it("puts main's build under next/, each release under v/, and the newest once more at the root", () => {
    expect(copies(list).map((c) => `${BASE}${c.place} ${c.version ?? 'main'} ${c.at}`)).toEqual([
      '/design-system/next/ main unreleased',
      '/design-system/v/0.4.0/ 0.4.0 release',
      '/design-system/v/0.3.0/ 0.3.0 release',
      '/design-system/v/0.2.0/ 0.2.0 release',
      '/design-system/ 0.4.0 newest',
    ]);
  });

  it('moves the root to a new release by its entry alone', () => {
    const next = { places, versions: [{ version: '0.5.0', tag: 'v0.5.0', released: '2026-12-01', kind: 'guidelines' }, ...releases] };
    expect(problems(next)).toEqual([]);
    expect(copies(next).filter((c) => c.at === 'newest').map((c) => `${c.place}:${c.version}`)).toEqual([':0.5.0']);
    expect(copies(next).filter((c) => c.version === '0.4.0').map((c) => c.place)).toEqual(['v/0.4.0/']);
  });

  it('follows the places when the builds swap', () => {
    expect(copies({ places: mainAtRoot, versions: releases }).map((c) => `${c.place}:${c.version ?? 'main'}`)).toEqual([
      ':main',
      'v/0.4.0/:0.4.0',
      'v/0.3.0/:0.3.0',
      'v/0.2.0/:0.2.0',
      'current/:0.4.0',
    ]);
  });

  it('says what is wrong with a list', () => {
    const broken = {
      places: { unreleased: '', newest: 'current', release: 'v/' },
      versions: [
        { version: '0.3.0', tag: 'v0.3.0', released: '2026-10-17', kind: 'storybook' },
        { version: '0.4.0', tag: '0.4.0', released: 'november', kind: 'site' },
      ],
    };
    expect(problems(broken)).toEqual([
      'places.newest must end with a slash',
      'places.release must name {version} once',
      '0.3.0: the releases are listed newest first, each once',
      '0.4.0: tag must be v0.4.0',
      '0.4.0: released must be a date, such as 2026-11-06',
      '0.4.0: kind must be one of guidelines, storybook',
    ]);
    expect(problems({ places, versions: [] })).toEqual(['versions lists no release']);
    expect(problems({ places: { ...places, unreleased: '' }, versions: releases })).toEqual(['places.unreleased and places.newest are the same place']);
  });
});

describe('places', () => {
  it("names a release's own place and a file's address", () => {
    expect(placeOf(places, '0.4.0')).toBe('v/0.4.0/');
    expect(addressOf('patterns/top-bar/index.html', 'v/0.4.0/')).toBe('/design-system/v/0.4.0/patterns/top-bar/');
    expect(addressOf('index.html', 'next/')).toBe('/design-system/next/');
    expect(addressOf('index.html', '')).toBe('/design-system/');
    expect(addressOf('react/iframe.html', 'next/')).toBe('/design-system/next/react/iframe.html');
  });

  it('tells which build a path is in, and the page inside it', () => {
    expect(whereIs('patterns/top-bar/', places)).toEqual({ build: 'newest', version: null, prefix: '', rest: 'patterns/top-bar/' });
    expect(whereIs('', places)).toEqual({ build: 'newest', version: null, prefix: '', rest: '' });
    expect(whereIs('next/patterns/top-bar/', places)).toEqual({ build: 'unreleased', version: null, prefix: 'next/', rest: 'patterns/top-bar/' });
    expect(whereIs('v/0.4.0/patterns/top-bar/', places)).toEqual({ build: 'release', version: '0.4.0', prefix: 'v/0.4.0/', rest: 'patterns/top-bar/' });
    expect(whereIs('v/0.3.0/', places)).toEqual({ build: 'release', version: '0.3.0', prefix: 'v/0.3.0/', rest: '' });
    // a page whose name only starts like a place is the root's
    expect(whereIs('v/later/', places)?.build).toBe('newest');
    expect(whereIs('nextcloud/', places)?.build).toBe('newest');
  });

  it('follows the places when the builds swap', () => {
    expect(whereIs('patterns/top-bar/', mainAtRoot)).toEqual({ build: 'unreleased', version: null, prefix: '', rest: 'patterns/top-bar/' });
    expect(whereIs('current/react/', mainAtRoot)).toEqual({ build: 'newest', version: null, prefix: 'current/', rest: 'react/' });
    expect(whereIs('v/0.4.0/', mainAtRoot)?.build).toBe('release');
    expect(whereIs('patterns/', { unreleased: 'next/', newest: 'current/', release: 'v/{version}/' })).toBeNull();
  });
});

describe("moving a build to a release's place", () => {
  it('moves href and src', () => {
    expect(to040('<a href="/design-system/patterns/home-and-tiles/">home</a>')).toBe('<a href="/design-system/v/0.4.0/patterns/home-and-tiles/">home</a>');
    expect(to040('<a href="/design-system/">home</a>')).toBe('<a href="/design-system/v/0.4.0/">home</a>');
    expect(to040('<img src="/design-system/icons/nalet_128.png">')).toBe('<img src="/design-system/v/0.4.0/icons/nalet_128.png">');
    expect(to040("<script src='/design-system/_astro/page.js'></script>")).toBe("<script src='/design-system/v/0.4.0/_astro/page.js'></script>");
    expect(to040('<astro-island component-url="/design-system/_astro/Demo.js" renderer-url="/design-system/_astro/client.js">')).toBe(
      '<astro-island component-url="/design-system/v/0.4.0/_astro/Demo.js" renderer-url="/design-system/v/0.4.0/_astro/client.js">',
    );
  });

  it('moves every candidate of a srcset', () => {
    expect(to040('<img srcset="/design-system/a.png 1x, /design-system/a@2x.png 2x">')).toBe(
      '<img srcset="/design-system/v/0.4.0/a.png 1x, /design-system/v/0.4.0/a@2x.png 2x">',
    );
  });

  it('moves css url(), quoted or not', () => {
    expect(to040('src:url(/design-system/_astro/inter.woff2) format("woff2"),url("/design-system/_astro/inter.woff")')).toBe(
      'src:url(/design-system/v/0.4.0/_astro/inter.woff2) format("woff2"),url("/design-system/v/0.4.0/_astro/inter.woff")',
    );
    expect(to040("@import '/design-system/a.css';")).toBe("@import '/design-system/v/0.4.0/a.css';");
  });

  it('moves the strings of a script: quoted, in backticks, in json, the base alone', () => {
    expect(to040('function(e){return`/design-system/`+e}')).toBe('function(e){return`/design-system/v/0.4.0/`+e}');
    expect(to040('bundlePath = "/design-system/pagefind/";')).toBe('bundlePath = "/design-system/v/0.4.0/pagefind/";');
    expect(to040("const base='/design-system';")).toBe("const base='/design-system/v/0.4.0';");
    expect(to040('`/design-system/`.endsWith(`/`)?`/design-system/`:`/design-system//`')).toBe(
      '`/design-system/v/0.4.0/`.endsWith(`/`)?`/design-system/v/0.4.0/`:`/design-system/v/0.4.0//`',
    );
    expect(to040('props="{&quot;href&quot;:[0,&quot;/design-system/styles/colour/&quot;]}"')).toBe(
      'props="{&quot;href&quot;:[0,&quot;/design-system/v/0.4.0/styles/colour/&quot;]}"',
    );
  });

  it('moves a slash a script escaped', () => {
    expect(to040('path.replace(/^\\/design-system\\//,"")')).toBe('path.replace(/^\\/design-system\\/v\\/0.4.0\\//,"")');
    // right after the slash that opens the pattern
    expect(to040('x.replace(/\\/design-system\\//,"")')).toBe('x.replace(/\\/design-system\\/v\\/0.4.0\\//,"")');
    expect(to040(to040('x.replace(/\\/design-system\\//,"")'))).toBe('x.replace(/\\/design-system\\/v\\/0.4.0\\//,"")');
    expect(toNext('s.split(/\\/design-system\\/react\\//)')).toBe('s.split(/\\/design-system\\/next\\/react\\//)');
    // an escaped slash inside a longer address is not a start
    expect(to040('"https:\\/\\/github.com\\/nalet\\/design-system\\/"')).toBe('"https:\\/\\/github.com\\/nalet\\/design-system\\/"');
    expect(to040('/\\/nalet\\/design-system\\//')).toBe('/\\/nalet\\/design-system\\//');
    expect(to040('{"home":"\\/design-system\\/"}')).toBe('{"home":"\\/design-system\\/v\\/0.4.0\\/"}');
    expect(to040(to040('{"home":"\\/design-system\\/"}'))).toBe('{"home":"\\/design-system\\/v\\/0.4.0\\/"}');
  });

  it('moves a redirect and a meta refresh', () => {
    expect(to040('<meta http-equiv="refresh" content="0;url=/design-system/patterns/top-bar/">')).toBe(
      '<meta http-equiv="refresh" content="0;url=/design-system/v/0.4.0/patterns/top-bar/">',
    );
    expect(to040('Redirecting to: /design-system/components/status/')).toBe('Redirecting to: /design-system/v/0.4.0/components/status/');
  });

  it("moves an address written with the site's origin: the canonical link", () => {
    expect(to040('<link rel="canonical" href="https://nalet.github.io/design-system/patterns/top-bar/">')).toBe(
      '<link rel="canonical" href="https://nalet.github.io/design-system/v/0.4.0/patterns/top-bar/">',
    );
    expect(to040("brandUrl:'https://nalet.github.io/design-system/'")).toBe("brandUrl:'https://nalet.github.io/design-system/v/0.4.0/'");
    expect(to040('<a href="//nalet.github.io/design-system/">')).toBe('<a href="//nalet.github.io/design-system/v/0.4.0/">');
  });

  it("leaves the repository and a release's download alone", () => {
    for (const other of [
      '<a href="https://github.com/nalet/design-system">source</a>',
      '<a href="https://github.com/nalet/design-system/blob/main/tokens/tokens.json">tokens.json</a>',
      'npm i https://github.com/nalet/design-system/releases/download/v0.4.0/nalet-design-system-0.4.0.tgz',
      'git+https://github.com/nalet/design-system.git',
      "import '@nalet/design-system/tokens.css'",
      'from "@nalet/design-system"',
      '<a href="https://example.org/design-system/">another site</a>',
      '<a href="https://docs.nalet.github.io.example.org/design-system/">another host</a>',
      'the dev server on :4321/design-system/',
      '<a href="../design-system/">up and down again</a>',
      '<a href="/design-systems/">another path</a>',
      '<a href="/design-system-next/">another path</a>',
      'nalet.github.io/design-system',
    ]) {
      expect(to040(other)).toBe(other);
      expect(toNext(other)).toBe(other);
    }
  });

  it('leaves what already lives somewhere else alone, so a second run changes nothing', () => {
    for (const settled of [
      '<a href="/design-system/v/0.4.0/patterns/top-bar/">',
      '<a href="/design-system/v/0.3.0/">the release before</a>',
      '<a href="/design-system/next/">the unreleased work</a>',
      'return`/design-system/v/0.4.0/react/`+e',
      'https://nalet.github.io/design-system/v/0.4.0/',
    ]) {
      expect(to040(settled)).toBe(settled);
    }
    const page = '<a href="/design-system/">home</a> <img src="/design-system/icons/a.png"> <a href="https://nalet.github.io/design-system/react/">react</a>';
    expect(to040(to040(page))).toBe(to040(page));
  });

  it('changes nothing on a second run for the base without its last slash', () => {
    for (const [written, to040Once, toNextOnce] of [
      ['"/design-system"', '"/design-system/v/0.4.0"', '"/design-system/next"'],
      ['href="/design-system?x=1"', 'href="/design-system/v/0.4.0?x=1"', 'href="/design-system/next?x=1"'],
      ['href="/design-system#top"', 'href="/design-system/v/0.4.0#top"', 'href="/design-system/next#top"'],
      ['https://nalet.github.io/design-system', 'https://nalet.github.io/design-system/v/0.4.0', 'https://nalet.github.io/design-system/next'],
      ["base='/design-system';", "base='/design-system/v/0.4.0';", "base='/design-system/next';"],
    ]) {
      expect(to040(written)).toBe(to040Once);
      expect(to040(to040Once)).toBe(to040Once);
      expect(toNext(written)).toBe(toNextOnce);
      expect(toNext(toNextOnce)).toBe(toNextOnce);
    }
    // another build's place without its last slash stays too
    expect(toNext('"/design-system/v/0.4.0"')).toBe('"/design-system/v/0.4.0"');
    expect(to040('href="/design-system/next"')).toBe('href="/design-system/next"');
    // a page whose name only starts like the place is the build's own
    expect(toNext('href="/design-system/nextcloud/"')).toBe('href="/design-system/next/nextcloud/"');
    expect(toNext('href="/design-system/next.html"')).toBe('href="/design-system/next/next.html"');
  });

  it("leaves the switcher's own addresses at the root", () => {
    for (const own of [
      '<script defer src="/design-system/versions.js"></script>',
      'fetch("/design-system/versions.json")',
      '<script src="/design-system/versions.js?2"></script>',
    ]) {
      expect(to040(own)).toBe(own);
      expect(toNext(own)).toBe(own);
    }
    expect(OWN).toEqual(['versions.js', 'versions.json']);
    // a file that only starts the same way is the build's own
    expect(to040('<a href="/design-system/versions.jsonl">')).toBe('<a href="/design-system/v/0.4.0/versions.jsonl">');
  });

  it('moves the versions page with its build: every build keeps its own copy', () => {
    expect(VERSIONS_PAGE).toBe('get-started/versions/');
    expect(toNext('<a href="/design-system/get-started/versions/">versions</a>')).toBe('<a href="/design-system/next/get-started/versions/">versions</a>');
    expect(to040('<a href="/design-system/get-started/versions/#every-release">')).toBe('<a href="/design-system/v/0.4.0/get-started/versions/#every-release">');
    expect(toNext('<link rel="canonical" href="https://nalet.github.io/design-system/get-started/versions/">')).toBe(
      '<link rel="canonical" href="https://nalet.github.io/design-system/next/get-started/versions/">',
    );
  });

  it('leaves a piece that names other places on purpose as it is', () => {
    const table = `${PLACES_START}<a href="/design-system/">the newest release</a> <a href="/design-system/next/">unreleased</a>${PLACES_END}`;
    const page = `<a href="/design-system/styles/">styles</a>${table}<a href="/design-system/react/">react</a>${table}`;
    expect(toNext(page)).toBe(`<a href="/design-system/next/styles/">styles</a>${table}<a href="/design-system/next/react/">react</a>${table}`);
    expect(withoutPlaces(page)).toBe('<a href="/design-system/styles/">styles</a><a href="/design-system/react/">react</a>');
    expect(placesOf(page)).toBe(table + table);
  });
});

describe('moving a build to a place that is not a version', () => {
  it("moves main's build to next/", () => {
    expect(toNext('<a href="/design-system/patterns/top-bar/">')).toBe('<a href="/design-system/next/patterns/top-bar/">');
    expect(toNext('url(/design-system/_astro/inter.woff2)')).toBe('url(/design-system/next/_astro/inter.woff2)');
    expect(toNext('function(e){return`/design-system/react/`+e}')).toBe('function(e){return`/design-system/next/react/`+e}');
    expect(toNext('<link rel="canonical" href="https://nalet.github.io/design-system/patterns/top-bar/">')).toBe(
      '<link rel="canonical" href="https://nalet.github.io/design-system/next/patterns/top-bar/">',
    );
    expect(toNext('<a href="/design-system/v/0.4.0/">')).toBe('<a href="/design-system/v/0.4.0/">');
    expect(toNext(toNext('<a href="/design-system/react/">'))).toBe('<a href="/design-system/next/react/">');
  });

  it('moves a build to current/, where the places name it', () => {
    const toCurrent = (text: string) => relocate(text, { to: 'current/', places: mainAtRoot });
    expect(toCurrent('<a href="/design-system/patterns/top-bar/">')).toBe('<a href="/design-system/current/patterns/top-bar/">');
    expect(toCurrent('https://nalet.github.io/design-system/')).toBe('https://nalet.github.io/design-system/current/');
    expect(toCurrent(toCurrent('<a href="/design-system/react/">'))).toBe('<a href="/design-system/current/react/">');
    expect(toCurrent('<a href="/design-system/v/0.4.0/">')).toBe('<a href="/design-system/v/0.4.0/">');
  });

  it('keeps a build at the root as it is', () => {
    const page = '<a href="/design-system/styles/"> <a href="/design-system/v/0.4.0/"> https://nalet.github.io/design-system/';
    expect(relocate(page, { to: '', places })).toBe(page);
  });

  it('moves a build from one place to another, and to the root', () => {
    const toRoot = (text: string) => relocate(text, { from: 'v/0.4.0/', to: '', places });
    expect(toRoot('<a href="/design-system/v/0.4.0/styles/">')).toBe('<a href="/design-system/styles/">');
    expect(toRoot('"/design-system/v/0.4.0"')).toBe('"/design-system"');
    expect(toRoot('return`/design-system/v/0.4.0/react/`+e')).toBe('return`/design-system/react/`+e');
    expect(toRoot('<a href="/design-system/v/0.3.0/">')).toBe('<a href="/design-system/v/0.3.0/">');
    expect(toRoot('<a href="/design-system/v/0.4.01/">')).toBe('<a href="/design-system/v/0.4.01/">');
    expect(toRoot('https://github.com/nalet/design-system/v/0.4.0/')).toBe('https://github.com/nalet/design-system/v/0.4.0/');
    const toCurrent = (text: string) => relocate(text, { from: 'v/0.4.0/', to: 'current/', places: mainAtRoot });
    expect(toCurrent('<a href="/design-system/v/0.4.0/patterns/top-bar/">')).toBe('<a href="/design-system/current/patterns/top-bar/">');
    expect(toCurrent('https://nalet.github.io/design-system/v/0.4.0/')).toBe('https://nalet.github.io/design-system/current/');
    expect(toCurrent('<script src="/design-system/versions.js">')).toBe('<script src="/design-system/versions.js">');
  });

  it('takes another base and origin', () => {
    const moved = relocate('<a href="/docs/a/"> https://example.org/docs/b/ https://nalet.github.io/docs/c/', {
      to: 'v/1.0.0/',
      places,
      base: '/docs/',
      origin: 'https://example.org',
    });
    expect(moved).toBe('<a href="/docs/v/1.0.0/a/"> https://example.org/docs/v/1.0.0/b/ https://nalet.github.io/docs/c/');
  });
});

describe('the canonical link', () => {
  const fixed = `${ORIGIN}${BASE}v/0.4.0/patterns/top-bar/`;

  it('replaces the one a page has', () => {
    const page = '<head><title>top bar</title><link rel="canonical" href="https://nalet.github.io/design-system/patterns/top-bar/"><link rel="icon" href="a.png"></head>';
    expect(withCanonical(page, fixed)).toBe(`<head><title>top bar</title><link rel="canonical" href="${fixed}"><link rel="icon" href="a.png"></head>`);
    expect(withCanonical('<head><link href="x" rel=canonical /></head>', fixed)).toBe(`<head><link rel="canonical" href="${fixed}"></head>`);
  });

  it('adds one to a page that has none', () => {
    expect(withCanonical('<head><meta name="robots" content="noindex"></head><body></body>', fixed)).toBe(
      `<head><meta name="robots" content="noindex"><link rel="canonical" href="${fixed}"></head><body></body>`,
    );
  });

  it('writes one link, whatever the address holds', () => {
    const page = withCanonical('<head></head>', 'https://nalet.github.io/design-system/v/0.4.0/react/?path=/docs/a&b="c"');
    expect(page).toBe('<head><link rel="canonical" href="https://nalet.github.io/design-system/v/0.4.0/react/?path=/docs/a&amp;b=&quot;c&quot;"></head>');
    expect(withCanonical(withCanonical('<head></head>', fixed), fixed).match(/rel="canonical"/g)).toHaveLength(1);
  });

  it('names the same page at the release’s own address for a page at the root', () => {
    expect(ORIGIN + addressOf('patterns/top-bar/index.html', placeOf(places, '0.4.0'))).toBe(fixed);
    expect(ORIGIN + addressOf('index.html', placeOf(places, '0.4.0'))).toBe('https://nalet.github.io/design-system/v/0.4.0/');
  });

  it('leaves a file without a head as it is', () => {
    expect(withCanonical('<p>moved</p>', fixed)).toBe('<p>moved</p>');
  });
});

describe("asking search engines not to list main's pages", () => {
  it('adds the word to a page that has none', () => {
    expect(withNoindex('<head><title>top bar</title></head><body></body>')).toBe('<head><title>top bar</title><meta name="robots" content="noindex"></head><body></body>');
  });

  it('leaves a page that says so as it is, and says it once', () => {
    const page = '<head><meta name="robots" content="noindex" /><title>search</title></head>';
    expect(withNoindex(page)).toBe(page);
    expect(withNoindex(withNoindex('<head></head>')).match(/noindex/g)).toHaveLength(1);
  });

  it('replaces another word to the robots', () => {
    expect(withNoindex('<head><meta content="index, follow" name="robots"></head>')).toBe('<head><meta name="robots" content="noindex"></head>');
  });

  it('leaves a file without a head as it is', () => {
    expect(withNoindex('<p>moved</p>')).toBe('<p>moved</p>');
  });
});

describe("the switcher's style", () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  /** the declarations of the rule that has this selector to itself. */
  const rule = (css: string, selector: string) => new RegExp(`^${selector.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`, 'm').exec(css)?.[1] ?? '';
  const declarations = (block: string) => Object.fromEntries([...block.matchAll(/([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

  it('names tokens only: no colour of its own', () => {
    expect(STYLE).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    expect(STYLE).toMatch(/var\(--cloud-blue\)/);
    expect(STYLE).toMatch(/border-radius: 0/);
    expect(STYLE).toMatch(/font-family: var\(--ff-mono\)/);
    expect(STYLE).toMatch(/text-transform: lowercase/);
  });

  it('carries every value, for a page that has no tokens', () => {
    const css = style(tokens);
    expect(css).not.toMatch(/var\(--/);
    expect(css).toContain("font-family: 'JetBrains Mono', ui-monospace, monospace");
    expect(css).toContain('border-color: #58A6FF');
  });

  it("draws \"older release\" as the design system's badge is drawn", () => {
    const badge = declarations(rule(readFileSync('src/components/Badge/Badge.css', 'utf8'), '.nc-badge'));
    const older = declarations(rule(STYLE, '.ds-vs__older'));
    for (const property of ['height', 'padding', 'border', 'border-radius', 'background', 'color', 'font-family', 'font-size', 'line-height', 'letter-spacing', 'text-transform', 'white-space']) {
      expect(`${property}: ${older[property]}`).toBe(`${property}: ${badge[property]}`);
    }
  });

  it('has no line across the top of a page, and takes no room from a storybook', () => {
    expect(STYLE).not.toMatch(/ds-vnote|data-ds-frame|#root/);
  });

  it("keeps the control of a storybook out of sight until its corner is found", () => {
    const corner = declarations(rule(STYLE, '.ds-vs-corner'));
    expect(corner.position).toBe('fixed');
    expect(corner.visibility).toBe('hidden');
  });

  it("stops when it names a token the system doesn't have", () => {
    expect(() => style(':root { --bg: #000; }')).toThrow(/which the tokens don't have/);
  });
});

describe('the switcher in a page', () => {
  /** the list once a release has followed: 0.4.0 is an older release in it. */
  const later = { places, versions: [{ version: '0.5.0', tag: 'v0.5.0', released: '2026-11-30', kind: 'guidelines' }, ...releases] };
  const OLD = { resolve: resolveOld, moved: MOVED, stay: STORIES_STAY };

  /** a page at a path, with what the server answers for each address. */
  function page(
    pathname: string,
    body: string,
    { search = '', hash = '', head = '', pages = {} as Record<string, number>, stories = {} as Record<string, object>, served = list as object, drawn = null as null | (() => void) } = {},
  ) {
    const doc = document.implementation.createHTMLDocument('page');
    doc.head.innerHTML = head;
    doc.body.innerHTML = body;
    const assign = vi.fn();
    const fetch = vi.fn(async (url: string, init?: { method?: string }) => {
      if (url.endsWith('/versions.json')) return { ok: true, status: 200, json: async () => served };
      if (url.endsWith('/index.json')) {
        // a storybook's own list of its entries; a folder without one answers with its 404 page
        const index = stories[url.replace(ORIGIN, '')];
        return index ? { ok: true, status: 200, json: async () => index } : { ok: false, status: 404, json: async () => Promise.reject(new Error('not json')) };
      }
      const status = pages[url.replace(ORIGIN, '')] ?? 404;
      if (status === 405 && init?.method !== 'HEAD') return { ok: true, status: 200 };
      return { ok: status === 200, status };
    });
    const listeners: Record<string, () => void> = {};
    const win = { location: { pathname, search, hash, assign }, fetch, addEventListener: vi.fn((type: string, listener: () => void) => (listeners[type] = listener)) };
    drawn?.call(doc);
    start(doc, win as unknown as Window, `${ORIGIN}${BASE}versions.js`, '.ds-vs{}', '', whereIs, OLD);
    return { doc, assign, fetch, listeners };
  }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  const options = (select: HTMLSelectElement) => [...select.options].map((o) => `${o.selected ? '*' : ' '}${o.textContent} -> ${o.value}`);
  async function choose(select: HTMLSelectElement, value: string) {
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await settled();
    await settled();
    await settled();
  }

  /** the top bar from 0.5.0 on: it asks for the control in the bar and in the menu of a narrow screen. */
  const HEADER =
    '<header class="ds-topbar"><ul class="ds-topbar__aside"><li data-ds-versions><a href="/design-system/get-started/versions/">versions</a></li><li><a>search</a></li></ul>' +
    '<div class="ds-menu__panel"><ul><li><a>styles</a></li></ul><hr><ul><li data-ds-versions="labelled"><a href="/design-system/get-started/versions/">versions</a></li><li><a>search</a></li></ul></div></header>';
  /** the top bar of 0.4.0: no place for the control. */
  const BAR_040 =
    '<header class="ds-topbar"><ul class="ds-topbar__sections"><li><a>styles</a></li></ul>' +
    '<ul class="ds-topbar__aside"><li><a>search</a></li><li><a>react</a></li><li><a>github</a></li></ul>' +
    '<details class="ds-menu"><div class="ds-menu__panel"><nav><ul><li><a>styles</a></li></ul><hr><ul><li><a>search</a></li><li><a>react</a></li><li><a>github</a></li></ul></nav></div></details></header>';
  /** a storybook's frame: its own script in the head, and the app with the story's canvas in it. */
  const SB_HEAD = '<link href="./sb-manager/runtime.js" rel="modulepreload">';
  const SB = '<div id="root"><div id="sidebar"></div><div id="storybook-preview-wrapper"></div></div>';
  const key = (select: HTMLSelectElement, name: string) => select.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
  /** what a key that changes a closed select does: the key, then the new value and its change event. */
  function arrowTo(select: HTMLSelectElement, value: string) {
    key(select, 'ArrowDown');
    select.value = value;
    select.dispatchEvent(new Event('change'));
  }
  afterEach(() => vi.restoreAllMocks());

  it('puts a labelled select where the page asks for one, with every version', async () => {
    const { doc } = page('/design-system/next/patterns/top-bar/', HEADER);
    await settled();
    const selects = [...doc.querySelectorAll('select')];
    expect(selects).toHaveLength(2);
    expect(options(selects[0])).toEqual(['*unreleased -> next/', ' 0.4.0 -> v/0.4.0/', ' 0.3.0 -> v/0.3.0/', ' 0.2.0 -> v/0.2.0/']);
    // the newest release is marked in words
    expect([...selects[0].querySelectorAll('optgroup')].map((g) => `${g.label}: ${[...g.children].map((o) => o.textContent).join(' ')}`)).toEqual([
      'newest release: 0.4.0',
      'older releases: 0.3.0 0.2.0',
    ]);
    for (const select of selects) {
      expect(doc.querySelector(`label[for="${select.id}"]`)?.textContent).toBe('version');
    }
    expect(doc.querySelector('.ds-topbar__aside label')?.className).toContain('ds-vs__label--hidden');
    expect(doc.querySelector('.ds-menu__panel label')?.className).toBe('ds-vs__label');
    expect(doc.querySelector('[data-ds-versions] a')).toBeNull();
    expect(doc.head.querySelector('style')?.textContent).toBe('.ds-vs{}');
  });

  it('says nothing beside the select at the root, at the newest release’s own address, and under next/', async () => {
    for (const path of ['/design-system/patterns/top-bar/', '/design-system/v/0.5.0/patterns/top-bar/', '/design-system/next/patterns/top-bar/']) {
      const { doc } = page(path, HEADER, { served: later });
      await settled();
      expect(doc.querySelectorAll('select')).toHaveLength(2);
      expect(doc.querySelector('.ds-vs__older')).toBeNull();
      expect(doc.querySelector('select')?.hasAttribute('aria-describedby')).toBe(false);
    }
    const { doc } = page('/design-system/patterns/top-bar/', HEADER, { served: later });
    await settled();
    expect(options(doc.querySelector('select')!)).toEqual([' unreleased -> next/', '*0.5.0 -> v/0.5.0/', ' 0.4.0 -> v/0.4.0/', ' 0.3.0 -> v/0.3.0/', ' 0.2.0 -> v/0.2.0/']);
  });

  it('says "older release" beside the select on a page of one, and ties the two together', async () => {
    const { doc } = page('/design-system/v/0.4.0/patterns/top-bar/', HEADER, { served: later });
    await settled();
    const selects = [...doc.querySelectorAll('select')];
    expect(selects).toHaveLength(2);
    for (const select of selects) {
      const badge = select.nextElementSibling!;
      expect(badge.className).toBe('ds-vs__older');
      expect(badge.textContent).toBe('older release');
      expect(select.getAttribute('aria-describedby')).toBe(badge.id);
      expect(select.value).toBe('v/0.4.0/');
    }
  });

  it("puts the control into a top bar that has no place for it: first beside search, react and github, and first in the menu's list of them", async () => {
    const { doc } = page('/design-system/v/0.4.0/patterns/top-bar/', BAR_040, { served: later });
    await settled();
    expect(doc.querySelectorAll('select')).toHaveLength(2);
    const aside = doc.querySelector('.ds-topbar__aside')!;
    expect([...aside.children].map((li) => li.className || li.textContent)).toEqual(['ds-vs-bar', 'search', 'react', 'github']);
    expect(aside.querySelector('.ds-vs-bar label')?.className).toContain('ds-vs__label--hidden');
    expect(aside.querySelector('.ds-vs-bar .ds-vs__older')?.textContent).toBe('older release');
    const lists = doc.querySelectorAll('.ds-menu__panel ul');
    expect([...lists[0].children].map((li) => li.className || li.textContent)).toEqual(['styles']);
    expect([...lists[1].children].map((li) => li.className || li.textContent)).toEqual(['ds-vs-menu', 'search', 'react', 'github']);
    expect(lists[1].querySelector('.ds-vs-menu label')?.className).toBe('ds-vs__label');
    expect(lists[1].querySelector('.ds-vs-menu .ds-vs__older')?.textContent).toBe('older release');
    // nowhere else, and nothing else: no line, no corner
    expect(doc.querySelector('.ds-vs-corner, #ds-version-note')).toBeNull();
    expect(doc.body.firstElementChild?.tagName).toBe('HEADER');
  });

  it("gives way where the top bar has no room, so its own links stay where they are: the space after it, a word, both, and the select's spare pixels", async () => {
    // its own links end at 800 without the control. the select takes 124, or 120 without
    // its spare pixels, the space after it 8, "older" 60 and " release" 50.
    const bar = (ends: number) =>
      function (this: Document) {
        const row = this.querySelector('.ds-topbar')!;
        row.className = 'ds-topbar ds-topbar__inner';
        row.getBoundingClientRect = () => ({ right: ends }) as DOMRect;
        this.querySelector<HTMLElement>('.ds-topbar__aside')!.getBoundingClientRect = () => {
          const control = this.querySelector('.ds-topbar__aside .ds-vs');
          const name = control?.className ?? '';
          const words = !control?.querySelector('.ds-vs__older') || name.includes('bare') ? 0 : name.includes('short') ? 60 : 110;
          return { right: 800 + (control ? (name.includes('narrow') ? 120 : 124) + (name.includes('snug') ? 0 : 8) + words : 0) } as DOMRect;
        };
      };
    const shown = async (path: string, markup: string, ends: number) => {
      const { doc } = page(path, markup, { served: later, drawn: bar(ends) });
      await settled();
      const control = doc.querySelector('.ds-topbar__aside .ds-vs')!;
      const select = control.querySelector('select')!;
      const words = select.getAttribute('aria-describedby');
      // whatever is shown, the two words stay in the page for a screen reader, tied to the select
      if (words) expect(doc.getElementById(words)?.textContent).toBe('older release');
      expect(doc.querySelector('.ds-menu__panel .ds-vs')?.className).toBe('ds-vs');
      return `${control.className} | ${select.getAttribute('title')}`;
    };
    const old = '/design-system/v/0.4.0/patterns/top-bar/';
    expect(await shown(old, BAR_040, 1042)).toBe('ds-vs | null');
    expect(await shown(old, BAR_040, 1040)).toBe('ds-vs ds-vs--snug | null');
    expect(await shown(old, BAR_040, 1000)).toBe('ds-vs ds-vs--snug ds-vs--short | null');
    expect(await shown(old, BAR_040, 930)).toBe('ds-vs ds-vs--snug ds-vs--bare | older release');
    expect(await shown(old, BAR_040, 920)).toBe('ds-vs ds-vs--snug ds-vs--bare ds-vs--narrow | older release');
    // a page with no words beside the select has only its space and its spare pixels to give
    expect(await shown('/design-system/next/patterns/top-bar/', HEADER, 932)).toBe('ds-vs | null');
    expect(await shown('/design-system/next/patterns/top-bar/', HEADER, 930)).toBe('ds-vs ds-vs--snug | null');
    expect(await shown('/design-system/next/patterns/top-bar/', HEADER, 921)).toBe('ds-vs ds-vs--snug ds-vs--narrow | null');
    expect(STYLE).toMatch(/\.ds-vs--short \.ds-vs__rest,\s*\.ds-vs--bare \.ds-vs__older \{/);
    expect(STYLE).toMatch(/\.ds-vs--snug \{\s*margin-right: calc\(0px - var\(--s-2\)\);/);
  });

  it("puts one small control over a storybook's frame, in the corner of the story's canvas", async () => {
    const drawn = function (this: Document) {
      const box = (left: number, top: number, right: number, bottom: number) => () => ({ left, top, right, bottom, width: right - left, height: bottom - top }) as DOMRect;
      // the canvas between the sidebar and the panel: 300..1280 across, 40..500 down, in a window of 1280 by 800
      this.getElementById('storybook-preview-wrapper')!.getBoundingClientRect = box(300, 40, 1280, 500);
      Object.defineProperty(this.documentElement, 'clientWidth', { value: 1280 });
      Object.defineProperty(this.documentElement, 'clientHeight', { value: 800 });
    };
    const { doc } = page('/design-system/v/0.3.0/', SB, { head: SB_HEAD, served: later, drawn });
    await settled();
    expect(doc.querySelectorAll('select')).toHaveLength(1);
    const corner = doc.querySelector<HTMLElement>('body > .ds-vs-corner')!;
    expect(corner.querySelector('.ds-vs > select')).not.toBeNull();
    expect(corner.querySelector('label')?.className).toContain('ds-vs__label--hidden');
    expect(corner.querySelector('.ds-vs__older')?.textContent).toBe('older release');
    expect(options(corner.querySelector('select')!)).toEqual([' unreleased -> next/', ' 0.5.0 -> v/0.5.0/', ' 0.4.0 -> v/0.4.0/', '*0.3.0 -> v/0.3.0/', ' 0.2.0 -> v/0.2.0/']);
    // inside the canvas's own corner, clear of its scrollbars: over the panel under it, nothing
    expect(`${corner.style.right} ${corner.style.bottom} ${corner.style.visibility}`).toBe('24px 324px visible');
    // the storybook itself is as it was: no line above it, nothing written into it
    expect(doc.body.firstElementChild?.id).toBe('root');
    expect(doc.getElementById('root')?.getAttribute('style')).toBeNull();
    expect(doc.querySelector('#ds-version-note')).toBeNull();
  });

  it('follows the canvas when the storybook redraws itself, and stays out of sight until there is one', async () => {
    let bottom = 0;
    const drawn = function (this: Document) {
      this.getElementById('storybook-preview-wrapper')!.getBoundingClientRect = () => ({ left: 0, top: 40, right: bottom ? 390 : 0, bottom, width: bottom ? 390 : 0, height: bottom ? bottom - 40 : 0 }) as DOMRect;
      Object.defineProperty(this.documentElement, 'clientWidth', { value: 390 });
      Object.defineProperty(this.documentElement, 'clientHeight', { value: 800 });
    };
    const { doc, listeners } = page('/design-system/next/react/', SB, { head: SB_HEAD, served: later, drawn });
    await settled();
    const corner = doc.querySelector<HTMLElement>('.ds-vs-corner')!;
    expect(corner.style.visibility).toBe('');
    expect(corner.querySelector('.ds-vs__older')).toBeNull();
    bottom = 760; // the narrow layout: the canvas ends where the storybook's bar at the foot starts
    listeners.resize();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(`${corner.style.right} ${corner.style.bottom} ${corner.style.visibility}`).toBe('24px 64px visible');
  });

  it("draws nothing on a story's canvas, nor on a page that only redirects", async () => {
    const canvas = page('/design-system/v/0.3.0/iframe.html', '<div id="storybook-root"></div>', { served: later });
    const moved = page('/design-system/v/0.4.0/components/object-status/', '<p>Redirecting to: <a href="/design-system/v/0.4.0/components/status/">status</a></p>', { served: later });
    await settled();
    for (const { doc, fetch } of [canvas, moved]) {
      expect(fetch).not.toHaveBeenCalled();
      expect(doc.querySelector('select, style, .ds-vs-corner')).toBeNull();
    }
  });

  it('opens the same page in the unreleased work when it is there', async () => {
    const { doc, assign, fetch } = page('/design-system/patterns/top-bar/', HEADER, { hash: '#search', pages: { '/design-system/next/patterns/top-bar/': 200 } });
    await settled();
    await choose(doc.querySelector('select')!, 'next/');
    expect(fetch).toHaveBeenCalledWith('https://nalet.github.io/design-system/next/patterns/top-bar/', { method: 'HEAD' });
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/next/patterns/top-bar/#search');
  });

  it("opens the same page in a release, from the unreleased work and from an older release's own top bar", async () => {
    const { doc, assign } = page('/design-system/next/patterns/top-bar/', HEADER, { pages: { '/design-system/v/0.4.0/patterns/top-bar/': 200 } });
    await settled();
    await choose(doc.querySelector('select')!, 'v/0.4.0/');
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/patterns/top-bar/');
    const old = page('/design-system/v/0.4.0/patterns/top-bar/', BAR_040, { served: later, pages: { '/design-system/v/0.5.0/patterns/top-bar/': 200 } });
    await settled();
    await choose(old.doc.querySelector('select')!, 'v/0.5.0/');
    expect(old.assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.5.0/patterns/top-bar/');
  });

  it("opens the version's start page when it has no such page", async () => {
    const { doc, assign } = page('/design-system/next/components/rail/', HEADER, { hash: '#anatomy' });
    await settled();
    await choose(doc.querySelector('select')!, 'v/0.3.0/');
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.3.0/');
  });

  it('asks with GET where HEAD is not allowed', async () => {
    const { doc, assign, fetch } = page('/design-system/next/styles/colour/', HEADER, { pages: { '/design-system/v/0.4.0/styles/colour/': 405 } });
    await settled();
    await choose(doc.querySelector('select')!, 'v/0.4.0/');
    expect(fetch).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.4.0/styles/colour/');
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/styles/colour/');
  });

  it('goes from a start page to a start page without asking', async () => {
    const { doc, assign, fetch } = page('/design-system/next/', HEADER, { hash: '#home-title' });
    await settled();
    await choose(doc.querySelector('select')!, 'v/0.4.0/');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/#home-title');
  });

  describe("from a storybook's entry", () => {
    const button = '?path=/docs/components-actions-button--docs';
    const has = { v: 5, entries: { 'components-actions-button--docs': {}, 'components-actions-button--playground': {} } };
    const lacks = { v: 5, entries: { 'react-getting-started--docs': {} } };
    const frame = (pathname: string, more: object) => page(pathname, SB, { head: SB_HEAD, ...more });

    it("opens the same entry in the target's react subsite when its own list has it", async () => {
      const { doc, assign, fetch } = frame('/design-system/next/react/', { search: button, stories: { '/design-system/v/0.4.0/react/index.json': has } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(fetch).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/index.json');
      expect(assign).toHaveBeenCalledWith(`https://nalet.github.io/design-system/v/0.4.0/react/${button}`);
    });

    it("opens the subsite's start page when the list doesn't have it", async () => {
      const { doc, assign } = frame('/design-system/next/react/', {
        search: '?path=/docs/components-navigation-spaces-bar--docs',
        hash: '#props',
        stories: { '/design-system/v/0.4.0/react/index.json': has },
      });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/');
    });

    it('keeps a story, its settings and the place on the page', async () => {
      const { doc, assign } = frame('/design-system/v/0.4.0/react/', {
        search: '?path=/story/components-actions-button--playground&args=size:lg',
        hash: '#x',
        stories: { '/design-system/next/react/index.json': has },
      });
      await settled();
      await choose(doc.querySelector('select')!, 'next/');
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/next/react/?path=/story/components-actions-button--playground&args=size:lg#x');
    });

    it('finds the storybook of a version that is one: its start page', async () => {
      const { doc, assign } = frame('/design-system/next/react/', { search: button, stories: { '/design-system/v/0.3.0/index.json': has, '/design-system/v/0.2.0/index.json': lacks } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.3.0/');
      expect(assign).toHaveBeenLastCalledWith(`https://nalet.github.io/design-system/v/0.3.0/${button}`);
      await choose(doc.querySelector('select')!, 'v/0.2.0/');
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.2.0/');
    });

    it("keeps an entry of the react subsite in the react subsite: its guidance page is the old storybook's way", async () => {
      // the old-address map knows this title, and sends the old storybook's docs page to the guidance
      expect(MOVED['components-actions-button']).toBe('components/button/');
      const { doc, assign, fetch } = frame('/design-system/next/react/', { search: button, pages: { '/design-system/v/0.4.0/components/button/': 200 }, stories: { '/design-system/v/0.4.0/react/index.json': has } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(fetch).not.toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/components/button/', { method: 'HEAD' });
      expect(assign).toHaveBeenCalledWith(`https://nalet.github.io/design-system/v/0.4.0/react/${button}`);
    });

    it("opens the version's start page when it has no storybook, or none that answers", async () => {
      const { doc, assign } = frame('/design-system/next/react/', { search: button });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/');
    });
  });

  describe('from a page of the storybook that was the whole site', () => {
    const colour = '?path=/docs/foundations-colour--docs';
    const react = { v: 5, entries: { 'components-actions-button--docs': {}, 'components-actions-button--playground': {} } };
    const frame = (more: object) => page('/design-system/v/0.3.0/', SB, { head: SB_HEAD, served: later, ...more });

    it('opens the guidance page its content moved to, in a version of the guidelines', async () => {
      expect(MOVED['foundations-colour']).toBe('styles/colour/');
      const { doc, assign, fetch } = frame({ search: colour, hash: '#contrast', pages: { '/design-system/v/0.4.0/styles/colour/': 200, '/design-system/next/styles/colour/': 200 }, stories: { '/design-system/v/0.4.0/react/index.json': react } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(fetch).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.4.0/styles/colour/', { method: 'HEAD' });
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.4.0/styles/colour/#contrast');
      await choose(doc.querySelector('select')!, 'next/');
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/next/styles/colour/#contrast');
    });

    it("opens a component's guidance for its docs page, and its story where the stories stayed: in the react subsite", async () => {
      const pages = { '/design-system/v/0.4.0/components/button/': 200 };
      const stories = { '/design-system/v/0.4.0/react/index.json': react };
      const docs = frame({ search: '?path=/docs/components-actions-button--docs', pages, stories });
      await settled();
      await choose(docs.doc.querySelector('select')!, 'v/0.4.0/');
      expect(docs.assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/components/button/');
      const story = frame({ search: '?path=/story/components-actions-button--playground', pages, stories });
      await settled();
      await choose(story.doc.querySelector('select')!, 'v/0.4.0/');
      expect(story.assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/?path=/story/components-actions-button--playground');
    });

    it("falls back to the entry, and then to the react subsite's start page, where the guidance page isn't there", async () => {
      const there = frame({ search: '?path=/docs/components-actions-button--docs', stories: { '/design-system/v/0.4.0/react/index.json': react } });
      await settled();
      await choose(there.doc.querySelector('select')!, 'v/0.4.0/');
      expect(there.fetch).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/components/button/', { method: 'HEAD' });
      expect(there.assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/?path=/docs/components-actions-button--docs');
      const nowhere = frame({ search: colour, stories: { '/design-system/v/0.4.0/react/index.json': react } });
      await settled();
      await choose(nowhere.doc.querySelector('select')!, 'v/0.4.0/');
      expect(nowhere.assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/');
    });

    it("goes by the entry alone to another storybook that was the whole site, and for a title the map doesn't know", async () => {
      const { doc, assign, fetch } = frame({ search: colour, pages: { '/design-system/v/0.2.0/styles/colour/': 200 }, stories: { '/design-system/v/0.2.0/index.json': react } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.2.0/');
      expect(fetch).not.toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.2.0/styles/colour/', { method: 'HEAD' });
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.2.0/');
      const unknown = frame({ search: '?path=/docs/foundations-colors--docs', stories: { '/design-system/v/0.4.0/react/index.json': react } });
      await settled();
      await choose(unknown.doc.querySelector('select')!, 'v/0.4.0/');
      expect(unknown.assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/');
    });
  });

  describe('with the keyboard', () => {
    it('only chooses on a key that changes the closed select, and opens the choice on Enter', async () => {
      const { doc, assign, fetch } = page('/design-system/next/patterns/top-bar/', HEADER, { pages: { '/design-system/v/0.4.0/patterns/top-bar/': 200 } });
      await settled();
      const select = doc.querySelector('select')!;
      arrowTo(select, 'v/0.4.0/');
      arrowTo(select, 'v/0.3.0/');
      arrowTo(select, 'v/0.4.0/');
      await settled();
      expect(assign).not.toHaveBeenCalled();
      expect(fetch).toHaveBeenCalledTimes(1);
      key(select, 'Enter');
      await settled();
      await settled();
      expect(assign).toHaveBeenCalledTimes(1);
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/patterns/top-bar/');
    });

    it('takes the choice back when the select loses the focus: tab or a click elsewhere opens no page', async () => {
      const { doc, assign } = page('/design-system/next/', HEADER);
      await settled();
      const select = doc.querySelector('select')!;
      arrowTo(select, 'v/0.3.0/');
      expect(select.value).toBe('v/0.3.0/');
      select.dispatchEvent(new FocusEvent('blur'));
      await settled();
      expect(assign).not.toHaveBeenCalled();
      expect(select.value).toBe('next/');
      // and Enter afterwards has nothing left to open.
      key(select, 'Enter');
      await settled();
      expect(assign).not.toHaveBeenCalled();
    });

    it('takes the choice back on Escape, and opens nothing when the choice is where the page is', async () => {
      const { doc, assign } = page('/design-system/next/', HEADER);
      await settled();
      const select = doc.querySelector('select')!;
      arrowTo(select, 'v/0.3.0/');
      key(select, 'Escape');
      expect(select.value).toBe('next/');
      select.dispatchEvent(new FocusEvent('blur'));
      arrowTo(select, 'v/0.4.0/');
      arrowTo(select, 'next/');
      key(select, 'Enter');
      select.dispatchEvent(new FocusEvent('blur'));
      await settled();
      expect(assign).not.toHaveBeenCalled();
    });

    it('opens at once a choice confirmed in the open list, by Enter or long after the key that opened it', async () => {
      let clock = 10_000;
      vi.spyOn(Date, 'now').mockImplementation(() => clock);
      const { doc, assign } = page('/design-system/next/', HEADER);
      await settled();
      const [first, second] = [...doc.querySelectorAll('select')];
      // the list opened with a key, a choice made in it a while later
      key(first, 'ArrowDown');
      clock += 900;
      first.value = 'v/0.4.0/';
      first.dispatchEvent(new Event('change'));
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.4.0/');
      // an arrow in the open list, then Enter at once
      key(second, 'ArrowDown');
      clock += 20;
      key(second, 'Enter');
      second.value = 'v/0.3.0/';
      second.dispatchEvent(new Event('change'));
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.3.0/');
      expect(assign).toHaveBeenCalledTimes(2);
    });
  });

  it('follows the places it is served: main at the root, the newest release under current/', async () => {
    const { doc, assign } = page('/design-system/current/patterns/top-bar/', HEADER, {
      served: { places: mainAtRoot, versions: releases },
      pages: { '/design-system/patterns/top-bar/': 200 },
    });
    await settled();
    const select = doc.querySelector('select')!;
    expect(options(select)).toEqual([' unreleased -> ', '*0.4.0 -> v/0.4.0/', ' 0.3.0 -> v/0.3.0/', ' 0.2.0 -> v/0.2.0/']);
    await choose(select, '');
    expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/patterns/top-bar/');
  });

  it('keeps the plain link when the list does not load', async () => {
    const doc = document.implementation.createHTMLDocument('page');
    doc.body.innerHTML = HEADER;
    const win = { location: { pathname: '/design-system/next/', search: '', hash: '', assign: vi.fn() }, fetch: vi.fn(async () => Promise.reject(new Error('offline'))), addEventListener: vi.fn() };
    start(doc, win as unknown as Window, `${ORIGIN}${BASE}versions.js`, '', '', whereIs, OLD);
    await settled();
    expect(doc.querySelectorAll('select')).toHaveLength(0);
    expect(doc.querySelectorAll('[data-ds-versions] a')).toHaveLength(2);
  });

  it('is one plain script, loaded by the same tag everywhere, with the old-address map in it', () => {
    const code = script({ css: style(readFileSync('src/styles/tokens.css', 'utf8')), font: '/design-system/_astro/mono.woff2' });
    expect(() => new Function(code)).not.toThrow();
    expect(code).not.toMatch(/\bimport\b|\bexport\b/);
    expect(code).toContain('"foundations-colour":"styles/colour/"');
    expect(code).not.toMatch(/ds-version-note|ds-vnote/);
    expect(scriptTag(BASE)).toBe('<script defer src="/design-system/versions.js"></script>');
  });
});
