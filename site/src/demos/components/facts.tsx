// Facts whose value is an element, a status. A page's mdx can hand a React
// component text and numbers but not an element, so these are made here.
import { Facts, Status, type State } from '@nalet/design-system';

/** A status as one value, and each count beside it under its own name. */
export function StatusWithCounts() {
  return (
    <Facts
      items={[
        { name: 'status', value: <Status state="error">failed</Status> },
        { name: 'failed', value: 3 },
        { name: 'retries', value: 2 },
      ]}
    />
  );
}

/** The don't: a count and a second fact written into the status. */
export function CountInsideStatus() {
  return <Facts items={[{ name: 'status', value: <Status state="error">3 failed, retried twice</Status> }]} />;
}

/** What a check found, as four facts. */
export function CheckFacts() {
  return (
    <Facts
      items={[
        { name: 'status', value: <Status state="error">failed</Status> },
        { name: 'checked', value: '4,826' },
        { name: 'failed', value: 281 },
        { name: 'retries', value: 2 },
      ]}
    />
  );
}

/** One host's card: its status and how much of it is used. */
export function HostFacts({ state, status, used }: { state: State; status: string; used: string }) {
  return (
    <Facts
      items={[
        { name: 'status', value: <Status state={state}>{status}</Status> },
        { name: 'used', value: used },
      ]}
    />
  );
}
