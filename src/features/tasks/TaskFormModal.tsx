import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { projectsApi, tasksApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import {
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import type { MilestoneItem, ProjectItem, TaskItem, TaskPriority } from '@/types/api';

function TaskForm({
  project,
  task,
  milestones,
  onClose,
}: {
  project: ProjectItem;
  task?: TaskItem | null;
  milestones: MilestoneItem[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? 'MEDIUM',
  );
  const [assigneeId, setAssigneeId] = useState<string>(
    task?.assignee ? String(task.assignee.id) : '',
  );
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '');
  const [milestoneId, setMilestoneId] = useState<string>(
    task?.milestone ? String(task.milestone.id) : '',
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const membersQuery = useQuery({
    queryKey: ['project-members', project.id, 'all'],
    queryFn: () => projectsApi.listMembers(project.id, { size: 100 }),
  });

  // Assignee dropdown: project owner + active non-viewer team members.
  const assignees: Array<{ id: number; label: string }> = [
    { id: project.owner.id, label: `${project.owner.fullName} (Owner)` },
  ];
  for (const m of membersQuery.data?.items ?? []) {
    if (
      m.active &&
      m.projectRole !== 'VIEWER' &&
      !assignees.some((a) => a.id === m.userId)
    ) {
      assignees.push({
        id: m.userId,
        label: `${m.fullName} (${m.projectRole})`,
      });
    }
  }

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        priority,
        assigneeId: assigneeId ? Number(assigneeId) : null,
        dueDate: dueDate || null,
        milestoneId: milestoneId ? Number(milestoneId) : null,
      };
      return task
        ? tasksApi.update(task.id, payload)
        : tasksApi.create(project.id, payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['project-tasks', project.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['project-summary', project.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['milestones', project.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      if (task) {
        void queryClient.invalidateQueries({ queryKey: ['task', task.id] });
        void queryClient.invalidateQueries({
          queryKey: ['task-activity', task.id],
        });
      }
      toast.success(task ? 'Task updated' : 'Task created');
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.errors) setFieldErrors(err.errors);
      } else {
        setErrorMsg('Could not save task.');
      }
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});
    mutation.mutate();
  };

  return (
    <>
      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {errorMsg}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Title" error={fieldErrors.title} required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Design the home page"
            maxLength={200}
            required
          />
        </Field>
        <Field label="Description" error={fieldErrors.description}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details, acceptance criteria, notes..."
            maxLength={5000}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority" error={fieldErrors.priority}>
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </Select>
          </Field>
          <Field label="Assignee" error={fieldErrors.assigneeId}>
            <Select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Due date" error={fieldErrors.dueDate}>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </Field>
          <Field label="Milestone" error={fieldErrors.milestoneId}>
            <Select
              value={milestoneId}
              onChange={(e) => setMilestoneId(e.target.value)}
            >
              <option value="">No milestone</option>
              {milestones.map((ms) => (
                <option key={ms.id} value={ms.id}>
                  {ms.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {task ? 'Save task' : 'Create task'}
          </Button>
        </div>
      </form>
    </>
  );
}

export function TaskFormModal({
  open,
  onClose,
  project,
  task,
  milestones = [],
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectItem;
  task?: TaskItem | null;
  milestones?: MilestoneItem[];
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit Task' : 'New Task'}
      description={`Project: ${project.name}`}
      size="lg"
    >
      {open && (
        <TaskForm
          key={task ? `edit-${task.id}` : 'create'}
          project={project}
          task={task}
          milestones={milestones}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
