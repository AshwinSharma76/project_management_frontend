import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Circle,
  Copy,
  Flag,
  History,
  Kanban,
  List,
  MessagesSquare,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import {
  chatApi,
  milestonesApi,
  projectsApi,
  tasksApi,
  usersApi,
} from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { celebrate } from '@/utils/effects';
import {
  canArchiveProject,
  canChangeTaskStatus,
  canCreateTask,
  canEditProject,
  canManageMilestones,
  canManageProjectTeam,
  PERMISSIONS,
} from '@/utils/permissions';
import {
  formatDate,
  formatRelativeTime,
  humanizeEnum,
} from '@/utils/format';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Pagination,
  ProgressBar,
  SearchInput,
  Select,
  Skeleton,
  StatusPill,
  Tabs,
  Textarea,
} from '@/components/ui';
import { useChatUnread } from '@/features/chat/useChatUnread';
import { ProjectFormModal } from '@/features/projects/ProjectFormModal';
import { CopyProjectModal } from '@/features/projects/CopyProjectModal';
import { BOARD_COLUMNS } from '@/features/tasks/boardColumns';
import { KanbanBoard } from '@/features/tasks/KanbanBoard';
import { TaskFormModal } from '@/features/tasks/TaskFormModal';
import { TaskDetailDrawer } from '@/features/tasks/TaskDetailDrawer';
import type {
  MilestoneItem,
  PageResponse,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TeamProjectRole,
} from '@/types/api';

type ProjectTab = 'overview' | 'tasks' | 'milestones' | 'team' | 'activity';

export function ProjectDetailPage() {
  const { id } = useParams();
  const projectId = Number(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, can } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { supported: chatSupported } = useChatUnread();
  const openChatMut = useMutation({
    mutationFn: () => chatApi.ofProject(projectId),
    onSuccess: (chat) => navigate(`/chat?id=${chat.id}`),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const [tab, setTab] = useState<ProjectTab>('tasks');
  const [taskView, setTaskView] = useState<'board' | 'list'>('board');
  const [taskSearch, setTaskSearch] = useState('');
  const debouncedTaskSearch = useDebounce(taskSearch, 300);
  const [taskStatus, setTaskStatus] = useState('');
  const [taskPriority, setTaskPriority] = useState('');
  const [taskPage, setTaskPage] = useState(0);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [manualTaskId, setManualTaskId] = useState<number | null>(null);
  const urlTaskId = searchParams.get('taskId')
    ? Number(searchParams.get('taskId'))
    : null;
  const openTaskId = manualTaskId ?? urlTaskId;
  const setOpenTaskId = (next: number | null) => {
    setManualTaskId(next);
    if (next === null && searchParams.has('taskId')) {
      const params = new URLSearchParams(searchParams);
      params.delete('taskId');
      setSearchParams(params, { replace: true });
    }
  };

  // Milestone modal state
  const [msModalOpen, setMsModalOpen] = useState(false);
  const [editingMs, setEditingMs] = useState<MilestoneItem | null>(null);
  const [msName, setMsName] = useState('');
  const [msDesc, setMsDesc] = useState('');
  const [msDue, setMsDue] = useState('');
  const [deleteMsTarget, setDeleteMsTarget] = useState<MilestoneItem | null>(null);
  const [completeMsTarget, setCompleteMsTarget] = useState<MilestoneItem | null>(null);

  // Team modal state
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [newMemberRole, setNewMemberRole] = useState<TeamProjectRole>('MEMBER');
  const [removeMemberTarget, setRemoveMemberTarget] = useState<{
    userId: number;
    fullName: string;
  } | null>(null);

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId),
    enabled: Number.isFinite(projectId),
  });

  const summaryQuery = useQuery({
    queryKey: ['project-summary', projectId],
    queryFn: () => projectsApi.summary(projectId),
    enabled: Number.isFinite(projectId) && can(PERMISSIONS.TASK_VIEW),
  });

  const milestonesQuery = useQuery({
    queryKey: ['milestones', projectId],
    queryFn: () => milestonesApi.list(projectId, { size: 100 }),
    enabled: Number.isFinite(projectId),
  });

  const tasksQuery = useQuery({
    queryKey: [
      'project-tasks',
      projectId,
      {
        view: taskView,
        page: taskView === 'board' ? 0 : taskPage,
        search: debouncedTaskSearch,
        status: taskStatus,
        priority: taskPriority,
      },
    ],
    queryFn: () =>
      tasksApi.listByProject(projectId, {
        page: taskView === 'board' ? 0 : taskPage,
        size: taskView === 'board' ? 100 : 20,
        search: debouncedTaskSearch || undefined,
        status: (taskStatus || undefined) as TaskStatus | undefined,
        priority: (taskPriority || undefined) as TaskPriority | undefined,
        sort: 'createdAt,desc',
      }),
    enabled: Number.isFinite(projectId) && can(PERMISSIONS.TASK_VIEW),
  });

  const membersQuery = useQuery({
    queryKey: ['project-members', projectId],
    queryFn: () => projectsApi.listMembers(projectId, { size: 100 }),
    enabled: Number.isFinite(projectId),
  });

  const activityQuery = useQuery({
    queryKey: ['project-activity', projectId],
    queryFn: () => projectsApi.activity(projectId, { size: 50 }),
    enabled:
      Number.isFinite(projectId) &&
      tab === 'activity' &&
      can(PERMISSIONS.PROJECT_VIEW) &&
      can(PERMISSIONS.TASK_VIEW),
  });

  const allUsersQuery = useQuery({
    queryKey: ['users', 'team-picker'],
    queryFn: () => usersApi.list({ active: true, size: 100 }),
    enabled: addMembersOpen && can(PERMISSIONS.USER_VIEW),
  });

  const archiveMut = useMutation({
    mutationFn: (next: boolean) => projectsApi.archive(projectId, next),
    onSuccess: (_, next) => {
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      toast.success(next ? 'Project archived' : 'Project restored');
      setArchiveConfirmOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const taskStatusMut = useMutation({
    mutationFn: ({ id: tid, status }: { id: number; status: TaskStatus }) =>
      tasksApi.changeStatus(tid, status),
    // Move the card at once; the refetch below corrects it if the server refuses.
    onMutate: async ({ id: tid, status }) => {
      const queryKey = ['project-tasks', projectId];
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueriesData<PageResponse<TaskItem>>(
        { queryKey },
        (page) =>
          page && {
            ...page,
            items: page.items.map((t) =>
              t.id === tid ? { ...t, status } : t,
            ),
          },
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['project-tasks', projectId],
      });
    },
    onSuccess: (_, { status }) => {
      if (status === 'DONE') celebrate();
      void queryClient.invalidateQueries({
        queryKey: ['project-summary', projectId],
      });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      toast.success('Task moved');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveMsMut = useMutation({
    mutationFn: () => {
      const payload = {
        name: msName.trim(),
        description: msDesc.trim() || null,
        dueDate: msDue || null,
      };
      return editingMs
        ? milestonesApi.update(editingMs.id, payload)
        : milestonesApi.create(projectId, payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['milestones', projectId] });
      toast.success(editingMs ? 'Milestone updated' : 'Milestone created');
      setMsModalOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleMsMut = useMutation({
    mutationFn: ({ id: mid, completed }: { id: number; completed: boolean }) =>
      milestonesApi.setCompleted(mid, completed),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['milestones', projectId] });
      toast.success(vars.completed ? 'Milestone completed' : 'Milestone reopened');
      setCompleteMsTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMsMut = useMutation({
    mutationFn: (mid: number) => milestonesApi.remove(mid),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['milestones', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project-tasks', projectId] });
      toast.success('Milestone deleted');
      setDeleteMsTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const addMembersMut = useMutation({
    mutationFn: () =>
      projectsApi.addMembers(projectId, {
        userIds: selectedUserIds,
        role: newMemberRole,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['project-members', projectId],
      });
      toast.success('Team members added');
      setAddMembersOpen(false);
      setSelectedUserIds([]);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const changeRoleMut = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: TeamProjectRole }) =>
      projectsApi.changeMemberRole(projectId, userId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['project-members', projectId],
      });
      toast.success('Project role updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const removeMemberMut = useMutation({
    mutationFn: (userId: number) =>
      projectsApi.removeMember(projectId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['project-members', projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['project-tasks', projectId],
      });
      toast.success('Member removed from team');
      setRemoveMemberTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <ErrorState
        error={projectQuery.error}
        onRetry={() => projectQuery.refetch()}
      />
    );
  }

  const project = projectQuery.data;
  const tasks = tasksQuery.data?.items ?? [];
  const milestones = milestonesQuery.data?.items ?? [];
  const members = membersQuery.data?.items ?? [];

  const allowEditProject = canEditProject(user, project);
  const allowArchive = canArchiveProject(user, project);
  const allowTeam = canManageProjectTeam(user, project);
  const allowMs = canManageMilestones(user, project);
  const allowCreateTask = canCreateTask(user, project);

  const existingIds = new Set([
    project.owner.id,
    ...members.map((m) => m.userId),
  ]);
  const pickableUsers = (allUsersQuery.data?.items ?? []).filter(
    (u) => !existingIds.has(u.id),
  );

  const workloadChartData = (summaryQuery.data?.workload ?? []).map((w) => ({
    name: w.assignee?.fullName.split(' ')[0] ?? 'Unassigned',
    open: w.open,
    overdue: w.overdue,
  }));

  const handleSaveMs = (e: FormEvent) => {
    e.preventDefault();
    if (!msName.trim()) return;
    saveMsMut.mutate();
  };

  return (
    <div className="space-y-5">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to projects
      </Link>

      {/* Header card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={project.status} />
              {project.myRole && <StatusPill status={project.myRole} />}
              {project.archived && <Badge tone="amber">Archived (Read-only)</Badge>}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {project.name}
            </h1>
            {project.description && (
              <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-300">
                {project.description}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Avatar name={project.owner.fullName} size="xs" />
                Owner: <strong className="text-slate-700 dark:text-slate-200">{project.owner.fullName}</strong>
              </span>
              <span>
                {project.startDate ? formatDate(project.startDate) : 'TBD'} →{' '}
                {project.endDate ? formatDate(project.endDate) : 'TBD'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowCreateTask && (
              <Button
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
              >
                New Task
              </Button>
            )}
            {chatSupported && (
              <Button
                variant="secondary"
                size="sm"
                icon={<MessagesSquare className="h-3.5 w-3.5" />}
                loading={openChatMut.isPending}
                onClick={() => openChatMut.mutate()}
              >
                Chat
              </Button>
            )}
            {can(PERMISSIONS.PROJECT_CREATE) && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => setCopyOpen(true)}
              >
                Copy
              </Button>
            )}
            {allowEditProject && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => setEditProjectOpen(true)}
              >
                Edit
              </Button>
            )}
            {allowArchive && (
              <Button
                variant="secondary"
                size="sm"
                icon={
                  project.archived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => setArchiveConfirmOpen(true)}
              >
                {project.archived ? 'Restore' : 'Archive'}
              </Button>
            )}
          </div>
        </div>

        {summaryQuery.data && (
          <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="min-w-[200px] flex-1">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  Overall Progress
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {summaryQuery.data.progressPercent}%
                </span>
              </div>
              <ProgressBar
                value={summaryQuery.data.progressPercent}
                tone={summaryQuery.data.progressPercent === 100 ? 'emerald' : 'blue'}
              />
            </div>
            <div className="flex flex-wrap gap-5 text-xs">
              <div>
                <p className="text-slate-400">Open</p>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {summaryQuery.data.tasks.open}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Overdue</p>
                <p className="text-base font-bold text-rose-600 dark:text-rose-400">
                  {summaryQuery.data.tasks.overdue}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Done</p>
                <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                  {summaryQuery.data.tasks.byStatus.DONE}
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Tabs */}
      <Tabs
        layoutId="project-detail-tabs"
        active={tab}
        onChange={setTab}
        items={[
          { key: 'tasks', label: 'Tasks', icon: <Kanban className="h-3.5 w-3.5" /> },
          {
            key: 'overview',
            label: 'Overview',
            icon: <BarChart3 className="h-3.5 w-3.5" />,
          },
          {
            key: 'milestones',
            label: 'Milestones',
            icon: <Flag className="h-3.5 w-3.5" />,
            badge: milestones.length,
          },
          {
            key: 'team',
            label: 'Team',
            icon: <Users className="h-3.5 w-3.5" />,
            badge: members.length,
          },
          {
            key: 'activity',
            label: 'Activity',
            icon: <History className="h-3.5 w-3.5" />,
          },
        ]}
      />

      {/* ---------- TASKS TAB ---------- */}
      {tab === 'tasks' && (
        <div className="animate-enter space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <SearchInput
                value={taskSearch}
                onChange={(v) => {
                  setTaskSearch(v);
                  setTaskPage(0);
                }}
                placeholder="Search tasks..."
                className="w-full sm:w-60"
              />
              <Select
                value={taskPriority}
                onChange={(e) => {
                  setTaskPriority(e.target.value);
                  setTaskPage(0);
                }}
                className="w-36"
              >
                <option value="">All priorities</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </Select>
              {taskView === 'list' && (
                <Select
                  value={taskStatus}
                  onChange={(e) => {
                    setTaskStatus(e.target.value);
                    setTaskPage(0);
                  }}
                  className="w-36"
                >
                  <option value="">All statuses</option>
                  <option value="TODO">Todo</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="DONE">Done</option>
                </Select>
              )}
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setTaskView('board')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  taskView === 'board'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setTaskView('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                  taskView === 'list'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>
          </Card>

          {tasksQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-64" />
              ))}
            </div>
          ) : tasksQuery.isError ? (
            <ErrorState
              error={tasksQuery.error}
              onRetry={() => tasksQuery.refetch()}
            />
          ) : taskView === 'board' ? (
            <KanbanBoard
              tasks={tasks}
              canMove={(t) => canChangeTaskStatus(user, project, t)}
              onMove={(id, status) => taskStatusMut.mutate({ id, status })}
              onOpen={setOpenTaskId}
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Task</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Priority</th>
                      <th className="px-4 py-3">Assignee</th>
                      <th className="px-4 py-3">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {tasks.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setOpenTaskId(t.id)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                          {t.title}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={t.status} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={t.priority} />
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {t.assignee ? t.assignee.fullName : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDate(t.dueDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {tasksQuery.data && (
                <Pagination
                  page={tasksQuery.data.page}
                  totalPages={tasksQuery.data.totalPages}
                  totalItems={tasksQuery.data.totalItems}
                  size={tasksQuery.data.size}
                  onPageChange={setTaskPage}
                />
              )}
            </Card>
          )}
        </div>
      )}

      {/* ---------- OVERVIEW TAB ---------- */}
      {tab === 'overview' && (
        <div className="animate-enter grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
              Workload by Assignee
            </h2>
            {workloadChartData.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No workload data yet"
              />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={workloadChartData} barSize={28}>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid var(--border)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text)',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: 'var(--text)' }}
                    />
                    <Bar dataKey="open" name="Open" fill="#2563eb" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="overdue" name="Overdue" fill="#e11d48" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Task Status Breakdown
            </h2>
            {summaryQuery.data ? (
              <div className="space-y-3">
                {BOARD_COLUMNS.map((c) => {
                  const count = summaryQuery.data.tasks.byStatus[c.status] ?? 0;
                  const total = Math.max(summaryQuery.data.tasks.total, 1);
                  const pct = Math.round((count / total) * 100);
                  return (
                    <div key={c.status} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {c.label}
                        </span>
                        <span className="text-slate-500">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <ProgressBar
                        value={pct}
                        tone={c.status === 'DONE' ? 'emerald' : 'blue'}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <Skeleton className="h-40" />
            )}
          </Card>
        </div>
      )}

      {/* ---------- MILESTONES TAB ---------- */}
      {tab === 'milestones' && (
        <div className="animate-enter space-y-4">
          {allowMs && (
            <div className="flex justify-end">
              <Button
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditingMs(null);
                  setMsName('');
                  setMsDesc('');
                  setMsDue('');
                  setMsModalOpen(true);
                }}
              >
                New Milestone
              </Button>
            </div>
          )}

          {milestonesQuery.isLoading ? (
            <Skeleton className="h-32" />
          ) : milestonesQuery.isError ? (
            <ErrorState
              error={milestonesQuery.error}
              onRetry={() => milestonesQuery.refetch()}
              title="Milestones unavailable"
            />
          ) : milestones.length === 0 ? (
            <EmptyState
              icon={<Flag className="h-6 w-6" />}
              title="No milestones yet"
              description="Break your project into measurable phases with due dates."
            />
          ) : (
            <div className="grid gap-3">
              {milestones.map((ms) => {
                const pct =
                  ms.totalTasks > 0
                    ? Math.round((ms.doneTasks / ms.totalTasks) * 100)
                    : 0;
                return (
                  <Card key={ms.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          disabled={!allowMs}
                          onClick={() => {
                            if (ms.completed) {
                              toggleMsMut.mutate({ id: ms.id, completed: false });
                            } else if (ms.doneTasks < ms.totalTasks) {
                              setCompleteMsTarget(ms);
                            } else {
                              toggleMsMut.mutate({ id: ms.id, completed: true });
                            }
                          }}
                          className="mt-0.5 text-slate-400 hover:text-emerald-500 disabled:pointer-events-none"
                        >
                          {ms.completed ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                              {ms.name}
                            </h3>
                            {ms.completed && <Badge tone="emerald">Completed</Badge>}
                            {ms.overdue && !ms.completed && (
                              <Badge tone="rose">Overdue</Badge>
                            )}
                          </div>
                          {ms.description && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {ms.description}
                            </p>
                          )}
                          <div className="mt-3 max-w-md space-y-1">
                            <div className="flex justify-between text-[11px] text-slate-500">
                              <span>
                                {ms.doneTasks} / {ms.totalTasks} tasks done
                              </span>
                              <span>Due: {formatDate(ms.dueDate)}</span>
                            </div>
                            <ProgressBar
                              value={pct}
                              tone={ms.completed ? 'emerald' : 'blue'}
                            />
                          </div>
                        </div>
                      </div>
                      {allowMs && (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setEditingMs(ms);
                              setMsName(ms.name);
                              setMsDesc(ms.description ?? '');
                              setMsDue(ms.dueDate ?? '');
                              setMsModalOpen(true);
                            }}
                          />
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                            onClick={() => setDeleteMsTarget(ms)}
                          />
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------- TEAM TAB ---------- */}
      {tab === 'team' && (
        <div className="animate-enter space-y-4">
          {allowTeam && (
            <div className="flex justify-end">
              <Button
                size="sm"
                icon={<UserPlus className="h-4 w-4" />}
                onClick={() => setAddMembersOpen(true)}
              >
                Add Members
              </Button>
            </div>
          )}
          <Card className="overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {/* Always show owner first */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-brand-50/30 dark:bg-brand-500/5">
                <div className="flex items-center gap-3">
                  <Avatar name={project.owner.fullName} size="sm" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {project.owner.fullName}
                    </p>
                    {project.owner.username && (
                      <p className="text-xs text-slate-500">
                        @{project.owner.username}
                      </p>
                    )}
                  </div>
                </div>
                <StatusPill status="OWNER" />
              </div>

              {members.map((m) => (
                <div
                  key={m.userId}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={m.fullName} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {m.fullName}
                        {!m.active && (
                          <Badge tone="slate" className="ml-2">
                            Inactive
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.username && `@${m.username} • `}
                        {m.role}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {allowTeam ? (
                      <>
                        <select
                          value={m.projectRole}
                          onChange={(e) =>
                            changeRoleMut.mutate({
                              userId: m.userId,
                              role: e.target.value as TeamProjectRole,
                            })
                          }
                          className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium"
                        >
                          <option value="LEAD">Lead</option>
                          <option value="MEMBER">Member</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="xs"
                          icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                          onClick={() =>
                            setRemoveMemberTarget({
                              userId: m.userId,
                              fullName: m.fullName,
                            })
                          }
                        />
                      </>
                    ) : (
                      <StatusPill status={m.projectRole} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ---------- ACTIVITY TAB ---------- */}
      {tab === 'activity' && (
        <Card className="animate-enter p-5">
          {activityQuery.isLoading ? (
            <Skeleton className="h-40" />
          ) : (activityQuery.data?.items.length ?? 0) === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title="No activity recorded yet"
            />
          ) : (
            <div className="space-y-3">
              {activityQuery.data?.items.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3.5 text-xs"
                >
                  <Avatar name={a.actor.fullName} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong className="text-slate-900 dark:text-white">
                          {a.actor.fullName}
                        </strong>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          {humanizeEnum(a.type)}
                        </span>
                        {a.task && (
                          <button
                            type="button"
                            onClick={() => setOpenTaskId(a.task!.id)}
                            className="ml-1 font-medium text-brand-600 hover:underline dark:text-brand-400"
                          >
                            {a.task.title}
                          </button>
                        )}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(a.createdAt)}
                      </span>
                    </div>
                    {a.changes.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {a.changes.map((ch, idx) => (
                          <Badge key={idx} tone="slate">
                            {ch.field}:{' '}
                            {ch.field === 'description'
                              ? 'updated'
                              : `${ch.from ?? 'none'} → ${ch.to ?? 'none'}`}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Modals & Drawers */}
      <ProjectFormModal
        open={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
      />
      <CopyProjectModal
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        project={project}
      />
      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        project={project}
        task={editingTask}
        milestones={milestones}
      />
      <TaskDetailDrawer
        taskId={openTaskId}
        project={project}
        onClose={() => setOpenTaskId(null)}
        onEdit={(t) => {
          setOpenTaskId(null);
          setEditingTask(t);
          setTaskModalOpen(true);
        }}
      />

      <Modal
        open={msModalOpen}
        onClose={() => setMsModalOpen(false)}
        title={editingMs ? 'Edit Milestone' : 'New Milestone'}
      >
        <form onSubmit={handleSaveMs} className="space-y-4">
          <Field label="Name" required>
            <Input
              value={msName}
              onChange={(e) => setMsName(e.target.value)}
              maxLength={100}
              required
            />
          </Field>
          <Field label="Description">
            <Textarea
              value={msDesc}
              onChange={(e) => setMsDesc(e.target.value)}
              maxLength={2000}
            />
          </Field>
          <Field label="Due date">
            <Input
              type="date"
              value={msDue}
              onChange={(e) => setMsDue(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setMsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMsMut.isPending}>
              {editingMs ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addMembersOpen}
        onClose={() => setAddMembersOpen(false)}
        title="Add Team Members"
        description="Select one or more active users to add to this project."
      >
        <div className="space-y-4">
          <Field label="Project role">
            <Select
              value={newMemberRole}
              onChange={(e) =>
                setNewMemberRole(e.target.value as TeamProjectRole)
              }
            >
              <option value="LEAD">Lead (can manage tasks & milestones)</option>
              <option value="MEMBER">Member (comment & own task status)</option>
              <option value="VIEWER">Viewer (read-only)</option>
            </Select>
          </Field>
          <div className="max-h-60 space-y-1 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 p-2">
            {allUsersQuery.isLoading ? (
              <Skeleton className="h-24" />
            ) : pickableUsers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No more active users available to add.
              </p>
            ) : (
              pickableUsers.map((u) => {
                const checked = selectedUserIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedUserIds((prev) =>
                            checked
                              ? prev.filter((idVal) => idVal !== u.id)
                              : [...prev, u.id],
                          )
                        }
                        className="h-4 w-4 rounded accent-brand-600"
                      />
                      <Avatar name={u.fullName} size="xs" />
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">
                          {u.fullName}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {u.role.name}
                        </p>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setAddMembersOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={selectedUserIds.length === 0}
              loading={addMembersMut.isPending}
              onClick={() => addMembersMut.mutate()}
            >
              Add ({selectedUserIds.length})
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={() => archiveMut.mutate(!project.archived)}
        loading={archiveMut.isPending}
        variant={project.archived ? 'primary' : 'danger'}
        title={project.archived ? 'Restore project?' : 'Archive project?'}
        message={
          project.archived
            ? 'This project will become editable again.'
            : 'Archived projects are read-only until restored.'
        }
        confirmLabel={project.archived ? 'Restore' : 'Archive'}
      />

      <ConfirmDialog
        open={Boolean(completeMsTarget)}
        onClose={() => setCompleteMsTarget(null)}
        onConfirm={() =>
          completeMsTarget &&
          toggleMsMut.mutate({ id: completeMsTarget.id, completed: true })
        }
        loading={toggleMsMut.isPending}
        variant="primary"
        title="Complete milestone with open tasks?"
        message={`"${completeMsTarget?.name}" still has ${
          (completeMsTarget?.totalTasks ?? 0) -
          (completeMsTarget?.doneTasks ?? 0)
        } open task(s). Mark it completed anyway?`}
        confirmLabel="Complete anyway"
      />

      <ConfirmDialog
        open={Boolean(deleteMsTarget)}
        onClose={() => setDeleteMsTarget(null)}
        onConfirm={() =>
          deleteMsTarget && deleteMsMut.mutate(deleteMsTarget.id)
        }
        loading={deleteMsMut.isPending}
        title="Delete milestone?"
        message="Its tasks will stay in the project without a milestone."
        confirmLabel="Delete"
      />

      <ConfirmDialog
        open={Boolean(removeMemberTarget)}
        onClose={() => setRemoveMemberTarget(null)}
        onConfirm={() =>
          removeMemberTarget &&
          removeMemberMut.mutate(removeMemberTarget.userId)
        }
        loading={removeMemberMut.isPending}
        title="Remove team member?"
        message={`${removeMemberTarget?.fullName}'s open tasks in this project will become unassigned.`}
        confirmLabel="Remove"
      />
    </div>
  );
}
