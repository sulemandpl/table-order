// useLiveEvents (contract C6): one live stream per call, reconnecting by itself.
// useLiveEvents({ scope: 'staff' } | { tableId }, onEvent) -> { connected, ready, reconnecting, reconnects }
import { useEffect, useRef, useState } from 'react';
import { LiveClient, type LiveMessage, type LiveStatus, type LiveTarget } from './liveClient.ts';

export type { LiveEnvelope, LiveMessage, LiveStatus, LiveTarget, StreamReload } from './liveClient.ts';
export { LIVE_EVENT_TYPES } from './liveClient.ts';

export function useLiveEvents(target: LiveTarget | null, onEvent: (message: LiveMessage) => void): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>({ connected: false, ready: false, reconnecting: false, reconnects: 0 });
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const key = target === null ? null : 'scope' in target ? 'staff' : `table:${target.tableId}`;

  useEffect(() => {
    if (target === null) return undefined;
    const client = new LiveClient({ target, onEvent: (message) => handler.current(message), onStatus: setStatus });
    client.start();
    return () => client.stop();
    // the stream depends only on who is listening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return status;
}
