import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { chatApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { Button, Field, Input, Modal, Tabs } from '@/components/ui';
import { PeoplePicker } from '@/features/chat/PeoplePicker';
import { SelectedPeople } from '@/features/chat/SelectedPeople';
import { MAX_GROUP_MEMBERS } from '@/features/chat/chatUtils';
import type { ChatPerson } from '@/types/api';

function NewChatForm({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (chatId: number) => void;
}) {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<'direct' | 'group'>('direct');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<ChatPerson[]>([]);

  const directMut = useMutation({
    mutationFn: (userId: number) => chatApi.openDirect(userId),
    onSuccess: (chat) => onOpen(chat.id),
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const groupMut = useMutation({
    mutationFn: () =>
      chatApi.createGroup({
        name: name.trim(),
        userIds: selected.map((person) => person.id),
      }),
    onSuccess: (chat) => {
      void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
      onOpen(chat.id);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggle = (person: ChatPerson) => {
    if (selected.some((item) => item.id === person.id)) {
      setSelected(selected.filter((item) => item.id !== person.id));
    } else if (selected.length >= MAX_GROUP_MEMBERS - 1) {
      toast.error(`A group can have at most ${MAX_GROUP_MEMBERS} members.`);
    } else {
      setSelected([...selected, person]);
    }
  };

  return (
    <div className="space-y-4">
      <Tabs<'direct' | 'group'>
        items={[
          { key: 'direct', label: 'One person' },
          { key: 'group', label: 'Group' },
        ]}
        active={kind}
        onChange={setKind}
        layoutId="new-chat-kind"
      />
      {kind === 'direct' ? (
        <PeoplePicker
          onPick={(person) => directMut.mutate(person.id)}
          disabled={directMut.isPending}
        />
      ) : (
        <div className="space-y-4">
          <Field label="Group name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="For example: Design team"
            />
          </Field>
          <SelectedPeople people={selected} onRemove={toggle} />
          <PeoplePicker onPick={toggle} selected={selected} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={() => groupMut.mutate()}
              disabled={!name.trim() || selected.length === 0}
              loading={groupMut.isPending}
            >
              Create group
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function NewChatModal({
  open,
  onClose,
  onOpen,
}: {
  open: boolean;
  onClose: () => void;
  onOpen: (chatId: number) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="New chat">
      <NewChatForm onClose={onClose} onOpen={onOpen} />
    </Modal>
  );
}
