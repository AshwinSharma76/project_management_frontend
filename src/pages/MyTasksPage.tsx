import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/useDebounce';
import { tasksApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { celebrate } from '@/utils/effects';
import { formatDate, isOverdueDate } from '@/utils/format';
import {
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  StatusPill,
} from '@/components/ui';
import { TaskDetailDrawer } from '@/features/tasks/TaskDetailDrawer';
import type { TaskPriority, TaskStatus } from '@/types/api';

export function MyTasksPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [sort, setSort] = useState('dueDate,asc');
  const [page, setPage] = useState(0);
  const [openTaskId, setOpenTaskId] = useState<number | null>(null);

  const query = useQuery({
    queryKey: [
      'tasks',
      'my',
      { page, search: debouncedSearch, status, priority, sort },
    ],
    queryFn: () =>
      tasksApi.listMy({
        page,
        size: 20,
        search: debouncedSearch || undefined,
        status: (status || undefined) as TaskStatus | undefined,
        priority: (priority || undefined) as TaskPriority | undefined,
        sort,
      }),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, next }: { id: number; next: TaskStatus }) =>
      tasksApi.changeStatus(id, next),
    onSuccess: (_, { next }) => {
      if (next === 'DONE') celebrate();
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader
        title="My Tasks"
        description="All tasks assigned to you across active projects."
      />

      <Card className="mb-5 flex flex-wrap items-center gap-2.5 p-3.5">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
          placeholder="Search tasks or project..."
          className="w-full sm:w-64"
        />
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(0);
          }}
          className="w-36"
        >
          <option value="">All statuses</option>
          <option value="TODO">Todo</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="IN_REVIEW">In Review</option>
          <option value="DONE">Done</option>
        </Select>
        <Select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(0);
          }}
          className="w-36"
        >
          <option value="">All priorities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </Select>
        <Select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(0);
          }}
          className="w-48"
        >
          <option value="dueDate,asc">Due date (earliest)</option>
          <option value="priority,desc">Priority (high first)</option>
          <option value="updatedAt,desc">Recently updated</option>
          <option value="title,asc">Title (A–Z)</option>
        </Select>
      </Card>

      {query.isLoading ? (
        <Skeleton className="h-72" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="No tasks found"
          description="You don't have any matching tasks right now."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {items.map((t) => {
                  const overdue = t.status !== 'DONE' && isOverdueDate(t.dueDate);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => setOpenTaskId(t.id)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                        {t.title}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {t.project.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill status={t.priority} />
                      </td>
                      <td
                        className={`px-4 py-3.5 text-xs ${
                          overdue
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {formatDate(t.dueDate)}
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={t.status}
                          disabled={statusMut.isPending}
                          onChange={(e) =>
                            statusMut.mutate({
                              id: t.id,
                              next: e.target.value as TaskStatus,
                            })
                          }
                          className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium"
                        >
                          <option value="TODO">Todo</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="IN_REVIEW">In Review</option>
                          <option value="DONE">Done</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {query.data && (
            <Pagination
              page={query.data.page}
              totalPages={query.data.totalPages}
              totalItems={query.data.totalItems}
              size={query.data.size}
              onPageChange={setPage}
            />
          )}
        </Card>
      )}

      <TaskDetailDrawer
        taskId={openTaskId}
        onClose={() => setOpenTaskId(null)}
      />
    </div>
  );
}
