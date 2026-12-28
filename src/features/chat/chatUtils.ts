import { formatRelativeTime, formatTimeOnly } from '@/utils/format';
import type { ChatItem, ChatMessage } from '@/types/api';

export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_MENTIONS = 20;
export const MAX_GROUP_MEMBERS = 200;

export function daysAgo(iso: string): number {
  const day = new Date(iso);
  const today = new Date();
  day.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  // Rounded, because a day can have 23 or 25 hours
  return Math.round((today.getTime() - day.getTime()) / 86_400_000);
}

function formatDay(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(iso));
}

// The line between the messages of two days
export function formatDayLabel(iso: string): string {
  const days = daysAgo(iso);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return days < 7
    ? formatDay(iso, { weekday: 'long' })
    : formatDay(iso, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatListTime(iso: string): string {
  const days = daysAgo(iso);
  if (days <= 0) return formatTimeOnly(iso);
  if (days === 1) return 'Yesterday';
  return days < 7
    ? formatDay(iso, { weekday: 'short' })
    : formatDay(iso, { day: '2-digit', month: 'short' });
}

export function presenceText(
  online: boolean,
  lastSeenAt: string | null,
): string {
  if (online) return 'Online';
  return lastSeenAt ? `Last seen ${formatRelativeTime(lastSeenAt)}` : 'Offline';
}

export function chatSubtitle(chat: ChatItem): string {
  if (chat.type === 'DIRECT')
    return presenceText(chat.partnerOnline, chat.partnerLastSeenAt);
  return chat.type === 'GROUP' ? 'Group' : 'Project chat';
}

export interface TextPart {
  text: string;
  mention: string | null; // the name, or "all"
}

// Splits a text at "@Full Name" of the given names
export function splitMentions(text: string, names: string[]): TextPart[] {
  // The longest name first: "@Asha Rao" is not "@Asha"
  const escaped = [...names]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return [{ text, mention: null }];
  const parts = text.split(
    new RegExp(`(@(?:${escaped.join('|')}))(?![\\p{L}\\p{N}_])`, 'u'),
  );
  return parts
    .map((part, index) => ({
      text: part,
      mention: index % 2 === 1 ? part.slice(1) : null,
    }))
    .filter((part) => part.text !== '');
}

export function mentionNames(message: ChatMessage): string[] {
  const names = message.mentions.map((user) => user.fullName);
  return message.mentionAll ? [...names, 'all'] : names;
}

export function deletedText(message: { deletedByOther?: boolean }): string {
  return message.deletedByOther
    ? 'Removed by the project management'
    : 'This message was deleted';
}
