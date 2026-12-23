import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AtSign,
  Calendar,
  Flag,
  History,
  MessageSquare,
  Pencil,
  Reply,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { commentsApi, projectsApi, tasksApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { celebrate } from '@/utils/effects';
import {
  canChangeTaskStatus,
  canCommentOnProject,
  canUpdateTask,
  PERMISSIONS,
} from '@/utils/permissions';
import {
  formatDate,
  formatRelativeTime,
  humanizeEnum,
  isOverdueDate,
} from '@/utils/format';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusPill,
  Tabs,
  Textarea,
} from '@/components/ui';
import type {
  CommentItem,
  ProjectItem,
  TaskItem,
  TaskStatus,
  UserRef,
} from '@/types/api';

export function TaskDetailDrawer({
  taskId,
  project,
  onClose,
  onEdit,
}: {
  taskId: number | null;
  project?: ProjectItem | null;
  onClose: () => void;
  onEdit?: (task: TaskItem) => void;
}) {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'comments' | 'activity'>('comments');
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [mentionedIds, setMentionedIds] = useState<number[]>([]);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [editingComment, setEditingComment] = useState<CommentItem | null>(null);
  const [editText, setEditText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CommentItem | null>(null);

  const taskQuery = useQuery({
    queryKey: ['task', taskId],
    queryFn: () => tasksApi.get(taskId!),
    enabled: Boolean(taskId),
  });

  const resolvedProjectId = project?.id ?? taskQuery.data?.project.id;

  const projectQuery = useQuery({
    queryKey: ['project', resolvedProjectId],
    queryFn: () => projectsApi.get(resolvedProjectId!),
    enabled: Boolean(resolvedProjectId && !project && can(PERMISSIONS.PROJECT_VIEW)),
  });

  const activeProject = project ?? projectQuery.data ?? null;

  const membersQuery = useQuery({
    queryKey: ['project-members', resolvedProjectId, 'all'],
    queryFn: () => projectsApi.listMembers(resolvedProjectId!, { size: 100 }),
    enabled: Boolean(resolvedProjectId && taskId),
  });

  const commentsQuery = useQuery({
    queryKey: ['comments', taskId],
    queryFn: () => commentsApi.list(taskId!, { size: 100 }),
    enabled: Boolean(taskId && tab === 'comments'),
  });

  const activityQuery = useQuery({
    queryKey: ['task-activity', taskId],
    queryFn: () => tasksApi.activity(taskId!, { size: 50 }),
    enabled: Boolean(taskId && tab === 'activity'),
  });

  const task = taskQuery.data;

  const statusMut = useMutation({
    mutationFn: (status: TaskStatus) => tasksApi.changeStatus(taskId!, status),
    onSuccess: (_, status) => {
      if (status === 'DONE') celebrate();
      void queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      void queryClient.invalidateQueries({ queryKey: ['project-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['project-summary'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      toast.success('Status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const addCommentMut = useMutation({
    mutationFn: () =>
      commentsApi.add(taskId!, {
        text: commentText.trim(),
        parentId: replyTo?.parentId ?? replyTo?.id,
        mentionedUserIds: mentionedIds.length > 0 ? mentionedIds : undefined,
      }),
    onSuccess: () => {
      setCommentText('');
      setReplyTo(null);
      setMentionedIds([]);
      setShowMentionPicker(false);
      void queryClient.invalidateQueries({ queryKey: ['comments', taskId] });
      void queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      toast.success('Comment posted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const editCommentMut = useMutation({
    mutationFn: () =>
      commentsApi.update(editingComment!.id, {
        text: editText.trim(),
      }),
    onSuccess: () => {
      setEditingComment(null);
      setEditText('');
      void queryClient.invalidateQueries({ queryKey: ['comments', taskId] });
      toast.success('Comment updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteCommentMut = useMutation({
    mutationFn: (id: number) => commentsApi.remove(id),
    onSuccess: () => {
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['comments', taskId] });
      void queryClient.invalidateQueries({ queryKey: ['task-activity', taskId] });
      toast.success('Comment deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const mentionCandidates: UserRef[] = [];
  if (activeProject?.owner) {
    mentionCandidates.push(activeProject.owner);
  }
  for (const m of membersQuery.data?.items ?? []) {
    if (
      m.active &&
      !mentionCandidates.some((c) => c.id === m.userId) &&
      m.userId !== user?.id
    ) {
      mentionCandidates.push({
        id: m.userId,
        fullName: m.fullName,
        username: m.username,
      });
    }
  }

  const handleInsertMention = (candidate: UserRef) => {
    setCommentText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${candidate.fullName.split(' ')[0]} `);
    setMentionedIds((prev) =>
      prev.includes(candidate.id) ? prev : [...prev, candidate.id],
    );
    setShowMentionPicker(false);
  };

  const handlePostComment = (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addCommentMut.mutate();
  };

  const canComment = activeProject
    ? canCommentOnProject(user, activeProject)
    : can(PERMISSIONS.TASK_COMMENT);
  const canEdit = activeProject ? canUpdateTask(user, activeProject) : false;
  const canChangeStatus = task
    ? canChangeTaskStatus(user, activeProject, task)
    : false;

  const renderComment = (c: CommentItem, isReply = false) => {
    const isAuthor = c.author.id === user?.id;
    const isEditing = editingComment?.id === c.id;
    return (
      <div
        key={c.id}
        className={`rounded-2xl border border-slate-200/70 dark:border-slate-800 p-3.5 ${
          isReply ? 'ml-8 bg-slate-50/70 dark:bg-slate-800/40' : 'bg-white dark:bg-slate-900'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Avatar name={c.author.fullName} size="xs" />
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {c.author.fullName}
              </span>
              <span className="ml-1.5 text-[11px] text-slate-400">
                {formatRelativeTime(c.createdAt)}
                {c.editedAt && !c.deleted && ' • edited'}
              </span>
            </div>
          </div>
          {!c.deleted && canComment && (
            <div className="flex items-center gap-1">
              {!isReply && (
                <button
                  type="button"
                  onClick={() => setReplyTo(c)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  title="Reply"
                >
                  <Reply className="h-3.5 w-3.5" />
                </button>
              )}
              {isAuthor && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingComment(c);
                      setEditText(c.text ?? '');
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {c.deleted ? (
          <p className="mt-2 text-xs italic text-slate-400">
            This comment was deleted.
          </p>
        ) : isEditing ? (
          <div className="mt-2 space-y-2">
            <Textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="min-h-[64px] text-xs"
            />
            <div className="flex justify-end gap-1.5">
              <Button
                variant="secondary"
                size="xs"
                onClick={() => setEditingComment(null)}
              >
                Cancel
              </Button>
              <Button
                size="xs"
                loading={editCommentMut.isPending}
                onClick={() => editCommentMut.mutate()}
              >
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
            {c.text}
          </p>
        )}

        {c.replies && c.replies.length > 0 && (
          <div className="mt-3 space-y-2">
            {c.replies.map((r) => renderComment(r, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <Drawer
        open={Boolean(taskId)}
        onClose={onClose}
        title={task?.title ?? 'Task Details'}
        subtitle={
          task ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>{task.project.name}</span>
              <StatusPill status={task.priority} />
              {task.milestone && <Badge tone="cyan">{task.milestone.name}</Badge>}
            </div>
          ) : undefined
        }
      >
        {taskQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-40" />
          </div>
        ) : taskQuery.isError ? (
          <ErrorState
            error={taskQuery.error}
            onRetry={() => taskQuery.refetch()}
          />
        ) : task ? (
          <div className="space-y-6">
            {/* Meta controls */}
            <div className="grid gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 sm:grid-cols-2">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Status
                </span>
                <div>
                  {canChangeStatus ? (
                    <select
                      value={task.status}
                      disabled={statusMut.isPending}
                      onChange={(e) =>
                        statusMut.mutate(e.target.value as TaskStatus)
                      }
                      className="h-8.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <option value="TODO">Todo</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="IN_REVIEW">In Review</option>
                      <option value="DONE">Done</option>
                    </select>
                  ) : (
                    <StatusPill status={task.status} />
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <User className="h-3 w-3" /> Assignee
                </span>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
                  {task.assignee ? (
                    <>
                      <Avatar name={task.assignee.fullName} size="xs" />
                      <span>{task.assignee.fullName}</span>
                    </>
                  ) : (
                    <span className="text-slate-400">Unassigned</span>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Calendar className="h-3 w-3" /> Due date
                </span>
                <p
                  className={`text-xs font-medium ${
                    task.status !== 'DONE' && isOverdueDate(task.dueDate)
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {formatDate(task.dueDate)}
                </p>
              </div>
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Flag className="h-3 w-3" /> Created by
                </span>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
                  {task.createdBy.fullName}
                </p>
              </div>
            </div>

            {canEdit && onEdit && (
              <div className="flex justify-end">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => onEdit(task)}
                >
                  Edit task
                </Button>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Description
              </h3>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {task.description || 'No description provided.'}
              </p>
            </div>

            {/* Tabs */}
            <Tabs
              layoutId="task-drawer-tabs"
              active={tab}
              onChange={setTab}
              items={[
                {
                  key: 'comments',
                  label: 'Comments',
                  icon: <MessageSquare className="h-3.5 w-3.5" />,
                  badge: commentsQuery.data?.totalItems,
                },
                {
                  key: 'activity',
                  label: 'Activity',
                  icon: <History className="h-3.5 w-3.5" />,
                },
              ]}
            />

            {tab === 'comments' ? (
              <div className="space-y-4">
                {canComment && (
                  <form onSubmit={handlePostComment} className="space-y-2">
                    {replyTo && (
                      <div className="flex items-center justify-between rounded-xl bg-brand-50 dark:bg-brand-500/10 px-3 py-1.5 text-xs text-brand-700 dark:text-brand-300">
                        <span>
                          Replying to <strong>{replyTo.author.fullName}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplyTo(null)}
                          className="font-semibold hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    <Textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write a comment... Use @ to mention teammates"
                      maxLength={2000}
                      className="min-h-[76px]"
                    />
                    <div className="relative flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="xs"
                          icon={<AtSign className="h-3.5 w-3.5" />}
                          onClick={() => setShowMentionPicker((v) => !v)}
                        >
                          Mention
                        </Button>
                        {mentionedIds.length > 0 && (
                          <span className="text-[11px] text-slate-500">
                            {mentionedIds.length} mentioned
                          </span>
                        )}
                      </div>
                      <Button
                        type="submit"
                        size="sm"
                        loading={addCommentMut.isPending}
                        disabled={!commentText.trim()}
                        icon={<Send className="h-3.5 w-3.5" />}
                      >
                        Post
                      </Button>

                      {showMentionPicker && mentionCandidates.length > 0 && (
                        <div className="absolute left-0 top-9 z-20 max-h-48 w-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shadow-xl">
                          {mentionCandidates.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleInsertMention(c)}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Avatar name={c.fullName} size="xs" />
                              <span className="truncate font-medium">
                                {c.fullName}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </form>
                )}

                {commentsQuery.isLoading ? (
                  <Skeleton className="h-24" />
                ) : (commentsQuery.data?.items.length ?? 0) === 0 ? (
                  <EmptyState
                    icon={<MessageSquare className="h-5 w-5" />}
                    title="No comments yet"
                    description="Start the discussion with your team."
                  />
                ) : (
                  <div className="space-y-3">
                    {commentsQuery.data?.items.map((c) => renderComment(c))}
                  </div>
                )}
              </div>
            ) : activityQuery.isLoading ? (
              <Skeleton className="h-28" />
            ) : (activityQuery.data?.items.length ?? 0) === 0 ? (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="No activity yet"
              />
            ) : (
              <div className="space-y-2.5">
                {activityQuery.data?.items.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {a.actor.fullName}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {humanizeEnum(a.type)}
                    </p>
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
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteCommentMut.mutate(deleteTarget.id)}
        loading={deleteCommentMut.isPending}
        title="Delete comment?"
        message="The comment text will be permanently removed."
        confirmLabel="Delete"
      />
    </>
  );
}
