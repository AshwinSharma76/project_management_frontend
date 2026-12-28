import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  Settings2,
} from 'lucide-react';
import { toast } from 'sonner';
import { notificationsApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { formatRelativeTime, humanizeEnum } from '@/utils/format';
import { cn } from '@/utils/cn';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  Switch,
  Tabs,
} from '@/components/ui';
import {
  describeNotification,
  getNotificationIcon,
} from '@/components/common/notificationHelpers';

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'list' | 'preferences'>('list');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(0);

  const listQuery = useQuery({
    queryKey: ['notifications', 'page', { page, unreadOnly }],
    queryFn: () =>
      notificationsApi.list({
        page,
        size: 20,
        unreadOnly: unreadOnly || undefined,
      }),
    enabled: tab === 'list',
  });

  const prefsQuery = useQuery({
    queryKey: ['notifications', 'preferences'],
    queryFn: notificationsApi.getPreferences,
    enabled: tab === 'preferences',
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
      toast.success('All marked as read');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updatePrefMut = useMutation({
    mutationFn: notificationsApi.updatePreferences,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['notifications', 'preferences'],
      });
      toast.success('Preference saved');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // Shows the chosen value while it is being saved
  const reminderDays =
    (updatePrefMut.isPending
      ? updatePrefMut.variables.taskReminderDays
      : undefined) ?? prefsQuery.data?.taskReminderDays;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Stay updated on tasks, mentions, comments, attendance, and leaves."
        actions={
          tab === 'list' && (
            <Button
              variant="secondary"
              size="sm"
              loading={markAllMut.isPending}
              icon={<CheckCheck className="h-4 w-4" />}
              onClick={() => markAllMut.mutate()}
            >
              Mark all read
            </Button>
          )
        }
      />

      <Tabs
        layoutId="notif-tabs"
        active={tab}
        onChange={setTab}
        items={[
          { key: 'list', label: 'Inbox', icon: <Bell className="h-3.5 w-3.5" /> },
          {
            key: 'preferences',
            label: 'Preferences',
            icon: <Settings2 className="h-3.5 w-3.5" />,
          },
        ]}
      />

      {tab === 'list' ? (
        <div className="animate-enter space-y-4">
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => {
                  setUnreadOnly(e.target.checked);
                  setPage(0);
                }}
                className="h-4 w-4 rounded accent-brand-600"
              />
              Show unread only
            </label>
          </div>

          {listQuery.isLoading ? (
            <Skeleton className="h-64" />
          ) : listQuery.isError ? (
            <ErrorState
              error={listQuery.error}
              onRetry={() => listQuery.refetch()}
            />
          ) : (listQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title="No notifications"
              description={
                unreadOnly
                  ? 'You have no unread notifications!'
                  : 'New updates will appear here in real time.'
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {listQuery.data?.items.map((n) => {
                  const info = describeNotification(n);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.read) markReadMut.mutate(n.id);
                        navigate(info.href);
                      }}
                      className={cn(
                        'flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40',
                        !n.read && 'bg-brand-50/40 dark:bg-brand-500/5',
                      )}
                    >
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                        {getNotificationIcon(n.type)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {info.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {info.subtitle}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                      {!n.read && (
                        <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600" />
                      )}
                    </button>
                  );
                })}
              </div>
              {listQuery.data && (
                <Pagination
                  page={listQuery.data.page}
                  totalPages={listQuery.data.totalPages}
                  totalItems={listQuery.data.totalItems}
                  size={listQuery.data.size}
                  onPageChange={setPage}
                />
              )}
            </Card>
          )}
        </div>
      ) : prefsQuery.isLoading ? (
        <Skeleton className="h-64" />
      ) : prefsQuery.isError ? (
        <ErrorState
          error={prefsQuery.error}
          onRetry={() => prefsQuery.refetch()}
          title="Preferences unavailable"
        />
      ) : (
        <Card className="overflow-hidden">
          {prefsQuery.data && !prefsQuery.data.emailAvailable && (
            <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Email delivery is currently not configured on the server.
            </div>
          )}
          {reminderDays !== undefined && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
              <div>
                <label
                  htmlFor="task-reminder-days"
                  className="text-sm font-semibold text-slate-900 dark:text-white"
                >
                  Task due reminder
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  When to remind you about a task that is due soon.
                </p>
              </div>
              <Select
                id="task-reminder-days"
                value={reminderDays}
                disabled={updatePrefMut.isPending}
                onChange={(e) =>
                  updatePrefMut.mutate({
                    taskReminderDays: Number(e.target.value),
                  })
                }
                className="w-52"
              >
                {Array.from({ length: 31 }, (_, days) => (
                  <option key={days} value={days}>
                    {days === 0
                      ? 'On the due date'
                      : `${days} ${days === 1 ? 'day' : 'days'} before`}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Notification Type</th>
                  <th className="px-4 py-3 text-center">In-App</th>
                  <th className="px-5 py-3 text-center">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {prefsQuery.data?.preferences.map((pref) => (
                  <tr key={pref.type}>
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                      {humanizeEnum(pref.type)}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Switch
                        checked={pref.inApp}
                        onChange={(inApp) =>
                          updatePrefMut.mutate({
                            preferences: [{ ...pref, inApp }],
                          })
                        }
                      />
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Switch
                        checked={pref.email}
                        disabled={!prefsQuery.data?.emailAvailable}
                        onChange={(email) =>
                          updatePrefMut.mutate({
                            preferences: [{ ...pref, email }],
                          })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
