import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { projectsApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import { Button, Field, Input, Modal } from '@/components/ui';
import type { ProjectItem } from '@/types/api';

function CopyProjectForm({
  project,
  onClose,
}: {
  project: ProjectItem;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState(`${project.name} (Copy)`);
  const [startDate, setStartDate] = useState('');
  const [includeMembers, setIncludeMembers] = useState(true);
  const [includeTasks, setIncludeTasks] = useState(can(PERMISSIONS.TASK_VIEW));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      projectsApi.copy(project.id, {
        name: name.trim(),
        startDate: startDate || undefined,
        includeMembers,
        includeTasks,
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        `Copied! ${res.milestones} milestones, ${res.tasks} tasks, ${res.members} members.`,
      );
      onClose();
      navigate(`/projects/${res.project.id}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Copy failed.');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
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
        <Field label="New project name" required>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
          />
        </Field>
        <Field
          label="New start date"
          hint="All milestone and task dates shift relative to this start date."
        >
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </Field>
        <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeMembers}
              onChange={(e) => setIncludeMembers(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-600"
            />
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Include team members and their roles
            </span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeTasks}
              disabled={!can(PERMISSIONS.TASK_VIEW)}
              onChange={(e) => setIncludeTasks(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-600"
            />
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Include tasks and milestones
            </span>
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Create copy
          </Button>
        </div>
      </form>
    </>
  );
}

export function CopyProjectModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: ProjectItem | null;
}) {
  return (
    <Modal
      open={open && Boolean(project)}
      onClose={onClose}
      title="Copy Project as Template"
      description={
        project
          ? `Create a new project based on "${project.name}". Tasks start as TODO without assignees.`
          : undefined
      }
      size="md"
    >
      {project && (
        <CopyProjectForm
          key={project.id}
          project={project}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
