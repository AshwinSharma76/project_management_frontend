import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { attendanceApi, dashboardApi, tasksApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { celebrate } from '@/utils/effects';
import { PERMISSIONS } from '@/utils/permissions';
import {
  formatDate,
  formatMinutes,
  getCurrentMonth,
  humanizeEnum,
  isOverdueDate,
} from '@/utils/format';
import { FestivalBanner } from '@/components/common/FestivalBanner';
import {
  PendingApprovalsCard,
  TeamTodayCard,
} from '@/features/dashboard/TeamTodayCards';
import { festivalGreeting } from '@/utils/season';
import { useSeason } from '@/hooks/useSeason';
import { cn } from '@/utils/cn';
import {
  AnimatedNumber,
  Card,
  EmptyState,
  ErrorState,
  ProgressRing,
  Skeleton,
  StatusPill,
} from '@/components/ui';
import type { TaskStatus } from '@/types/api';

const STATUS_COLORS: Record<string, string> = {
  PLANNED: '#64748b',
  ACTIVE: '#059669',
  ON_HOLD: '#d97706',
  COMPLETED: '#2563eb',
  TODO: '#64748b',
  IN_PROGRESS: '#2563eb',
  IN_REVIEW: '#d97706',
  DONE: '#059669',
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user, can } = useAuth();
  const { scene } = useSeason();
  const festival = festivalGreeting(scene, new Date());
  const queryClient = useQueryClient();

  const dashboardQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.get,
  });

  const month = getCurrentMonth();
  const attendanceQuery = useQuery({
    queryKey: ['attendance', 'my', month],
    queryFn: () => attendanceApi.myMonth(month),
  });

  const myTasksQuery = useQuery({
    queryKey: ['tasks', 'my', { page: 0, size: 6 }],
    queryFn: () => tasksApi.listMy({ page: 0, size: 6 }),
    enabled: can(PERMISSIONS.TASK_VIEW),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: number; status: TaskStatus }) =>
      tasksApi.changeStatus(id, status),
    onSuccess: (_, { status }) => {
      if (status === 'DONE') celebrate();
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Task status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const attendance = attendanceQuery.data;
  const dash = dashboardQuery.data;

  const myTasks = dash?.myTasks;
  const myDone = myTasks?.byStatus.DONE ?? 0;
  const myTotal = myTasks ? myTasks.open + myDone : 0;

  return (
    <div className="space-y-6">
      {/* Greeting + this month's attendance */}
      <div className="grid gap-4 lg:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-lg shadow-brand-600/20 lg:col-span-2"
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 animate-drift rounded-full bg-accent/30 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/4 h-44 w-44 animate-drift rounded-full bg-brand-400/30 blur-2xl [animation-direction:alternate-reverse]" />
          <div className="relative flex h-full items-center justify-between gap-6">
            {/* Above the sleigh, which flies past behind the text */}
            <div className="relative z-[1]">
              <p className="text-xs font-medium text-brand-100">
                {new Intl.DateTimeFormat(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }).format(new Date())}
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {`${festival?.title ?? getGreeting()}, ${user?.fullName.split(' ')[0]}`
                  .split(' ')
                  .map((word, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      transition={{ duration: 0.45, delay: 0.1 + i * 0.09 }}
                      className="inline-block whitespace-pre"
                    >
                      {`${word} `}
                    </motion.span>
                  ))}
              </h1>
              {festival && (
                <motion.p
                  key={festival.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 }}
                  className="mt-1.5 max-w-sm text-sm font-medium text-white"
                >
                  {festival.message}
                </motion.p>
              )}
              <p className="mt-1.5 max-w-md text-sm text-brand-100/90">
                {dash?.myTasks
                  ? `You have ${dash.myTasks.open} open task${dash.myTasks.open === 1 ? '' : 's'}${dash.myTasks.overdue > 0 ? `, including ${dash.myTasks.overdue} overdue` : ''}.`
                  : 'Here is a live overview of your workspace.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {can(PERMISSIONS.PROJECT_VIEW) && (
                  <Link
                    to="/projects"
                    className="group inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-white/15 px-3 text-xs font-medium text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Projects
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                )}
                {can(PERMISSIONS.TASK_VIEW) && (
                  <Link
                    to="/tasks/my"
                    className="inline-flex h-8 items-center rounded-lg bg-white px-3 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    My Tasks
                  </Link>
                )}
              </div>
            </div>
            <FestivalBanner
              className={cn(
                'absolute -bottom-4 -right-3 w-32 sm:static sm:ml-auto sm:w-auto sm:max-w-60 sm:flex-1',
                // The progress ring needs some of the space
                myTotal > 0 ? 'sm:min-w-36' : 'sm:min-w-48',
              )}
            />
            {myTotal > 0 && (
              <ProgressRing
                value={(myDone / myTotal) * 100}
                label="done"
                className="hidden sm:block"
              />
            )}
          </div>
        </motion.div>

        <Card className="flex flex-col justify-between gap-4 p-5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-brand-500" />
            My attendance this month
          </span>

          {attendanceQuery.isLoading ? (
            <Skeleton className="h-20" />
          ) : attendance ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              {[
                { label: 'Days present', val: attendance.daysPresent },
                attendance.halfDays === undefined
                  ? { label: 'From home', val: attendance.daysFromHome }
                  : { label: 'Half days', val: attendance.halfDays },
                { label: 'Days late', val: attendance.daysLate },
                {
                  label: 'Worked',
                  val: formatMinutes(attendance.workedMinutes),
                },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </dt>
                  <dd className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {stat.val}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Attendance could not be loaded.
            </p>
          )}

          <Link
            to="/attendance"
            className="group inline-flex items-center gap-1.5 self-start text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            View attendance
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Card>
      </div>

      {/* KPI Cards */}
      {dashboardQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : dashboardQuery.isError ? (
        <ErrorState
          error={dashboardQuery.error}
          onRetry={() => dashboardQuery.refetch()}
        />
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {dash?.projects && (
            <StatCard
              icon={
                <FolderKanban className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              }
              iconBg="bg-brand-50 dark:bg-brand-500/15"
              label="Total Projects"
              value={dash.projects.total}
              meta={`${dash.projects.byStatus.ACTIVE ?? 0} active`}
              to="/projects"
            />
          )}
          {dash?.tasks && (
            <StatCard
              icon={
                <ListTodo className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              }
              iconBg="bg-sky-50 dark:bg-sky-500/15"
              label="Open Tasks"
              value={dash.tasks.open}
              meta={`${dash.tasks.total} total tasks`}
            />
          )}
          {dash?.tasks && (
            <StatCard
              icon={
                <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
              }
              iconBg="bg-rose-50 dark:bg-rose-500/15"
              label="Overdue Tasks"
              value={dash.tasks.overdue}
              meta={`${dash.tasks.dueSoon} due in 7 days`}
            />
          )}
          {dash?.myTasks && (
            <StatCard
              icon={
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              }
              iconBg="bg-emerald-50 dark:bg-emerald-500/15"
              label="My Open Tasks"
              value={dash.myTasks.open}
              meta={`${dash.myTasks.byStatus.DONE ?? 0} completed`}
              to="/tasks/my"
            />
          )}
        </div>
      )}

      {/* Team attendance and open decisions, for users who have a team */}
      {(dash?.attendanceToday || dash?.pendingApprovals) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {dash.attendanceToday && (
            <TeamTodayCard
              data={dash.attendanceToday}
              className={
                dash.pendingApprovals ? 'lg:col-span-2' : 'lg:col-span-3'
              }
            />
          )}
          {dash.pendingApprovals && (
            <PendingApprovalsCard
              data={dash.pendingApprovals}
              className={dash.attendanceToday ? undefined : 'lg:col-span-3'}
            />
          )}
        </div>
      )}

      {/* Status breakdown */}
      {(dash?.projects || dash?.tasks) && (
        <div className="stagger grid gap-4 lg:grid-cols-2">
          {dash.projects && (
            <StatusBreakdown
              title="Projects by Status"
              total={dash.projects.total}
              unit="project"
              byStatus={dash.projects.byStatus}
              linkFor={(status) => `/projects?status=${status}`}
            />
          )}
          {dash.tasks && (
            <StatusBreakdown
              title="Tasks by Status"
              total={dash.tasks.total}
              unit="task"
              byStatus={dash.tasks.byStatus}
            />
          )}
        </div>
      )}

      {/* My Tasks Quick List */}
      {can(PERMISSIONS.TASK_VIEW) && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                My Upcoming Tasks
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sorted by earliest due date
              </p>
            </div>
            <Link
              to="/tasks/my"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              See all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {myTasksQuery.isLoading ? (
            <div className="space-y-2 p-5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : (myTasksQuery.data?.items.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No tasks assigned"
                description="Tasks assigned to you across active projects will appear here."
              />
            </div>
          ) : (
            <div className="stagger divide-y divide-slate-100 dark:divide-slate-800/70">
              {myTasksQuery.data?.items.map((task) => {
                const overdue =
                  task.status !== 'DONE' && isOverdueDate(task.dueDate);
                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/projects/${task.project.id}?taskId=${task.id}`}
                        className="block truncate text-sm font-medium text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-brand-400"
                      >
                        {task.title}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{task.project.name}</span>
                        <span>•</span>
                        <span
                          className={
                            overdue
                              ? 'font-medium text-rose-600 dark:text-rose-400'
                              : ''
                          }
                        >
                          {task.dueDate
                            ? `Due ${formatDate(task.dueDate)}`
                            : 'No due date'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusPill status={task.priority} />
                      <select
                        value={task.status}
                        aria-label={`Change status for ${task.title}`}
                        disabled={statusMut.isPending}
                        onChange={(e) =>
                          statusMut.mutate({
                            id: task.id,
                            status: e.target.value as TaskStatus,
                          })
                        }
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-brand-500 focus:outline-none"
                      >
                        <option value="TODO">Todo</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="IN_REVIEW">In Review</option>
                        <option value="DONE">Done</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

/** One labelled bar per status. Hovering a row fades the others. */
function StatusBreakdown({
  title,
  total,
  unit,
  byStatus,
  linkFor,
}: {
  title: string;
  total: number;
  unit: string;
  byStatus: Record<string, number>;
  linkFor?: (status: string) => string;
}) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {title}
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {total} {unit}
          {total === 1 ? '' : 's'}
        </span>
      </div>
      <ul className="group/list -mx-2">
        {Object.entries(byStatus).map(([status, count], i) => {
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          const row = (
            <>
              <span className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {humanizeEnum(status)}
                </span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  <strong className="text-sm text-slate-900 dark:text-white">
                    <AnimatedNumber value={count} />
                  </strong>{' '}
                  ({percent}%)
                </span>
              </span>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <motion.span
                  initial={{ width: 0 }}
                  animate={{ width: `${percent}%` }}
                  transition={{
                    duration: 0.8,
                    delay: 0.1 + i * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="block h-full rounded-full"
                  style={{
                    backgroundColor: STATUS_COLORS[status] ?? '#2563eb',
                  }}
                />
              </span>
            </>
          );
          const rowClass =
            'block rounded-xl px-2 py-2.5 transition-[opacity,background-color] duration-200 group-hover/list:opacity-45 hover:opacity-100! hover:bg-slate-50 dark:hover:bg-slate-800/50';
          return (
            <li key={status}>
              {linkFor ? (
                <Link to={linkFor(status)} className={rowClass}>
                  {row}
                </Link>
              ) : (
                <div className={rowClass}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function StatCard({
  icon,
  iconBg,
  label,
  value,
  meta,
  to,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: number;
  meta: string;
  to?: string;
}) {
  const inner = (
    <Card
      spotlight
      className={cn(
        'group flex h-full items-start justify-between p-5 transition-all duration-200',
        to &&
          'hover:-translate-y-1 hover:border-brand-300 hover:shadow-md dark:hover:border-brand-500/40',
      )}
    >
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-slate-900 dark:text-white">
          <AnimatedNumber value={value} />
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {meta}
        </p>
      </div>
      <span
        className={cn(
          'flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110',
          iconBg,
        )}
      >
        {icon}
      </span>
    </Card>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}
