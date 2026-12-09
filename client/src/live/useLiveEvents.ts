// useLiveEvents (contract C6): one live stream per call, reconnecting by itself.
// useLiveEvents({ scope: 'staff' } | { tableId } | null, onEvent, { onFailure }?) -> { connected, ready, reconnecting, reconnects }
// v2 (U5, BR1.8): null opens no stream (the staff shell before sign-in); onFailure hears each failed attempt.
import { useEffect, useRef, useState } from 'react';
import { LiveClient, type LiveMessage, type LiveStatus, type LiveTarget } from './liveClient.ts';

export type { LiveEnvelope, LiveMessage, LiveStatus, LiveTarget, StaffSignedOut, StreamReload } from './liveClient.ts';
export { LIVE_EVENT_TYPES, SIGNED_OUT_EVENT } from './liveClient.ts';

export function useLiveEvents(
  target: LiveTarget | null,
  onEvent: (message: LiveMessage) => void,
  options: { onFailure?: () => void } = {},
): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>({ connected: false, ready: false, reconnecting: false, reconnects: 0 });
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const failure = useRef(options.onFailure);
  failure.current = options.onFailure;
  const key = target === null ? null : 'scope' in target ? 'staff' : `table:${target.tableId}`;

  useEffect(() => {
    if (target === null) {
      setStatus({ connected: false, ready: false, reconnecting: false, reconnects: 0 });
      return undefined;
    }
    const client = new LiveClient({
      target,
      onEvent: (message) => handler.current(message),
      onStatus: setStatus,
      onFailure: () => failure.current?.(),
    });
    client.start();
    return () => client.stop();
    // the stream depends only on who is listening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return status;
}
