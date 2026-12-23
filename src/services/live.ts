import { env } from '@/config/env';
import { ApiError, refreshSessionOnce } from '@/services/api-client';
import { getAccessToken, getRefreshToken } from '@/services/storage';
import type { LiveEvent, LiveResource } from '@/types/api';

export type LiveConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'polling'
  | 'offline';

interface LiveStreamOptions {
  onEvent: (event: LiveEvent) => void;
  onStateChange?: (state: LiveConnectionState) => void;
}

async function readEventStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: LiveEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (!signal.aborted) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      // Server sends ping/data every 25s; 60s of silence means the connection is dead.
      const silence = new Promise<ReadableStreamReadResult<Uint8Array>>(
        (resolve) => {
          timer = setTimeout(
            () => resolve({ done: true, value: undefined }),
            60000,
          );
        },
      );

      const { done, value } = await Promise.race([reader.read(), silence]);
      if (timer) clearTimeout(timer);

      if (done || signal.aborted) {
        return;
      }

      const decoded = value ? decoder.decode(value, { stream: true }) : '';
      const chunks = (buffer + decoded).split('\n\n');
      buffer = chunks.pop() ?? '';

      for (const chunk of chunks) {
        const typeMatch = /^event:\s*(.*)$/m.exec(chunk);
        const dataMatch = /^data:\s*(.*)$/m.exec(chunk);
        if (!typeMatch) continue;
        const type = typeMatch[1].trim();
        try {
          const parsed = dataMatch?.[1]
            ? (JSON.parse(dataMatch[1].trim()) as Record<string, unknown>)
            : {};
          if (type === 'ready') {
            onEvent({ type: 'ready' });
          } else if (type === 'change' && typeof parsed.resource === 'string') {
            onEvent({
              type: 'change',
              resource: parsed.resource as LiveResource,
              id: typeof parsed.id === 'number' ? parsed.id : null,
              projectId:
                typeof parsed.projectId === 'number' ? parsed.projectId : null,
            });
          }
        } catch {
          // ignore malformed event payload
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export function startLiveUpdates({
  onEvent,
  onStateChange,
}: LiveStreamOptions): () => void {
  const controller = new AbortController();

  (async () => {
    let firstAttempt = true;

    while (!controller.signal.aborted) {
      let waitMs = 1000;
      const token = getAccessToken();

      if (!token && !getRefreshToken()) {
        onStateChange?.('offline');
        return;
      }

      onStateChange?.(firstAttempt ? 'connecting' : 'reconnecting');

      try {
        const res = await fetch(`${env.apiBaseUrl}/live`, {
          headers: token
            ? { [env.auth.tokenHeader]: `${env.auth.tokenPrefix} ${token}` }
            : {},
          signal: controller.signal,
        });

        if (res.ok && res.body) {
          firstAttempt = false;
          onStateChange?.('connected');
          await readEventStream(res.body, onEvent, controller.signal);
          // Server cleanly ends stream every 4 minutes; reconnect quickly.
          waitMs = 1000;
        } else if (res.status === 401) {
          if (!getRefreshToken()) {
            onStateChange?.('offline');
            return;
          }
          await refreshSessionOnce();
          waitMs = 500;
        } else if (res.status === 503 || res.status === 429) {
          onStateChange?.('polling');
          waitMs = 60000;
        } else {
          onStateChange?.('reconnecting');
          waitMs = 30000;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          onStateChange?.('offline');
          return;
        }
        onStateChange?.('reconnecting');
        waitMs = 5000;
      }

      if (!controller.signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  })();

  return () => {
    controller.abort();
  };
}
