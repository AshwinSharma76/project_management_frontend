// Live events for the chat that is open now. Its messages are not in the query
// cache, because a live update must never load the whole history again.
export type ChatEvent =
  | { type: 'ready' } // connected (again): messages can be missing
  | { type: 'chat'; id: number }
  | { type: 'message'; id: number };

const listeners = new Set<(event: ChatEvent) => void>();

export function onChatEvent(listener: (event: ChatEvent) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitChatEvent(event: ChatEvent): void {
  listeners.forEach((listener) => listener(event));
}
