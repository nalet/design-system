import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { Worklist } from './Worklist';
import { Banner } from '../../components/Banner/Banner';
import { FilterBar } from '../../components/FilterBar/FilterBar';
import { SelectionToolbar } from '../../components/Toolbar/Toolbar';
import { EmptyState } from '../../components/EmptyState/EmptyState';
import { Button } from '../../components/Button/Button';
import { Language } from '../../lib/language';
import { expectNoAxeViolations } from '../../test/axe';

function Harness() {
  const [tab, setTab] = React.useState('all');
  const [q, setQ] = React.useState('');
  return (
    <Worklist
      title="missing"
      subtitle="Aired, monitored and not in the library"
      headingLevel={2}
      tabs={[
        { id: 'all', label: 'missing', count: 0 },
        { id: 'attention', label: 'needs attention', count: 0, state: 'error' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      tabsLabel="filter missing by state"
      messages={
        <Banner state="warning" actions={<Button size="sm" variant="ghost">show them</Button>}>
          105 titles can&apos;t be checked.
        </Banner>
      }
      filterBar={<FilterBar search={{ value: q, onChange: setQ, label: 'search titles' }} />}
      toolbar={<SelectionToolbar label="missing episodes" selectedCount={0} heading="0 missing" />}
    >
      <EmptyState illustration="done" title="nothing missing" headingLevel={3} />
    </Worklist>
  );
}

describe('Worklist', () => {
  it('is a section named by its title; tabs control the panel labelled by the active tab', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole('region', { name: 'missing' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'missing' })).toBeInTheDocument();
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAccessibleName('missing 0');
    await user.click(screen.getByRole('tab', { name: /needs attention/ }));
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('needs attention 0');
    expect(screen.getByRole('tab', { name: /needs attention/ })).toHaveAttribute('aria-controls', panel.id);
  });

  it('labels the panel by the title when the active tab matches no tab, by the tab when it does', () => {
    const tabs = [{ id: 'all', label: 'missing', count: 2 }];
    const { rerender } = render(
      <Worklist title="missing" tabs={tabs} activeTab="none yet">
        <p>list</p>
      </Worklist>,
    );
    const heading = screen.getByRole('heading', { name: 'missing' });
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', heading.id);
    expect(document.getElementById(heading.id)).not.toBeNull();
    expect(panel).toHaveAccessibleName('missing');
    rerender(
      <Worklist title="missing" tabs={tabs} activeTab="all">
        <p>list</p>
      </Worklist>,
    );
    const tab = screen.getByRole('tab');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tab.id);
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('missing 2');
  });

  it('names its tabs "filter the list" in English, in German inside a German part, and a prop still wins', () => {
    const tabs = [{ id: 'all', label: 'missing', count: 2500 }];
    const page = (lang: string, tabsLabel?: string) => (
      <Language lang={lang}>
        <Worklist title="missing" tabs={tabs} activeTab="all" tabsLabel={tabsLabel}>
          <p>list</p>
        </Worklist>
      </Language>
    );
    const { rerender } = render(page('en'));
    expect(screen.getByRole('tablist', { name: 'filter the list' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'missing 2,500' })).toBeInTheDocument();
    rerender(page('de'));
    expect(screen.getByRole('tablist', { name: 'liste filtern' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'missing 2.500' })).toBeInTheDocument();
    rerender(page('de', 'fehlende nach zustand filtern'));
    expect(screen.getByRole('tablist', { name: 'fehlende nach zustand filtern' })).toBeInTheDocument();
  });

  it('has no axe violations as a whole page', async () => {
    const { container } = render(<Harness />);
    await expectNoAxeViolations(container);
  });
});
