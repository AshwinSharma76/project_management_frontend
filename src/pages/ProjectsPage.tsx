import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  Copy,
  FolderKanban,
  LayoutGrid,
  List,
  Pencil,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { projectsApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import {
  canArchiveProject,
  canEditProject,
  PERMISSIONS,
} from '@/utils/permissions';
import { formatDate } from '@/utils/format';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  StatusPill,
} from '@/components/ui';
import { ProjectFormModal } from '@/features/projects/ProjectFormModal';
import { CopyProjectModal } from '@/features/projects/CopyProjectModal';
import type { ProjectItem, ProjectStatus } from '@/types/api';

const STATUS_ACCENT: Record<ProjectStatus, string> = {
  PLANNED: 'bg-slate-400',
  ACTIVE: 'bg-emerald-500',
  ON_HOLD: 'bg-amber-500',
  COMPLETED: 'bg-brand-600',
};

export function ProjectsPage() {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();

  const [searchParams] = useSearchParams();
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [status, setStatus] = useState<string>(
    () => searchParams.get('status') ?? '',
  );
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [copyTarget, setCopyTarget] = useState<ProjectItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProjectItem | null>(null);

  const query = useQuery({
    queryKey: [
      'projects',
      { page, search: debouncedSearch, status, archived, size: 12 },
    ],
    queryFn: () =>
      projectsApi.list({
        page,
        size: 12,
        search: debouncedSearch || undefined,
        status: (status || undefined) as ProjectStatus | undefined,
        archived,
        sort: 'createdAt,desc',
      }),
  });

  const archiveMut = useMutation({
    mutationFn: ({ id, next }: { id: number; next: boolean }) =>
      projectsApi.archive(id, next),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(vars.next ? 'Project archived' : 'Project restored');
      setArchiveTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Manage active projects, templates, timelines, and archives."
        actions={
          can(PERMISSIONS.PROJECT_CREATE) && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              New Project
            </Button>
          )
        }
      />

      {/* Toolbar */}
      <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(0);
            }}
            placeholder="Search projects..."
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
            <option value="PLANNED">Planned</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </Select>
          <button
            type="button"
            onClick={() => {
              setArchived((prev) => !prev);
              setPage(0);
            }}
            className={`inline-flex h-9.5 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              archived
                ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            {archived ? 'Showing Archived' : 'Archived'}
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setView('grid')}
            aria-label="Grid view"
            className={`rounded-lg p-1.5 transition-colors ${
              view === 'grid'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            aria-label="List view"
            className={`rounded-lg p-1.5 transition-colors ${
              view === 'list'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </Card>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title={archived ? 'No archived projects' : 'No projects found'}
          description={
            archived
              ? 'Archived projects will appear here.'
              : 'Try adjusting your filters or create a new project.'
          }
          action={
            !archived &&
            can(PERMISSIONS.PROJECT_CREATE) && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Create Project
              </Button>
            )
          }
        />
      ) : view === 'grid' ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p, idx) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.2) }}
              >
                <Card
                  spotlight
                  className="group flex h-full flex-col justify-between overflow-hidden p-5 transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 dark:hover:border-brand-500/40 hover:shadow-lg hover:shadow-brand-900/5"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 top-0 h-1 origin-left scale-x-[0.18] transition-transform duration-300 group-hover:scale-x-100 ${STATUS_ACCENT[p.status]}`}
                  />
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <StatusPill status={p.status} />
                      <div className="flex items-center gap-1">
                        {p.myRole && <StatusPill status={p.myRole} />}
                        {p.archived && <Badge tone="amber">Archived</Badge>}
                      </div>
                    </div>
                    <Link
                      to={`/projects/${p.id}`}
                      className="mt-3 block text-base font-semibold text-slate-900 after:absolute after:inset-0 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400"
                    >
                      {p.name}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {p.description || 'No description added.'}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar name={p.owner.fullName} size="xs" />
                      <div className="min-w-0 text-[11px] leading-tight">
                        <p className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {p.owner.fullName}
                        </p>
                        <p className="inline-flex items-center gap-1 text-slate-400">
                          <Calendar className="h-3 w-3" />
                          {p.endDate ? formatDate(p.endDate) : 'No end date'}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 flex items-center gap-0.5">
                      {can(PERMISSIONS.PROJECT_CREATE) && (
                        <button
                          type="button"
                          onClick={() => setCopyTarget(p)}
                          title="Copy as template"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canEditProject(user, p) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(p);
                            setFormOpen(true);
                          }}
                          title="Edit project"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canArchiveProject(user, p) && (
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(p)}
                          title={p.archived ? 'Restore project' : 'Archive project'}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-500/10"
                        >
                          {p.archived ? (
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
          {query.data && query.data.totalPages > 1 && (
            <Card className="mt-4 overflow-hidden">
              <Pagination
                page={query.data.page}
                totalPages={query.data.totalPages}
                totalItems={query.data.totalItems}
                size={query.data.size}
                onPageChange={setPage}
              />
            </Card>
          )}
        </>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Timeline</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {items.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/projects/${p.id}`}
                        className="font-semibold text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-400"
                      >
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={p.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2 text-xs">
                        <Avatar name={p.owner.fullName} size="xs" />
                        <span>{p.owner.fullName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {p.myRole ? <StatusPill status={p.myRole} /> : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {p.startDate ? formatDate(p.startDate) : '—'} →{' '}
                      {p.endDate ? formatDate(p.endDate) : '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {can(PERMISSIONS.PROJECT_CREATE) && (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={<Copy className="h-3.5 w-3.5" />}
                            onClick={() => setCopyTarget(p)}
                          />
                        )}
                        {canEditProject(user, p) && (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setEditing(p);
                              setFormOpen(true);
                            }}
                          />
                        )}
                        {canArchiveProject(user, p) && (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={
                              p.archived ? (
                                <ArchiveRestore className="h-3.5 w-3.5" />
                              ) : (
                                <Archive className="h-3.5 w-3.5" />
                              )
                            }
                            onClick={() => setArchiveTarget(p)}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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

      <ProjectFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        project={editing}
      />
      <CopyProjectModal
        open={Boolean(copyTarget)}
        onClose={() => setCopyTarget(null)}
        project={copyTarget}
      />
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() =>
          archiveTarget &&
          archiveMut.mutate({
            id: archiveTarget.id,
            next: !archiveTarget.archived,
          })
        }
        loading={archiveMut.isPending}
        variant={archiveTarget?.archived ? 'primary' : 'danger'}
        title={
          archiveTarget?.archived ? 'Restore project?' : 'Archive project?'
        }
        message={
          archiveTarget?.archived
            ? `"${archiveTarget.name}" will become editable again.`
            : `"${archiveTarget?.name}" will become read-only until restored.`
        }
        confirmLabel={archiveTarget?.archived ? 'Restore' : 'Archive'}
      />
    </div>
  );
}
