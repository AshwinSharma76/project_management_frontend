import { FolderKanban, Users } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { cn } from '@/utils/cn';
import type { ChatType } from '@/types/api';

export function ChatAvatar({
  type,
  name,
  online = false,
}: {
  type: ChatType;
  name: string;
  online?: boolean;
}) {
  const Icon = type === 'PROJECT' ? FolderKanban : Users;
  return (
    <span className="relative inline-flex shrink-0">
      {type === 'DIRECT' ? (
        <Avatar name={name} size="md" />
      ) : (
        <span
          className={cn(
            'inline-flex h-10 w-10 items-center justify-center',
            type === 'PROJECT'
              ? 'rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300'
              : 'rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
      )}
      {online && (
        <span
          title="Online"
          className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"
        />
      )}
    </span>
  );
}
