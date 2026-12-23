import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { usersApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import { isNotAvailableYetError } from '@/utils/format';
import { Badge, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import {
  PermissionDrawer,
  type PermissionRow,
} from '@/components/common/PermissionDrawer';
import type { UserItem } from '@/types/api';

/** Permissions of one user beyond the role. Mount with key={user.id}. */
export function UserAccessDrawer({
  user,
  onClose,
}: {
  user: UserItem;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canManage = can(PERMISSIONS.USER_ACCESS_MANAGE);
  // Permission id -> new custom value; null follows the role again
  const [changes, setChanges] = useState<Record<number, boolean | null>>({});

  const queryKey = ['users', user.id, 'permissions'];
  const accessQuery = useQuery({
    queryKey,
    queryFn: () => usersApi.getAccess(user.id),
  });

  const permissions = (accessQuery.data?.permissions ?? []).map((p) => ({
    ...p,
    saved: p.custom,
    custom: p.id in changes ? changes[p.id] : p.custom,
  }));

  const saveMut = useMutation({
    // Both lists replace everything saved before, so always send them complete.
    mutationFn: () =>
      usersApi.saveAccess(user.id, {
        given: permissions.filter((p) => p.custom === true).map((p) => p.id),
        taken: permissions.filter((p) => p.custom === false).map((p) => p.id),
      }),
    onSuccess: (access) => {
      queryClient.setQueryData(queryKey, access);
      setChanges({});
      toast.success(`Access saved for ${user.fullName}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const setCustom = (id: number, custom: boolean | null) =>
    setChanges((prev) => ({ ...prev, [id]: custom }));

  const rows: PermissionRow[] = permissions.map((p) => {
    const checked = p.custom ?? p.fromRole;
    return {
      ...p,
      checked,
      // Only permissions you hold yourself can be given.
      disabled: !canManage || (!checked && !p.fromRole && !can(p.code)),
      note: p.custom !== null && (
        <>
          <Badge tone={p.custom ? 'emerald' : 'rose'}>
            {p.custom ? 'Given' : 'Taken'}
          </Badge>
          {canManage && (
            <button
              type="button"
              title="Follow the role again"
              aria-label={`${p.code}: follow the role again`}
              disabled={saveMut.isPending}
              onClick={() => setCustom(p.id, null)}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </>
      ),
    };
  });

  return (
    <PermissionDrawer
      title={`Access: ${user.fullName}`}
      subtitle={`Role: ${user.role.name}. Changes here affect only this user and stay when the role changes.`}
      rows={rows}
      status={
        accessQuery.isLoading ? (
          <Skeleton className="h-64" />
        ) : isNotAvailableYetError(accessQuery.error) ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="Not available yet"
            description="The server does not support access per user yet. It will work after the next backend update."
          />
        ) : accessQuery.isError ? (
          <ErrorState
            error={accessQuery.error}
            onRetry={() => accessQuery.refetch()}
          />
        ) : undefined
      }
      changeCount={permissions.filter((p) => p.custom !== p.saved).length}
      saving={saveMut.isPending}
      onToggle={(row, next) => {
        const fromRole = permissions.find((p) => p.id === row.id)?.fromRole;
        setCustom(row.id, next === fromRole ? null : next);
      }}
      onDiscard={() => setChanges({})}
      onSave={() => saveMut.mutate()}
      onClose={onClose}
    />
  );
}
