import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, UserPlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { chatApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import {
  Badge,
  Button,
  ErrorState,
  Field,
  Input,
  Modal,
  SearchInput,
  Skeleton,
} from '@/components/ui';
import { ChatAvatar } from '@/features/chat/ChatAvatar';
import { PeoplePicker } from '@/features/chat/PeoplePicker';
import { SelectedPeople } from '@/features/chat/SelectedPeople';
import { useChatMembers } from '@/features/chat/useChatMembers';
import { MAX_GROUP_MEMBERS, presenceText } from '@/features/chat/chatUtils';
import type { ChatItem, ChatPerson, UserRef } from '@/types/api';

function useRefreshChat(chatId: number) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
    void queryClient.invalidateQueries({
      queryKey: ['chats', 'detail', chatId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['chats', 'members', chatId],
    });
  };
}

async function loadMemberIds(chatId: number): Promise<number[]> {
  const ids: number[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const result = await chatApi.members(chatId, { page, size: 100 });
    ids.push(...result.items.map((member) => member.user.id));
    totalPages = result.totalPages;
    page++;
  }
  return ids;
}

function AddMembers({ chat, onDone }: { chat: ChatItem; onDone: () => void }) {
  const refresh = useRefreshChat(chat.id);
  const [selected, setSelected] = useState<ChatPerson[]>([]);
  const idsQuery = useQuery({
    queryKey: ['chats', 'member-ids', chat.id],
    queryFn: () => loadMemberIds(chat.id),
    staleTime: 0,
  });
  const memberIds = new Set(idsQuery.data);

  const addMut = useMutation({
    mutationFn: () =>
      chatApi.addMembers(
        chat.id,
        selected.map((person) => person.id),
      ),
    onSuccess: () => {
      toast.success('Members added');
      refresh();
      onDone();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggle = (person: ChatPerson) => {
    if (selected.some((item) => item.id === person.id)) {
      setSelected(selected.filter((item) => item.id !== person.id));
    } else if (memberIds.size + selected.length >= MAX_GROUP_MEMBERS) {
      toast.error(`A group can have at most ${MAX_GROUP_MEMBERS} members.`);
    } else {
      setSelected([...selected, person]);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        New members see only the messages that are written after they join.
      </p>
      <SelectedPeople people={selected} onRemove={toggle} />
      <PeoplePicker
        onPick={toggle}
        selected={selected}
        memberIds={memberIds}
        disabled={idsQuery.isPending}
      />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button
          disabled={selected.length === 0}
          loading={addMut.isPending}
          onClick={() => addMut.mutate()}
        >
          Add ({selected.length})
        </Button>
      </div>
    </div>
  );
}

function ConfirmRemoval({
  chat,
  member,
  onCancel,
  onRemoved,
}: {
  chat: ChatItem;
  member: UserRef | null; // null = leave the group oneself
  onCancel: () => void;
  onRemoved: () => void;
}) {
  const { user } = useAuth();
  const removeMut = useMutation({
    mutationFn: () =>
      chatApi.removeMember(chat.id, member?.id ?? user?.id ?? 0),
    onSuccess: onRemoved,
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {member
          ? `${member.fullName} can no longer read or write in this group.`
          : 'You can no longer read this group. If you are its only manager, the member who has been in it longest takes over. If you are its last member, the group and its messages are deleted.'}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={removeMut.isPending}
        >
          Cancel
        </Button>
        <Button
          variant="danger"
          loading={removeMut.isPending}
          onClick={() => removeMut.mutate()}
        >
          {member ? 'Remove' : 'Leave group'}
        </Button>
      </div>
    </div>
  );
}

function MemberList({
  chat,
  canManage,
  onAdd,
  onRemove,
  onLeave,
}: {
  chat: ChatItem;
  canManage: boolean;
  onAdd: () => void;
  onRemove: (member: UserRef) => void;
  onLeave: () => void;
}) {
  const { user } = useAuth();
  const refresh = useRefreshChat(chat.id);
  const [name, setName] = useState(chat.name);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const membersQuery = useChatMembers(chat.id, debouncedSearch);
  const members = membersQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const renameMut = useMutation({
    mutationFn: () => chatApi.rename(chat.id, name.trim()),
    onSuccess: () => {
      toast.success('Group renamed');
      refresh();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-4">
      {canManage && (
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            renameMut.mutate();
          }}
        >
          <Field label="Group name" className="min-w-0 flex-1">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              className="w-full"
            />
          </Field>
          <Button
            type="submit"
            variant="secondary"
            loading={renameMut.isPending}
            disabled={!name.trim() || name.trim() === chat.name}
          >
            Rename
          </Button>
        </form>
      )}

      <div className="flex items-center gap-2">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search members"
          className="min-w-0 flex-1"
        />
        {canManage && (
          <Button icon={<UserPlus className="h-4 w-4" />} onClick={onAdd}>
            Add
          </Button>
        )}
      </div>

      <div className="h-72 overflow-y-auto">
        {membersQuery.isPending ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : membersQuery.isError && members.length === 0 ? (
          <ErrorState
            error={membersQuery.error}
            onRetry={() => void membersQuery.refetch()}
          />
        ) : members.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Nobody found.
          </p>
        ) : (
          <ul>
            {members.map((member) => (
              <li
                key={member.user.id}
                className="flex items-center gap-3 px-1 py-2"
              >
                <ChatAvatar
                  type="DIRECT"
                  name={member.user.fullName}
                  online={member.online}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {member.user.fullName}
                    {member.user.id === user?.id && ' (you)'}
                  </span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                    {presenceText(member.online, member.lastSeenAt)}
                  </span>
                </span>
                {member.admin && (
                  <Badge tone="blue">
                    {chat.type === 'PROJECT' ? 'Owner' : 'Manager'}
                  </Badge>
                )}
                {canManage && member.user.id !== user?.id && (
                  <button
                    type="button"
                    onClick={() => onRemove(member.user)}
                    aria-label={`Remove ${member.user.fullName}`}
                    title="Remove from group"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {membersQuery.hasNextPage && (
          <div className="p-2 text-center">
            <Button
              variant="ghost"
              size="sm"
              loading={membersQuery.isFetchingNextPage}
              onClick={() => void membersQuery.fetchNextPage()}
            >
              Show more
            </Button>
          </div>
        )}
      </div>

      {chat.type === 'GROUP' ? (
        <div className="border-t border-slate-200/80 pt-4 dark:border-slate-800">
          <Button
            variant="ghost"
            icon={<LogOut className="h-4 w-4 text-rose-500" />}
            onClick={onLeave}
          >
            Leave group
          </Button>
        </div>
      ) : (
        <p className="border-t border-slate-200/80 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          The members are the owner and the team of the project.
        </p>
      )}
    </div>
  );
}

type View =
  | { name: 'list' }
  | { name: 'add' }
  | { name: 'leave' }
  | { name: 'remove'; member: UserRef };

function ChatInfo({
  chat,
  view,
  onView,
  onLeft,
}: {
  chat: ChatItem;
  view: View;
  onView: (view: View) => void;
  onLeft: () => void;
}) {
  const refresh = useRefreshChat(chat.id);
  const backToList = () => onView({ name: 'list' });

  if (view.name === 'add')
    return <AddMembers chat={chat} onDone={backToList} />;
  if (view.name === 'leave')
    return (
      <ConfirmRemoval
        chat={chat}
        member={null}
        onCancel={backToList}
        onRemoved={onLeft}
      />
    );
  if (view.name === 'remove')
    return (
      <ConfirmRemoval
        chat={chat}
        member={view.member}
        onCancel={backToList}
        onRemoved={() => {
          refresh();
          backToList();
        }}
      />
    );
  return (
    <MemberList
      chat={chat}
      canManage={chat.type === 'GROUP' && chat.groupAdmin}
      onAdd={() => onView({ name: 'add' })}
      onRemove={(member) => onView({ name: 'remove', member })}
      onLeave={() => onView({ name: 'leave' })}
    />
  );
}

const TITLES: Record<View['name'], string> = {
  list: 'Members',
  add: 'Add members',
  leave: 'Leave group',
  remove: 'Remove member',
};

export function ChatInfoModal({
  chat,
  open,
  onClose,
  onLeft,
}: {
  chat: ChatItem;
  open: boolean;
  onClose: () => void;
  onLeft: () => void;
}) {
  const [view, setView] = useState<View>({ name: 'list' });
  const close = () => {
    onClose();
    setView({ name: 'list' });
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title={TITLES[view.name]}
      description={chat.name}
    >
      <ChatInfo chat={chat} view={view} onView={setView} onLeft={onLeft} />
    </Modal>
  );
}
