// the version switcher: what a reader sees of site/versions.json.
//
//   /design-system/versions.js    one plain script, on every page of every build
//   /design-system/versions.json  the list it reads
//
// main's build makes both (site/src/pages/versions.js.ts and versions.json.ts)
// and they are published once, at the root, so a page of any release shows
// the list as it is today. the script puts a native <select> where a page
// asks for one (data-ds-versions, as the top bar does), or into the page's
// note when it asks for none. choosing a version opens the same page there
// when it has one, and its start page when it doesn't.
//
// the note is the line across the top of a page: which build it is, and the
// ways to the others. site/scripts/place-build.mjs writes it into the page,
// so it is there without a script, at the height it keeps once the select has
// joined it.
//
// STYLE names tokens only; `style` writes their values in, because a page of
// an older build, or a storybook's frame, may not have today's tokens.
import { OWN, PLACES_END, PLACES_START, VERSIONS_PAGE, placeOf, whereIs } from './versions.mjs';

export const STYLE = `
.ds-vs {
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
}
.ds-vs__label {
  color: var(--fg-muted);
  font-family: var(--ff-mono);
  font-size: 13px;
  font-weight: 500;
  text-transform: lowercase;
}
.ds-vs__label--hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.ds-vs__select {
  -webkit-appearance: none;
  appearance: none;
  box-sizing: border-box;
  width: 120px;
  height: 28px;
  margin: 0;
  padding: 0 28px 0 var(--s-2);
  border: 1px solid var(--border-control);
  border-radius: 0;
  background-color: var(--bg-2);
  background-image: linear-gradient(45deg, transparent 50%, var(--cloud-blue) 50%), linear-gradient(135deg, var(--cloud-blue) 50%, transparent 50%);
  background-position: right 13px center, right 8px center;
  background-repeat: no-repeat;
  background-size: 5px 5px;
  color: var(--fg);
  font-family: var(--ff-mono);
  font-size: 13px;
  font-weight: 500;
  line-height: 1;
  text-transform: lowercase;
  cursor: pointer;
}
.ds-vs__select:hover {
  border-color: var(--cloud-blue);
}
.ds-vs__select:focus-visible {
  border-color: var(--cloud-blue);
  box-shadow: inset 0 0 0 1px var(--cloud-blue);
  outline: none;
}
.ds-vs__select option {
  background: var(--surface);
  color: var(--fg);
}
.ds-vs__select optgroup {
  background: var(--surface);
  color: var(--fg-muted);
  font-style: normal;
  font-weight: 500;
}
.ds-vnote {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-1) var(--s-4);
  box-sizing: border-box;
  /* a select's 28, the space above and under it, and the line: the same with and without one. */
  min-height: 37px;
  margin: 0;
  padding: var(--s-1) var(--s-5);
  border-bottom: 1px solid var(--border);
  background: var(--bg-2);
  color: var(--fg-muted);
  font-family: var(--ff-mono);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
}
.ds-vnote p {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--s-4);
  margin: 0;
}
.ds-vnote b {
  color: var(--fg);
  font-weight: 600;
}
.ds-vnote a {
  color: var(--fg-2);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.ds-vnote a:hover {
  color: var(--cloud-blue);
}
.ds-vnote a:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
/* where the select goes on a page whose own bar has none: kept free from the first paint. */
.ds-vnote__select {
  display: inline-flex;
  width: 120px;
  height: 28px;
  margin-left: auto;
}
/* on a page of the guidelines the note lines up with the top bar under it. */
.ds-vnote:not(.ds-vnote--app) {
  padding-right: max(var(--s-5), calc(50% - 680px + var(--s-5)));
  padding-left: max(var(--s-5), calc(50% - 680px + var(--s-5)));
}
/* over an app that fills the window, a storybook's frame: the note takes the lines it needs and the app the rest. */
body[data-ds-frame] {
  display: flex;
  flex-direction: column;
  /* the app takes the page's margin away once it runs: the note is in its place before that. */
  margin: 0;
}
body[data-ds-frame] > .ds-vnote {
  flex: none;
}
body[data-ds-frame] > #root {
  flex: 1 1 0;
  height: auto;
  min-height: 0;
}
body[data-ds-frame] > #root > div {
  height: 100%;
}
`;

/**
 * the switcher's style with every token's value written in.
 *
 * @param {string} tokensCss  src/styles/tokens.css, as `npm run build-tokens` writes it
 */
export function style(tokensCss) {
  const value = (name) => {
    const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(tokensCss);
    if (!m) throw new Error(`the switcher's style uses --${name}, which the tokens don't have`);
    return m[1].trim();
  };
  return STYLE.replace(/var\(--([a-z0-9-]+)\)/g, (_, name) => value(name))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * the note across the top of a page, as html.
 *
 * @param {object} page
 * @param {'unreleased' | 'release' | 'newest'} page.at  which copy the page is in
 * @param {{ version: string, released: string } | null} page.entry  the release the page belongs to; none for main's build
 * @param {{ version: string }} page.newest                           the newest release
 * @param {{ unreleased: string, newest: string, release: string }} page.places
 * @param {string} page.base
 * @param {string} [page.path]  the page inside its build, "patterns/top-bar/": the copy that moves links to it at the release's own address
 * @param {boolean} [page.app]  the page is an app that fills the window (a storybook's frame); its body carries FRAME
 * @param {boolean} [page.select]  the page's own bar has no place for the select: the note keeps one
 */
export function note({ at, entry, newest, places, base, path = '', app = false, select = false }) {
  const isNewest = entry?.version === newest.version;
  const toNewest = [base + places.newest, 'newest release'];
  const toUnreleased = [base + places.unreleased, 'unreleased'];
  const [is, says, ways] =
    at === 'unreleased'
      ? ['unreleased', `the work on main after ${newest.version}, not in a release yet`, [toNewest]]
      : at === 'newest'
        ? [`version ${entry.version}`, 'this address always shows the newest release', [[base + placeOf(places, entry.version) + path, `fixed address of ${entry.version}`], toUnreleased]]
        : isNewest
          ? [`version ${entry.version}`, `the newest release, from ${entry.released}`, [toUnreleased]]
          : [`version ${entry.version}`, `released ${entry.released}`, [toNewest, toUnreleased]];
  // the versions page of the newest release: the list that is current.
  const links = [...ways, [base + places.newest + VERSIONS_PAGE, 'all versions']];
  return (
    `${PLACES_START}<aside id="ds-version-note" class="ds-vnote${app ? ' ds-vnote--app' : ''}" aria-label="version" data-pagefind-ignore>` +
    `<p><b>${is}</b> <span>${says}</span></p> ` +
    `<p>${links.map(([href, text]) => `<a href="${href}">${text}</a>`).join(' ')}</p>` +
    (select ? ' <span class="ds-vnote__select"></span>' : '') +
    `</aside>${PLACES_END}`
  );
}

/** the mark on the body of an app that fills the window: the note above it, the app in what is left. */
export const FRAME = 'data-ds-frame';

/** the tag that loads the switcher, the same on every page. */
export const scriptTag = (base) => `<script defer src="${base}${OWN[0]}"></script>`;

/**
 * the switcher itself, as it runs in a page. self-contained on purpose: the
 * script inlines its source.
 *
 * @param {Document} doc
 * @param {Window} win
 * @param {string} src    the script's own url: the list is next to it
 * @param {string} css    its style
 * @param {string} font   a file of the monospace face, for a page that loads none
 * @param {typeof whereIs} where
 */
export function start(doc, win, src, css, font, where) {
  var mounts = doc.querySelectorAll('[data-ds-versions]');
  var note = doc.getElementById('ds-version-note');
  // a page with no place for it: a story's canvas, for one.
  if (!mounts.length && !note) return;
  var base = src.slice(0, src.lastIndexOf('/') + 1);
  var basePath = base.replace(/^[a-z]+:\/\/[^/]+/, '');

  var mono = false;
  if (doc.fonts && doc.fonts.forEach) {
    doc.fonts.forEach(function (face) {
      if (/JetBrains Mono/.test(face.family)) mono = true;
    });
  }
  var sheet = doc.createElement('style');
  sheet.textContent =
    css +
    (mono || !font
      ? ''
      : "@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:500;font-display:swap;src:url(" + font + ") format('woff2')}");
  doc.head.appendChild(sheet);

  // the note of an app that fills the window: this page is a storybook's frame.
  var frame = !!note && /\bds-vnote--app\b/.test(note.className);

  if (!win.fetch) return;
  win
    .fetch(base + 'versions.json')
    .then(function (response) {
      return response.json();
    })
    .then(function (data) {
      var places = data.places;
      var here = function () {
        var path = win.location.pathname;
        return path.indexOf(basePath) === 0 ? where(path.slice(basePath.length), places) : null;
      };
      var at = here();
      if (!at) return;
      var newest = data.versions[0];
      var shown = at.build === 'release' ? at.version : at.build === 'newest' && newest ? newest.version : '';
      var selects = [];

      // a storybook names its page in the address's query. a build keeps its storybook at its
      // start page or in react/: the entry opens in the target's when its own list has it, and
      // that storybook's start page opens when it doesn't.
      function story(home, rest, tail) {
        var named = /[?&]path=\/(?:docs|story)\/([^&#]+)/.exec(win.location.search);
        var id = null;
        try {
          id = named && decodeURIComponent(named[1]);
        } catch (e) {
          id = null;
        }
        var dirs = rest.indexOf('react/') === 0 ? ['react/', ''] : ['', 'react/'];
        var look = function (i) {
          if (i === dirs.length) return win.location.assign(home);
          win
            .fetch(home + dirs[i] + 'index.json')
            .then(function (response) {
              return response.ok ? response.json() : null;
            })
            .then(
              function (index) {
                // "entries" today, "stories" in an older storybook's list.
                var entries = index && (index.entries || index.stories);
                if (!entries) return look(i + 1);
                var has = id !== null && Object.prototype.hasOwnProperty.call(entries, id);
                win.location.assign(home + dirs[i] + (has ? tail : ''));
              },
              function () {
                look(i + 1);
              },
            );
        };
        look(0);
      }

      function go(select) {
        var home = base + select.value;
        var now = here();
        var rest = now ? now.rest : '';
        var tail = win.location.search + win.location.hash;
        if (frame) return story(home, rest, tail);
        if (!rest) return win.location.assign(home + tail);
        var same = home + rest;
        var land = function (found) {
          win.location.assign(found ? same + tail : home);
        };
        win
          .fetch(same, { method: 'HEAD' })
          .then(function (head) {
            if (head.status !== 405 && head.status !== 501) return head.ok;
            return win.fetch(same).then(function (get) {
              return get.ok;
            });
          })
          .then(land, function () {
            land(false);
          });
      }

      function control(labelled) {
        var wrap = doc.createElement('span');
        var label = doc.createElement('label');
        var select = doc.createElement('select');
        var add = function (to, value, text, selected) {
          var option = doc.createElement('option');
          option.value = value;
          option.textContent = text;
          option.selected = option.defaultSelected = selected;
          to.appendChild(option);
        };
        // the newest release is named in words, as a group: the closed select stays as short as a version.
        var group = function (name, versions) {
          if (!versions.length) return;
          var releases = doc.createElement('optgroup');
          releases.label = name;
          versions.forEach(function (v) {
            add(releases, places.release.replace('{version}', v.version), v.version, v.version === shown);
          });
          select.appendChild(releases);
        };
        wrap.className = 'ds-vs';
        select.id = 'ds-vs-' + (selects.length + 1);
        select.className = 'ds-vs__select';
        label.htmlFor = select.id;
        label.className = 'ds-vs__label' + (labelled ? '' : ' ds-vs__label--hidden');
        label.textContent = 'version';
        add(select, places.unreleased, 'unreleased', at.build === 'unreleased');
        group('newest release', data.versions.slice(0, 1));
        group('older releases', data.versions.slice(1));
        // a choice made with a pointer or a finger, or confirmed in the open list, opens at once.
        // a key that changes the closed select's value, as an arrow does in firefox and in chrome
        // on windows and linux, only chooses: Enter opens the choice. Escape takes it back, and
        // so does leaving the select: moving on with tab, or a click elsewhere, opens no page.
        var keyAt = 0;
        var enterAt = 0;
        var waiting = false;
        // a choice not opened yet is given up: the select shows the page's own version again.
        var back = function () {
          if (!waiting) return;
          waiting = false;
          for (var j = 0; j < select.options.length; j++) select.options[j].selected = select.options[j].defaultSelected;
        };
        select.addEventListener('keydown', function (event) {
          if (event.key === 'Enter') {
            if (waiting) {
              waiting = false;
              go(select);
            } else {
              enterAt = Date.now();
            }
          } else if (event.key === 'Escape') {
            back();
          } else {
            keyAt = Date.now();
          }
        });
        select.addEventListener('change', function () {
          var now = Date.now();
          if (now - keyAt < 100 && now - enterAt >= 100) {
            waiting = !select.options[select.selectedIndex].defaultSelected;
            return;
          }
          waiting = false;
          go(select);
        });
        select.addEventListener('blur', back);
        selects.push(select);
        wrap.appendChild(label);
        wrap.appendChild(select);
        return wrap;
      }

      for (var i = 0; i < mounts.length; i++) {
        mounts[i].textContent = '';
        mounts[i].appendChild(control(mounts[i].getAttribute('data-ds-versions') === 'labelled'));
      }
      if (note && !mounts.length) (note.querySelector('.ds-vnote__select') || note).appendChild(control(false));

      // back from the page a choice opened: the select says where this page is again.
      win.addEventListener('pageshow', function (event) {
        if (!event.persisted) return;
        selects.forEach(function (select) {
          for (var j = 0; j < select.options.length; j++) select.options[j].selected = select.options[j].defaultSelected;
        });
      });
    })
    .catch(function () {
      // without the list a page keeps what it had: its link to the versions page, and the note.
    });
}

/**
 * /design-system/versions.js.
 *
 * @param {{ css: string, font?: string }} parts  `style(tokens)`, and the url of a file of the monospace face
 */
export function script({ css, font = '' }) {
  return (
    '(function(){var s=document.currentScript;if(!s)return;var run=function(){(' +
    start.toString() +
    ')(document,window,s.src,' +
    JSON.stringify(css) +
    ',' +
    JSON.stringify(font) +
    ',' +
    whereIs.toString() +
    ');};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();})();\n'
  );
}
