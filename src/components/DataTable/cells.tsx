import * as React from 'react';
import { cx } from '../../lib/cx';
import { dateLanguage, formatCount, pageLanguage, useLanguage } from '../../lib/language';
import { Status, type StatusProps } from '../Status/Status';
import '../../lib/a11y.css';
import './cells.css';

export interface StatusCellProps extends StatusProps {
  /**
   * One line under the status.
   * @deprecated A status is one value. What happens next is a date in a column
   * of its own, and the reason stands in the row's details (`rowDetails`).
   * Still drawn in this version; it goes with the next minor version.
   */
  detail?: React.ReactNode;
}

/**
 * StatusCell — a table cell's status: one Status, one value from the list
 * the domain wrote. It holds no count and no reason: a count stands in a
 * column of its own, the reason in the row's details.
 */
export function StatusCell({ detail, className, ...status }: StatusCellProps) {
  return (
    <span className={cx('nc-cell-status', className)}>
      <Status {...status} />
      {detail != null && detail !== '' ? (
        <span className="nc-cell-status__detail" title={typeof detail === 'string' ? detail : undefined}>
          {detail}
        </span>
      ) : null}
    </span>
  );
}

const DAY = 86_400_000;

/** Whole calendar days from `then` to `now`, in the viewer's time zone. */
function dayDiff(then: Date, now: Date): number {
  const a = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / DAY);
}

const ENGLISH = /^en(-|$)/i;

// English says how long ago in the system's own short forms, the same in every
// engine and in every region: 5d ago, 3w ago, 4mo ago, 2y ago, in 3d.
function englishRelative(d: number, count: number, unit: Intl.RelativeTimeFormatUnit): { short: string; long: string } {
  if (d === 0) return { short: 'today', long: 'today' };
  if (d === 1) return { short: 'yesterday', long: 'yesterday' };
  if (d === -1) return { short: 'tomorrow', long: 'tomorrow' };
  const letter = unit === 'day' ? 'd' : unit === 'week' ? 'w' : unit === 'month' ? 'mo' : 'y';
  const long = `${count} ${unit}${count === 1 ? '' : 's'}`;
  return d > 0 ? { short: `${count}${letter} ago`, long: `${long} ago` } : { short: `in ${count}${letter}`, long: `in ${long}` };
}

// one formatter per language and style, made once, as for the dates below.
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
function relativeFormat(lang: string, style: 'narrow' | 'long'): Intl.RelativeTimeFormat {
  const key = `${lang}|${style}`;
  let f = relativeFormats.get(key);
  if (!f) {
    f = new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style });
    relativeFormats.set(key, f);
  }
  return f;
}

/**
 * relativeDay — a compact and a spoken form of how far a date is from today.
 * In English: today, yesterday, 5d ago, 3w ago, 4mo ago, 2y ago, tomorrow,
 * in 3d, spoken as "5 days ago". In any other language the forms are the
 * language's own, from the browser: "vor 5 Tagen", "gestern". Without a
 * language it is the page's.
 */
export function relativeDay(
  then: Date,
  now: Date = new Date(),
  lang: string = pageLanguage(),
): { short: string; long: string } {
  const d = dayDiff(then, now);
  const n = Math.abs(d);
  const [count, unit]: [number, Intl.RelativeTimeFormatUnit] =
    n < 14 ? [n, 'day'] : n < 60 ? [Math.round(n / 7), 'week'] : n < 730 ? [Math.round(n / 30.44), 'month'] : [Math.round(n / 365.25), 'year'];
  if (ENGLISH.test(lang)) return englishRelative(d, count, unit);
  try {
    // a date in the past is a negative distance.
    const distance = d > 0 ? -count : count;
    return {
      short: relativeFormat(lang, 'narrow').format(distance, unit),
      long: relativeFormat(lang, 'long').format(distance, unit),
    };
  } catch {
    // a language tag the browser can't read: English, as for a count.
    return englishRelative(d, count, unit);
  }
}

export interface DateCellProps {
  /**
   * A Date, an ISO string or epoch ms. Empty shows the empty text.
   * A string of exactly the form `YYYY-MM-DD` is a calendar day: it reads as
   * that day in every time zone, its tooltip has no time of day and its
   * `dateTime` is the string itself. Anything else is a moment and is drawn in
   * the viewer's time zone; for a day held as midnight UTC, pass its first ten characters.
   */
  value: Date | string | number | null | undefined;
  /** Also show how long ago (or until). Default true. */
  relative?: boolean;
  /** The moment taken as "now", for stable stories and tests. Default the current time. */
  now?: Date;
  /**
   * The language the date and how long ago are written in, as a language tag.
   * Default: the language the cell is in, the page's or the nearest
   * `Language`'s. English without a region writes the day first: 12 oct 2026.
   */
  locale?: string;
  format?: Intl.DateTimeFormatOptions;
  /** What an empty value shows. Default an em dash, read as "no date" in the page's language. */
  emptyText?: string;
  className?: string;
}

const DEFAULT_FORMAT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
const FULL_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'full', timeStyle: 'short' };

const FULL_DAY_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'full', timeZone: 'UTC' };

// a string of exactly YYYY-MM-DD is a calendar day, not a moment. `local` is
// that day at the viewer's midnight (for how long ago), `utc` its UTC midnight
// (to write it out in UTC). A day that does not exist (2026-02-30) is not valid.
function calendarDay(value: string): { valid: boolean; local?: Date; utc?: Date } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const utc = new Date(0);
  utc.setUTCFullYear(y, mo, d);
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== mo || utc.getUTCDate() !== d) return { valid: false };
  const local = new Date(2000, 0, 1);
  local.setFullYear(y, mo, d);
  return { valid: true, local, utc };
}

// the format of a day: what it says of the day, none of the time of day, in UTC.
function dayFormat(format: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
  const {
    hour, minute, second, fractionalSecondDigits, dayPeriod, hour12, hourCycle, timeStyle, timeZoneName, timeZone, ...rest
  } = format;
  void [hour, minute, second, fractionalSecondDigits, dayPeriod, hour12, hourCycle, timeStyle, timeZoneName, timeZone];
  return { ...rest, timeZone: 'UTC' };
}

// building an Intl.DateTimeFormat is expensive; a table renders thousands of
// dates. one formatter per locale and options, made once.
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = formatters.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(locale, options);
    } catch {
      // a language tag the browser can't read: English, as for a count.
      f = new Intl.DateTimeFormat(dateLanguage('en'), options);
    }
    formatters.set(key, f);
  }
  return f;
}

// English short month names differ between engines and their versions ("Sept"
// in one, "Sep" in another); the first three letters read the same everywhere.
function absolute(date: Date, locale: string, format: Intl.DateTimeFormatOptions): string {
  const f = formatter(locale, format);
  if (format.month !== 'short' || !ENGLISH.test(locale)) return f.format(date);
  return f
    .formatToParts(date)
    .map((part) => (part.type === 'month' ? part.value.slice(0, 3) : part.value))
    .join('');
}

/**
 * DateCell — a date said both ways: absolute ("12 oct 2026", a <time> with the
 * full timestamp on hover) and relative ("5d ago", read as "5 days ago"), in
 * the language the cell is in: "12. okt. 2026", "vor 5 tagen" on a German page.
 */
export function DateCell({
  value,
  relative = true,
  now,
  locale,
  format = DEFAULT_FORMAT,
  emptyText = '—',
  className,
}: DateCellProps) {
  const { lang, words } = useLanguage();
  const day = typeof value === 'string' ? calendarDay(value) : null;
  const date = day
    ? day.valid
      ? day.local
      : null
    : value == null || value === ''
      ? null
      : value instanceof Date
        ? value
        : new Date(value);
  if (!date || Number.isNaN(date.getTime())) {
    return (
      <span className={cx('nc-cell-date', 'nc-cell-date--empty', className)}>
        <span aria-hidden="true">{emptyText}</span>
        <span className="nc-sr-only">{words.dateCell.noDate}</span>
      </span>
    );
  }
  // the cell's language: the one it is given, else the one it is in.
  const dateTag = locale ?? dateLanguage(lang);
  // a day is written in UTC from its own UTC midnight, so no zone moves it.
  const abs = day ? absolute(day.utc!, dateTag, dayFormat(format)) : absolute(date, dateTag, format);
  const full = day ? formatter(dateTag, FULL_DAY_FORMAT).format(day.utc!) : formatter(dateTag, FULL_FORMAT).format(date);
  const rel = relative ? relativeDay(date, now ?? new Date(), locale ?? lang) : null;
  // A date's text may differ between the server that pre-rendered the page and
  // the browser that hydrates it: each engine carries its own locale data,
  // and "today" depends on when it is read. That is expected, so React keeps
  // the server's text instead of failing hydration.
  return (
    <span className={cx('nc-cell-date', className)}>
      <time className="nc-cell-date__abs" dateTime={day ? (value as string) : date.toISOString()} title={full} suppressHydrationWarning>
        {abs}
      </time>
      {rel ? (
        <span className="nc-cell-date__rel">
          <span aria-hidden="true" suppressHydrationWarning>{rel.short}</span>
          <span className="nc-sr-only" suppressHydrationWarning>, {rel.long}</span>
        </span>
      ) : null}
    </span>
  );
}

export interface NumberCellProps {
  /** A count or a measure. `null`, `undefined` and `NaN` mean there is nothing to show. Zero is a number: it shows 0. */
  value: number | null | undefined;
  className?: string;
}

/**
 * NumberCell — a number written the way the cell's language writes it
 * ("2,500", "2.500" on a German page), in tabular figures, at the end of the
 * cell. Zero is a count that was counted and shows 0. A cell with nothing to
 * show draws the system's dash, read as "no value": the count is not known, or
 * cannot apply. There is no unit, no sign and no colour: a unit goes in the
 * column's header. Set `align: 'right'` on the column so the header sits over
 * the figures.
 */
export function NumberCell({ value, className }: NumberCellProps) {
  const { lang, words } = useLanguage();
  if (value == null || typeof value !== 'number' || !Number.isFinite(value)) {
    return (
      <span className={cx('nc-cell-number', 'nc-cell-number--empty', className)}>
        <span aria-hidden="true">—</span>
        <span className="nc-sr-only">{words.facts.noValue}</span>
      </span>
    );
  }
  return <span className={cx('nc-cell-number', className)}>{formatCount(value, lang)}</span>;
}

export interface IdentifierCellProps {
  /** What identifies the row: "S04E07", a name. */
  title: React.ReactNode;
  /** A second line, when known: an episode title, a host. */
  text?: React.ReactNode;
  className?: string;
}

/** IdentifierCell — the row's name: a mono title and an optional quieter second line. */
export function IdentifierCell({ title, text, className }: IdentifierCellProps) {
  return (
    <span className={cx('nc-cell-id', className)}>
      <span className="nc-cell-id__title">{title}</span>
      {text != null && text !== '' ? <span className="nc-cell-id__text">{text}</span> : null}
    </span>
  );
}
