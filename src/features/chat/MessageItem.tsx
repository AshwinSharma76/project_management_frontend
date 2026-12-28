import { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Copy,
  EllipsisVertical,
  Pencil,
  Reply,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui';
import {
  deletedText,
  mentionNames,
  splitMentions,
} from '@/features/chat/chatUtils';
import { formatDateTime, formatTimeOnly } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { ChatMessage } from '@/types/api';

export interface MessageActions {
  onReply: (message: ChatMessage) => void;
  onEdit: (message: ChatMessage) => void;
  onDelete: (message: ChatMessage, target: 'ME' | 'EVERYONE') => void;
  onShowQuoted: (messageId: number) => void;
}

function MessageMenu({
  message,
  canWrite,
  actions,
}: {
  message: ChatMessage;
  canWrite: boolean;
  actions: MessageActions;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Where the menu opens, null = closed
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const copy = () => {
    navigator.clipboard.writeText(message.text ?? '').then(
      () => toast.success('Message copied'),
      () => toast.error('Could not copy the message'),
    );
  };

  const items = [
    !message.deleted &&
      canWrite && {
        label: 'Reply',
        icon: Reply,
        run: () => actions.onReply(message),
      },
    !message.deleted && { label: 'Copy text', icon: Copy, run: copy },
    message.canEdit && {
      label: 'Edit',
      icon: Pencil,
      run: () => actions.onEdit(message),
    },
    {
      label: 'Delete for me',
      icon: Trash2,
      danger: true,
      run: () => actions.onDelete(message, 'ME'),
    },
    message.canDeleteForEveryone && {
      label: 'Delete for everyone',
      icon: Trash2,
      danger: true,
      run: () => actions.onDelete(message, 'EVERYONE'),
    },
  ].filter((item) => !!item);

  return (
    <div ref={box} className="relative shrink-0 self-center">
      <button
        type="button"
        aria-label="Message actions"
        aria-haspopup="menu"
        aria-expanded={open !== null}
        onClick={(e) => {
          const button = e.currentTarget.getBoundingClientRect();
          const list = e.currentTarget
            .closest('[role=log]')
            ?.getBoundingClientRect();
          if (open || !list) return setOpen(null);
          // Towards the middle, so that it stays inside the list
          setOpen(
            cn(
              button.top > list.top + list.height / 2
                ? 'bottom-full mb-1'
                : 'top-full mt-1',
              button.left > list.left + list.width / 2 ? 'right-0' : 'left-0',
            ),
          );
        }}
        className={cn(
          'rounded-lg p-1 text-slate-400 transition-opacity hover:bg-slate-100 hover:text-slate-700 focus-visible:opacity-100 dark:hover:bg-slate-800 dark:hover:text-slate-200',
          // Always there where nothing can hover
          !open &&
            '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100',
        )}
      >
        <EllipsisVertical className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute z-20 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900',
            open,
          )}
        >
          {items.map(({ label, icon: Icon, run, danger }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(null);
                run();
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium',
                danger
                  ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function MessageItem({
  message,
  mine,
  first,
  showAuthor,
  canWrite,
  highlighted,
  actions,
}: {
  message: ChatMessage;
  mine: boolean;
  first: boolean; // the first of several messages of the same person
  showAuthor: boolean; // not in a direct chat
  canWrite: boolean;
  highlighted: boolean;
  actions: MessageActions;
}) {
  const { replyTo } = message;
  return (
    <div
      data-message-id={message.id}
      className={cn(
        'group flex items-end gap-1.5 rounded-xl px-1 transition-colors duration-500',
        mine ? 'flex-row-reverse' : 'flex-row',
        first ? 'mt-3' : 'mt-0.5',
        highlighted && 'bg-brand-500/15',
      )}
    >
      {showAuthor && !mine && (
        <span className="w-8 shrink-0 self-start">
          {first && <Avatar name={message.author.fullName} size="sm" />}
        </span>
      )}
      <div className="min-w-0 max-w-[80%] sm:max-w-[70%]">
        {showAuthor && !mine && first && (
          <p className="mb-0.5 truncate px-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {message.author.fullName}
          </p>
        )}
        <div
          className={cn(
            'rounded-2xl px-3.5 py-2 text-sm',
            message.deleted
              ? 'border border-dashed border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400'
              : mine
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100',
            first && (mine ? 'rounded-tr-md' : 'rounded-tl-md'),
          )}
        >
          {replyTo && !message.deleted && (
            <button
              type="button"
              onClick={() => actions.onShowQuoted(replyTo.id)}
              className={cn(
                'mb-1.5 block w-full rounded-lg border-l-[3px] px-2.5 py-1.5 text-left text-xs',
                mine
                  ? 'border-white/70 bg-white/15'
                  : 'border-brand-500 bg-white/70 dark:bg-slate-900/60',
              )}
            >
              <span className="block truncate font-semibold">
                {replyTo.author.fullName}
              </span>
              {(replyTo.deleted || replyTo.text !== null) && (
                <span
                  className={cn(
                    'line-clamp-2 [overflow-wrap:anywhere]',
                    replyTo.deleted && 'italic',
                  )}
                >
                  {replyTo.deleted ? 'This message was deleted' : replyTo.text}
                </span>
              )}
            </button>
          )}
          {message.deleted ? (
            <p className="flex items-center gap-1.5 text-xs italic">
              <Ban className="h-3.5 w-3.5 shrink-0" />
              {deletedText(message)}
            </p>
          ) : (
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {splitMentions(message.text ?? '', mentionNames(message)).map(
                (part, index) =>
                  part.mention ? (
                    <span
                      key={index}
                      className={cn(
                        'font-semibold',
                        mine
                          ? 'underline decoration-white/50 underline-offset-2'
                          : 'text-brand-700 dark:text-brand-300',
                      )}
                    >
                      {part.text}
                    </span>
                  ) : (
                    part.text
                  ),
              )}
            </p>
          )}
          <p
            title={formatDateTime(message.createdAt)}
            className={cn(
              'mt-0.5 text-right text-[10px]',
              mine && !message.deleted
                ? 'text-white/80'
                : 'text-slate-500 dark:text-slate-400',
            )}
          >
            {message.editedAt && !message.deleted && 'edited · '}
            {formatTimeOnly(message.createdAt)}
          </p>
        </div>
      </div>
      <MessageMenu message={message} canWrite={canWrite} actions={actions} />
    </div>
  );
}
