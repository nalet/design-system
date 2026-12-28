# changelog

The design system follows [semantic versioning](https://semver.org). While it is
0.x, a minor version (0.3.0) may change how existing components look; a patch
(0.3.1) only fixes. Every release is a Git tag `vX.Y.Z` with the packed tarball
attached to its GitHub release.

## 0.11.11 — 2026-12-28

### added

- **Canvas, an entry of its own: `@nalet/design-system/canvas`** with its
  stylesheet `@nalet/design-system/canvas.css`. Cards with an entry and named
  exits, the connections between them and frames that hold cards, drawn on a
  dotted ground with zoom, all in view and an overview. A person drags, connects,
  drops from outside, moves several and deletes, with mouse, finger or keyboard;
  every change is reported to the app, which holds the data. Read-only mode,
  marks for how a card did and marks of the app's own (`marks`), `CanvasText`
  for a card's two lines, `focus`, `reveal`, `fit`, `placeAt` and `sizeOf` on
  its ref, and `words.canvas` for its few words.
- It brings `@xyflow/react` (MIT, © webkid GmbH) as a dependency. The main entry,
  `styles.css` and `tokens.css` don't change: an app that doesn't import the
  canvas carries none of it.

## 0.11.10 — 2026-12-27

### fixed

- **Select: a press anywhere in the field opens the list.** With a mouse only the
  line of text in the middle did: not the padding around it, nor the arrow. The
  browser's select is the whole field now and carries the padding itself, in
  every size; it is drawn as before. An app that set a `padding` on `.nc-select`
  sets it on `.nc-select__control` instead.
- **Input: a press anywhere in the field lands.** The same fault: above, below
  and, on a side without an affix, beside the text nothing happened. The side
  padding is `--nc-input-pad` now: an app that set a side `padding` on
  `.nc-input` sets that instead.

## 0.11.9 — 2026-12-27

### added

- **Switch: the label first.** `labelPlacement="start"` draws the label, then the
  track at the right end of the line (the left end right to left), over the full
  width of the container; a press anywhere on the line flips the switch. It is
  for a list of settings. The default, `end`, is drawn as before.

### fixed

- **Switch: on is blue on an older TV browser.** Without `:has()` a switch that
  was on kept its plain track, with a dark thumb on it. The blue ground, its edge
  and the error edge follow the input now, and the room beside the track no
  longer needs a flex `gap`. A `gap` an app sets on `.nc-switch` now comes on
  top of that room.
- **Switch: the thumb stays in its track right to left.** A switch that was on
  slid its thumb out of the track under `dir="rtl"`. It slides to the left there.

## 0.11.8 — 2026-12-22

### fixed

- **Top bar: no sideways scroll at a large text on a small screen.** At 200 %
  text on a 320 px screen the search icon, the bell and the user menu were wider
  than the bar. The last of them goes under the others now; none is smaller.
- **Filter bar: the search keeps room for its placeholder.** Beside the
  "filters" button a narrow bar's search shrank to 8rem and cut its
  placeholder. It is as wide as the placeholder needs now, and the button moves
  under it where the line can't hold both; only a placeholder wider than the
  bar is still cut. Where the placeholder fit, nothing moves. An app that set a
  `min-width` on `.nc-filterbar__search` for this can remove its rule.

## 0.11.7 — 2026-12-22

### fixed

- **Filter bar: the folded filters stay inside a narrow bar at a large text.** At
  150 % and 200 % text on a 320 px screen the open filters were wider than the
  screen. They are one column now, a select goes under its name where the two
  don't fit beside each other, and a name wider than the bar breaks.
- **Multi select: the panel opens where all of it can be used.** A box around the
  multi select that scrolls or clips, such as an app's content under its top bar,
  is where "above" ends: the panel opened upwards behind that bar. It now opens
  below and scrolls, or above no taller than the box leaves. For a bar that stays
  over the page, the app says its height once: `--nc-inset-top` (and
  `--nc-inset-bottom` for a bar at the bottom), on the root element or around the
  multi select. An app that moved the panel with a rule of its own should remove
  the rule: the side and the height are one decision, and the rule changes only
  the side. A panel that would hang past the window's right edge moves left,
  onto it, and is placed again whenever its trigger moves while it is open, as
  when a longer choice wraps the trigger to the next line. A focus that scrolls
  the page to the trigger, or finds it under such a bar, leaves it clear of the
  bar.
- **Filter bar: "clear all" leaves the focus somewhere.** A bar without a search
  moves it to the first filter, where it went to the page before. Under a finger,
  on a screen the app calls touch or TV, it moves to the first filter as well,
  not into the search field, so no on-screen keyboard comes up. With nothing
  but a search there, the bar itself takes the focus, and can be focused only
  while it has it; a `tabIndex` the app gave the bar stays.
- **Top bar: a button in the search's message takes a press in Safari.** The
  press took the focus off the field, and the message was gone before the click.
  A press in the message now keeps the focus in the field, as on a result, so
  its sentence still can't be selected with the mouse: a press that starts a
  selection takes the focus, and the message with it.

### changed

- **Filter bar: the folded filters' button reads "filters · 2"**, with a dot
  before the number. An app that added the dot with a rule of its own on
  `.nc-filterbar__set > [aria-hidden]::before` still shows one dot, and can
  remove the rule. The button is wider by the dot, and the search beside it
  narrower; an empty search in a narrow bar no longer keeps room for the button
  that empties it, so "search titles" still fits at 320 px. On a screen the app
  calls touch it was cut at that width before, and is cut a little more.

### added

- **A bundle takes the components it uses.** The package's scripts are no longer
  one file, so an app's bundle holds the components it imports and what they are
  made of. Imports stay as they are.
- **Styles per component**, for an app that doesn't want all of `styles.css`:
  `@nalet/design-system/parts/<Component>.css`, such as `parts/FilterBar.css`,
  holds the tokens, the touch and tv sizes, and what that component is made of.
  Import several from one stylesheet of the app, so that what they share is in
  it once. `styles.css` is unchanged and stays the simple way, and the one to use
  with Vite's `css.transformer: 'lightningcss'`, which puts a shared sheet at its
  last import.

## 0.11.6 — 2026-12-22

### fixed

- **Multi select: a press on an option ticks it** (#56). A press by mouse or touch
  on an option's text, its count or its row closed the panel and ticked nothing;
  only the box worked. The press moved the focus off the multi select before the
  click landed, and the panel closed when its focus left. A press in the panel now
  keeps the focus where it is, also inside a dialog, and a press on the trigger of
  an open panel puts it on the trigger, so in Safari that press closes the panel
  instead of closing and opening it again. Tabbing out, `esc` and a press outside
  close it as before. A filter bar's multi selects are fixed with it.

## 0.11.5 — 2026-12-20

### fixed

- **Data table: growing starts over in StrictMode on React 18 too** (#53). The last
  seen `growingResetKey` and page size were kept in refs written while rendering,
  so on React 18 in StrictMode, which renders twice, a table given `growing` after
  its first draw kept every row, and a grown table whose key changed kept its rows.
  The last seen key and page size are now state, compared and set while rendering,
  so both passes agree: a changed key, or `growing` given, changed or taken away,
  starts over at one page in every mode. Nothing changes in a production build.

## 0.11.4 — 2026-12-16

### fixed

- **Filter tabs: with no tab selected, the keyboard reaches the row** (#51). Only the
  selected tab had a tab stop, so a `value` that matches no tab left every tab out
  of the tab order. The tab stop is now on the selected tab when it is not disabled,
  otherwise on the first tab that is not disabled; `aria-selected` is unchanged. With
  an enabled selected tab nothing changes. In the worklist, the panel is labelled by
  the selected tab when `activeTab` is one of the tabs, and by the worklist's title
  otherwise, so its `aria-labelledby` no longer points at an id that does not exist.
  A value that matches no tab is the way to draw the tabs with none selected.

## 0.11.3 — 2026-12-16

### fixed

- **Date cell: a calendar day reads as that day in every time zone** (#49). The
  cell made a moment of every value and wrote it in the viewer's time zone, so a
  day such as `2026-12-20` read "19 dec 2026" west of UTC, and its tooltip showed
  a time of day the value never had. A string of exactly the form `YYYY-MM-DD` is
  now a day: the cell shows that day whatever the zone (the given `format` applies,
  without its time-of-day fields), the tooltip is the full date with no time, the
  `dateTime` attribute is the day string itself, and how long ago counts the
  viewer's calendar days (today, tomorrow, yesterday, in 3 days) with the same
  words as before. A day that does not exist, such as `2026-13-40`, is an empty
  value. A `Date`, or a string with a time of day, is a moment and is drawn as
  before in the viewer's zone, a midnight-UTC string included: a day held as
  midnight UTC is passed as its first ten characters.

## 0.11.2 — 2026-12-16

### fixed

- **Filter tabs: the selected tab is kept in view when the tabs overflow** (#46).
  A row wider than its box opened on its first tab, so a selected tab at the far
  end was out of sight, and it stayed put when the page changed the selection.
  The row now scrolls so the selected tab is whole and clear of the fade (its
  clearance follows the reader's text size): at once
  on the first draw, with a glide when the selection changes (none under
  `prefers-reduced-motion: reduce`), and when the box changes width. A tab already
  in view does not move the row. Arrow keys, home and end bring the focused tab
  into view too, and focus no longer scrolls the page. Only the row scrolls, never
  the page. The fades are measured after the row's own scroll. Right-to-left rows
  are left as they were. The component's page has a case with more tabs than fit.

## 0.11.1 — 2026-12-15

### fixed

- **Checkbox and switch: states can be told apart in forced colours** (#17). The
  checkbox hid its tick with a transparent colour and showed "ticked" by a ground
  colour, and the switch's on rested on a ground colour too. With forced colours
  on, Chromium drew a tick in every box, Firefox drew no box when unticked, and
  the switch's thumb was the colour of its track, so off and on looked the same.
  The tick is now hidden with `visibility` and `opacity`, and a
  `@media (forced-colors: active)` block sets each state in system colours. Checkbox:
  off is a `CanvasText` edge with no tick, on and mixed a `Highlight` box with the
  tick in `HighlightText`, disabled `GrayText`. Switch: off is a `CanvasText` edge
  and thumb at the start, on a `Highlight` track with a `HighlightText` thumb at the
  end, disabled `GrayText`. An error edge becomes `CanvasText` in both. The focus
  outline stays. Outside forced colours nothing is drawn differently; the unticked
  box's `color` is no longer transparent (its tick is hidden). New stories, "forced
  colours" for both and "selection, forced colours" for the data table; the
  accessibility page has a table.

## 0.11.0 — 2026-12-15

### added

- **Data table: `growingStart`, a first count apart from the step** (#41).
  `growing` was both the count the table starts with and the step "show more"
  adds, and a change of it after the first draw starts over at one page, so a
  list that comes back as it was left could not start with the rows it had
  shown. `growingStart` is the count of the first draw; `growing` stays the
  step. A start above the step shows that many rows (230 with a step of 20:
  "show more" shows 250); a start that is missing, not finite, zero or below, or
  below the step shows one step, as before; a start above the number of rows
  shows every row with no "show more". A new `growingResetKey`, or a change of
  `growing`, goes back to one page and the start is not used again; a change of
  `growingStart` after the first draw does nothing; without `growing` it does
  nothing. The table has no callback for the count it shows: the page keeps
  the count itself. New story, "growing, a list brought back"; the data table's
  page has a part on bringing a list back.
- **`TextLink` and the class `nc-link`** (#38). A link anywhere outside a data
  table's cell now has the system's look: the link blue, an underline set
  0.2em away, the text colour on hover, the focus ring on keyboard focus, and no
  colour of its own once visited. `TextLink` is an `<a>` with the class
  (`forwardRef`, every anchor attribute passed through, `className` merged,
  no `as` prop); a page's router link takes the class itself:
  `className="nc-link"`. The class has the weight of one class, so it is an
  explicit opt-in. The declarations are written once, in one stylesheet, and the
  class, the data table's cells and the plain table's cells all take them. New
  page, "text link", and a story with a link in a plain table's cell, in a data
  table's cell and outside a table, measured equal.

### fixed

- **A header that may wrap takes at most two lines** (#42). A column with
  `wrapHeader` could shrink to its header's longest word, so a header of three
  short words over single digits stood on three lines (“on” / “the” / “way”).
  A header that is a plain string of two or more words is now drawn as two
  parts, each on one line (`nc-dt__th-part`, `inline-block`, `nowrap`), with a
  normal space between: a wide column shows one line, a narrow one breaks only
  between the parts. The split is at the word boundary that makes the longer
  part shortest, counted in characters, and on a tie the first part gets more:
  “on the way” is “on the” and “way”, “next air date” is “next air” and “date”.
  A header of one word, or one that is not a string, is unchanged; the
  header's text and the sort button's name are the same string, and the sort
  glyph stays after the label. The split is a small function, `splitHeader`,
  with its own tests. Measured: “on the way” over digits in a 220px table is
  two lines (it was three) and the header row 45px (it was 59px); in the
  eleven-column story at 1000px “next check date” and “last check result” are
  two lines each (they were three) and the row 51px (it was 67px). A column
  may be a little wider than before, as its least width is the longer part, not
  the longest word. New stories, “a header of three words over single digits”
  (also sortable).
- **Switch and checkbox: a field's error no longer reaches the DOM as an
  unknown prop** (#37). A field with an `error` clones its control with
  `invalid: true`; `Switch` and `Checkbox` did not take that prop, passed it on
  to their `<input>`, and React logged a warning in development ("Received
  `true` for a non-boolean attribute `invalid`"; the attribute itself was
  dropped). Both now take `invalid`, set `aria-invalid` (one you pass wins) and
  draw the error state as an input does: the edge of the track or the box in
  `--state-error`, off and on, unticked and ticked, with the fill unchanged so
  the two states still differ, and the focus ring as before. A switch or a
  checkbox in a field with an error therefore looks different from before: its
  edge is red. `MultiSelect` takes nothing from a field and is unchanged. New
  story, "a switch and a checkbox with an error"; the field's page lists what
  each control shows on an error.

### changed — visible

- **Number cell: it takes the text style of the cell it stands in** (#40).
  `NumberCell` set its own family (monospace), size (`0.75rem`) and colour
  (`--fg-2`), so a count stood smaller than the text beside it, in another
  family, and a page that replaced its own number by the cell saw its numbers
  change. The three declarations are gone: a number takes the family, size
  and colour of its cell, in a table, a dense table and a value moved under the
  row header. It keeps tabular figures, the end of its cell and one line. The
  dash for no value stays dim. A `className` of the page still wins. Measured:
  a year and two count columns are the same family, size and colour; digits stay
  equal in width (`000`, `111`, `999`). A page that wants the old look sets it on
  its own class. New stories, "numbers beside text" (also dense, and moved) and
  "numbers of equal width".
- **Table: a plain link in a cell takes the system's link look** (#38). An
  anchor in a cell of the plain table (`Table`, or `nc-table__td`) that carries no
  class that starts with `nc-` was drawn in the browser's own blue and purple; it
  now takes the same blue, underline, hover colour and focus ring as in a data
  table's cell, visited or not. The rule has specificity zero (`:where()`), so a
  page's own rule for its links, with a class of its own, still wins. A link that
  is a component of the system keeps its own look. A page that styled the links
  of its plain tables itself to match the data table can remove those rules: the
  plain table now gives that look. A page whose rule for them has a class of its
  own, and sets a colour, keeps its colour. The data table's links are not
  changed: their rules moved to the shared stylesheet with the same declarations.

## 0.10.0 — 2026-12-15

### added

- **Table cells: `NumberCell`** (#18). A number written the way the page's
  language writes it ("2,500", "2.500" in German), in tabular figures, at the
  end of its cell. Zero shows 0; `null`, `undefined` and `NaN` show the dash,
  read as "no value" in the page's language (the word the facts list already
  has). It has no unit, sign or colour: a unit goes in the column's header, and
  the column sets `align: 'right'` so the header sits over the figures. New
  stories, "numbers", "numbers in german", "numbers in a table" and "numbers moved under the row
  header" (the same table in a width where the columns move under the row's
  first cell: a number stands right after its label).

- **Data table: `wrapHeader` on a column** (#18). A column opts in to a header
  that wraps between its words, so a label of two or three words ("items
  missing") no longer sets the column's width. A word is never broken, the sort
  arrow stays on the first line at the end of the cell, and the header's name for
  a screen reader is the whole label. In a header row where one header wraps,
  every header sits on the row's bottom edge. A table whose columns do not set
  the option is unchanged. New stories, "eleven columns, long headers on one
  line" and "eleven columns, long headers that wrap".

### fixed

- **Data table: `growing` given after the first draw is honoured** (#19). A
  table drawn without `growing` (while its rows load) and then given it shows
  the first page and "show more", as one first drawn with it; a table that loses
  `growing` shows every row. A table whose `growing` does not change, and
  `growingResetKey`, work as before.

### changed — visible

- **Data table: a plain link in a cell takes the system's link colours** (#18).
  A plain `<a href>` in a cell, in the row's first cell or in any other, that
  carries no class of the system (a class that starts with `nc-`; a page's own
  `sync-link` is not one) was drawn in the browser's own blue
  and purple; it now takes the system's link blue, an underline and the system's
  focus ring, and the text colour on hover, visited or not. The rule has
  specificity zero (`:where()`), so a page's own rule for its links still wins.
  A link that is a component of the system (a skip link, a tile, a menu item)
  is not changed. A page that styled the links of its cells itself should look
  at them again: a link whose class is the page's own now starts from these
  colours, and its own colour rule, if it sets one, takes over. New story, "a
  link in a cell".
- **Data table: in the narrow layout a status and a moved value's label wrap
  between words** (#20). A status of two words ("needs attention") no longer
  sets the least width of its column: it wraps between its words, with its frame
  kept and its icon on the first line, and the label of a value moved under the
  first cell wraps too. A word is never broken. A status of one line keeps its
  height, and nothing wraps in the wide layout. A table whose side-by-side
  columns still need more room than its frame has runs past it; the guidance
  says to keep the high columns few. New story, "a two-word status on a narrow
  screen".
- **Data table: a long group label wraps, a row's details wrap** (#23). The
  label of a group row wraps onto more lines instead of being cut with an
  ellipsis; its caret, count and action stay on the first line, at their size.
  Text in a row's details wraps (`white-space: normal`) whatever the page around
  the table sets. A group row with a short label keeps its height.
- **Data table: in the narrow layout a long word in the first cell breaks** (#23).
  A word with no space that is longer than the room the row's first cell has
  breaks there, so the table is never wider than its frame and the page does not
  scroll sideways because of it; an everyday word stays whole. In the wide
  layout the table is as wide as it needs, and the frame does not scroll: the
  guidance names the way to let a column break (`overflow-wrap: anywhere` on
  what the cell draws).

## 0.9.0 — 2026-12-15

### added

- **Skip link: a component a page can place before its own long run of
  controls** (`SkipLink`, #28). A page with a filter bar and a toolbar above its
  table can offer a second way past them, in the layout's look: seen only while
  it has the focus, with the same tokens, size and focus ring. `to` is the id of
  the target, or a ref; the children are its text. Enter or a click moves the
  focus to the target and the next Tab goes on from there. With an id, the link
  is not drawn while no element has it, and appears when one does (one
  `MutationObserver`, no timer). The layout's own link and the top bar's
  `skipTo` use the component; their output is unchanged. New guidance page and
  React page.
- **Progress bar: a form for a place that names the state** (`quiet`, #27). In
  a table row with a status column, or on a page whose heading says it, the
  state is said once, there. With `quiet` the bar's only text is the
  percentage, shown and spoken (`aria-valuetext`), whether the work runs, is
  paused or has failed: no "paused", no "stopped at n%", and no `valueText`,
  `amount`, `message` or "try again". The colour still follows the state.
  Without it nothing changes.
- **App layout: the collapsed navigation's button shows the attention mark**
  (#26). While any view carries `attention` (a number above zero, or no
  number), the button that opens the views in a narrow layout shows the list's
  mark too: 6px square in `--state-warning`, before the arrow. The button's name
  ends with the words the list uses for a marked view ("needs attention"), and
  with the number of marked views where the views carry numbers. No new words:
  they are `sideNav.attention` in every language. With no marked view the
  button is drawn and named as before.

### changed — visible

- **Data table: space on a row that cannot be selected is answered** (#24,
  `rowNotSelectableLabel`). The table says "item b, cannot be selected" through
  a live region, once per press, and nothing is selected. The row stays
  focusable and carries no `aria-selected`; it is not `aria-disabled`, because
  its own controls still work. Selectable rows are unchanged. New words:
  `dataTable.notSelectableRow` and `dataTable.notSelectableUnnamedRow`; a
  `Words` set for another language must add them.
- **Worklist: facts in the header take the header's width** (#32). A `Facts`
  passed as `headerInfo` was drawn as one narrow column of about 16rem; now it
  takes the header's free width, so its `columns` apply where there is room. A
  header without facts is drawn as before. New example "facts in the header".
- **Progress bar: a least width.** The bar is at least 48px wide (`--s-7`),
  also in a cell that has moved under its row, where it could shrink to about
  20px. At any wider place it looks as before.

## 0.8.0 — 2026-12-15

A screen that shows data shows facts, and a fact is a name and its value,
kept apart (#15): the rule is on the content page, and the components that
joined two facts in one line now show them apart. A new component lists names
and values outside a table.

The data table gets what a page with a long list of findings had to build
around it: a row's details under the row, what was pressed when the selection
changes, columns that do not sort, and its own widths for moving columns
under the row header.

The frame closes three gaps a page had to work around (#14): a search that
could not be run says so, the frame gives a way past its own navigation, and
a plain table's empty row stays in sight.

### added

- **Facts** (`Facts`). Names and their values, outside a table: each fact is
  one name and one value. The names stand beside their values or above them
  (`layout`), in one to three columns (`columns`) that fold as the place
  narrows. A name takes at most two fifths of its pair's share of the list,
  at every column count. It fills its place, as a table does; in a place
  sized by what is in it (a row, a centred box) it is 256px wide at the usual
  text size (16rem, and never more than nine tenths of the window), so give
  it its share of the row there. A fact without a value shows a dash that a
  screen reader hears as "no value"; `0` is a value, and an empty or blank
  `emptyText` counts as not given. New word: `facts.noValue`.
- **Data table: a group's count** (`groupCount`). A group row shows how many
  rows the group holds, apart from its name. `groupCount` gives another
  number, such as the rows a server holds, or `null` for no count. New word:
  `dataTable.groupRows`.
- **Guideline: a fact is a name and its value.** One fact per column or per
  name and value, a status is one value from a short list and holds no count
  or reason, a sentence is for what must be explained. On the content page,
  in the rules for agents, and applied to every example of the site and the
  stories.
- **Data table: a row's details** (`rowDetails`, `hasRowDetails`, `openRows`,
  `onOpenRowsChange`, `defaultOpenRows`). What a row has to say beyond its
  columns opens under it, in a row of its own as wide as the table. A narrow
  column before the first column holds the toggle, a button named after the
  row ("details: S04E07") that says whether the details are open. Opening
  them changes no column's width, a click inside them neither selects nor
  presses the row, and their controls go in and out of the tab order with
  their row. An open row's details count as a row of the grid. Content with
  a width of its own scrolls sideways inside the details. New words:
  `dataTable.details`, `rowDetails`, `unnamedRowDetails`.
- **Data table: what was pressed** (`onSelectionChange(next, change)`). The
  second argument says whether it was a row, a range or every visible row,
  which visible rows the press ticked or unticked, and which of the two. A
  view that keeps rows a filter hides can now tell the one row on the screen
  from the header's checkbox. New type: `DataTableSelectionChange`.
- **Data table: a column that does not sort** (`sortable: false` on a column),
  also where the rows arrive sorted (`manualSort`), which made every column
  a sort button.
- **Data table: its own pop-in widths** (`popinBelow`). A table with many
  columns moves its low and medium columns under the row header earlier than
  at 720 and 480. The table still never scrolls sideways.
- **Top bar: a search that could not be run.** `search.message` is one sentence
  under the field, in place of the results and of "no results": "Can't reach
  the server." A screen reader hears it in place of a count, and the field is
  described by it. `false`, an empty text and a text of spaces only are no
  message.
- **Skip to content.** A frame gives a way past its own navigation. A top bar
  given the page's content (`skipTo`, a ref or an id) starts with the link
  "skip to content", the page's first tab stop, seen only while it has the
  focus. An app layout with its views down the side starts with the same link
  and moves the focus to its content. The link moves the focus itself and
  leaves the page's address as it is, also where its target is not on the
  page. Words in English and German. New type: `SkipTarget`, what `skipTo`
  takes.

### changed — visible

- **Progress bar.** The line under the bar shows its values apart: the
  state's word where there is one, the percentage, and the amount at the
  line's end. It was one line, "62% · 1.4 of 2.2 gb". A paused bar with an
  amount now shows the amount too.
- **Data table.** A group row shows its name and its count apart; it was
  "name · 12". A screen reader hears "name, 12 rows".
- **Filter bar.** The filters button shows how many filters are set apart
  from its word, in the accent colour; it was "filters · 2". A screen reader
  hears "filters, 2 set".
- **Data table.** A column moved under the row header is left out of a row
  that has nothing to say in it, and a moved column with an empty
  `popinLabel` shows its value alone: no label stands by itself.
- **Data table.** The header's checkbox stands over the rows' checkboxes: it
  was centred in its cell, 8 to the right of them.
- **App layout: one more tab stop.** The link "skip to content" stands before
  the views of every app layout that is 600 wide or more;
  `skipLink={false}` leaves it out where the frame around the layout already
  skips to that content.

### changed — for developers

- **Progress bar.** `valueText` is the state's word alone ("waiting for the
  other disk"); it no longer replaces the whole line, and the bar writes the
  percentage and the amount after it. Words removed:
  `progressBar.valueWithAmount`, `spokenWithAmount`, `pausedSpoken`;
  `progressBar.paused` is the word alone, without `{percent}`. An empty or
  blank `valueText` counts as not given: a paused bar still says "paused".
  Moving over, one line for each:
  - `valueText="62%, 1.4 of 2.2 GB"` becomes `valueText="waiting for the
    other disk"` and `amount="1.4 of 2.2 GB"`.
  - `progressBar.valueWithAmount` (`'{percent} · {amount}'`) and
    `spokenWithAmount` (`'{percent}, {amount}'`): delete them; the bar sets
    the percentage and `amount` apart.
  - `progressBar.paused: 'paused · {percent}'` becomes `progressBar.paused: 'paused'`.
  - `progressBar.pausedSpoken` (`'paused, {percent}'`): delete it; the bar
    says "paused, 62%" itself.
- **Data table.** `groupHeader` returns the group's name alone: the table
  adds the count itself, so a `groupHeader` that wrote a count shows it
  twice until it stops. Moving over:
  - ``groupHeader={(g) => `${g.key} · ${g.rows.length}`}`` becomes
    `groupHeader={(g) => g.key}`.
  - For another number than the rows held, add
    `groupCount={(g) => total[g.key]}`; `null` shows none.
  - `dataTable.group` (`'{name} · {n}'`) is removed; the new
    `dataTable.groupRows` (`{ one: '{n} row', other: '{n} rows' }`) is what a
    screen reader hears after the name.
- **Filter bar.** Word removed: `filterBar.filtersActive` (`'filters · {n}'`).
  Replace `words={{ filterBar: { filtersActive: 'filters · {n}' } }}` with
  `words={{ filterBar: { filtersSet: { one: '{n} set', other: '{n} set' } } }}`;
  the button's word stays `filterBar.filters`, and the count is drawn apart.
- **Data table.** While a row has moved values, its row header names the row
  by its own content (`aria-labelledby`) and the moved values describe it
  (`aria-describedby`); the content is then wrapped in a `div`
  (`.nc-dt__primary-own`). A wide table's row header is unchanged.
- **Data table.** A `shift` range that changes nothing, over rows that are
  all ticked already, no longer calls `onSelectionChange`.
- **App layout, top bar: keyboard tests.** A test that counts `tab` presses
  from the page's start meets the link "skip to content" first: in every app
  layout that lists its views, and in a top bar given `skipTo`.
  `skipLink={false}` on the layout keeps the old order.

### deprecated

- **Status cell: `detail`.** A status cell shows one status. A reason goes
  in the row's details, a date or a count in a column of its own. `detail`
  is still drawn and goes with the next minor version.

### fixed

- **Data table.** In a right-to-left page a focused row's ring closes at the
  row's two ends; it drew two lines inside the row and left the ends open. A
  focused row of one cell has both ends, in either direction. A closed arrow
  turns a quarter to open, also right-to-left.
- **Data table.** A table that stops being grouped no longer leaves
  `aria-posinset` and `aria-setsize` on its rows.
- **Data table.** In a right-to-left page a selected row's bar and a
  highlighted row's bar lie on the leading edge, and a closed group's caret
  points to the left.
- **Table: the empty row stays in the frame.** In a table wider than its
  frame, what an empty table says stood centred across the whole table, half
  or fully out of sight. It now stands in a block as wide as the frame that
  keeps its place while the table scrolls, in a right-to-left page too. A
  table given nothing to say (`empty={null}`) keeps its empty row's height.
  The data table has no sideways scroll, so its empty slot was never
  affected.

## 0.7.0 — 2026-12-14

One rule marks the current view in every navigation: its bar lies on the edge
of the navigation that faces the content it opens. The tab bar, tabs and the
bar of spaces had it already; the rail and the side navigation follow. On the
rail the lighter square meant both "under the pointer" and "current", so two
neighbours could both look chosen, and its bar was on the side away from the
page.

### changed — visible

- **Rail** (`Rail`). The current view is its blue icon and a bar on the
  rail's edge toward the page, as high as its item. On a wide screen it has
  no lighter square at rest; under the pointer it gets the square any item
  gets, and stays blue. The bar is 2 wide and lies over the rail's rule, its
  last 2 pixels, also beside a camera's cutout. On a screen made for touch
  the bar lies on the same edge, the tab's height. On a TV it is 4 wide, on
  the panel's edge, while the rail is closed and while it is open: a focused
  current item looks like any focused row and stays blue, and its bar no
  longer moves inside the ring. The TV panel's rule is now its last pixel,
  drawn inside it (an inset shadow; a border in forced colours), so the bar
  can lie over it in a panel that scrolls. The bar is drawn by the item's
  cell, the `<li>`, which is never moved or grown, as its right border. In
  forced colours, where the bar and the rule get one colour, the bar is 4 wide
  (6 on a TV) in `Highlight`.
- **Side navigation** (`SideNav`). The current view's bar lies on the list's
  rule, its right edge, toward the content, the row's height. At its full
  width the row keeps its tint and its heavier text, under the pointer too;
  shrunk to its icons, the current view is marked as the rail marks it: the
  blue icon and the bar, no tint at rest, and under the pointer the lighter
  row of any view. The bar is drawn by the view's cell, the `<li>`, so the
  row's focus outline never takes it in; on a focused current row it takes
  the place of the outline's right side. In forced colours it is 4 wide in
  `Highlight`. The phone menu of `AppLayout`
  keeps its mark as it was: tint, heavier text and a bar inside the row's
  left edge, because a menu lies over the content and has no edge toward it.

### changed — for developers

- **With the React components:** nothing to do. `Rail` and `SideNav` put the
  new class on the current item's cell themselves.
- **With HTML written by hand:** put `nc-rail__cell--current` on the `<li>`
  that holds the rail's current link, and `nc-sidenav__cell--current` on the
  `<li>` that holds the side navigation's current link. Without it there is
  no bar, and the current view shows only this: in the rail, on every screen,
  its blue icon; in the side navigation at its full width, its tint, its
  heavier name and its blue icon; in a shrunk side navigation, its blue icon
  alone, because a shrunk list has no tint and its names are hidden. A rail's
  cells now span the rail, with the item in the middle; a stylesheet of a
  page's own that sizes `.nc-rail__cell` should leave its width alone.
- **`.nc-rail` and `.nc-sidenav` set `isolation: isolate`** (the rail on a TV
  does not). Anything of a page's own with a `z-index` inside them no longer
  rises above the page around them.
- **A TV rail panel's rule is a `box-shadow`** (`inset -1px 0 0`), no longer
  a `border-right`: a page's override of its `border-right-color` no longer
  applies.
- **`.nc-rail__item--current::before` and `.nc-sidenav__view--current::before`
  are gone** (the phone menu of `AppLayout` keeps the second, inside
  `.nc-applayout__menu`). A page's own rules over them do nothing any more:
  look for them.

### documentation

- The rule is said once in each navigation pattern, consumer navigation and
  app navigation. The consumer navigation pattern shows the current view off
  the pointer's square in a do and don't, gives the blue's contrast on the
  rail itself (7.5:1), and no longer describes the TV rail's mark as the bar
  for "where you came from", which stays for rows inside a page. The drawings
  and their descriptions follow.
- The token contrast test checks the blue on a TV's focused row too, where
  the current view keeps its blue icon (5.1:1).

## 0.6.0 — 2026-12-01

An app's own navigation is built: its views down the side in groups, shrunk
to icons on a medium screen and a menu from the app's name on a phone, in a
frame that keeps the list in place while the content scrolls.

### added

- **Side navigation** (`SideNav`). An app's views listed down the side, in
  groups: links in a navigation landmark named “views”, each with its icon,
  its name and, where it helps, a number written in the page's language. The
  current view has a blue bar on its edge, a tinted row and heavier text. A
  number is in the warning colour only where the app says it means attention;
  a view marked for attention without a number carries a small mark instead,
  as a setup view that needs setup does. Either way a screen reader hears
  “needs attention” after the view's name, unless the view has a label of its
  own. The list is one tab stop, and the arrow keys move through it. Shrunk
  (`shrunk`), it is 48 wide and shows the icons alone: the names stay for a
  screen reader, and show beside an icon under the pointer and on keyboard
  focus, wrapped where they are long and kept inside the window; a shrunk
  list that is too low scrolls up and down only, behind a thin scrollbar. On
  a touch screen every view is a row of 48. A group without views is not
  drawn. It does not route, decide who may open a view, or count anything:
  those are the app's.
- **App layout** (`AppLayout`). The frame of an app under the top bar: the
  side navigation down the left and the app's content beside it, each
  scrolling by itself in the height the host gives the layout. It measures
  its own width: from 840 the list shows its names, from 600 it is shrunk to
  its icons, and under 600 there is no list down the side: a button across
  the top names the app and the current view, and opens the views as a menu
  in the action menu's surface, over the content. A frame that is drawn is
  kept for 24 under the width it starts at, so a scrollbar that comes and
  goes cannot flip it, and a layout without a width keeps its frame. The menu
  takes no room in the layout, is never higher than the room down to the
  window's foot, and closes when a view is chosen, with esc, with a press
  outside and when the focus moves on. Every frame has one navigation
  landmark. Before the layout has measured itself, the stylesheet draws the
  same three frames from the layout's own width with a container query, so
  the server's HTML and the first frame don't jump. A new view starts at its
  top (`contentRef` gives the scrolling element). While the content scrolls,
  it is a tab stop and a group named “content”, around the app's own main
  landmark. It draws no top bar and no main landmark, needs a height from its
  host, and it does not route.
- **Words** (`sideNav`, `appLayout`): “needs attention”, read after a view
  that is marked for attention, and “content”, the name of the content while
  it scrolls, in English and German. The side navigation's landmark takes the
  word the rail and the tab bar have, `navigation.views`. A whole set of words
  for another language, typed as `Words`, gets the two new blocks.

### fixed

- **The user menu stays inside a narrow window at a large text size.** Its
  smallest width, 12rem, was more than a phone has once the reader's text is
  set to 200%, and the menu's left side was cut off. The smallest width now
  gives way to the window's.

### documentation

- **App navigation shows what is built.** The pattern described the side
  navigation and the app layout as planned; it now shows the two components
  live, at their three widths, and has their keys, what is the app's to build,
  and their specs. New component pages: side navigation, app layout. Settings
  and setup names the mark of a setup view that needs setup.
- **The version control opens a version on Enter only.** A choice made with
  the arrow keys and then left, with tab or a click elsewhere, is given up:
  the control shows the page's own version again and no page opens. It used
  to open the choice on leaving.
- **The line across the top of every page is gone.** It put a strip that is
  not part of the design system above the system's own top bar. The version
  control sits in the top bar alone now, and in its menu on a narrow screen;
  on the pages of 0.4.0, whose bar had no place for it, it joins the bar
  beside search, react and github. What it shows is the version of the page
  you are on, and a page of an older release says so in a badge beside it. On
  the React subsite, and in the two releases that are a Storybook, it is a
  small control in a corner of the example, and the Storybook has its full
  height again. Every address of a version is on
  [versions](https://nalet.github.io/design-system/get-started/versions/), as
  before.
- **A docs page of the old Storybook leads to its guidance again.** Choosing
  a version of the guidelines on a page of 0.3.0 opens the page that content
  moved to, where there is one: its colour page opens the colour guidance.
  Since the control began to look an entry up, it had opened the React
  subsite's start page.

## 0.5.0 — 2026-11-30

The parts that were drafts with drawings are built: a screen can be put
together from the package for a computer, a phone and a TV, in the page's
language, at the reader's text size.

### added

- **Top bar, user menu and avatar** (`TopBar`, `UserMenu`, `Avatar`). The bar
  across the top of every screen: the product's name led by the chevron, the
  app's name, the one search, the bell with its unread count, and the square
  avatar that opens the user menu. The search sits just before the bell where
  the bar starts with names, and leads the bar, after the product's mark,
  over a rail (`searchPlacement`). A narrow bar folds the search into an icon
  that opens the field across the bar; the bar measures its own width. The
  `/` key moves the focus to the search. The bar gives the field and draws the
  list of results an app passes; it does not search.
- **Rail and tab bar** (`Rail`, `TabBar`). The views of a product for
  consumers as icons alone: a rail down the left edge of a wide screen, under
  the top bar, and a tab bar at the foot of a phone held upright. The current
  view is blue with a bar on its edge. On a TV the rail holds the frame and
  opens with the views' names while the focus is in it.
- **Spaces bar** (`SpacesBar`). The spaces of a portal's home page as words
  in a bar under the top bar: links in a navigation landmark named “spaces”,
  each a tab stop of its own, the current one brighter with a blue line over
  the bar's rule. The bar measures its own width, and under 600 the spaces
  share it; on a touch screen each is at least 48 × 48. With fewer than two
  spaces it renders nothing. It does not decide who may open a space, hide,
  sort or count anything, stick while the page scrolls, or draw a space's page
  or the search across the spaces: those are the app's. Its guidance is the
  spaces bar's own page and the spaces pattern, which shows it live.
- **Progress bar, slider and stepper** (`ProgressBar`, `Slider`, `Stepper`).
  How far work of a known size has come, with its value in words and the ways
  to pause, stop and try again; a value in a range, on the browser's own range
  input; a whole number between a minus and a plus, on the browser's own
  number field. All three work in a `Field`.
- **A sheet on a narrow screen** (`Modal` `sheet`). A dialog for a short task
  or a set of choices that asks for it sits on the foot of the screen where the
  window is narrower than the dialog and its margins. It appears at once, and
  a confirmation stays in the middle.
- **Toasts at the top** (`Toaster` `placement` and `offset`,
  `useToastPlacement`), for a screen whose foot holds controls.
- **Details on an empty state** (`EmptyState` `details`, `detailsLabel`),
  opened the way a banner's are.
- **A menu of one choice** (`ActionMenu` `choices`): options with a check, one
  of them picked, told to a screen reader as a group of radio items.
- **An icon button that is on or off** (`IconButton` `pressed`): a blue bar
  along the bottom edge over a faint tint, for the standard and the quiet
  kind, told to a screen reader as pressed.
- **Multi select**: an action under the options (`action`), a long list that
  scrolls and opens above where there is more room, and a large size.
- **Large sizes** for the switch (`size="lg"`: a track of 42 × 24), the multi
  select, the action menu (a trigger of 42, items of 48) and the filter bar
  (every control at 42).
- **Screens made for touch, and TV screens.** An app says what kind of screen
  it draws with `data-nc-screen="touch"` or `data-nc-screen="tv"` on an
  ancestor; nothing looks at the window's width or the pointer. On a touch
  screen every control is drawn large and answers to a touch in at least
  48 × 48, and rows that are targets are 48 high. On a TV controls are large,
  rows are 48, 64 and 40, small text steps up, and everything that takes the
  focus shows the TV focus. The rules are in `src/styles/screens.css` and in a
  few components' own stylesheets, all part of `styles.css`. A menu, a list
  and a dialog, which are drawn into the body, carry the attribute themselves.
  `screenOf(element)` tells a component of your own which screen it is on.
- **A list in place of a select's, on a TV** (`Select`): OK opens the
  system's own list over the dimmed page, the arrow keys move, OK picks, back
  closes.
- **The page's language** (`Language`, `useLanguage`, `formatCount(n, lang)`,
  `counted`, `fill`, `dateLanguage`, the sets `english` and `german`, the
  types `Words`, `WordsOverride` and `Counted`). A page says its language
  once, with the `lang` of its root element or with `Language`, and every
  component writes its counts and dates in it and takes its own words from the
  set for it. English and German are built in; `<Language words={…}>` gives
  another language, or replaces single texts. A prop that sets a word still
  wins.
- **Text follows the reader's text size.** Every size is in `rem`; borders,
  outlines, shadows and anything of 3px or less stay in px. The heights of
  buttons, text fields, selects and the multi select are smallest heights.
  Icons, the loader and a dialog's width grow too, and a width a component
  measures is taken at the usual text size. `rem(12)` returns `0.75rem`.

### changed — visible

- **Counts and dates follow the page's language.** On an English page nothing
  changes. On a page with another `lang`, counts, the date cell's date and how
  long ago are written in that language, where they were English before. The
  date cell's `locale` still overrides.
- **Numbers given to a tile** (`badge`, `value`, `delta.value`) are written as
  counts: 2500 reads “2,500”. Text is left as it is.
- **The data table sorts in its language**, where it used the browser's.
- **A dialog's footer wraps** its actions where they don't fit on one line.
- **The filter bar's search** keeps a width people can type in when the bar is
  narrow, and a press on its magnifying glass puts the focus in the field.
- **The switch's track** keeps its size beside a label that wraps.

### changed — for developers

- **The tokens hold sizes in `rem`**: `typography.h2.fontSize` is `1.375rem`
  where it was `22px`, `space['s-4']` is `1rem`, and the Tailwind preset
  follows. At the usual text size every one is the same number of pixels as
  before. A page that sets the root's `font-size` to a size in pixels, or to
  62.5%, scales every component with it.
- **`height` is `min-height`** on buttons, text fields, selects and the multi
  select.
- **The old names are gone**, as 0.4.0 announced. Write `Status`, `Banner`
  and `EmptyState` where code says `ObjectStatus`, `MessageStrip` and
  `IllustratedMessage`; their types and helpers follow the same way
  (`StatusProps`, `State`, `STATES`, `BannerProps`, `EmptyStateProps`,
  `EmptyStateSize`). Nothing else about the three components changed with the
  names, so the rename is all an app has to do.

### documentation

- **Accepted.** The spaces pattern was a proposal under review, and so were
  the pages and sections that describe the parts new in this release: top bar
  and user menu, avatar, rail, tab bar, spaces bar, progress bar, slider and
  stepper, and the sections on touch and TV sizes, the page's language and
  text size. They are the guidelines now. A home page in spaces is described
  beside the home page of one page, which stays for a portal whose people all
  do the same kind of work.
- The pages that described these parts as planned now describe what is built,
  with live examples: top bar, consumer navigation, loading and progress,
  forms and settings, TV focus, layout (touch and TV sizes), interaction,
  typography (text size), content & voice (the page's language), and the
  pages of the components that changed. New component pages: top bar and user
  menu, avatar, rail, tab bar, progress bar, slider, stepper.
- React: “the page's language” and “touch screens and tvs” in the setup, and a
  page for `Language`.
- **Every release keeps its guidance.** The documentation of a release stays
  readable as it was on the day it came out, at an address of its own:
  `/design-system/v/0.4.0/`, and `/design-system/v/0.3.0/` and
  `/design-system/v/0.2.0/` for the Storybook that was the whole site then.
  The site's main address now shows the newest release and moves on with each
  one, so what it describes can be installed. The unreleased work on `main` is
  at `/design-system/next/` and says so; a page that is new since the newest
  release is there until it is released. The version control at the top of
  every page opens the page you are reading in another version, or that
  version's start page when it has no such page, and a line across the top
  says which version a page belongs to.
  [Versions](https://nalet.github.io/design-system/get-started/versions/)
  lists every version as plain links.

## 0.4.0 — 2026-11-06

### documentation

- **Accepted.** The principles, meaningful text, top bar, app navigation, home &
  tiles, settings and setup, loading and progress, selection and bulk actions
  and TV focus were proposals under review; they are the guidelines now.
- **Two sites.** The guidelines are a site of their own at `/design-system/`,
  built with Astro and with the design system itself: get started,
  foundations (principles, accessibility, content & voice, interaction,
  layout), styles (colour, typography, iconography, shape, motion, brand),
  a guidance page per component and patterns. The Storybook moved to
  `/design-system/react/` and keeps the implementation: playgrounds, examples,
  implementation notes, props. Each component's two pages link to each other,
  and examples are written once, as stories, and appear on both.
- **Old links keep working.** An old Storybook URL sends itself on to its new
  page, or to the same entry on the React subsite, and a page that was renamed
  keeps its old address, which leads on to the new one.
- **Search** over the guidelines, with Pagefind.
- **The design system stays general.** One product's screens, states and
  words belong to that product's spec, not here: the short-lived pages on
  downloads and offline, casting and subtitles moved to the chino apps' spec in
  the zaentrum docs, together with the media words (the kinds of subtitles).
- **Empty states: when it couldn't load, say why.** Each kind of failure (no
  answer, a server problem, a busy server, a request the server didn't
  accept, removed, no access, signed out) has its own words and its own way
  out, decided by the HTTP status; the status goes under details.
- **Meaningful text** (draft), a new foundations page: where the words on a
  screen come from, what they leave out, why they hold on every installation
  (values from the settings are read from the settings, never typed into a
  sentence), the checks every text goes through before it ships, and the steps
  for AI agents. `/llms.txt` carries the checks in short form.
- **Drafts under review:** the principles, and the patterns top bar, app
  navigation, home & tiles, settings and setup, loading and progress, and
  selection and bulk actions. The start page is called home, and its tiles are
  found with the one search, in the top bar; `Portal`'s own search box is for
  a launcher outside a shell.
- **A failure says why.** The couldn't-load cases give the reason only (“Can't
  reach the server.”, “The server ran into a problem.”, “The server is busy.”),
  because “try again” is the button; meaningful text leaves out an instruction
  the button beside it already gives.
- **Patterns, not one product.** Home & tiles, top bar and settings & setup
  describe the pattern only: one product's groups, plans and today's state
  live in that product's own docs, with its mockups.

### added

- **`--surface-focus`** (`#2A3142`), the focused item's surface in a TV app.
  The contrast test checks `fg`, `fg-2` and `fg-muted` on it at 4.5:1 and the
  focus ring at 3:1. **TV focus** (draft pattern): one focus style for every
  focusable item on a TV, a 3 dp ring, the focused surface, a little growth and
  brighter text, with the sizes, timing and tested contrasts.
- **`KeepCase`**, and the class `nc-keep-case` it sets: a name inside
  lowercased monospace chrome, such as a language in a button or a series
  title in a dialog title, keeps its own capitals:
  `find <KeepCase>German</KeepCase> for 4 selected`. It works in every label
  that takes elements. Two tests guard it: no rule that transforms text
  reaches the name's own element, and the text of a label is laid out as text,
  never as a flex or grid box.

### changed — names

Three components, and a few words of the guidelines, are called by plain
names. The old component names still work in this release: each is the new
export under its old name, marked `@deprecated`, so an editor strikes it
through. They go in 0.5.0. Class names stay as they are.

- `ObjectStatus` is `Status`, and `ObjectStatusProps` is `StatusProps`. Its
  helpers follow: `ObjectState` is `State`, and `OBJECT_STATES` is `STATES`.
- `MessageStrip` is `Banner`, and `MessageStripProps` is `BannerProps`.
- `IllustratedMessage` is `EmptyState`, `IllustratedMessageProps` is
  `EmptyStateProps`, and `IllustratedMessageSize` is `EmptyStateSize`.
- In the guidelines, the shell bar is the **top bar**, floorplans are **page
  layouts**, and the planned object page is the **detail page**.
- The pages `components/object-status/`, `components/message-strip/`,
  `components/illustrated-message/` and `patterns/shell-bar/` are now
  `components/status/`, `components/banner/`, `components/empty-state/` and
  `patterns/top-bar/`. The old addresses lead on to the new pages, and a link
  to one of the three components on the React subsite, under its old name,
  lands on the same page or story under the new one.

### changed — visible

- **Two voices, one per typeface.** Monospace is the system's voice, and it is
  lowercase: titles and headings, buttons, tabs and navigation, status chips and
  badges, table and column headers, menu items, toolbar and filter labels,
  numbers and codes. Names and codes inside it keep their own case. The body
  face is the reader's language and follows that language's rules, in sentence
  case: descriptions and subtitles, messages, empty-state descriptions, field
  labels, hints and errors, checkbox and switch labels. The brand lives in the
  monospace layer, where text is short and set apart; readability and correct
  spelling in every language live in the layer people read.
- `Field`'s label is no longer lowercased by CSS: it shows what you write, in
  sentence case. `text-transform: lowercase` is now set on monospace chrome
  only, and nothing in the body face is transformed.
- `toast()`'s message is set in Inter, the body face, instead of JetBrains Mono,
  and is written in sentence case: `Settings saved`.
- `Portal`'s built-in no-match message is set in Inter and reads
  `No apps match “…”.`
- `MultiSelect`'s options are set in JetBrains Mono, like the value its trigger
  shows and the options of a `Select`: they are filter values.
- The docs follow the same rule. The guidelines, the React subsite and its props
  tables are written in sentence case, with headings, labels, statuses and other
  monospace samples lowercase; the content & voice page states the rule, with
  examples in English and German. On the guidelines site, "on this page" and the
  search's buttons are set in mono, as navigation and buttons are.
- `Spinner` is a still square frame with three quarters of it lit and the gap
  running round it, one lap in four seconds, instead of a turning ring: the
  frames of the system are square, and only the moving snake says "working".
  Under reduced motion it stands still and its label carries the state.

### fixed

- A loading `Button` or `IconButton` shows its spinner in the label's colour;
  on a primary button the spinner's blue vanished into the fill.
- The label of a `Button` or a `Badge`, and the heading of a `Toolbar`, are
  laid out as text: a name or any other element inside keeps the spaces around
  it. Before, each was a flex box, and
  `find <KeepCase>German</KeepCase> for 4 selected` read
  “findGermanfor 4 selected”. A `Badge` now wraps its text in
  `nc-badge__label`.
- A date cell writes an English month in three letters in every browser:
  “15 sep 2026”. Chrome wrote “15 sept 2026”, next to “19 mar 2026”, where
  Safari wrote “15 sep 2026”. Other languages are written as the browser
  writes them.

### fixed — on phones

- Text hidden for screen readers inside a box that scrolls sideways (a wide
  table, a code block, a dialog body, filter tabs) no longer widens the page:
  every scroll box is positioned, so the hidden text stays inside it. Before,
  a page with such a table scrolled sideways in Safari and zoomed out in
  Chrome. A test now fails on any scroll box that is not positioned.
- A date cell no longer breaks hydration when the server and the browser
  format the same date differently ("Sept" in one engine, "Sep" in another,
  or a later "today"): React keeps the server's text.

## 0.3.0 — 2026-10-17

The foundation for enterprise worklists, and a documentation site that reads
like guidelines.

### added

- **Semantic state tokens.** `--state-{neutral,information,success,warning,error}`,
  each with a `-bg` tint and a `-border`. Status and messages use only these.
- **Control and selection tokens.** `--border-control` (the 3:1 boundary of an
  input, select, textarea, checkbox and the switch track), `--focus-ring` (the
  focus outline, `--cloud-cyan`), `--surface-selected` (a selected row).
- **A contrast policy with a test.** `tokens/contrast.mjs` names every pair that
  must meet WCAG 2.2 AA (text 4.5:1 on every background and state tint, non-text
  UI 3:1). `tokens/contrast.test.ts` fails on any pair below it; the token build
  warns; the colour page renders the same table.
- **Components:** `ObjectStatus` (+ `defineStates`, `STATE_SEVERITY`),
  `MessageStrip`, `toast()` and `Toaster`, `IllustratedMessage`, `ActionMenu`,
  `Toolbar`, `SelectionToolbar`, `FilterTabs`, `MultiSelect`, `FilterBar`,
  `DataTable` (sorting, selection, grouping, growing, pop-in, row-focus
  keyboard model) and its cells `StatusCell`, `DateCell`, `IdentifierCell`;
  helpers `formatCount`, `relativeDay`, `filterTabId`, `OBJECT_STATES`.
- **Pattern:** `Worklist`, the page layout for lists of things that need doing.
- **Tests.** Vitest, Testing Library and axe-core; `npm test` runs unit,
  accessibility and token-contrast tests, and CI runs it.
- **Documentation.** The Storybook is now the guidelines site: introduction,
  foundations (colour with the contrast table, typography, space and grid,
  iconography, voice and content, motion, accessibility, brand), a page with
  the same anatomy for every component, grouped by role, and patterns
  (worklist, status vocabulary, message handling, empty states, selection and
  bulk actions, forms and settings, portal).

### changed — visible

- `--fg-dim` is `#7B8597` (was `#6E7787`, 4.0–4.2:1 on the canvas). It now meets
  4.5:1 on every background, `--surface-selected` included.
- Input, select, textarea, checkbox and switch boundaries use `--border-control`
  (brighter than `--border-2`), so the control is visible against the page.
- Invalid inputs, selects and textareas, and a field's error text, use
  `--state-error` (red) instead of amber: an error reads as an error.
- Every focus outline uses `--focus-ring` (same colour as before).
- The tokens declare `color-scheme: dark`, so native controls, scrollbars and form
  widgets render dark on the canvas.
- `Portal` takes a `searchLabel` (default "search apps") that names its search
  landmark and field; several launchers on one page each need their own.

### fixed

- `Modal` no longer pulls focus back to its first element when its parent
  re-renders with a new `onClose`; widgets inside it (an open action menu) get
  `esc` first; `tab` from the dialog itself stays inside.
- `Tabs` move focus with the selection (arrow keys, and now `home` / `end`).
- `Field` sets `aria-invalid` only for an `error`, so a control's own `invalid`
  is kept.
- `Select` keeps the error colour while focused.
- `Portal` search hides non-matching tiles (not only whole groups), and a hidden
  tile never keeps the tab stop.
- `Table` and a `Code` block whose content scrolls sideways become a focusable,
  named region while they overflow, so the keyboard can scroll them.
- `Switch`'s thumb no longer slides under reduced motion.

### planned

- Light and high-contrast themes. The system is dark only today.
- Font files in the package. Load Inter and JetBrains Mono yourself (see the
  README).

## 0.2.0 — 2026-10-02

- Toolchain on the newest majors: React 19.3, Vite 8.3, TypeScript 7.0,
  Storybook 10.6, lucide-react 1.50; CI and Pages on Node 24.
- `./styles.css` export (the component styles).
- Release workflow: a version tag attaches the packed tarball to a GitHub
  release; npm publishing only when an `NPM_TOKEN` secret exists.

## 0.1.0 — 2026-06-14

- First release: tokens (DTCG `tokens/tokens.json` → CSS, typed tokens, Tailwind
  preset), 22 React components, the brand glyphs, Storybook.
- Later in 0.1.x: the portal's home page of tiles (`Portal`, `Tile`,
  `TileGroup`, `useRovingGrid`) and per-component docs pages.
