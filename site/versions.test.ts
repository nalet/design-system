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
import { FRAME, STYLE, note, script, scriptTag, start, style } from './switcher.mjs';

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

describe('the note across the top of a page', () => {
  const [newest, older] = releases;
  const of = (page: object) => note({ newest, places, base: BASE, ...page } as Parameters<typeof note>[0]);
  const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)">([^<]*)</g)].map((m) => `${m[2]} -> ${m[1]}`);

  it('says at the root that the address always shows the newest release, and links to the same page at the fixed address', () => {
    const html = of({ at: 'newest', entry: newest, path: 'patterns/top-bar/' });
    expect(html).toContain('<b>version 0.4.0</b> <span>this address always shows the newest release</span>');
    expect(hrefs(html)).toEqual([
      'fixed address of 0.4.0 -> /design-system/v/0.4.0/patterns/top-bar/',
      'unreleased -> /design-system/next/',
      'all versions -> /design-system/get-started/versions/',
    ]);
  });

  it("says on main's pages that the work is unreleased, after the newest release", () => {
    const html = of({ at: 'unreleased', entry: null, path: 'patterns/top-bar/' });
    expect(html).toContain('<b>unreleased</b> <span>the work on main after 0.4.0, not in a release yet</span>');
    expect(hrefs(html)).toEqual(['newest release -> /design-system/', 'all versions -> /design-system/get-started/versions/']);
  });

  it('says which version an older release is, and links to the newest and to the unreleased work', () => {
    const html = of({ at: 'release', entry: older, path: 'index.html' });
    expect(html).toContain('<b>version 0.3.0</b> <span>released 2026-10-17</span>');
    expect(hrefs(html)).toEqual(['newest release -> /design-system/', 'unreleased -> /design-system/next/', 'all versions -> /design-system/get-started/versions/']);
  });

  it('says at its own address that the newest release is the newest', () => {
    const html = of({ at: 'release', entry: newest, path: 'patterns/top-bar/' });
    expect(html).toContain('<b>version 0.4.0</b> <span>the newest release, from 2026-11-06</span>');
    expect(hrefs(html)).toEqual(['unreleased -> /design-system/next/', 'all versions -> /design-system/get-started/versions/']);
  });

  it("leads to the versions page of the newest release's place, wherever that is", () => {
    const html = note({ at: 'release', entry: older, newest, places: mainAtRoot, base: BASE });
    expect(hrefs(html)).toEqual(['newest release -> /design-system/current/', 'unreleased -> /design-system/', 'all versions -> /design-system/current/get-started/versions/']);
  });

  it("keeps a place for the select where the page's own bar has none", () => {
    expect(of({ at: 'release', entry: older, select: true })).toContain('</p> <span class="ds-vnote__select"></span></aside>');
    expect(of({ at: 'release', entry: older })).not.toContain('ds-vnote__select');
  });

  it('is one labelled piece that moving and the checks leave alone', () => {
    const html = of({ at: 'release', entry: older, app: true });
    expect(html.startsWith(`${PLACES_START}<aside id="ds-version-note" class="ds-vnote ds-vnote--app" aria-label="version" data-pagefind-ignore>`)).toBe(true);
    expect(withoutPlaces(`<body>${html}<div id="root"></div></body>`)).toBe('<body><div id="root"></div></body>');
    expect(toNext(html)).toBe(html);
  });
});

describe("the switcher's style", () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');

  it('names tokens only: no colour of its own', () => {
    expect(STYLE).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
    expect(STYLE).toMatch(/var\(--cloud-blue\)/);
    expect(STYLE).toMatch(/border-radius: 0/);
    expect(STYLE).toMatch(/font-family: var\(--ff-mono\)/);
    expect(STYLE).toMatch(/text-transform: lowercase/);
  });

  it('carries every value, for a page that has no tokens', () => {
    const css = style(tokens);
    expect(css).not.toMatch(/var\(--(?!ds-)/);
    expect(css).toContain("font-family: 'JetBrains Mono', ui-monospace, monospace");
    expect(css).toContain('border-color: #58A6FF');
  });

  it('gives the note one height, with a select in it or without, and the select one size', () => {
    // the select's 28, the space of 4 above and under it, and the line of 1
    expect(STYLE).toMatch(/\.ds-vnote \{[^}]*min-height: 37px;[^}]*padding: var\(--s-1\) var\(--s-5\);[^}]*border-bottom: 1px solid/);
    expect(STYLE).toMatch(/\.ds-vs__select \{[^}]*width: 120px;\s*height: 28px;/);
    expect(STYLE).toMatch(/\.ds-vnote__select \{[^}]*width: 120px;\s*height: 28px;/);
  });

  it("makes room for the note over a storybook's frame without a script: the note its lines, the app the rest", () => {
    expect(FRAME).toBe('data-ds-frame');
    expect(STYLE).toMatch(/body\[data-ds-frame\] \{\s*display: flex;\s*flex-direction: column;[^}]*margin: 0;/);
    expect(STYLE).toMatch(/body\[data-ds-frame\] > #root \{\s*flex: 1 1 0;/);
    expect(STYLE).toMatch(/body\[data-ds-frame\] > #root > div \{\s*height: 100%;/);
    expect(STYLE).not.toMatch(/position: absolute;\s*top: 0/);
  });

  it("stops when it names a token the system doesn't have", () => {
    expect(() => style(':root { --bg: #000; }')).toThrow(/which the tokens don't have/);
  });
});

describe('the switcher in a page', () => {
  /** a page at a path, with what the server answers for each address. */
  function page(
    pathname: string,
    body: string,
    { search = '', hash = '', pages = {} as Record<string, number>, stories = {} as Record<string, object>, served = list as object } = {},
  ) {
    const doc = document.implementation.createHTMLDocument('page');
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
    const win = { location: { pathname, search, hash, assign }, fetch, addEventListener: vi.fn() };
    start(doc, win as unknown as Window, `${ORIGIN}${BASE}versions.js`, '.ds-vs{}', '', whereIs);
    return { doc, assign, fetch };
  }
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  const options = (select: HTMLSelectElement) => [...select.options].map((o) => `${o.selected ? '*' : ' '}${o.textContent} -> ${o.value}`);
  async function choose(select: HTMLSelectElement, value: string) {
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await settled();
    await settled();
  }

  const HEADER =
    '<ul><li data-ds-versions><a href="/design-system/get-started/versions/">versions</a></li></ul>' +
    '<ul><li data-ds-versions="labelled"><a href="/design-system/get-started/versions/">versions</a></li></ul>';
  const NOTE = '<aside id="ds-version-note"></aside>';
  /** a storybook's frame, as place-build leaves it: the note over the app, with a place kept for the select. */
  const FRAME = '<aside id="ds-version-note" class="ds-vnote ds-vnote--app"><p></p> <span class="ds-vnote__select"></span></aside><div id="root"></div>';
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
    expect(doc.querySelector('[data-ds-versions]:not([data-ds-versions="labelled"]) label')?.className).toContain('ds-vs__label--hidden');
    expect(doc.querySelector('[data-ds-versions="labelled"] label')?.className).toBe('ds-vs__label');
    expect(doc.querySelector('[data-ds-versions] a')).toBeNull();
    expect(doc.head.querySelector('style')?.textContent).toBe('.ds-vs{}');
  });

  it('shows the newest release as chosen at the root, in the note of a page that asks for no select', async () => {
    const { doc } = page('/design-system/patterns/top-bar/', NOTE);
    await settled();
    expect(options(doc.querySelector<HTMLSelectElement>('#ds-version-note select')!)).toEqual([
      ' unreleased -> next/',
      '*0.4.0 -> v/0.4.0/',
      ' 0.3.0 -> v/0.3.0/',
      ' 0.2.0 -> v/0.2.0/',
    ]);
  });

  it('opens the same page in the unreleased work when it is there', async () => {
    const { doc, assign, fetch } = page('/design-system/patterns/top-bar/', NOTE, { hash: '#search', pages: { '/design-system/next/patterns/top-bar/': 200 } });
    await settled();
    await choose(doc.querySelector('select')!, 'next/');
    expect(fetch).toHaveBeenCalledWith('https://nalet.github.io/design-system/next/patterns/top-bar/', { method: 'HEAD' });
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/next/patterns/top-bar/#search');
  });

  it('opens the same page in a release, from the unreleased work', async () => {
    const { doc, assign } = page('/design-system/next/patterns/top-bar/', HEADER, { pages: { '/design-system/v/0.4.0/patterns/top-bar/': 200 } });
    await settled();
    await choose(doc.querySelector('select')!, 'v/0.4.0/');
    expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/patterns/top-bar/');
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

  it('puts the select in the place the note keeps for it', async () => {
    const { doc } = page('/design-system/v/0.3.0/', FRAME);
    await settled();
    expect(doc.querySelectorAll('select')).toHaveLength(1);
    expect(doc.querySelector('.ds-vnote__select > .ds-vs > select')).not.toBeNull();
    expect(options(doc.querySelector('select')!)).toEqual([' unreleased -> next/', ' 0.4.0 -> v/0.4.0/', '*0.3.0 -> v/0.3.0/', ' 0.2.0 -> v/0.2.0/']);
  });

  describe("from a storybook's entry", () => {
    const button = '?path=/docs/components-actions-button--docs';
    const has = { v: 5, entries: { 'components-actions-button--docs': {}, 'components-actions-button--playground': {} } };
    const lacks = { v: 5, entries: { 'react-getting-started--docs': {} } };

    it("opens the same entry in the target's react subsite when its own list has it", async () => {
      const { doc, assign, fetch } = page('/design-system/next/react/', FRAME, { search: button, stories: { '/design-system/v/0.4.0/react/index.json': has } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(fetch).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/index.json');
      expect(assign).toHaveBeenCalledWith(`https://nalet.github.io/design-system/v/0.4.0/react/${button}`);
    });

    it("opens the subsite's start page when the list doesn't have it", async () => {
      const { doc, assign } = page('/design-system/next/react/', FRAME, {
        search: '?path=/docs/components-navigation-spaces-bar--docs',
        hash: '#props',
        stories: { '/design-system/v/0.4.0/react/index.json': has },
      });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/react/');
    });

    it('keeps a story, its settings and the place on the page', async () => {
      const { doc, assign } = page('/design-system/v/0.4.0/react/', FRAME, {
        search: '?path=/story/components-actions-button--playground&args=size:lg',
        hash: '#x',
        stories: { '/design-system/next/react/index.json': has },
      });
      await settled();
      await choose(doc.querySelector('select')!, 'next/');
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/next/react/?path=/story/components-actions-button--playground&args=size:lg#x');
    });

    it('finds the storybook of a version that is one: its start page', async () => {
      const { doc, assign } = page('/design-system/next/react/', FRAME, { search: button, stories: { '/design-system/v/0.3.0/index.json': has, '/design-system/v/0.2.0/index.json': lacks } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.3.0/');
      expect(assign).toHaveBeenLastCalledWith(`https://nalet.github.io/design-system/v/0.3.0/${button}`);
      await choose(doc.querySelector('select')!, 'v/0.2.0/');
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/v/0.2.0/');
    });

    it("finds the react subsite from a version that is a storybook, and reads an older storybook's list", async () => {
      const older = { v: 3, stories: { 'components-actions-button--docs': {} } };
      const { doc, assign } = page('/design-system/v/0.3.0/', FRAME, { search: button, stories: { '/design-system/v/0.4.0/react/index.json': older, '/design-system/next/react/index.json': lacks } });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(assign).toHaveBeenLastCalledWith(`https://nalet.github.io/design-system/v/0.4.0/react/${button}`);
      await choose(doc.querySelector('select')!, 'next/');
      expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/next/react/');
    });

    it("opens the version's start page when it has no storybook, or none that answers", async () => {
      const { doc, assign } = page('/design-system/next/react/', FRAME, { search: button });
      await settled();
      await choose(doc.querySelector('select')!, 'v/0.4.0/');
      expect(assign).toHaveBeenCalledWith('https://nalet.github.io/design-system/v/0.4.0/');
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
    const { doc, assign } = page('/design-system/current/patterns/top-bar/', NOTE, {
      served: { places: mainAtRoot, versions: releases },
      pages: { '/design-system/patterns/top-bar/': 200 },
    });
    await settled();
    const select = doc.querySelector('select')!;
    expect(options(select)).toEqual([' unreleased -> ', '*0.4.0 -> v/0.4.0/', ' 0.3.0 -> v/0.3.0/', ' 0.2.0 -> v/0.2.0/']);
    await choose(select, '');
    expect(assign).toHaveBeenLastCalledWith('https://nalet.github.io/design-system/patterns/top-bar/');
  });

  it("uses the page's own places before the note: never two selects for one page", async () => {
    const { doc } = page('/design-system/patterns/top-bar/', `${NOTE}${HEADER}`);
    await settled();
    expect(doc.querySelectorAll('select')).toHaveLength(2);
    expect(doc.querySelector('#ds-version-note select')).toBeNull();
  });

  it('does nothing on a page with no place for it, and keeps the link when the list does not load', async () => {
    const canvas = page('/design-system/v/0.3.0/iframe.html', '<div id="storybook-root"></div>');
    await settled();
    expect(canvas.fetch).not.toHaveBeenCalled();
    expect(canvas.doc.head.querySelector('style')).toBeNull();

    const doc = document.implementation.createHTMLDocument('page');
    doc.body.innerHTML = HEADER;
    const win = { location: { pathname: '/design-system/next/', search: '', hash: '', assign: vi.fn() }, fetch: vi.fn(async () => Promise.reject(new Error('offline'))), addEventListener: vi.fn() };
    start(doc, win as unknown as Window, `${ORIGIN}${BASE}versions.js`, '', '', whereIs);
    await settled();
    expect(doc.querySelectorAll('select')).toHaveLength(0);
    expect(doc.querySelectorAll('[data-ds-versions] a')).toHaveLength(2);
  });

  it('is one plain script, loaded by the same tag everywhere', () => {
    const code = script({ css: style(readFileSync('src/styles/tokens.css', 'utf8')), font: '/design-system/_astro/mono.woff2' });
    expect(() => new Function(code)).not.toThrow();
    expect(code).not.toMatch(/\bimport\b|\bexport\b/);
    expect(scriptTag(BASE)).toBe('<script defer src="/design-system/versions.js"></script>');
  });
});
