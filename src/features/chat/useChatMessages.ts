import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { chatApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { emitChatEvent, onChatEvent } from '@/features/chat/chatEvents';
import type { ChatMessage } from '@/types/api';

const PAGE_SIZE = 30;
const RETRY_MS = 5000;

function merge(current: ChatMessage[], added: ChatMessage[]): ChatMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  added.forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

// A reply shows the text of the message it answers
function updateQuotes(
  messages: ChatMessage[],
  id: number,
  text: string | null,
  deleted: boolean,
): ChatMessage[] {
  return messages.map((message) =>
    message.replyTo?.id === id
      ? { ...message, replyTo: { ...message.replyTo, text, deleted } }
      : message,
  );
}

function isGone(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 404 || error.status === 403)
  );
}

// The messages of one chat. Use it with key={chatId}: it does not reset itself.
export function useChatMessages(chatId: number) {
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [olderFailed, setOlderFailed] = useState(false);

  // The same messages, for code that runs after a request
  const known = useRef<ChatMessage[]>([]);
  // Everything up to this id was loaded from the server. The id of an own new
  // message does not count: a message of someone else can be missing before it.
  const loadedUpTo = useRef(0);
  const loadedOnce = useRef(false);
  const alive = useRef(false);
  const olderRunning = useRef(false);
  const lastRead = useRef(0);
  // Loads run one after the other, so that no answer overwrites a newer one
  const queue = useRef<Promise<void>>(Promise.resolve());
  const waiting = useRef<'newest' | 'after' | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const store = useCallback((next: ChatMessage[]) => {
    known.current = next;
    setMessages(next);
  }, []);

  const markRead = useCallback(() => {
    const last = known.current.at(-1);
    if (!last || !alive.current || document.visibilityState !== 'visible')
      return;
    if (last.id <= lastRead.current) return;
    const before = lastRead.current;
    lastRead.current = last.id;
    chatApi.markRead(chatId, last.id).then(
      () => {
        void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
        void queryClient.invalidateQueries({
          queryKey: ['chats', 'unread-count'],
        });
        // Reading also removes the "mentioned you" notifications of the chat
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      },
      () => {
        // The next message or the next visit tries again
        lastRead.current = before;
      },
    );
  }, [chatId, queryClient]);

  const loadNewest = useCallback(async () => {
    const page = await chatApi.messages(chatId, { limit: PAGE_SIZE });
    if (!alive.current) return;
    const first = page.items[0];
    const last = page.items.at(-1);
    // More than one page was missed: start again, or there would be a hole
    const hole =
      !loadedOnce.current ||
      !first ||
      (page.hasMore && first.id > loadedUpTo.current);
    if (hole) {
      const newer = known.current.filter((m) => last && m.id > last.id);
      store(merge(newer, page.items));
      setHasOlder(page.hasMore);
    } else {
      // Messages of this range that are not in the answer were deleted for me
      const kept = known.current.filter(
        (m) => m.id < first.id || (last && m.id > last.id),
      );
      store(merge(kept, page.items));
    }
    loadedOnce.current = true;
    loadedUpTo.current = Math.max(loadedUpTo.current, last?.id ?? 0);
  }, [chatId, store]);

  const loadAfter = useCallback(async () => {
    let more = true;
    while (more && alive.current) {
      const page = await chatApi.messages(chatId, {
        after: loadedUpTo.current,
        limit: 100,
      });
      if (!alive.current) return;
      const last = page.items.at(-1);
      if (last) {
        store(merge(known.current, page.items));
        loadedUpTo.current = Math.max(loadedUpTo.current, last.id);
      }
      more = page.hasMore && last !== undefined;
    }
  }, [chatId, store]);

  const load = useCallback(
    (kind: 'newest' | 'after') => {
      // One waiting load is enough for any number of events
      if (waiting.current) {
        if (kind === 'newest') waiting.current = 'newest';
        return;
      }
      waiting.current = kind;
      queue.current = queue.current.then(async () => {
        const next = waiting.current;
        waiting.current = null;
        if (!alive.current) return;
        clearTimeout(retryTimer.current);
        try {
          if (next === 'newest' || loadedUpTo.current === 0) await loadNewest();
          else await loadAfter();
          if (!alive.current) return;
          setError(null);
          markRead();
        } catch (err) {
          if (!alive.current) return;
          if (!loadedOnce.current) setError(err);
          else if (!isGone(err))
            retryTimer.current = setTimeout(
              () => emitChatEvent({ type: 'ready' }),
              RETRY_MS,
            );
        }
        setIsLoading(false);
      });
    },
    [loadAfter, loadNewest, markRead],
  );

  const forget = useCallback(
    (id: number) => {
      store(
        updateQuotes(
          known.current.filter((message) => message.id !== id),
          id,
          null,
          false,
        ),
      );
    },
    [store],
  );

  const put = useCallback(
    (message: ChatMessage) => {
      store(
        updateQuotes(
          merge(known.current, [message]),
          message.id,
          message.text,
          message.deleted,
        ),
      );
    },
    [store],
  );

  const reloadMessage = useCallback(
    async (id: number) => {
      const shown = known.current.some(
        (message) => message.id === id || message.replyTo?.id === id,
      );
      if (!shown) return;
      try {
        const message = await chatApi.message(id);
        if (!alive.current || message.chatId !== chatId) return;
        // A message that is only quoted stays out of the list
        if (known.current.some((item) => item.id === id)) put(message);
        else
          store(updateQuotes(known.current, id, message.text, message.deleted));
      } catch (err) {
        if (alive.current && err instanceof ApiError && err.status === 404)
          forget(id);
      }
    },
    [chatId, forget, put, store],
  );

  const loadOlder = useCallback(async () => {
    const first = known.current[0];
    if (!first || olderRunning.current) return;
    olderRunning.current = true;
    setIsLoadingOlder(true);
    setOlderFailed(false);
    try {
      const page = await chatApi.messages(chatId, {
        before: first.id,
        limit: PAGE_SIZE,
      });
      // Not when the list was started again in the meantime
      if (alive.current && known.current[0]?.id === first.id) {
        store(merge(known.current, page.items));
        setHasOlder(page.hasMore);
      }
    } catch {
      if (alive.current) setOlderFailed(true);
    } finally {
      olderRunning.current = false;
      if (alive.current) setIsLoadingOlder(false);
    }
  }, [chatId, store]);

  useEffect(() => {
    alive.current = true;
    load('newest');
    const stop = onChatEvent((event) => {
      if (event.type === 'ready') load('newest');
      else if (event.type === 'message') void reloadMessage(event.id);
      else if (event.id === chatId) load('after');
    });
    document.addEventListener('visibilitychange', markRead);
    return () => {
      alive.current = false;
      clearTimeout(retryTimer.current);
      stop();
      document.removeEventListener('visibilitychange', markRead);
    };
  }, [chatId, load, markRead, reloadMessage]);

  const retry = () => {
    setIsLoading(true);
    setError(null);
    load('newest');
  };

  return {
    messages,
    hasOlder,
    isLoading,
    error,
    isLoadingOlder,
    olderFailed,
    loadOlder,
    retry,
    put,
    forget,
  };
}
