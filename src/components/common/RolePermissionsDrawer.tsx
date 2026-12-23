import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { rolesApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import { isNotAvailableYetError } from '@/utils/format';
import { ErrorState, Skeleton } from '@/components/ui';
import { PermissionDrawer } from '@/components/common/PermissionDrawer';
import type { RoleItem } from '@/types/api';

async function savePermissions(
  roleId: number,
  before: Set<number>,
  after: number[],
): Promise<void> {
  try {
    await rolesApi.savePermissions(roleId, after);
  } catch (err) {
    if (!isNotAvailableYetError(err)) throw err;
    // Older servers cannot save the whole list: send only the differences.
    const added = after.filter((id) => !before.has(id));
    if (added.length) await rolesApi.assignPermissions(roleId, added);
    for (const id of before) {
      if (!after.includes(id)) await rolesApi.revokePermission(roleId, id);
    }
  }
}

/** Permissions of a role. Mount with key={role.id}. */
export function RolePermissionsDrawer({
  role,
  onClose,
}: {
  role: RoleItem;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canManage = can(PERMISSIONS.ROLE_PERMISSION_MANAGE);
  const [changes, setChanges] = useState<Record<number, boolean>>({});

  const allQuery = useQuery({
    queryKey: ['permissions', 'all'],
    queryFn: rolesApi.listAllPermissions,
  });
  const roleQuery = useQuery({
    queryKey: ['roles', role.id, 'permissions'],
    queryFn: () => rolesApi.getPermissions(role.id),
  });

  const saved = new Set((roleQuery.data ?? []).map((p) => p.id));
  const rows = Object.values(allQuery.data ?? {})
    .flat()
    .map((p) => {
      const checked = changes[p.id] ?? saved.has(p.id);
      return {
        ...p,
        checked,
        // Only permissions you hold yourself can be added.
        disabled: !canManage || (!checked && !saved.has(p.id) && !can(p.code)),
      };
    });

  const saveMut = useMutation({
    mutationFn: () =>
      savePermissions(
        role.id,
        saved,
        rows.filter((r) => r.checked).map((r) => r.id),
      ),
    onSuccess: () => toast.success(`Permissions saved for ${role.name}`),
    onError: (err) => toast.error(getErrorMessage(err)),
    onSettled: async (_data, err) => {
      await queryClient.invalidateQueries({
        queryKey: ['roles', role.id, 'permissions'],
      });
      if (!err) setChanges({});
    },
  });

  const failed = [allQuery, roleQuery].find((q) => q.isError);

  return (
    <PermissionDrawer
      title={`Permissions: ${role.name}`}
      subtitle="Applies to every user with this role from their next request."
      rows={rows}
      status={
        failed ? (
          <ErrorState error={failed.error} onRetry={() => failed.refetch()} />
        ) : allQuery.isLoading || roleQuery.isLoading ? (
          <Skeleton className="h-64" />
        ) : undefined
      }
      changeCount={rows.filter((r) => r.checked !== saved.has(r.id)).length}
      saving={saveMut.isPending}
      onToggle={(row, next) =>
        setChanges((prev) => ({ ...prev, [row.id]: next }))
      }
      onDiscard={() => setChanges({})}
      onSave={() => saveMut.mutate()}
      onClose={onClose}
    />
  );
}
