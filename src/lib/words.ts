/**
 * words — every word a component brings itself, one set per language.
 *
 * A page gives its language once (`<Language>` or the `lang` of its root
 * element), and each component takes its own words from the set for that
 * language. English and German are built in; a page with another language, or
 * with words of its own, passes them to `<Language words={…}>`.
 *
 * How the sets are written:
 * - One block per component, named after it. A component reads only its own
 *   block.
 * - A text is whole: it is never put together from parts. Where a value goes
 *   into it, the text names the place in braces: "select {name}".
 * - A text that counts is a `Counted`: one form for each number the language
 *   tells apart, chosen by `Intl.PluralRules`, with `{n}` where the count goes.
 * - Monospace chrome is written in lowercase, as it is read. A sentence in the
 *   body face follows the language's own rules for capitals.
 */

/** A text that counts: a form for each plural category the language has. `other` is always there. */
export type Counted = Partial<Record<'zero' | 'one' | 'two' | 'few' | 'many', string>> & { other: string };

export interface Words {
  // ---- existing components -------------------------------------------------
  actionMenu: Record<string, never>;
  banner: {
    /** The button that shows a banner's details. */
    details: string;
    /** The button that closes a banner. */
    dismiss: string;
    /** What a screen reader hears before the message, the state's name: "{state}:". */
    stateBefore: string;
    /** The states' names, as that place takes them. A neutral banner has none. */
    information: string;
    success: string;
    warning: string;
    error: string;
  };
  dataTable: {
    /** The header checkbox. */
    selectAllVisible: string;
    /** A row's checkbox, for a screen reader: "select {name}". */
    selectRow: string;
    /** The same for a table that gives its rows no names. */
    selectUnnamedRow: string;
    /** What a screen reader hears when space is pressed on a row that cannot be selected: "{name}, cannot be selected". */
    notSelectableRow: string;
    /** The same for a table that gives its rows no names. */
    notSelectableUnnamedRow: string;
    /** The header of the column with the toggles of the rows' details, for a screen reader. */
    details: string;
    /** The toggle of a row's details, and the details themselves: "details: {name}". */
    rowDetails: string;
    /** The same for a table that gives its rows no names. */
    unnamedRowDetails: string;
    /** How many rows a group holds, for a screen reader, after the group's name: "{n} rows". */
    groupRows: Counted;
    /** Under a table that grows: "{shown} of {total}". */
    shownOfTotal: string;
    /** The button that shows the next rows: "show {n} more". */
    showMore: Counted;
  };
  dateCell: {
    /** What a screen reader says for an empty date. */
    noDate: string;
  };
  emptyState: {
    /** The button that shows an empty state's details. */
    details: string;
  };
  facts: {
    /** What a screen reader says for a fact without a value. */
    noValue: string;
  };
  filterBar: {
    /** The button the facets fold behind, and the group's name. */
    filters: string;
    /** How many facets are set, for a screen reader, after that button's name: "{n} set". */
    filtersSet: Counted;
    /** The search field's name, where the page gives it none. */
    search: string;
    /** The button that empties the search and resets every facet. */
    clearAll: string;
  };
  iconButton: Record<string, never>;
  modal: {
    /** The close button's name. */
    close: string;
  };
  multiSelect: {
    /** What a multi select shows with nothing chosen. */
    any: string;
    /** What it shows with several chosen: "{n} chosen". */
    chosen: Counted;
    /** The button that clears a multi select's choices: "clear {name}". */
    clear: string;
  };
  portal: {
    /** The search field's name. */
    search: string;
    /** The search field's placeholder. */
    searchPlaceholder: string;
    /** What a screen reader hears while people search: "{n} apps match". */
    matches: Counted;
    /** The sentence shown when the search matches nothing: "No apps match “{query}”." */
    noMatch: string;
  };
  select: {
    /** The name of the list a select opens on a tv, when the select has no name of its own. */
    options: string;
  };
  spinner: {
    /** The loader's name for a screen reader. */
    loading: string;
  };
  switch: Record<string, never>;
  table: {
    /** A table without rows. */
    empty: string;
    /** The name of a table that scrolls sideways and has no name of its own. */
    region: string;
  };
  tabs: Record<string, never>;
  tile: {
    /** A tile's status dot, for a screen reader: "status: {status}". */
    status: string;
    /** The four statuses, as that place takes them. */
    online: string;
    offline: string;
    degraded: string;
    unknown: string;
  };
  toast: {
    /** The name of the region the toasts appear in. */
    region: string;
    /** A warning toast, as a screen reader reads it: "warning: {message}". */
    warning: string;
    /** An error toast, as a screen reader reads it: "error: {message}". */
    error: string;
  };
  toolbar: {
    /** The button that holds the actions that don't fit. */
    more: string;
    /** The button that clears the selection. */
    clear: string;
    /** The selection toolbar's heading: "{n} selected". */
    selected: Counted;
    /** What a screen reader hears when the selection goes back to nothing. */
    selectionCleared: string;
  };
  // the other existing parts that bring a word, in a group of their own.
  chevron: {
    /** The brand glyph's name, where it isn't decoration. */
    name: string;
  };
  code: {
    /** The name of a code block that scrolls sideways. */
    region: string;
  };
  status: {
    /** What a screen reader hears before the text, the state's name: "{state}:". */
    stateBefore: string;
    /** The two states that are named, as that place takes them. */
    warning: string;
    error: string;
  };
  worklist: {
    /** The name of the tabs that filter the list. */
    tabs: string;
  };

  // ---- new components: each fills its own block ------------------------------
  appLayout: {
    /** The name of the app's content while it scrolls and the keyboard can reach it. */
    content: string;
  };
  navigation: {
    /** The name of the landmark that holds a product's or an app's views: the rail, the tab bar, the side navigation. */
    views: string;
    /** The link a frame starts with, seen while it has the focus: it moves the focus past the navigation. */
    skipToContent: string;
  };
  progressBar: {
    /** The share that is done: "{n}%". */
    percent: string;
    /** The state under a bar that is paused, before the percentage: "paused". */
    paused: string;
    /** A bar that failed, for a screen reader, and under it where the app gives no message: "stopped at {percent}". */
    failed: string;
    /** The button that stops the work. */
    cancel: string;
    /** The button that pauses the work. */
    pause: string;
    /** The button that takes paused work up again. */
    resume: string;
    /** The button that starts failed work again. */
    tryAgain: string;
  };
  sheet: Record<string, never>;
  sideNav: {
    /** What a screen reader hears after the name of a view that is marked for attention, where the app gives it no name of its own. */
    attention: string;
  };
  slider: Record<string, never>;
  spacesBar: {
    /** The name of the landmark that holds a home page's spaces. */
    spaces: string;
  };
  stepper: {
    /** The minus button's name, where the app gives none. */
    minus: string;
    /** The plus button's name, where the app gives none. */
    plus: string;
  };
  topBar: {
    /** The product's name as a link, named after where it goes: "{product}, home". */
    home: string;
    /** The search field's name where the app gives none, and the name of the icon it folds into. */
    search: string;
    /** The search field's placeholder, from its name: "{label}…". */
    searchPlaceholder: string;
    /** The button that closes the search a narrow bar opened. */
    closeSearch: string;
    /** The name of the list of results under the search. */
    resultList: string;
    /** What a screen reader hears while someone types: "{n} results". */
    results: Counted;
    /** The list's one line when nothing was found. */
    noResults: string;
    /** The bell's name with nothing unread. */
    notifications: string;
    /** The bell's name with its count: "notifications, {n} unread". */
    unread: Counted;
  };
  userMenu: {
    /** The avatar button's name, what it shows and what it opens: "{who}, user menu". */
    label: string;
    /** The last item. */
    signOut: string;
  };
}

export const english: Words = {
  actionMenu: {},
  banner: {
    details: 'details',
    dismiss: 'dismiss',
    stateBefore: '{state}:',
    information: 'information',
    success: 'success',
    warning: 'warning',
    error: 'error',
  },
  dataTable: {
    selectAllVisible: 'select every visible row',
    selectRow: 'select {name}',
    selectUnnamedRow: 'select row',
    notSelectableRow: '{name}, cannot be selected',
    notSelectableUnnamedRow: 'cannot be selected',
    details: 'details',
    rowDetails: 'details: {name}',
    unnamedRowDetails: 'details',
    groupRows: { one: '{n} row', other: '{n} rows' },
    shownOfTotal: '{shown} of {total}',
    showMore: { one: 'show {n} more', other: 'show {n} more' },
  },
  dateCell: {
    noDate: 'no date',
  },
  emptyState: {
    details: 'details',
  },
  facts: {
    noValue: 'no value',
  },
  filterBar: {
    filters: 'filters',
    filtersSet: { one: '{n} set', other: '{n} set' },
    search: 'search',
    clearAll: 'clear all',
  },
  iconButton: {},
  modal: {
    close: 'close',
  },
  multiSelect: {
    any: 'any',
    chosen: { one: '{n} chosen', other: '{n} chosen' },
    clear: 'clear {name}',
  },
  portal: {
    search: 'search apps',
    searchPlaceholder: 'search apps…',
    matches: { one: '{n} app match', other: '{n} apps match' },
    noMatch: 'No apps match “{query}”.',
  },
  select: {
    options: 'options',
  },
  spinner: {
    loading: 'loading',
  },
  switch: {},
  table: {
    empty: 'no rows',
    region: 'table',
  },
  tabs: {},
  tile: {
    status: 'status: {status}',
    online: 'online',
    offline: 'offline',
    degraded: 'degraded',
    unknown: 'unknown',
  },
  toast: {
    region: 'notifications',
    warning: 'warning: {message}',
    error: 'error: {message}',
  },
  toolbar: {
    more: 'more actions',
    clear: 'clear',
    selected: { one: '{n} selected', other: '{n} selected' },
    selectionCleared: 'selection cleared',
  },
  chevron: {
    name: 'chevron',
  },
  code: {
    region: 'code',
  },
  status: {
    stateBefore: '{state}:',
    warning: 'warning',
    error: 'error',
  },
  worklist: {
    tabs: 'filter the list',
  },

  appLayout: {
    content: 'content',
  },
  navigation: {
    views: 'views',
    skipToContent: 'skip to content',
  },
  progressBar: {
    percent: '{n}%',
    paused: 'paused',
    failed: 'stopped at {percent}',
    cancel: 'cancel',
    pause: 'pause',
    resume: 'resume',
    tryAgain: 'try again',
  },
  sheet: {},
  sideNav: {
    attention: 'needs attention',
  },
  slider: {},
  spacesBar: {
    spaces: 'spaces',
  },
  stepper: {
    minus: 'less',
    plus: 'more',
  },
  topBar: {
    home: '{product}, home',
    search: 'search',
    searchPlaceholder: '{label}…',
    closeSearch: 'close search',
    resultList: 'results',
    results: { one: '{n} result', other: '{n} results' },
    noResults: 'no results',
    notifications: 'notifications',
    unread: { one: 'notifications, {n} unread', other: 'notifications, {n} unread' },
  },
  userMenu: {
    label: '{who}, user menu',
    signOut: 'sign out',
  },
};

export const german: Words = {
  actionMenu: {},
  banner: {
    details: 'details',
    dismiss: 'ausblenden',
    stateBefore: '{state}:',
    information: 'hinweis',
    success: 'erfolg',
    warning: 'warnung',
    error: 'fehler',
  },
  dataTable: {
    selectAllVisible: 'alle sichtbaren zeilen auswählen',
    selectRow: '{name} auswählen',
    selectUnnamedRow: 'zeile auswählen',
    notSelectableRow: '{name}, nicht auswählbar',
    notSelectableUnnamedRow: 'nicht auswählbar',
    details: 'details',
    rowDetails: 'details: {name}',
    unnamedRowDetails: 'details',
    groupRows: { one: '{n} Zeile', other: '{n} Zeilen' },
    shownOfTotal: '{shown} von {total}',
    showMore: { one: '{n} weitere anzeigen', other: '{n} weitere anzeigen' },
  },
  dateCell: {
    noDate: 'kein datum',
  },
  emptyState: {
    details: 'details',
  },
  facts: {
    noValue: 'kein wert',
  },
  filterBar: {
    filters: 'filter',
    filtersSet: { one: '{n} gesetzt', other: '{n} gesetzt' },
    search: 'suche',
    clearAll: 'alle zurücksetzen',
  },
  iconButton: {},
  modal: {
    close: 'schließen',
  },
  multiSelect: {
    any: 'alle',
    chosen: { one: '{n} ausgewählt', other: '{n} ausgewählt' },
    clear: '{name} zurücksetzen',
  },
  portal: {
    search: 'apps suchen',
    searchPlaceholder: 'apps suchen…',
    matches: { one: '{n} app gefunden', other: '{n} apps gefunden' },
    noMatch: 'Keine App passt zu „{query}“.',
  },
  select: {
    options: 'optionen',
  },
  spinner: {
    loading: 'lädt',
  },
  switch: {},
  table: {
    empty: 'keine zeilen',
    region: 'tabelle',
  },
  tabs: {},
  tile: {
    status: 'status: {status}',
    online: 'online',
    offline: 'offline',
    degraded: 'beeinträchtigt',
    unknown: 'unbekannt',
  },
  toast: {
    region: 'benachrichtigungen',
    warning: 'warnung: {message}',
    error: 'fehler: {message}',
  },
  toolbar: {
    more: 'weitere aktionen',
    clear: 'aufheben',
    selected: { one: '{n} ausgewählt', other: '{n} ausgewählt' },
    selectionCleared: 'auswahl aufgehoben',
  },
  chevron: {
    name: 'chevron',
  },
  code: {
    region: 'code',
  },
  status: {
    stateBefore: '{state}:',
    warning: 'warnung',
    error: 'fehler',
  },
  worklist: {
    tabs: 'liste filtern',
  },

  appLayout: {
    content: 'inhalt',
  },
  navigation: {
    views: 'ansichten',
    skipToContent: 'zum inhalt springen',
  },
  progressBar: {
    // a no-break space stands between the number and the sign
    percent: '{n}\u00a0%',
    paused: 'pausiert',
    failed: 'bei {percent} angehalten',
    cancel: 'abbrechen',
    pause: 'pausieren',
    resume: 'fortsetzen',
    tryAgain: 'erneut versuchen',
  },
  sheet: {},
  sideNav: {
    attention: 'erfordert aufmerksamkeit',
  },
  slider: {},
  spacesBar: {
    spaces: 'bereiche',
  },
  stepper: {
    minus: 'weniger',
    plus: 'mehr',
  },
  topBar: {
    home: '{product}, startseite',
    search: 'suchen',
    searchPlaceholder: '{label}…',
    closeSearch: 'suche schließen',
    resultList: 'ergebnisse',
    results: { one: '{n} ergebnis', other: '{n} ergebnisse' },
    noResults: 'keine ergebnisse',
    notifications: 'benachrichtigungen',
    unread: { one: 'benachrichtigungen, {n} ungelesen', other: 'benachrichtigungen, {n} ungelesen' },
  },
  userMenu: {
    label: '{who}, benutzermenü',
    signOut: 'abmelden',
  },
};

/** The sets the package brings, by language. */
export const builtInWords: Readonly<Record<string, Words>> = { en: english, de: german };
