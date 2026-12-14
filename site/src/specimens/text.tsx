import type { CSSProperties } from 'react';
import { Facts } from '@nalet/design-system';

/**
 * a page header as people see it: the monospace title, a description in the
 * body face when there is one, and the data under it, each fact with its name. the meaningful-text
 * page shows the same header with and without a description, so the words are
 * the only difference.
 */

const title: CSSProperties = { fontFamily: 'var(--ff-mono)', fontSize: 18, fontWeight: 600, lineHeight: 1.3, color: 'var(--fg)' };
const description: CSSProperties = { fontFamily: 'var(--ff-ui)', fontSize: 14, lineHeight: 1.5, color: 'var(--fg-2)' };

export function HeaderSample({ description: text }: { description?: string }) {
  return (
    <div style={{ display: 'grid', gap: 'var(--s-1)', justifyItems: 'start' }}>
      <span style={title}>subtitles</span>
      {text ? <span style={description}>{text}</span> : null}
      <Facts
        style={{ justifySelf: 'stretch' }}
        items={[
          { name: 'English', value: '94%' },
          { name: 'German', value: '40%' },
          { name: 'Chinese', value: '13%' },
        ]}
      />
    </div>
  );
}
