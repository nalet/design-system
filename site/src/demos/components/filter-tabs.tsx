// the do and don't examples of the filter tabs page: a row that keeps its own
// selection, the first tab chosen. interactive: hydrate it (client:visible);
// its props are plain values.
import { useState } from 'react';
import { Button, FilterTabs, type FilterTab } from '@nalet/design-system';

export function DemoTabs({ label, tabs }: { label: string; tabs: FilterTab[] }) {
  const [value, setValue] = useState(tabs[0].id);
  return <FilterTabs label={label} tabs={tabs} value={value} onChange={setValue} />;
}

const MANY: FilterTab[] = ['all', 'new', 'open', 'blocked', 'review', 'waiting', 'done'].map((id, i) => ({
  id,
  label: id,
  count: 40 - i * 5,
}));

// more tabs than fit, the last one selected: the row opens scrolled to it, and
// the buttons change the selection from outside.
export function OverflowTabs() {
  const [value, setValue] = useState('done');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', width: '100%' }}>
      <FilterTabs label="filter by stage" tabs={MANY} value={value} onChange={setValue} />
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Button size="sm" onClick={() => setValue('all')}>
          select first
        </Button>
        <Button size="sm" onClick={() => setValue('done')}>
          select last
        </Button>
      </div>
    </div>
  );
}
