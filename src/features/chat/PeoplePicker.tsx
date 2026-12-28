import { useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { chatApi } from '@/services/api';
import { Button, ErrorState, SearchInput, Skeleton } from '@/components/ui';
import { ChatAvatar } from '@/features/chat/ChatAvatar';
import { presenceText } from '@/features/chat/chatUtils';
import { cn } from '@/utils/cn';
import type { ChatPerson } from '@/types/api';

// Everybody one can chat with. With "selected" it is a list with check marks.
export function PeoplePicker({
  onPick,
  selected,
  memberIds,
  disabled = false,
}: {
  onPick: (person: ChatPerson) => void;
  selected?: ChatPerson[];
  memberIds?: Set<number>; // shown, but they cannot be picked
  disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const peopleQuery = useInfiniteQuery({
    queryKey: ['chats', 'people', debouncedSearch],
    queryFn: ({ pageParam }) =>
      chatApi.people({ search: debouncedSearch, page: pageParam, size: 30 }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.page + 1 < last.totalPages ? last.page + 1 : undefined,
    placeholderData: keepPreviousData,
  });
  const people = peopleQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-3">
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search people"
      />
      <div className="h-72 overflow-y-auto rounded-xl border border-slate-200 p-1.5 dark:border-slate-800">
        {peopleQuery.isPending ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : peopleQuery.isError && people.length === 0 ? (
          <ErrorState
            error={peopleQuery.error}
            onRetry={() => void peopleQuery.refetch()}
          />
        ) : people.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Nobody found.
          </p>
        ) : (
          people.map((person) => {
            const isMember = memberIds?.has(person.id) ?? false;
            const isSelected =
              selected?.some((item) => item.id === person.id) ?? false;
            return (
              <button
                key={person.id}
                type="button"
                disabled={disabled || isMember}
                aria-pressed={selected ? isSelected : undefined}
                onClick={() => onPick(person)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors disabled:opacity-60',
                  isSelected
                    ? 'bg-brand-50 dark:bg-brand-500/15'
                    : 'enabled:hover:bg-slate-100 dark:enabled:hover:bg-slate-800/60',
                )}
              >
                <ChatAvatar
                  type="DIRECT"
                  name={person.fullName}
                  online={person.online}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {person.fullName}
                  </span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                    {isMember
                      ? 'Already in this group'
                      : presenceText(person.online, person.lastSeenAt)}
                  </span>
                </span>
                {isSelected && (
                  <Check className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />
                )}
              </button>
            );
          })
        )}
        {peopleQuery.hasNextPage && (
          <div className="p-2 text-center">
            <Button
              variant="ghost"
              size="sm"
              loading={peopleQuery.isFetchingNextPage}
              onClick={() => void peopleQuery.fetchNextPage()}
            >
              Show more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
