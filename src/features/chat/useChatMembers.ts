import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { chatApi } from '@/services/api';

export function useChatMembers(
  chatId: number,
  search: string,
  { size = 30, enabled = true }: { size?: number; enabled?: boolean } = {},
) {
  return useInfiniteQuery({
    queryKey: ['chats', 'members', chatId, { search, size }],
    queryFn: ({ pageParam }) =>
      chatApi.members(chatId, { search, page: pageParam, size }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.page + 1 < last.totalPages ? last.page + 1 : undefined,
    placeholderData: keepPreviousData,
    enabled,
  });
}
