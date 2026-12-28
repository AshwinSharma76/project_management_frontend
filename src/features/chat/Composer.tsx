import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { AtSign, Check, SendHorizontal } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { Avatar, Button } from '@/components/ui';
import { useChatMembers } from '@/features/chat/useChatMembers';
import {
  MAX_MENTIONS,
  MAX_MESSAGE_LENGTH,
  splitMentions,
} from '@/features/chat/chatUtils';
import { cn } from '@/utils/cn';
import type { ChatMessagePayload, ChatType, UserRef } from '@/types/api';

export interface Draft {
  text: string;
  people: UserRef[]; // picked with "@"
}

type Suggestion = { all: true } | { all: false; user: UserRef };

// The "@..." that is being typed just before the cursor
function findQuery(text: string, caret: number) {
  const found = /(?:^|\s)@([^\s@]*(?: [^\s@]+){0,2})$/.exec(
    text.slice(0, caret),
  );
  if (!found || found[1].length > 40) return null;
  return { start: caret - found[1].length - 1, query: found[1] };
}

export function Composer({
  chatId,
  chatType,
  initial,
  editing = false,
  sending,
  onSubmit,
  onDraftChange,
  onCancel,
}: {
  chatId: number;
  chatType: ChatType;
  initial: Draft;
  editing?: boolean;
  sending: boolean;
  onSubmit: (payload: ChatMessagePayload) => Promise<unknown>;
  onDraftChange?: (draft: Draft) => void;
  onCancel?: () => void; // Escape
}) {
  const { user } = useAuth();
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initial.text);
  const [people, setPeople] = useState(initial.people);
  const [caret, setCaret] = useState(initial.text.length);
  const [closedAt, setClosedAt] = useState<number | null>(null);
  const [active, setActive] = useState(0);

  const mention = findQuery(text, caret);
  const query = mention?.query ?? '';
  const debouncedQuery = useDebounce(query, 300);
  const isPicked = people.some((person) =>
    query.startsWith(`${person.fullName} `),
  );
  const listWanted =
    mention !== null && mention.start !== closedAt && !isPicked;
  const membersQuery = useChatMembers(chatId, debouncedQuery, {
    size: 10,
    enabled: listWanted,
  });
  const wanted = query.toLowerCase();
  const suggestions: Suggestion[] = !listWanted
    ? []
    : [
        ...(chatType !== 'DIRECT' && 'all'.startsWith(wanted)
          ? [{ all: true } as const]
          : []),
        // Until the search has answered, the list is still of the last search
        ...(membersQuery.data?.pages.flatMap((page) => page.items) ?? [])
          .filter(
            ({ user: member }) =>
              member.id !== user?.id &&
              `${member.fullName} ${member.username ?? ''}`
                .toLowerCase()
                .includes(wanted),
          )
          .slice(0, 8)
          .map(({ user: member }) => ({ all: false, user: member }) as const),
      ];
  const activeIndex = Math.min(active, suggestions.length - 1);

  // As high as the text, up to six lines
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  useEffect(() => {
    // On a phone the keyboard would cover the messages
    if (window.matchMedia('(pointer: coarse)').matches && !editing) return;
    const el = input.current;
    el?.focus();
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  const change = (nextText: string, nextPeople = people) => {
    setText(nextText);
    setPeople(nextPeople);
    setActive(0);
    onDraftChange?.({ text: nextText, people: nextPeople });
  };

  const moveCaret = (position: number) => {
    setCaret(position);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(position, position);
    });
  };

  const pick = (suggestion: Suggestion) => {
    if (!mention) return;
    const name = suggestion.all ? 'all' : suggestion.user.fullName;
    const before = `${text.slice(0, mention.start)}@${name} `;
    const nextPeople =
      suggestion.all || people.some((p) => p.id === suggestion.user.id)
        ? people
        : [...people, suggestion.user];
    change(before + text.slice(caret).replace(/^ /, ''), nextPeople);
    setClosedAt(mention.start);
    moveCaret(before.length);
  };

  const startMention = () => {
    const position = input.current?.selectionStart ?? text.length;
    const before = text.slice(0, position);
    const inserted = before === '' || /\s$/.test(before) ? '@' : ' @';
    change(before + inserted + text.slice(position));
    setClosedAt(null);
    moveCaret(position + inserted.length);
  };

  const trimmed = text.trim();
  const canSubmit = trimmed !== '' && !sending;

  const submit = async () => {
    if (!canSubmit) return;
    // Only who is still in the text: the name can be erased again
    const names = new Set(
      splitMentions(trimmed, [
        ...people.map((person) => person.fullName),
        ...(chatType === 'DIRECT' ? [] : ['all']),
      ]).map((part) => part.mention),
    );
    const mentioned = people
      .filter((person) => names.has(person.fullName))
      .slice(0, MAX_MENTIONS);
    try {
      await onSubmit({
        text: trimmed,
        ...(mentioned.length > 0 && {
          mentionedUserIds: mentioned.map((person) => person.id),
        }),
        ...(names.has('all') && { mentionAll: true }),
      });
    } catch {
      return; // the text stays, the error was shown
    }
    if (!editing) {
      change('', []);
      setCaret(0);
      setClosedAt(null);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : suggestions.length - 1;
        setActive((activeIndex + step) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pick(suggestions[activeIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setClosedAt(mention?.start ?? null);
        return;
      }
    }
    if (e.key === 'Escape') onCancel?.();
    // On a phone Enter makes a new line, the button sends
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !window.matchMedia('(pointer: coarse)').matches
    ) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="relative">
      {suggestions.length > 0 && (
        <ul
          role="listbox"
          aria-label="People to mention"
          className="absolute bottom-full left-0 z-20 mb-2 max-h-64 w-72 max-w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.all ? 'all' : suggestion.user.id}
              role="option"
              aria-selected={index === activeIndex}
              // Not click: the text field must keep the focus
              onMouseDown={(e) => {
                e.preventDefault();
                pick(suggestion);
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs',
                index === activeIndex && 'bg-slate-100 dark:bg-slate-800',
              )}
            >
              {suggestion.all ? (
                <>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                    <AtSign className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    all
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Everybody in this chat
                  </span>
                </>
              ) : (
                <>
                  <Avatar name={suggestion.user.fullName} size="xs" />
                  <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                    {suggestion.user.fullName}
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-2">
        <div className="flex min-w-0 flex-1 items-end rounded-2xl border border-slate-200 bg-white transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900">
          <textarea
            ref={input}
            rows={1}
            value={text}
            readOnly={sending}
            maxLength={MAX_MESSAGE_LENGTH}
            aria-label="Message"
            placeholder="Write a message"
            onChange={(e) => {
              change(e.target.value);
              setCaret(e.target.selectionStart);
              // A new "@" at the same place opens the list again
              if (!findQuery(e.target.value, e.target.selectionStart))
                setClosedAt(null);
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
            onKeyDown={handleKeyDown}
            className="max-h-36 min-w-0 flex-1 resize-none bg-transparent py-2.5 pl-4 pr-1 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-sm dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={startMention}
            aria-label="Mention somebody"
            title="Mention somebody"
            className="m-1.5 shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <AtSign className="h-4 w-4" />
          </button>
        </div>
        <Button
          onClick={() => void submit()}
          disabled={!canSubmit}
          loading={sending}
          aria-label={editing ? 'Save message' : 'Send message'}
          icon={
            editing ? (
              <Check className="h-4 w-4" />
            ) : (
              <SendHorizontal className="h-4 w-4" />
            )
          }
        />
      </div>
      {text.length > MAX_MESSAGE_LENGTH - 200 && (
        <p className="mt-1 text-right text-[11px] text-slate-500 dark:text-slate-400">
          {text.length} / {MAX_MESSAGE_LENGTH}
        </p>
      )}
    </div>
  );
}
