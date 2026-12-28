import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { chatApi } from '@/services/api';
import type {
  ChatItem,
  ChatMember,
  ChatPerson,
  ChatPresence,
  PageResponse,
} from '@/types/api';

type Pages<T> = InfiniteData<PageResponse<T>>;

function mapPages<T>(data: Pages<T> | undefined, change: (item: T) => T) {
  return (
    data && {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: page.items.map(change),
      })),
    }
  );
}

export function findChatInLists(
  queryClient: QueryClient,
  chatId: number,
): ChatItem | undefined {
  for (const [, data] of queryClient.getQueriesData<Pages<ChatItem>>({
    queryKey: ['chats', 'list'],
  })) {
    for (const page of data?.pages ?? []) {
      const chat = page.items.find((item) => item.id === chatId);
      if (chat) return chat;
    }
  }
  return undefined;
}

// The green dot and "last seen" of these users, wherever they are shown
export async function refreshPresence(
  queryClient: QueryClient,
  userIds: number[],
): Promise<void> {
  const shown = ['list', 'detail', 'people', 'members'].some(
    (name) =>
      queryClient.getQueryCache().findAll({
        queryKey: ['chats', name],
        type: 'active',
      }).length > 0,
  );
  if (!shown) return;

  let presence: ChatPresence[];
  try {
    // The server takes at most 100 users at once
    presence = await chatApi.presence([...new Set(userIds)].slice(0, 100));
  } catch {
    return;
  }
  const byUser = new Map(presence.map((item) => [item.userId, item]));

  const updateChat = (chat: ChatItem): ChatItem => {
    const found = chat.partner && byUser.get(chat.partner.id);
    return found
      ? {
          ...chat,
          partnerOnline: found.online,
          partnerLastSeenAt: found.lastSeenAt,
        }
      : chat;
  };
  queryClient.setQueriesData<Pages<ChatItem>>(
    { queryKey: ['chats', 'list'] },
    (data) => mapPages(data, updateChat),
  );
  queryClient.setQueriesData<ChatItem>(
    { queryKey: ['chats', 'detail'] },
    (chat) => chat && updateChat(chat),
  );
  queryClient.setQueriesData<Pages<ChatPerson>>(
    { queryKey: ['chats', 'people'] },
    (data) =>
      mapPages(data, (person) => {
        const found = byUser.get(person.id);
        return found
          ? { ...person, online: found.online, lastSeenAt: found.lastSeenAt }
          : person;
      }),
  );
  queryClient.setQueriesData<Pages<ChatMember>>(
    { queryKey: ['chats', 'members'] },
    (data) =>
      mapPages(data, (member) => {
        const found = byUser.get(member.user.id);
        return found
          ? { ...member, online: found.online, lastSeenAt: found.lastSeenAt }
          : member;
      }),
  );
}
