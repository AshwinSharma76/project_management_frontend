import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  FolderKanban,
  Lock,
  MessagesSquare,
  Pencil,
  Reply,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { chatApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Skeleton,
} from '@/components/ui';
import { ChatAvatar } from '@/features/chat/ChatAvatar';
import { ChatInfoModal } from '@/features/chat/ChatInfoModal';
import { Composer, type Draft } from '@/features/chat/Composer';
import { MessageItem, type MessageActions } from '@/features/chat/MessageItem';
import { useChatMessages } from '@/features/chat/useChatMessages';
import { chatSubtitle, formatDayLabel } from '@/features/chat/chatUtils';
import type { ChatItem, ChatMessage, ChatMessagePayload } from '@/types/api';

// What was typed but not sent, by user and chat, until the page is reloaded
const drafts = new Map<string, Draft>();

const SAME_GROUP_MS = 5 * 60_000;

function isSameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

// The first message that was unread when the chat was opened
function findFirstUnread(
  messages: ChatMessage[],
  unread: number,
  myId: number | undefined,
): number | null {
  let left = unread;
  let found: number | null = null;
  for (let i = messages.length - 1; i >= 0 && left > 0; i--) {
    if (messages[i].author.id === myId) continue;
    found = messages[i].id;
    left--;
  }
  return found;
}

export function ChatThread({
  chat,
  onBack,
  onLeft,
}: {
  chat: ChatItem;
  onBack: () => void;
  onLeft: () => void;
}) {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();
  const thread = useChatMessages(chat.id);
  const { messages, hasOlder, isLoading, isLoadingOlder, olderFailed } = thread;

  const [infoOpen, setInfoOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [toDelete, setToDelete] = useState<{
    message: ChatMessage;
    target: 'ME' | 'EVERYONE';
  } | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);

  // The line "New messages" stays where it was when the chat was opened
  const [unreadAtOpen] = useState(chat.unreadCount);
  const [firstUnread, setFirstUnread] = useState<number | null | undefined>(
    undefined,
  );
  if (firstUnread === undefined && !isLoading && !thread.error) {
    setFirstUnread(findFirstUnread(messages, unreadAtOpen, user?.id));
  }

  // ---------- Scrolling ----------
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const shown = useRef({ first: 0, last: 0, height: 0 });
  // The last message at the moment of scrolling up, null at the bottom
  const [leftAt, setLeftAt] = useState<number | null>(null);
  const newBelow =
    leftAt === null
      ? 0
      : messages.filter((m) => m.id > leftAt && m.author.id !== user?.id)
          .length;

  const { loadOlder } = thread;
  const firstId = messages[0]?.id ?? 0;
  const lastMessage = messages.at(-1);
  const lastId = lastMessage?.id ?? 0;

  const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
    const el = scroller.current;
    el?.scrollTo({ top: el.scrollHeight, behavior });
  };

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || firstUnread === undefined) return;
    const before = shown.current;
    const isFirstTime = before.last === 0;
    const isOwnNew =
      lastId > before.last && lastMessage?.author.id === user?.id;
    if (isFirstTime) {
      const line = el.querySelector<HTMLElement>('[data-unread-line]');
      el.scrollTop = line ? line.offsetTop - 60 : el.scrollHeight;
      atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    } else if (atBottom.current || isOwnNew) {
      el.scrollTop = el.scrollHeight;
    } else if (firstId < before.first) {
      // Older messages were added above: stay at the same message
      el.scrollTop += el.scrollHeight - before.height;
    }
    shown.current = { first: firstId, last: lastId, height: el.scrollHeight };
    // Too few messages to scroll up to the older ones
    if (hasOlder && !olderFailed && el.scrollHeight <= el.clientHeight + 100) {
      void loadOlder();
    }
  }, [
    messages,
    firstUnread,
    firstId,
    lastId,
    lastMessage,
    hasOlder,
    olderFailed,
    loadOlder,
    user?.id,
  ]);

  // The keyboard of a phone or a longer text makes the list lower
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleScroll = () => {
    const el = scroller.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    shown.current.height = el.scrollHeight;
    if (atBottom.current) setLeftAt(null);
    else setLeftAt((current) => current ?? lastId);
    if (el.scrollTop < 100 && hasOlder && !olderFailed && !isLoadingOlder)
      void loadOlder();
  };

  const showQuoted = (messageId: number) => {
    const el = scroller.current?.querySelector(
      `[data-message-id="${messageId}"]`,
    );
    if (!el) {
      toast.info('That message is further up. Scroll up to load it.');
      return;
    }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setHighlighted(messageId);
    setTimeout(() => setHighlighted(null), 1600);
  };

  // ---------- Writing ----------
  const refreshList = () =>
    void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });

  const sendMut = useMutation({
    mutationFn: (payload: ChatMessagePayload) =>
      editing
        ? // Without a field the server would keep nothing of the old mentions
          chatApi.editMessage(editing.id, {
            mentionedUserIds: [],
            mentionAll: false,
            ...payload,
          })
        : chatApi.send(chat.id, {
            ...payload,
            ...(replyTo && { replyToId: replyTo.id }),
          }),
    onSuccess: (message) => {
      thread.put(message);
      setEditing(null);
      if (!editing) setReplyTo(null);
      refreshList();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: ({
      message,
      target,
    }: {
      message: ChatMessage;
      target: 'ME' | 'EVERYONE';
    }) => chatApi.deleteMessage(message.id, target),
    onSuccess: async (_, { message, target }) => {
      setToDelete(null);
      if (replyTo?.id === message.id) setReplyTo(null);
      if (editing?.id === message.id) setEditing(null);
      if (target === 'ME') thread.forget(message.id);
      // Who deleted it is known by the server only
      else await chatApi.message(message.id).then(thread.put, () => {});
      refreshList();
    },
    onError: (err) => {
      setToDelete(null);
      toast.error(getErrorMessage(err));
    },
  });

  const actions: MessageActions = {
    onReply: (message) => {
      setEditing(null);
      setReplyTo(message);
    },
    onEdit: (message) => {
      setReplyTo(null);
      setEditing(message);
    },
    onDelete: (message, target) => setToDelete({ message, target }),
    onShowQuoted: showQuoted,
  };

  const draftKey = `${user?.id}:${chat.id}`;
  const banner = editing ?? replyTo;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-3 border-b border-slate-200/80 px-3 py-3 sm:px-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to all chats"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <ChatAvatar
          type={chat.type}
          name={chat.name}
          online={chat.partnerOnline}
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {chat.name}
          </h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {chatSubtitle(chat)}
          </p>
        </div>
        {chat.projectId !== null && can(PERMISSIONS.PROJECT_VIEW) && (
          <Link
            to={`/projects/${chat.projectId}`}
            aria-label="Open project"
            title="Open project"
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <FolderKanban className="h-[18px] w-[18px]" />
          </Link>
        )}
        {chat.type !== 'DIRECT' && (
          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            aria-label="Members"
            title="Members"
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <Users className="h-[18px] w-[18px]" />
          </button>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          onScroll={handleScroll}
          role="log"
          aria-label={`Messages of ${chat.name}`}
          className="relative h-full overflow-y-auto overflow-x-hidden px-3 py-4 [overflow-anchor:none] sm:px-4"
        >
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-3/5" />
              <Skeleton className="ml-auto h-12 w-2/5" />
              <Skeleton className="h-16 w-1/2" />
              <Skeleton className="ml-auto h-12 w-3/5" />
            </div>
          ) : thread.error ? (
            <ErrorState
              error={thread.error}
              title="Could not load the messages"
              onRetry={thread.retry}
            />
          ) : messages.length === 0 ? (
            <EmptyState
              icon={<MessagesSquare className="h-6 w-6" />}
              title="No messages yet"
              description={
                chat.canWrite ? 'Write the first message below.' : undefined
              }
              className="h-full border-none"
            />
          ) : (
            <>
              {hasOlder && (
                <div className="pb-2 text-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={isLoadingOlder}
                    onClick={() => void loadOlder()}
                  >
                    {olderFailed ? 'Try again' : 'Older messages'}
                  </Button>
                </div>
              )}
              {messages.map((message, index) => {
                const previous = messages[index - 1];
                const newDay =
                  !previous ||
                  !isSameDay(previous.createdAt, message.createdAt);
                const isUnreadStart = message.id === firstUnread;
                const first =
                  newDay ||
                  isUnreadStart ||
                  previous.author.id !== message.author.id ||
                  Date.parse(message.createdAt) -
                    Date.parse(previous.createdAt) >
                    SAME_GROUP_MS;
                return (
                  <Fragment key={message.id}>
                    {newDay && (
                      <div className="my-3 text-center">
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {formatDayLabel(message.createdAt)}
                        </span>
                      </div>
                    )}
                    {isUnreadStart && (
                      <div
                        data-unread-line
                        className="my-3 flex items-center gap-3 text-[11px] font-semibold text-brand-700 before:h-px before:flex-1 before:bg-brand-300 after:h-px after:flex-1 after:bg-brand-300 dark:text-brand-300 dark:before:bg-brand-500/40 dark:after:bg-brand-500/40"
                      >
                        New messages
                      </div>
                    )}
                    <MessageItem
                      message={message}
                      mine={message.author.id === user?.id}
                      first={first}
                      showAuthor={chat.type !== 'DIRECT'}
                      canWrite={chat.canWrite}
                      highlighted={highlighted === message.id}
                      actions={actions}
                    />
                  </Fragment>
                );
              })}
            </>
          )}
        </div>

        {leftAt !== null && messages.length > 0 && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-lg hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            {newBelow === 0
              ? 'Latest messages'
              : newBelow === 1
                ? '1 new message'
                : `${newBelow} new messages`}
          </button>
        )}
      </div>

      <footer className="border-t border-slate-200/80 p-3 sm:px-4 dark:border-slate-800">
        {!chat.canWrite ? (
          <p className="flex items-center justify-center gap-2 py-2 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5" />
            You can read this chat, but not write in it.
          </p>
        ) : (
          <>
            {banner && (
              <div className="mb-2 flex items-center gap-2.5 rounded-xl border-l-[3px] border-brand-500 bg-slate-100 px-3 py-2 text-xs dark:bg-slate-800">
                {editing ? (
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" />
                ) : (
                  <Reply className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {editing
                      ? 'Edit message'
                      : `Reply to ${banner.author.fullName}`}
                  </p>
                  <p className="truncate text-slate-500 dark:text-slate-400">
                    {banner.text}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setReplyTo(null);
                  }}
                  aria-label={editing ? 'Stop editing' : 'Remove reply'}
                  className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <Composer
              key={editing ? `edit-${editing.id}` : 'new'}
              chatId={chat.id}
              chatType={chat.type}
              editing={editing !== null}
              initial={
                editing
                  ? { text: editing.text ?? '', people: editing.mentions }
                  : (drafts.get(draftKey) ?? { text: '', people: [] })
              }
              sending={sendMut.isPending}
              onSubmit={(payload) => sendMut.mutateAsync(payload)}
              onDraftChange={
                editing
                  ? undefined
                  : (draft) => {
                      if (draft.text) drafts.set(draftKey, draft);
                      else drafts.delete(draftKey);
                    }
              }
              onCancel={() => {
                setEditing(null);
                setReplyTo(null);
              }}
            />
          </>
        )}
      </footer>

      {chat.type !== 'DIRECT' && (
        <ChatInfoModal
          chat={chat}
          open={infoOpen}
          onClose={() => setInfoOpen(false)}
          onLeft={onLeft}
        />
      )}
      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && deleteMut.mutate(toDelete)}
        title={
          toDelete?.target === 'ME' ? 'Delete for me' : 'Delete for everyone'
        }
        message={
          toDelete?.target === 'ME'
            ? 'The message disappears for you only. Others still see it.'
            : 'Nobody in this chat can read the message any more.'
        }
        confirmLabel="Delete"
        loading={deleteMut.isPending}
      />
    </div>
  );
}
