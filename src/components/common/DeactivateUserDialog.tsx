import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FolderKanban, ListTodo, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { usersApi } from '@/services/api';
import { ApiError, getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import {
  formatDate,
  isNotAvailableYetError,
  isOverdueDate,
} from '@/utils/format';
import {
  Button,
  ErrorState,
  Modal,
  Select,
  Skeleton,
  StatusPill,
} from '@/components/ui';
import type { UserItem } from '@/types/api';

interface Option {
  id: number;
  label: string;
}

function WorkSection({
  icon,
  title,
  items,
  options,
  value,
  onChange,
  blockedReason,
  disabled,
}: {
  icon: ReactNode;
  title: string;
  items: ReactNode;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  blockedReason?: string;
  disabled: boolean;
}) {
  return (
    <section className="rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          {icon}
          {title}
        </h3>
        {!blockedReason && (
          <Select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            aria-label={`Hand over ${title}`}
            className="w-full sm:w-60"
          >
            <option value="">Hand over to...</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        )}
      </div>
      {blockedReason && (
        <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
          {blockedReason}
        </p>
      )}
      <ul className="mt-3 max-h-36 space-y-2 overflow-y-auto text-xs text-slate-600 dark:text-slate-300">
        {items}
      </ul>
    </section>
  );
}

/**
 * Hands over the open work of a user and deactivates them. For a user who is
 * already inactive it only hands over what was left. Mount with key={user.id}.
 */
export function DeactivateUserDialog({
  user,
  onClose,
}: {
  user: UserItem;
  onClose: () => void;
}) {
  const { user: me, can } = useAuth();
  const queryClient = useQueryClient();
  const [tasksTo, setTasksTo] = useState('');
  const [projectsTo, setProjectsTo] = useState('');
  const [teamTo, setTeamTo] = useState('');

  const queryKey = ['users', user.id, 'handover'];
  const handoverQuery = useQuery({
    queryKey,
    queryFn: () => usersApi.getHandover(user.id),
    gcTime: 0,
    retry: false,
  });
  const work = handoverQuery.data;
  // Older servers have no handover call: ask once, then deactivate directly.
  const unsupported = !work && isNotAvailableYetError(handoverQuery.error);
  const hasWork = Boolean(work && !work.nothingLeft);

  const peopleQuery = useQuery({
    queryKey: ['users', 'managers-dropdown'],
    queryFn: () => usersApi.list({ active: true, size: 100 }),
    enabled: hasWork,
  });
  const people = (peopleQuery.data?.items ?? []).filter(
    (p) => p.id !== user.id,
  );
  // GET /users never returns yourself, but work can be handed over to you.
  const self: Option[] = me
    ? [{ id: me.id, label: `${me.fullName} (You)` }]
    : [];
  const toOption = (p: UserItem): Option => ({
    id: p.id,
    label: `${p.fullName} (${p.role.name})`,
  });
  const everybody = [...self, ...people.map(toOption)];

  // A manager needs a higher role (lower level) than everybody in the team.
  const teamIds = new Set(work?.team.map((m) => m.id));
  const highestInTeam = Math.min(
    ...people.filter((p) => teamIds.has(p.id)).map((p) => p.role.level),
  );
  const managers = [
    ...self,
    ...people
      .filter((p) => !teamIds.has(p.id) && p.role.level < highestInTeam)
      .map(toOption),
  ];

  const deactivated = () => {
    toast.success(`${user.fullName} deactivated`);
    onClose();
  };

  const handOverMut = useMutation({
    mutationFn: async () => {
      const left = await usersApi.handOver(user.id, {
        tasksTo: tasksTo ? Number(tasksTo) : undefined,
        projectsTo: projectsTo ? Number(projectsTo) : undefined,
        teamTo: teamTo ? Number(teamTo) : undefined,
      });
      // Saved from here on, even if the deactivation below fails.
      queryClient.setQueryData(queryKey, left);
      setTasksTo('');
      setProjectsTo('');
      setTeamTo('');
      if (left.nothingLeft && user.active) {
        await usersApi.changeStatus(user.id, false);
      }
      return left;
    },
    onSuccess: (left) => {
      if (!left.nothingLeft) toast.success('Work handed over');
      else if (user.active) deactivated();
      else {
        toast.success('Everything is handed over');
        onClose();
      }
    },
    // Tasks, projects, team and the user itself may all have changed.
    onSettled: () => void queryClient.invalidateQueries(),
  });

  const statusMut = useMutation({
    mutationFn: (ignoreOpenWork: boolean) =>
      usersApi.changeStatus(user.id, false, ignoreOpenWork),
    onSuccess: deactivated,
    onError: (err) => {
      // Somebody gave them new work in the meantime.
      if (err instanceof ApiError && err.status === 409) {
        void handoverQuery.refetch();
      }
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  const pending = handOverMut.isPending || statusMut.isPending;
  const error = handOverMut.error ?? statusMut.error;
  const chosen = Boolean(tasksTo || projectsTo || teamTo);
  const handsOverAll =
    Boolean(work) &&
    (work!.openTasks === 0 || Boolean(tasksTo)) &&
    (work!.projects.length === 0 || Boolean(projectsTo)) &&
    (work!.team.length === 0 || Boolean(teamTo));
  const close = () => {
    if (!pending) onClose();
  };
  const deactivate = (ignoreOpenWork: boolean) => {
    handOverMut.reset();
    statusMut.mutate(ignoreOpenWork);
  };

  return (
    <Modal
      open
      onClose={close}
      title={user.active ? 'Deactivate user' : 'Hand over work'}
      description={user.fullName}
      size={hasWork ? 'lg' : 'sm'}
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          {getErrorMessage(error)}
        </p>
      )}

      {handoverQuery.isLoading ? (
        <Skeleton className="h-32" />
      ) : work && hasWork ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {user.fullName} still has open work. Choose who takes it over. It
            can be a different person for each part.
          </p>

          {work.openTasks > 0 && (
            <WorkSection
              icon={<ListTodo className="h-4 w-4 text-brand-500" />}
              title={`Open tasks (${work.openTasks})`}
              options={everybody}
              value={tasksTo}
              onChange={setTasksTo}
              disabled={pending}
              blockedReason={
                can(PERMISSIONS.TASK_UPDATE)
                  ? undefined
                  : 'You do not have permission to hand over tasks.'
              }
              items={
                <>
                  {work.tasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-medium text-slate-900 dark:text-white">
                          {t.title}
                        </span>{' '}
                        · {t.projectName}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {t.dueDate && (
                          <span
                            className={
                              isOverdueDate(t.dueDate)
                                ? 'text-rose-600 dark:text-rose-400'
                                : undefined
                            }
                          >
                            {formatDate(t.dueDate)}
                          </span>
                        )}
                        <StatusPill status={t.status} />
                      </span>
                    </li>
                  ))}
                  {work.openTasks > work.tasks.length && (
                    <li>and {work.openTasks - work.tasks.length} more</li>
                  )}
                </>
              }
            />
          )}

          {work.projects.length > 0 && (
            <WorkSection
              icon={<FolderKanban className="h-4 w-4 text-brand-500" />}
              title={`Projects owned (${work.projects.length})`}
              options={everybody}
              value={projectsTo}
              onChange={setProjectsTo}
              disabled={pending}
              blockedReason={
                can(PERMISSIONS.PROJECT_UPDATE)
                  ? undefined
                  : 'You do not have permission to hand over projects.'
              }
              items={work.projects.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="truncate font-medium text-slate-900 dark:text-white">
                    {p.name}
                  </span>
                  <StatusPill status={p.status} />
                </li>
              ))}
            />
          )}

          {work.team.length > 0 && (
            <WorkSection
              icon={<Users className="h-4 w-4 text-brand-500" />}
              title={`Team (${work.team.length})`}
              options={managers}
              value={teamTo}
              onChange={setTeamTo}
              disabled={pending}
              blockedReason={
                can(PERMISSIONS.USER_UPDATE)
                  ? undefined
                  : 'You do not have permission to hand over the team.'
              }
              items={work.team.map((m) => (
                <li
                  key={m.id}
                  className="font-medium text-slate-900 dark:text-white"
                >
                  {m.fullName}
                </li>
              ))}
            />
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={close} disabled={pending}>
              Cancel
            </Button>
            <Button
              disabled={!chosen || pending}
              loading={handOverMut.isPending}
              onClick={() => {
                statusMut.reset();
                handOverMut.mutate();
              }}
            >
              {user.active && handsOverAll
                ? 'Hand over and deactivate'
                : 'Hand over'}
            </Button>
          </div>

          {user.active && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="min-w-0 flex-1 text-xs text-slate-500 dark:text-slate-400">
                Urgent? Deactivate now and hand the work over later from the
                Users page.
              </p>
              <Button
                variant="danger"
                size="sm"
                disabled={pending}
                loading={statusMut.isPending}
                onClick={() => deactivate(true)}
              >
                Deactivate without handover
              </Button>
            </div>
          )}
        </div>
      ) : work || unsupported ? (
        <>
          <p className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
            {work && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            )}
            <span>
              {work && 'No open tasks, projects or team left. '}
              {!work &&
                !user.active &&
                'Handing over work is not available on this server yet.'}
              {user.active &&
                `${user.fullName} will not be able to sign in until activated again.`}
            </span>
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={close} disabled={pending}>
              {user.active ? 'Cancel' : 'Close'}
            </Button>
            {user.active && (
              <Button
                variant="danger"
                loading={statusMut.isPending}
                onClick={() => deactivate(false)}
              >
                Deactivate
              </Button>
            )}
          </div>
        </>
      ) : (
        <ErrorState
          error={handoverQuery.error}
          onRetry={() => handoverQuery.refetch()}
        />
      )}
    </Modal>
  );
}
