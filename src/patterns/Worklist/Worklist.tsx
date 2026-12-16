import * as React from 'react';
import { cx } from '../../lib/cx';
import { useLanguage } from '../../lib/language';
import { FilterTabs, filterTabId, type FilterTab } from '../../components/FilterTabs/FilterTabs';
import './Worklist.css';

export interface WorklistProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  /** What the list is, lowercase: "missing". */
  title: React.ReactNode;
  /** One line on what is in it and why: "Aired, monitored and not in the library". */
  subtitle?: React.ReactNode;
  /** The title's heading level. 1 when the worklist is the page; 2 inside an app shell that owns the h1. */
  headingLevel?: 1 | 2 | 3;
  /** A quiet line of facts under the subtitle (last checked, what runs on its own). */
  headerInfo?: React.ReactNode;
  /** Page-level actions, top right. Rare: list actions belong in the toolbar. */
  headerActions?: React.ReactNode;

  /** Key-figure tabs that filter the list ("needs attention 3"). */
  tabs?: FilterTab[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  /** The tablist's accessible name. Default "filter the list", in the page's language. */
  tabsLabel?: string;

  /** At most one or two banners about the list as a whole. */
  messages?: React.ReactNode;
  /** A FilterBar. */
  filterBar?: React.ReactNode;
  /** A Toolbar or SelectionToolbar, attached to the top of the table. */
  toolbar?: React.ReactNode;
  /** The toolbar sticks to the top while the list scrolls, and the table header under it. Default true. */
  stickyToolbar?: boolean;
  /** The DataTable — or the EmptyState when there is nothing to show. */
  children: React.ReactNode;
}

/**
 * Worklist — the page layout for "the things that need doing": a header, key
 * figures as filter tabs, an optional banner, a filter bar, a toolbar with the
 * one emphasized action, and the table (or its empty state). The tabs and the
 * content are a tablist and its tabpanel; the toolbar and the table header
 * stay in view while the list scrolls.
 */
export const Worklist = React.forwardRef<HTMLElement, WorklistProps>(function Worklist(
  {
    title,
    subtitle,
    headingLevel = 1,
    headerInfo,
    headerActions,
    tabs,
    activeTab,
    onTabChange,
    tabsLabel,
    messages,
    filterBar,
    toolbar,
    stickyToolbar = true,
    className,
    children,
    ...rest
  },
  ref,
) {
  const { words } = useLanguage();
  const titleId = React.useId();
  const tabPrefix = React.useId();
  const panelId = React.useId();
  const toolbarRef = React.useRef<HTMLDivElement>(null);
  const [toolbarHeight, setToolbarHeight] = React.useState(0);
  const Heading = `h${headingLevel}` as React.ElementType;
  const hasTabs = !!tabs?.length && activeTab != null;

  // the table header sticks just under the sticky toolbar: measure it.
  React.useLayoutEffect(() => {
    const el = toolbarRef.current;
    if (!el || !stickyToolbar || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setToolbarHeight(el.offsetHeight));
    ro.observe(el);
    setToolbarHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, [stickyToolbar, toolbar]);

  return (
    <section ref={ref} aria-labelledby={titleId} className={cx('nc-worklist', className)} {...rest}>
      <header className="nc-worklist__header">
        <div className="nc-worklist__titles">
          <Heading id={titleId} className="nc-worklist__title">
            {title}
          </Heading>
          {subtitle != null ? <p className="nc-worklist__subtitle">{subtitle}</p> : null}
          {headerInfo != null ? <div className="nc-worklist__info">{headerInfo}</div> : null}
        </div>
        {headerActions != null ? <div className="nc-worklist__header-actions">{headerActions}</div> : null}
      </header>

      {hasTabs ? (
        <FilterTabs
          className="nc-worklist__tabs"
          tabs={tabs!}
          value={activeTab!}
          onChange={(id) => onTabChange?.(id)}
          label={tabsLabel ?? words.worklist.tabs}
          panelId={panelId}
          idPrefix={tabPrefix}
        />
      ) : null}

      <div
        id={panelId}
        role={hasTabs ? 'tabpanel' : undefined}
        aria-labelledby={hasTabs ? (tabs!.some((t) => t.id === activeTab) ? filterTabId(tabPrefix, activeTab!) : titleId) : undefined}
        className="nc-worklist__panel"
        style={{ ['--nc-dt-sticky-top' as string]: stickyToolbar && toolbar ? `${toolbarHeight}px` : '0px' }}
      >
        {messages != null ? <div className="nc-worklist__messages">{messages}</div> : null}
        {filterBar != null ? <div className="nc-worklist__filters">{filterBar}</div> : null}
        <div className="nc-worklist__content">
          {toolbar != null ? (
            <div ref={toolbarRef} className={cx('nc-worklist__toolbar', stickyToolbar && 'nc-worklist__toolbar--sticky')}>
              {toolbar}
            </div>
          ) : null}
          <div className="nc-worklist__body">{children}</div>
        </div>
      </div>
    </section>
  );
});
