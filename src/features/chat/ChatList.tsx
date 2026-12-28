import { useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { chatApi } from '@/services/api';
import {
  Button,
  EmptyState,
  ErrorState,
  SearchInput,
  Skeleton,
  Tabs,
} from '@/components/ui';
import { ChatAvatar } from '@/features/chat/ChatAvatar';
import { UnreadBadge } from '@/features/chat/UnreadBadge';
import { formatListTime } from '@/features/chat/chatUtils';
import { cn } from '@/utils/cn';
import type { ChatItem, ChatType } from '@/types/api';

type Filter = 'ALL' | ChatType;

function preview(chat: ChatItem, myId: number | undefined): string {
  const last = chat.lastMessage;
  if (!last) return 'No messages yet';
  if (last.deleted) return 'Message deleted';
  const text = last.text ?? '';
  if (last.author.id === myId) return `You: ${text}`;
  return chat.type === 'DIRECT' ? text : `${last.author.fullName}: ${text}`;
}

export function ChatList({
  activeId,
  onOpen,
  onNew,
}: {
  activeId: number | null;
  onOpen: (chatId: number) => void;
  onNew: () => void;
}) {
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const type = filter === 'ALL' ? undefined : filter;

  const chatsQuery = useInfiniteQuery({
    queryKey: ['chats', 'list', { type, search: debouncedSearch }],
    queryFn: ({ pageParam }) =>
      chatApi.list({
        type,
        search: debouncedSearch,
        page: pageParam,
        size: 30,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.page + 1 < last.totalPages ? last.page + 1 : undefined,
    placeholderData: keepPreviousData,
  });
  // A chat that moved up between two pages would be there twice
  const chats = [
    ...new Map(
      chatsQuery.data?.pages.flatMap((page) =>
        page.items.map((chat) => [chat.id, chat] as const),
      ),
    ).values(),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-slate-200/80 p-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Chat
          </h1>
          <Button
            size="sm"
            icon={<MessageSquarePlus className="h-4 w-4" />}
            onClick={onNew}
          >
            New chat
          </Button>
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search chats"
        />
        <Tabs<Filter>
          items={[
            { key: 'ALL', label: 'All' },
            { key: 'DIRECT', label: 'Direct' },
            { key: 'GROUP', label: 'Groups' },
            { key: 'PROJECT', label: 'Projects' },
          ]}
          active={filter}
          onChange={setFilter}
          layoutId="chat-filter"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {chatsQuery.isPending ? (
          <div className="space-y-2 p-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : chatsQuery.isError && chats.length === 0 ? (
          <ErrorState
            error={chatsQuery.error}
            onRetry={() => void chatsQuery.refetch()}
          />
        ) : chats.length === 0 ? (
          <EmptyState
            icon={<MessagesSquare className="h-6 w-6" />}
            title={debouncedSearch || type ? 'No chats found' : 'No chats yet'}
            description={
              debouncedSearch || type
                ? 'Try another search or filter.'
                : 'Start one with a colleague or make a group.'
            }
            className="border-none"
          />
        ) : (
          <ul className="space-y-0.5">
            {chats.map((chat) => {
              const unread = chat.unreadCount > 0;
              return (
                <li key={chat.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(chat.id)}
                    aria-current={chat.id === activeId ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      chat.id === activeId
                        ? 'bg-brand-50 dark:bg-brand-500/15'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60',
                    )}
                  >
                    <ChatAvatar
                      type={chat.type}
                      name={chat.name}
                      online={chat.partnerOnline}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={cn(
                            'truncate text-sm text-slate-900 dark:text-slate-100',
                            unread ? 'font-semibold' : 'font-medium',
                          )}
                        >
                          {chat.name}
                        </span>
                        {chat.lastMessage && (
                          <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                            {formatListTime(chat.lastMessage.createdAt)}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 flex h-5 items-center justify-between gap-2">
                        <span
                          className={cn(
                            'truncate text-xs',
                            unread
                              ? 'font-medium text-slate-700 dark:text-slate-200'
                              : 'text-slate-500 dark:text-slate-400',
                          )}
                        >
                          {preview(chat, user?.id)}
                        </span>
                        <UnreadBadge count={chat.unreadCount} />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {chatsQuery.hasNextPage && (
          <div className="p-2 text-center">
            <Button
              variant="ghost"
              size="sm"
              loading={chatsQuery.isFetchingNextPage}
              onClick={() => void chatsQuery.fetchNextPage()}
            >
              Show more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
