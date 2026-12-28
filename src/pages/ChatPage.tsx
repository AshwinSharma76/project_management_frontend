import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessagesSquare } from 'lucide-react';
import { chatApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { ChatList } from '@/features/chat/ChatList';
import { ChatThread } from '@/features/chat/ChatThread';
import { NewChatModal } from '@/features/chat/NewChatModal';
import { findChatInLists } from '@/features/chat/chatCache';
import { useChatUnread } from '@/features/chat/useChatUnread';
import { cn } from '@/utils/cn';

function OpenChat({
  chatId,
  onClose,
}: {
  chatId: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const chatQuery = useQuery({
    queryKey: ['chats', 'detail', chatId],
    queryFn: () => chatApi.get(chatId),
    // The list is kept up to date by live updates, an old detail is not
    placeholderData: () => findChatInLists(queryClient, chatId),
    gcTime: 0,
  });

  const { data: chat, error } = chatQuery;
  // Also when one was removed from a group that is open
  if (
    error instanceof ApiError &&
    (error.status === 404 || error.status === 403)
  ) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <EmptyState
          icon={<MessagesSquare className="h-6 w-6" />}
          title="This chat is not available"
          description="It was deleted or you are not in it any more."
          action={
            <Button variant="secondary" size="sm" onClick={onClose}>
              Back to all chats
            </Button>
          }
          className="border-none"
        />
      </div>
    );
  }
  if (!chat) {
    return (
      <div className="p-4">
        {error ? (
          <ErrorState error={error} onRetry={() => void chatQuery.refetch()} />
        ) : (
          <Skeleton className="h-12" />
        )}
      </div>
    );
  }
  return (
    <ChatThread
      chat={chat}
      onBack={onClose}
      onLeft={() => {
        onClose();
        void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
        void queryClient.invalidateQueries({
          queryKey: ['chats', 'unread-count'],
        });
      }}
    />
  );
}

export function ChatPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [newOpen, setNewOpen] = useState(false);
  const { supported } = useChatUnread();
  const chatId = Number(searchParams.get('id')) || null;

  const openChat = (id: number) => {
    setNewOpen(false);
    if (id !== chatId) setSearchParams({ id: String(id) });
  };

  if (!supported) {
    return (
      <EmptyState
        icon={<MessagesSquare className="h-6 w-6" />}
        title="Chat is not available yet"
        description="The server does not have the chat yet. It appears here as soon as the server is updated."
      />
    );
  }

  return (
    <>
      {/* As high as the window below the header; the parts scroll on their own */}
      <div className="-mx-4 -my-6 grid h-[calc(100dvh-4rem)] grid-cols-1 overflow-hidden border-slate-200/80 bg-white sm:mx-0 sm:my-0 sm:h-[calc(100dvh-7rem)] sm:rounded-2xl sm:border sm:shadow-sm md:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] dark:border-slate-800 dark:bg-slate-900">
        <section
          aria-label="Chats"
          className={cn(
            'min-h-0 min-w-0 border-slate-200/80 md:block md:border-r dark:border-slate-800',
            chatId !== null && 'hidden',
          )}
        >
          <ChatList
            activeId={chatId}
            onOpen={openChat}
            onNew={() => setNewOpen(true)}
          />
        </section>
        <section
          aria-label="Open chat"
          className={cn(
            'min-h-0 min-w-0 md:block',
            chatId === null && 'hidden',
          )}
        >
          {chatId !== null ? (
            <OpenChat
              key={chatId}
              chatId={chatId}
              onClose={() => setSearchParams({})}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <EmptyState
                icon={<MessagesSquare className="h-6 w-6" />}
                title="Choose a chat"
                description="Open one from the list or start a new one."
                className="border-none"
              />
            </div>
          )}
        </section>
      </div>
      <NewChatModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onOpen={openChat}
      />
    </>
  );
}
