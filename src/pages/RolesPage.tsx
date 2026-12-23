import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { rolesApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  Switch,
  Textarea,
} from '@/components/ui';
import { RolePermissionsDrawer } from '@/components/common/RolePermissionsDrawer';
import type { RoleItem } from '@/types/api';

export function RolesPage() {
  const { user, can } = useAuth();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RoleItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('4');

  const [permRole, setPermRole] = useState<RoleItem | null>(null);
  const [deleteRole, setDeleteRole] = useState<RoleItem | null>(null);

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: () => rolesApi.list({ size: 100 }),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        level: Number(level),
      };
      return editing
        ? rolesApi.update(editing.id, payload)
        : rolesApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(editing ? 'Role updated' : 'Role created');
      setModalOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      rolesApi.changeStatus(id, active),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success('Role status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) => rolesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success('Role deleted');
      setDeleteRole(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveMut.mutate();
  };

  return (
    <div>
      <PageHeader
        title="Roles & Permissions"
        description="Configure custom roles and granular module permissions."
        actions={
          can(PERMISSIONS.ROLE_CREATE) && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditing(null);
                setName('');
                setDescription('');
                setLevel(String((user?.level ?? 1) + 1));
                setModalOpen(true);
              }}
            >
              New Role
            </Button>
          )
        }
      />

      {rolesQuery.isLoading ? (
        <Skeleton className="h-60" />
      ) : rolesQuery.isError ? (
        <ErrorState
          error={rolesQuery.error}
          onRetry={() => rolesQuery.refetch()}
        />
      ) : (rolesQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No roles visible"
          description="You can only view roles below your own level."
        />
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rolesQuery.data?.items.map((r) => (
            <Card
              key={r.id}
              spotlight
              className="flex flex-col justify-between p-5 gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.name}
                    </h3>
                    <Badge tone="blue">Level {r.level}</Badge>
                  </div>
                  <Switch
                    checked={r.active}
                    disabled={!can(PERMISSIONS.ROLE_STATUS)}
                    onChange={(next) =>
                      statusMut.mutate({ id: r.id, active: next })
                    }
                    label={`Toggle ${r.name}`}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {r.description || 'No description'}
                </p>
              </div>
              <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <Button
                  variant="secondary"
                  size="xs"
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  onClick={() => setPermRole(r)}
                >
                  Permissions
                </Button>
                {can(PERMISSIONS.ROLE_UPDATE) && (
                  <Button
                    variant="ghost"
                    size="xs"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setEditing(r);
                      setName(r.name);
                      setDescription(r.description ?? '');
                      setLevel(String(r.level));
                      setModalOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                )}
                {can(PERMISSIONS.ROLE_DELETE) && (
                  <Button
                    variant="ghost"
                    size="xs"
                    className="ml-auto"
                    title="Delete role"
                    aria-label={`Delete ${r.name}`}
                    icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                    onClick={() => setDeleteRole(r)}
                  />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Role' : 'Create Role'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Name" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              required
            />
          </Field>
          <Field
            label="Level"
            hint={`Must be greater than your level (${user?.level ?? 1})`}
            required
          >
            <Input
              type="number"
              min={(user?.level ?? 1) + 1}
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              required
            />
          </Field>
          <Field label="Description">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={255}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMut.isPending}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      {permRole && (
        <RolePermissionsDrawer
          key={permRole.id}
          role={permRole}
          onClose={() => setPermRole(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteRole)}
        onClose={() => setDeleteRole(null)}
        onConfirm={() => deleteRole && deleteMut.mutate(deleteRole.id)}
        title="Delete role?"
        message={`"${deleteRole?.name ?? ''}" is deleted for good. Users must be moved to another role first.`}
        confirmLabel="Delete role"
        loading={deleteMut.isPending}
      />
    </div>
  );
}
