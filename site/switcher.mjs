// the version switcher: what a reader sees of site/versions.json.
//
//   /design-system/versions.js    one plain script, on every page of every build
//   /design-system/versions.json  the list it reads
//
// main's build makes both (site/src/pages/versions.js.ts and versions.json.ts)
// and they are published once, at the root, so a page of any release shows
// the list as it is today. the script puts one native <select> on a page:
//
//   - where the page asks for one (data-ds-versions), as the top bar and its
//     menu do from 0.5.0 on;
//   - on a page of the guidelines from before that, 0.4.0, into the same two
//     places of its top bar, beside search, react and github;
//   - on a storybook's frame, which has no bar of this site, as a small
//     control in the corner of the story's canvas, over none of the
//     storybook's own controls.
//
// the select's value says which version a page is. a page of an older release
// says that too, in a badge beside the select. choosing a version opens the
// same page there when it has one, and its start page when it doesn't.
//
// nothing of it is written into a page: site/scripts/place-build.mjs adds the
// script tag where a build has none, and that is all.
//
// STYLE names tokens only; `style` writes their values in, because a page of
// an older build, or a storybook's frame, may not have today's tokens.
import { MOVED, STORIES_STAY, resolveOld } from './redirects.mjs';
import { OWN, whereIs } from './versions.mjs';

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
/* read out, not shown: the label where the select's place says what it is, and the words beside it that a full top bar has no room for. */
.ds-vs__label--hidden,
.ds-vs--short .ds-vs__rest,
.ds-vs--bare .ds-vs__older {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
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
/* "older release", beside the select on a page of one: the design system's badge (src/components/Badge/Badge.css). */
.ds-vs__older {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  height: 1.25rem;
  padding: 0 var(--s-2);
  border: 1px solid var(--border-2);
  border-radius: 0;
  background: var(--surface-2);
  color: var(--fg-muted);
  font-family: var(--ff-mono);
  font-size: 0.6875rem;
  line-height: 1;
  letter-spacing: 0.02em;
  text-transform: lowercase;
  white-space: nowrap;
}
/* the second word begins with its space, and keeps it. */
.ds-vs__rest {
  white-space: pre;
}
/* in a top bar with no room to spare the space after the control goes: the bar's own links stay where they are. */
.ds-vs--snug {
  margin-right: calc(0px - var(--s-2));
}
/* the select is as wide as its longest word, "unreleased", and four pixels more. */
.ds-vs--narrow .ds-vs__select {
  width: 116px;
}
/* the two places in a top bar from before it had them: the bar, and the menu of a narrow screen. */
.ds-vs-bar {
  display: flex;
  align-items: center;
  margin-right: var(--s-2);
}
.ds-vs-menu .ds-vs {
  min-height: 40px;
  padding: 0 var(--s-2);
}
/* on a storybook's frame: in the corner of the story's canvas, once the script has found it. */
.ds-vs-corner {
  position: fixed;
  right: var(--s-5);
  bottom: var(--s-5);
  /* over the canvas, under whatever the storybook opens over itself. */
  z-index: 5;
  display: flex;
  padding: var(--s-1);
  border: 1px solid var(--border-2);
  background: var(--bg-2);
  visibility: hidden;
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
 * @param {{ resolve: typeof resolveOld, moved: Record<string, string>, stay: string[] }} old  where the pages of the storybook that was the whole site went
 */
export function start(doc, win, src, css, font, where, old) {
  var asked = doc.querySelectorAll('[data-ds-versions]');
  // a top bar of this site from before it asked for the control: 0.4.0.
  var bar = asked.length ? null : doc.querySelector('.ds-topbar__aside');
  // a storybook's frame: the app that draws its sidebar and toolbar around a story's canvas.
  var frame = !asked.length && !bar && !!doc.getElementById('root') && !!doc.querySelector('link[href*="sb-manager/"], script[src*="sb-manager/"]');
  // a page with no place for it: a story's canvas, a page that only redirects.
  if (!asked.length && !bar && !frame) return;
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
      // a release that isn't the newest, at its own address: the page says so beside the select.
      var older = at.build === 'release' && !!newest && at.version !== newest.version;
      var selects = [];

      /** whether a page is there: asked with HEAD, and with GET where HEAD is not allowed. */
      function exists(url, then) {
        win
          .fetch(url, { method: 'HEAD' })
          .then(function (head) {
            if (head.status !== 405 && head.status !== 501) return head.ok;
            return win.fetch(url).then(function (get) {
              return get.ok;
            });
          })
          .then(then, function () {
            then(false);
          });
      }

      /** whether a place holds a version of the guidelines: every one but the storybooks that were the whole site. */
      function guidelines(place) {
        for (var k = 0; k < data.versions.length; k++) {
          if (places.release.replace('{version}', data.versions[k].version) === place) return data.versions[k].kind !== 'storybook';
        }
        return true;
      }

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
        if (frame) {
          // from a storybook that was the whole site to a version of the guidelines: the page
          // its content moved to, as the guidelines' own start page sends an old address on.
          // where that page isn't there, the entry is tried, and then the start page.
          var moved =
            rest.indexOf('react/') !== 0 && guidelines(select.value)
              ? old.resolve(win.location.pathname, win.location.search, win.location.hash, home, old.moved, old.stay)
              : null;
          if (!moved || moved.indexOf(home + 'react/') === 0) return story(home, rest, tail);
          return exists(moved.split('#')[0], function (found) {
            if (found) win.location.assign(moved);
            else story(home, rest, tail);
          });
        }
        if (!rest) return win.location.assign(home + tail);
        var same = home + rest;
        exists(same, function (found) {
          win.location.assign(found ? same + tail : home);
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
        if (older) {
          var badge = doc.createElement('span');
          badge.id = select.id + '-older';
          badge.className = 'ds-vs__older';
          badge.textContent = 'older';
          var rest = doc.createElement('span');
          rest.className = 'ds-vs__rest';
          rest.textContent = ' release';
          badge.appendChild(rest);
          select.setAttribute('aria-describedby', badge.id);
          wrap.appendChild(badge);
        }
        return wrap;
      }

      for (var i = 0; i < asked.length; i++) {
        asked[i].textContent = '';
        asked[i].appendChild(control(asked[i].getAttribute('data-ds-versions') === 'labelled'));
      }

      if (bar) {
        // the same two places a later top bar has: first in the list beside search, react and
        // github, and first in that list of the menu a narrow screen shows instead.
        var place = function (list, name, labelled) {
          if (!list) return;
          var item = doc.createElement('li');
          item.className = name;
          item.appendChild(control(labelled));
          list.insertBefore(item, list.firstChild);
        };
        var lists = doc.querySelectorAll('.ds-menu__panel ul');
        place(bar, 'ds-vs-bar', false);
        place(lists[lists.length - 1], 'ds-vs-menu', true);
      }

      // a top bar has the room its own links leave, and they must not move when the control
      // arrives. where it doesn't fit, it gives way step by step: the space after it goes;
      // of the two words beside the select one goes, then both; last the select gives up the
      // few pixels it has to spare. without the words the select still says them: to a
      // screen reader, and to a pointer that rests on it.
      var row = doc.querySelector('.ds-topbar__inner');
      var list = row && row.querySelector('.ds-topbar__aside');
      if (list) {
        var steps = older
          ? ['', ' ds-vs--snug', ' ds-vs--snug ds-vs--short', ' ds-vs--snug ds-vs--bare', ' ds-vs--snug ds-vs--bare ds-vs--narrow']
          : ['', ' ds-vs--snug', ' ds-vs--snug ds-vs--narrow'];
        var fit = function () {
          var inBar = list.querySelectorAll('.ds-vs');
          var edge = row.getBoundingClientRect().right - (win.getComputedStyle ? parseFloat(win.getComputedStyle(row).paddingRight) || 0 : 0);
          for (var step = 0; step < steps.length; step++) {
            for (var k = 0; k < inBar.length; k++) {
              inBar[k].className = 'ds-vs' + steps[step];
              var its = inBar[k].querySelector('select');
              if (/bare/.test(steps[step])) its.title = 'older release';
              else its.removeAttribute('title');
            }
            if (list.getBoundingClientRect().right <= edge + 0.01) break;
          }
        };
        fit();
        win.addEventListener('resize', fit);
        if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fit);
      }

      if (frame) {
        // the corner of the story's canvas: the storybook's sidebar, toolbar, panel and the bars
        // of its narrow layout are all outside it. the storybook draws and redraws itself, so
        // the corner is looked up again whenever it does.
        var corner = doc.createElement('div');
        corner.className = 'ds-vs-corner';
        corner.appendChild(control(false));
        doc.body.appendChild(corner);
        var settle = function () {
          var canvas = doc.getElementById('storybook-preview-wrapper');
          var box = canvas && canvas.getBoundingClientRect();
          if (!box || !box.width || !box.height) return;
          var view = doc.documentElement;
          // far enough in to clear a scrollbar of the canvas, where a browser draws one.
          corner.style.right = Math.max(0, view.clientWidth - box.right) + 24 + 'px';
          corner.style.bottom = Math.max(0, view.clientHeight - box.bottom) + 24 + 'px';
          corner.style.visibility = 'visible';
        };
        var due = false;
        var soon = function () {
          if (due) return;
          due = true;
          var again = function () {
            due = false;
            settle();
          };
          if (win.requestAnimationFrame) win.requestAnimationFrame(again);
          else setTimeout(again, 16);
        };
        settle();
        // a storybook that never shows a canvas of that name: the corner of the window, then.
        setTimeout(function () {
          corner.style.visibility = 'visible';
        }, 4000);
        if (win.MutationObserver) {
          new win.MutationObserver(soon).observe(doc.getElementById('root'), { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        }
        win.addEventListener('resize', soon);
      }

      // back from the page a choice opened: the select says where this page is again.
      win.addEventListener('pageshow', function (event) {
        if (!event.persisted) return;
        selects.forEach(function (select) {
          for (var j = 0; j < select.options.length; j++) select.options[j].selected = select.options[j].defaultSelected;
        });
      });
    })
    .catch(function () {
      // without the list a page keeps what it had: its plain link to the versions page.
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
    ',{resolve:' +
    resolveOld.toString() +
    ',moved:' +
    JSON.stringify(MOVED) +
    ',stay:' +
    JSON.stringify(STORIES_STAY) +
    '});};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();})();\n'
  );
}
