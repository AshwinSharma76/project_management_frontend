import { useQuery } from '@tanstack/react-query';
import { chatApi } from '@/services/api';
import { isNotAvailableYetError } from '@/utils/format';

export function useChatUnread() {
  const { data, error } = useQuery({
    queryKey: ['chats', 'unread-count'],
    queryFn: chatApi.unreadCount,
  });
  return {
    messages: data?.messages ?? 0,
    // false when the server does not have the chat yet
    supported: !isNotAvailableYetError(error),
  };
}
