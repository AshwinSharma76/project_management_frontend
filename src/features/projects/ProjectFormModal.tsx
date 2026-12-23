import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { projectsApi, usersApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import {
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import type { ProjectItem, ProjectStatus } from '@/types/api';

function ProjectForm({
  project,
  onClose,
}: {
  project?: ProjectItem | null;
  onClose: () => void;
}) {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [ownerId, setOwnerId] = useState<string>(
    project ? String(project.owner.id) : user ? String(user.id) : '',
  );
  const [startDate, setStartDate] = useState(project?.startDate ?? '');
  const [endDate, setEndDate] = useState(project?.endDate ?? '');
  const [status, setStatus] = useState<ProjectStatus>(
    project?.status ?? 'PLANNED',
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', 'owners-dropdown'],
    queryFn: () => usersApi.list({ active: true, size: 100 }),
    enabled: can(PERMISSIONS.USER_VIEW),
  });

  // GET /users never returns yourself, so include `me` in owner options.
  const ownerOptions: Array<{ id: number; label: string }> = [];
  if (user) {
    ownerOptions.push({ id: user.id, label: `${user.fullName} (You)` });
  }
  if (project && project.owner.id !== user?.id) {
    ownerOptions.push({
      id: project.owner.id,
      label: project.owner.fullName,
    });
  }
  for (const u of usersQuery.data?.items ?? []) {
    if (!ownerOptions.some((opt) => opt.id === u.id)) {
      ownerOptions.push({ id: u.id, label: `${u.fullName} (@${u.username})` });
    }
  }

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        ownerId: ownerId ? Number(ownerId) : undefined,
        startDate: startDate || null,
        endDate: endDate || null,
        status,
      };
      return project
        ? projectsApi.update(project.id, payload)
        : projectsApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      if (project) {
        void queryClient.invalidateQueries({ queryKey: ['project', project.id] });
        void queryClient.invalidateQueries({
          queryKey: ['project-summary', project.id],
        });
      }
      toast.success(project ? 'Project updated' : 'Project created');
      onClose();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.errors) setFieldErrors(err.errors);
      } else {
        setErrorMsg('Could not save project.');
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
        <Field label="Project name" error={fieldErrors.name} required>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Website Redesign"
            maxLength={100}
            required
          />
        </Field>
        <Field label="Description" error={fieldErrors.description}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this project about?"
            maxLength={2000}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Owner" error={fieldErrors.ownerId}>
            <Select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
            >
              {ownerOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status" error={fieldErrors.status}>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              <option value="PLANNED">Planned</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" error={fieldErrors.startDate}>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Field>
          <Field label="End date" error={fieldErrors.endDate}>
            <Input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </>
  );
}

export function ProjectFormModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project?: ProjectItem | null;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? 'Edit Project' : 'New Project'}
      description={
        project
          ? 'Update project details, dates, owner, and status.'
          : 'Create a new project to organize tasks and milestones.'
      }
      size="lg"
    >
      {open && (
        <ProjectForm
          key={project ? `edit-${project.id}` : 'create'}
          project={project}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
