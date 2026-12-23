import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightLeft,
  Briefcase,
  KeyRound,
  Pencil,
  Plus,
  Shield,
  ShieldCheck,
  Users as UsersIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { departmentsApi, rolesApi, shiftsApi, usersApi } from '@/services/api';
import { ApiError, getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  Switch,
} from '@/components/ui';
import { DeactivateUserDialog } from '@/components/common/DeactivateUserDialog';
import { UserAccessDrawer } from '@/components/common/UserAccessDrawer';
import type { UserItem } from '@/types/api';

export function UsersPage() {
  const { can } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [activeFilter, setActiveFilter] = useState<string>('');
  const [page, setPage] = useState(0);

  // User create/edit modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Employment modal
  const [empUser, setEmpUser] = useState<UserItem | null>(null);
  const [deptId, setDeptId] = useState('');
  const [mgrId, setMgrId] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [shiftId, setShiftId] = useState('');

  // Role & password reset modals
  const [roleUser, setRoleUser] = useState<UserItem | null>(null);
  const [newRoleId, setNewRoleId] = useState('');
  const [accessUser, setAccessUser] = useState<UserItem | null>(null);
  const [handoverUser, setHandoverUser] = useState<UserItem | null>(null);
  const [pwdUser, setPwdUser] = useState<UserItem | null>(null);
  const [newPwd, setNewPwd] = useState('');

  const usersQuery = useQuery({
    queryKey: ['users', { page, search: debouncedSearch, activeFilter }],
    queryFn: () =>
      usersApi.list({
        page,
        size: 20,
        search: debouncedSearch || undefined,
        active: activeFilter === '' ? undefined : activeFilter === 'true',
      }),
  });

  const rolesQuery = useQuery({
    queryKey: ['roles', 'dropdown'],
    queryFn: () => rolesApi.list({ active: true, size: 100 }),
    enabled: can(PERMISSIONS.ROLE_VIEW),
  });

  const needsEmployment = Boolean(empUser) || (userModalOpen && !editingUser);

  const deptsQuery = useQuery({
    queryKey: ['departments', 'dropdown'],
    queryFn: () => departmentsApi.list({ active: true, size: 100 }),
    enabled: needsEmployment,
  });

  const shiftsQuery = useQuery({
    queryKey: ['shifts', 'dropdown'],
    queryFn: () => shiftsApi.list({ active: true, size: 100 }),
    enabled: needsEmployment,
  });

  const managersQuery = useQuery({
    queryKey: ['users', 'managers-dropdown'],
    queryFn: () => usersApi.list({ active: true, size: 100 }),
    enabled: needsEmployment,
  });

  const saveUserMut = useMutation({
    mutationFn: () =>
      editingUser
        ? usersApi.update(editingUser.id, {
            fullName: fullName.trim(),
            username: username.trim(),
            email: email.trim(),
          })
        : usersApi.create({
            fullName: fullName.trim(),
            username: username.trim(),
            email: email.trim(),
            password,
            roleId: Number(roleId),
            departmentId: deptId ? Number(deptId) : undefined,
            managerId: mgrId ? Number(mgrId) : undefined,
            joiningDate: joiningDate || undefined,
            shiftId: shiftId ? Number(shiftId) : undefined,
          }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(editingUser ? 'User updated' : 'User created');
      setUserModalOpen(false);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors(err.errors);
      }
      toast.error(getErrorMessage(err));
    },
  });

  const activateMut = useMutation({
    mutationFn: (id: number) => usersApi.changeStatus(id, true),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User activated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const empMut = useMutation({
    mutationFn: () =>
      usersApi.updateEmployment(empUser!.id, {
        departmentId: deptId ? Number(deptId) : null,
        managerId: mgrId ? Number(mgrId) : null,
        joiningDate: joiningDate || null,
        shiftId: shiftId ? Number(shiftId) : null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Employment details updated');
      setEmpUser(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const roleMut = useMutation({
    mutationFn: () => usersApi.changeRole(roleUser!.id, Number(newRoleId)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('Role updated');
      setRoleUser(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const resetPwdMut = useMutation({
    mutationFn: () => usersApi.resetPassword(pwdUser!.id, newPwd),
    onSuccess: () => {
      toast.success('Password reset successfully');
      setPwdUser(null);
      setNewPwd('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const openCreate = () => {
    setEditingUser(null);
    setFullName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setDeptId('');
    setMgrId('');
    setJoiningDate('');
    setShiftId('');
    setRoleId(
      rolesQuery.data?.items[0] ? String(rolesQuery.data.items[0].id) : '',
    );
    setFieldErrors({});
    setUserModalOpen(true);
  };

  const openEdit = (u: UserItem) => {
    setEditingUser(u);
    setFullName(u.fullName);
    setUsername(u.username);
    setEmail(u.email);
    setFieldErrors({});
    setUserModalOpen(true);
  };

  const handleSaveUser = (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    saveUserMut.mutate();
  };

  // Shared by the create and the employment modal
  const employmentFields = (
    <>
      <Field label="Department">
        <Select value={deptId} onChange={(e) => setDeptId(e.target.value)}>
          <option value="">No department</option>
          {deptsQuery.data?.items.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Reporting manager">
        <Select value={mgrId} onChange={(e) => setMgrId(e.target.value)}>
          <option value="">No manager</option>
          {managersQuery.data?.items
            .filter((m) => m.id !== empUser?.id)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.role.name})
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Joining date">
        <Input
          type="date"
          value={joiningDate}
          onChange={(e) => setJoiningDate(e.target.value)}
        />
      </Field>
      <Field label="Shift">
        <Select
          value={shiftId}
          onChange={(e) => setShiftId(e.target.value)}
        >
          <option value="">Default shift</option>
          {shiftsQuery.data?.items.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>
    </>
  );

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage team accounts below your role level."
        actions={
          can(PERMISSIONS.USER_CREATE) && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
              New User
            </Button>
          )
        }
      />

      <Card className="mb-5 flex flex-wrap items-center gap-2.5 p-3.5">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
          placeholder="Search name, username, email..."
          className="w-full sm:w-72"
        />
        <Select
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value);
            setPage(0);
          }}
          className="w-36"
        >
          <option value="">All users</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
      </Card>

      {usersQuery.isLoading ? (
        <Skeleton className="h-72" />
      ) : usersQuery.isError ? (
        <ErrorState
          error={usersQuery.error}
          onRetry={() => usersQuery.refetch()}
        />
      ) : (usersQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<UsersIcon className="h-6 w-6" />}
          title="No users found"
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Shift</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {usersQuery.data?.items.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.fullName} size="sm" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {u.fullName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            @{u.username} • {u.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="blue">
                        {u.role.name} (L{u.role.level})
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {u.department?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {u.shift?.name ?? 'Default'}
                    </td>
                    <td className="px-4 py-3.5">
                      <Switch
                        checked={u.active}
                        disabled={!can(PERMISSIONS.USER_STATUS)}
                        onChange={(next) =>
                          next ? activateMut.mutate(u.id) : setHandoverUser(u)
                        }
                        label={`Toggle ${u.fullName}`}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="xs"
                          title="Access"
                          aria-label={`Access of ${u.fullName}`}
                          icon={<ShieldCheck className="h-3.5 w-3.5" />}
                          onClick={() => setAccessUser(u)}
                        />
                        {!u.active && can(PERMISSIONS.USER_STATUS) && (
                          <Button
                            variant="ghost"
                            size="xs"
                            title="Hand over work"
                            aria-label={`Hand over work of ${u.fullName}`}
                            icon={<ArrowRightLeft className="h-3.5 w-3.5" />}
                            onClick={() => setHandoverUser(u)}
                          />
                        )}
                        {can(PERMISSIONS.USER_UPDATE) && (
                          <>
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Edit user"
                              icon={<Pencil className="h-3.5 w-3.5" />}
                              onClick={() => openEdit(u)}
                            />
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Employment details"
                              icon={<Briefcase className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setEmpUser(u);
                                setDeptId(
                                  u.department ? String(u.department.id) : '',
                                );
                                setMgrId(u.manager ? String(u.manager.id) : '');
                                setJoiningDate(u.joiningDate ?? '');
                                setShiftId(u.shift ? String(u.shift.id) : '');
                              }}
                            />
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Change role"
                              icon={<Shield className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setRoleUser(u);
                                setNewRoleId(String(u.role.id));
                              }}
                            />
                            <Button
                              variant="ghost"
                              size="xs"
                              title="Reset password"
                              icon={<KeyRound className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setPwdUser(u);
                                setNewPwd('');
                              }}
                            />
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {usersQuery.data && (
            <Pagination
              page={usersQuery.data.page}
              totalPages={usersQuery.data.totalPages}
              totalItems={usersQuery.data.totalItems}
              size={usersQuery.data.size}
              onPageChange={setPage}
            />
          )}
        </Card>
      )}

      {/* Create / Edit User */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? 'Edit User' : 'Create User'}
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <Field label="Full name" error={fieldErrors.fullName} required>
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={100}
              required
            />
          </Field>
          <Field label="Username" error={fieldErrors.username} required>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </Field>
          <Field label="Email" error={fieldErrors.email} required>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          {!editingUser && (
            <>
              <Field
                label="Password"
                hint="8–72 chars, at least one letter and one number"
                error={fieldErrors.password}
                required
              >
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </Field>
              <Field label="Role" error={fieldErrors.roleId} required>
                <Select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  required
                >
                  <option value="">Select role</option>
                  {rolesQuery.data?.items.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Level {r.level})
                    </option>
                  ))}
                </Select>
              </Field>
              {employmentFields}
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setUserModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveUserMut.isPending}>
              {editingUser ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Employment Modal */}
      <Modal
        open={Boolean(empUser)}
        onClose={() => setEmpUser(null)}
        title="Employment Details"
        description={
          empUser ? `${empUser.fullName} (@${empUser.username})` : undefined
        }
      >
        <div className="space-y-4">
          {employmentFields}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEmpUser(null)}>
              Cancel
            </Button>
            <Button loading={empMut.isPending} onClick={() => empMut.mutate()}>
              Save employment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Change Role Modal */}
      <Modal
        open={Boolean(roleUser)}
        onClose={() => setRoleUser(null)}
        title="Change Role"
        description={roleUser?.fullName}
        size="sm"
      >
        <div className="space-y-4">
          <Field label="Role">
            <Select
              value={newRoleId}
              onChange={(e) => setNewRoleId(e.target.value)}
            >
              {rolesQuery.data?.items.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (Level {r.level})
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRoleUser(null)}>
              Cancel
            </Button>
            <Button
              loading={roleMut.isPending}
              onClick={() => roleMut.mutate()}
            >
              Update role
            </Button>
          </div>
        </div>
      </Modal>

      {accessUser && (
        <UserAccessDrawer
          key={accessUser.id}
          user={accessUser}
          onClose={() => setAccessUser(null)}
        />
      )}

      {handoverUser && (
        <DeactivateUserDialog
          key={handoverUser.id}
          user={handoverUser}
          onClose={() => setHandoverUser(null)}
        />
      )}

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(pwdUser)}
        onClose={() => setPwdUser(null)}
        title="Reset Password"
        description={`Set a new password for ${pwdUser?.fullName}. This removes any login lock.`}
        size="sm"
      >
        <div className="space-y-4">
          <Field
            label="New password"
            hint="8–72 chars, at least one letter and one number"
          >
            <Input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              maxLength={72}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPwdUser(null)}>
              Cancel
            </Button>
            <Button
              disabled={newPwd.length < 8}
              loading={resetPwdMut.isPending}
              onClick={() => resetPwdMut.mutate()}
            >
              Reset password
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
