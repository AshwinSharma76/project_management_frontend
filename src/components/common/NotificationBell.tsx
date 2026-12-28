import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { notificationsApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { formatRelativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';
import {
  describeNotification,
  getNotificationIcon,
} from '@/components/common/notificationHelpers';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: notificationsApi.unreadCount,
    staleTime: 20_000,
  });

  const listQuery = useQuery({
    queryKey: ['notifications', 'dropdown'],
    queryFn: () => notificationsApi.list({ page: 0, size: 8 }),
    enabled: open,
  });

  const markReadMut = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    // Reading a chat removes its notification, so 404 is fine here too
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMut = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All notifications marked as read');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const unreadCount = countQuery.data?.count ?? 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        {/* Rings when the count changes */}
        <motion.span
          key={unreadCount}
          animate={
            unreadCount > 0 ? { rotate: [0, 16, -14, 10, -6, 0] } : undefined
          }
          transition={{ duration: 0.7 }}
          className="origin-top"
        >
          <Bell className="h-[18px] w-[18px]" />
        </motion.span>
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 mt-2 w-[22rem] max-w-[90vw] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl z-40"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                    {unreadCount} new
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllMut.mutate()}
                  disabled={markAllMut.isPending}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
              {listQuery.isLoading ? (
                <div className="space-y-2 p-4">
                  <div className="h-10 skeleton rounded-xl" />
                  <div className="h-10 skeleton rounded-xl" />
                </div>
              ) : (listQuery.data?.items.length ?? 0) === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  You&apos;re all caught up!
                </div>
              ) : (
                listQuery.data?.items.map((item) => {
                  const info = describeNotification(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (!item.read) markReadMut.mutate(item.id);
                        setOpen(false);
                        navigate(info.href);
                      }}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60',
                        !item.read && 'bg-brand-50/40 dark:bg-brand-500/5',
                      )}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                        {getNotificationIcon(item.type)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {info.title}
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          {info.subtitle}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-slate-400">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </span>
                      {!item.read && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-slate-200/80 dark:border-slate-800 px-4 py-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/notifications');
                }}
                className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                View all notifications
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
