import { cn } from '@/utils/cn';

export function UnreadBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10px] font-bold tabular-nums text-white',
        className,
      )}
    >
      {/* The server stops counting at 100 */}
      {count >= 100 ? '99+' : count}
    </span>
  );
}
