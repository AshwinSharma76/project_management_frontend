import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CalendarOff,
  Check,
  CheckCircle2,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { departmentsApi, leaveApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import { formatDate, getTodayDateInput } from '@/utils/format';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  StatusPill,
  Switch,
  Tabs,
  Textarea,
} from '@/components/ui';
import type {
  HalfDayOption,
  LeavePreviewResult,
  LeaveTypeItem,
} from '@/types/api';

type LeaveTab = 'my' | 'away' | 'approvals' | 'settings';

export function LeavePage() {
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const tab = (searchParams.get('tab') as LeaveTab) || 'my';
  const setTab = (next: LeaveTab) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params, { replace: true });
  };
  const currentYear = new Date().getFullYear();

  // Apply leave modal + live preview
  const [applyOpen, setApplyOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateInput());
  const [endDate, setEndDate] = useState(getTodayDateInput());
  const [halfDay, setHalfDay] = useState<'' | HalfDayOption>('');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<LeavePreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Leave detail / approval drawer
  const [detailId, setDetailId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [approveNote, setApproveNote] = useState('');

  // Leave settings modals
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<LeaveTypeItem | null>(null);
  const [typeName, setTypeName] = useState('');
  const [typePaid, setTypePaid] = useState(true);
  const [typeDays, setTypeDays] = useState('12');
  const [typeBackdate, setTypeBackdate] = useState('0');
  const [typeActive, setTypeActive] = useState(true);

  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('');

  const balancesQuery = useQuery({
    queryKey: ['leave-balances', 'my', currentYear],
    queryFn: () => leaveApi.myBalances(currentYear),
  });

  const myLeavesQuery = useQuery({
    queryKey: ['leaves', 'my'],
    queryFn: () => leaveApi.listMy({ size: 50 }),
    enabled: tab === 'my',
  });

  const calendarQuery = useQuery({
    queryKey: ['leaves', 'calendar'],
    queryFn: () => leaveApi.calendar(),
    enabled: tab === 'away',
  });

  const holidaysQuery = useQuery({
    queryKey: ['holidays', currentYear],
    queryFn: () => leaveApi.listHolidays({ year: currentYear, size: 100 }),
    enabled: tab === 'away' || tab === 'settings',
  });

  const teamLeavesQuery = useQuery({
    queryKey: ['leaves', 'team', 'PENDING'],
    queryFn: () => leaveApi.listTeam({ status: 'PENDING', size: 50 }),
    enabled: tab === 'approvals' && can(PERMISSIONS.LEAVE_APPROVE),
  });

  const detailQuery = useQuery({
    queryKey: ['leaves', 'detail', detailId],
    queryFn: () => leaveApi.get(detailId!),
    enabled: Boolean(detailId),
  });

  const typesQuery = useQuery({
    queryKey: ['leave-types'],
    queryFn: () => leaveApi.listTypes({ size: 100 }),
    enabled: tab === 'settings' && can(PERMISSIONS.LEAVE_POLICY_MANAGE),
  });

  const deptsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => departmentsApi.list({ active: true, size: 100 }),
    enabled: tab === 'settings' && can(PERMISSIONS.LEAVE_POLICY_MANAGE),
  });

  const limitsQuery = useQuery({
    queryKey: ['leave-limits', selectedDeptId],
    queryFn: () => leaveApi.getDepartmentLimits(Number(selectedDeptId)),
    enabled:
      tab === 'settings' &&
      can(PERMISSIONS.LEAVE_POLICY_MANAGE) &&
      Boolean(selectedDeptId),
  });

  const allowedBalances = (balancesQuery.data ?? []).filter((b) => b.allowed);

  // Run live preview when dates/type change
  useEffect(() => {
    if (!applyOpen || !leaveTypeId || !startDate || !endDate) {
      return;
    }
    const timer = setTimeout(() => {
      leaveApi
        .preview({
          leaveTypeId: Number(leaveTypeId),
          startDate,
          endDate,
          halfDay: startDate === endDate && halfDay ? halfDay : null,
        })
        .then((res) => {
          setPreview(res);
          setPreviewError(null);
        })
        .catch((err) => {
          setPreview(null);
          setPreviewError(getErrorMessage(err));
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [applyOpen, leaveTypeId, startDate, endDate, halfDay]);

  const applyMut = useMutation({
    mutationFn: () =>
      leaveApi.apply({
        leaveTypeId: Number(leaveTypeId),
        startDate,
        endDate,
        halfDay: startDate === endDate && halfDay ? halfDay : null,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast.success('Leave request submitted');
      setApplyOpen(false);
      setReason('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMut = useMutation({
    mutationFn: (id: number) => leaveApi.cancel(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast.success('Leave cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const approveMut = useMutation({
    mutationFn: (id: number) =>
      leaveApi.approve(id, approveNote.trim() || undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Leave approved');
      setDetailId(null);
      setApproveNote('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const rejectMut = useMutation({
    mutationFn: (id: number) => leaveApi.reject(id, rejectNote.trim()),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Leave rejected');
      setDetailId(null);
      setRejectNote('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveTypeMut = useMutation({
    mutationFn: () => {
      const payload = {
        name: typeName.trim(),
        paid: typePaid,
        daysPerYear: typeDays === '' ? null : Number(typeDays),
        backdateDays: Number(typeBackdate) || 0,
        active: typeActive,
      };
      return editingType
        ? leaveApi.updateType(editingType.id, payload)
        : leaveApi.createType(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leave-types'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      toast.success(editingType ? 'Leave type updated' : 'Leave type created');
      setTypeModalOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const addHolidayMut = useMutation({
    mutationFn: () =>
      leaveApi.addHoliday({ date: holidayDate, name: holidayName.trim() }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['holidays'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setHolidayDate('');
      setHolidayName('');
      toast.success('Holiday added');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteHolidayMut = useMutation({
    mutationFn: (id: number) => leaveApi.deleteHoliday(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['holidays'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Holiday deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const tabItems = [
    {
      key: 'my' as LeaveTab,
      label: 'My Leave',
      icon: <CalendarOff className="h-3.5 w-3.5" />,
    },
    {
      key: 'away' as LeaveTab,
      label: 'Who is Away',
      icon: <CalendarDays className="h-3.5 w-3.5" />,
    },
    ...(can(PERMISSIONS.LEAVE_APPROVE)
      ? [
          {
            key: 'approvals' as LeaveTab,
            label: 'Approvals',
            icon: <CheckCircle2 className="h-3.5 w-3.5" />,
          },
        ]
      : []),
    ...(can(PERMISSIONS.LEAVE_POLICY_MANAGE)
      ? [
          {
            key: 'settings' as LeaveTab,
            label: 'Settings',
            icon: <Settings2 className="h-3.5 w-3.5" />,
          },
        ]
      : []),
  ];

  const handleApply = (e: FormEvent) => {
    e.preventDefault();
    if (!leaveTypeId || !reason.trim()) return;
    applyMut.mutate();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Leave Management"
        description="View balances, preview days off, track team availability, and approve requests."
        actions={
          <Button
            size="sm"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setLeaveTypeId(
                allowedBalances[0]
                  ? String(allowedBalances[0].leaveType.id)
                  : '',
              );
              setApplyOpen(true);
            }}
          >
            Apply for Leave
          </Button>
        }
      />

      <Tabs
        layoutId="leave-tabs"
        active={tab}
        onChange={setTab}
        items={tabItems}
      />

      {/* ---------- MY LEAVE ---------- */}
      {tab === 'my' && (
        <div className="animate-enter space-y-5">
          {balancesQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {allowedBalances.map((b) => (
                <Card key={b.leaveType.id} className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {b.leaveType.name}
                    </span>
                    <Badge tone={b.leaveType.paid ? 'emerald' : 'slate'}>
                      {b.leaveType.paid ? 'Paid' : 'Unpaid'}
                    </Badge>
                  </div>
                  <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                    {b.remaining === null ? '∞' : b.remaining}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {b.entitled === null
                      ? `Used: ${b.used} • Pending: ${b.pending}`
                      : `Used: ${b.used} • Pending: ${b.pending} • Entitled: ${b.entitled}`}
                  </p>
                </Card>
              ))}
            </div>
          )}

          <Card className="overflow-hidden">
            <div className="border-b border-slate-200/80 dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                My Leave Requests
              </h3>
            </div>
            {myLeavesQuery.isLoading ? (
              <div className="p-5">
                <Skeleton className="h-36" />
              </div>
            ) : (myLeavesQuery.data?.items.length ?? 0) === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<CalendarOff className="h-5 w-5" />}
                  title="No leave requests yet"
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {myLeavesQuery.data?.items.map((l) => (
                  <div
                    key={l.id}
                    onClick={() => setDetailId(l.id)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {l.leaveType.name}
                        </span>
                        <StatusPill status={l.status} />
                        <Badge tone="slate">
                          {l.days} day{l.days === 1 ? '' : 's'}
                        </Badge>
                      </div>
                      <p className="text-slate-500">
                        {formatDate(l.startDate)}
                        {l.startDate !== l.endDate
                          ? ` → ${formatDate(l.endDate)}`
                          : l.halfDay
                            ? ` (${l.halfDay.replace('_', ' ')})`
                            : ''}{' '}
                        • {l.reason}
                      </p>
                    </div>
                    {(l.status === 'PENDING' ||
                      (l.status === 'APPROVED' &&
                        l.startDate > getTodayDateInput())) && (
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          cancelMut.mutate(l.id);
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ---------- WHO IS AWAY ---------- */}
      {tab === 'away' && (
        <div className="animate-enter grid gap-4 lg:grid-cols-2">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Colleagues Away This Month
            </h3>
            {calendarQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : (calendarQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="Everyone is in!"
              />
            ) : (
              <div className="space-y-2.5">
                {calendarQuery.data?.map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar name={entry.user.fullName} size="xs" />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {entry.user.fullName}
                      </span>
                    </div>
                    <span className="text-slate-500">
                      {formatDate(entry.startDate)}
                      {entry.startDate !== entry.endDate
                        ? ` – ${formatDate(entry.endDate)}`
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Holidays ({currentYear})
            </h3>
            {holidaysQuery.isLoading ? (
              <Skeleton className="h-32" />
            ) : (holidaysQuery.data?.items.length ?? 0) === 0 ? (
              <EmptyState
                icon={<CalendarDays className="h-5 w-5" />}
                title="No holidays listed"
              />
            ) : (
              <div className="space-y-2">
                {holidaysQuery.data?.items.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {h.name}
                    </span>
                    <Badge tone="cyan">{formatDate(h.date)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ---------- APPROVALS ---------- */}
      {tab === 'approvals' && can(PERMISSIONS.LEAVE_APPROVE) && (
        <Card className="animate-enter overflow-hidden">
          {teamLeavesQuery.isLoading ? (
            <div className="p-5">
              <Skeleton className="h-36" />
            </div>
          ) : teamLeavesQuery.isError ? (
            <div className="p-5">
              <ErrorState
                error={teamLeavesQuery.error}
                onRetry={() => teamLeavesQuery.refetch()}
              />
            </div>
          ) : (teamLeavesQuery.data?.items.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No pending leave requests"
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {teamLeavesQuery.data?.items.map((l) => (
                <div
                  key={l.id}
                  onClick={() => setDetailId(l.id)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Avatar name={l.user.fullName} size="xs" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {l.user.fullName}
                      </span>
                      <Badge tone="blue">{l.leaveType.name}</Badge>
                      <Badge tone="slate">{l.days}d</Badge>
                    </div>
                    <p className="text-slate-500">
                      {formatDate(l.startDate)} – {formatDate(l.endDate)} •{' '}
                      {l.reason}
                    </p>
                  </div>
                  <Button variant="secondary" size="xs">
                    Review
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ---------- SETTINGS ---------- */}
      {tab === 'settings' && can(PERMISSIONS.LEAVE_POLICY_MANAGE) && (
        <div className="animate-enter grid gap-5 lg:grid-cols-2">
          {/* Leave types */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Leave Types
              </h3>
              <Button
                size="xs"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingType(null);
                  setTypeName('');
                  setTypePaid(true);
                  setTypeDays('12');
                  setTypeBackdate('0');
                  setTypeActive(true);
                  setTypeModalOpen(true);
                }}
              >
                Add type
              </Button>
            </div>
            <div className="space-y-2">
              {typesQuery.data?.items.map((lt) => (
                <div
                  key={lt.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {lt.name}{' '}
                      {!lt.active && <Badge tone="slate">Inactive</Badge>}
                    </p>
                    <p className="text-slate-500">
                      {lt.paid ? 'Paid' : 'Unpaid'} •{' '}
                      {lt.daysPerYear === null
                        ? 'Unlimited'
                        : `${lt.daysPerYear} days/yr`}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setEditingType(lt);
                      setTypeName(lt.name);
                      setTypePaid(lt.paid);
                      setTypeDays(
                        lt.daysPerYear === null ? '' : String(lt.daysPerYear),
                      );
                      setTypeBackdate(String(lt.backdateDays));
                      setTypeActive(lt.active);
                      setTypeModalOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          {/* Holidays */}
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Holidays ({currentYear})
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (holidayDate && holidayName.trim()) addHolidayMut.mutate();
              }}
              className="flex flex-wrap gap-2"
            >
              <Input
                type="date"
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
                className="w-36"
                required
              />
              <Input
                placeholder="Holiday name"
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                className="flex-1 min-w-[140px]"
                required
              />
              <Button type="submit" size="sm" loading={addHolidayMut.isPending}>
                Add
              </Button>
            </form>
            <div className="max-h-60 space-y-1.5 overflow-y-auto">
              {holidaysQuery.data?.items.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 px-3 py-2 text-xs"
                >
                  <span>
                    <strong>{h.name}</strong> • {formatDate(h.date)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteHolidayMut.mutate(h.id)}
                    className="rounded p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </Card>

          {/* Department leave limits viewer */}
          <Card className="p-5 space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Department Leave Limits
              </h3>
              <Select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="w-56"
              >
                <option value="">Select department...</option>
                {deptsQuery.data?.items.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            {!selectedDeptId ? (
              <p className="text-xs text-slate-500">
                Choose a department to inspect its leave limits per type.
              </p>
            ) : limitsQuery.isLoading ? (
              <Skeleton className="h-24" />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {limitsQuery.data?.map((lim) => (
                  <div
                    key={lim.leaveType.id}
                    className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 text-xs"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {lim.leaveType.name}
                    </p>
                    <p className="mt-1 text-slate-500">
                      {!lim.allowed
                        ? 'Not allowed'
                        : lim.daysPerYear === null
                          ? 'Unlimited'
                          : `${lim.daysPerYear} days/yr`}
                      {lim.isDefault ? ' (default)' : ' (custom)'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => {
          setApplyOpen(false);
          setPreview(null);
          setPreviewError(null);
        }}
        title="Apply for Leave"
        description="Weekends and holidays are automatically skipped."
      >
        <form onSubmit={handleApply} className="space-y-4">
          <Field label="Leave type" required>
            <Select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              required
            >
              <option value="">Select type</option>
              {allowedBalances.map((b) => (
                <option key={b.leaveType.id} value={b.leaveType.id}>
                  {b.leaveType.name} (
                  {b.remaining === null ? 'Unlimited' : `${b.remaining} left`})
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start date" required>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (e.target.value > endDate) setEndDate(e.target.value);
                }}
                required
              />
            </Field>
            <Field label="End date" required>
              <Input
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </Field>
          </div>
          {startDate === endDate && (
            <Field label="Duration">
              <Select
                value={halfDay}
                onChange={(e) =>
                  setHalfDay(e.target.value as '' | HalfDayOption)
                }
              >
                <option value="">Full day (1 day)</option>
                <option value="FIRST_HALF">First half (0.5 day)</option>
                <option value="SECOND_HALF">Second half (0.5 day)</option>
              </Select>
            </Field>
          )}

          {/* Live preview box */}
          {previewError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {previewError}
            </div>
          ) : preview ? (
            <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3.5 text-xs dark:border-brand-500/30 dark:bg-brand-500/10">
              <p className="font-semibold text-brand-800 dark:text-brand-200">
                Counted days: {preview.days}
              </p>
              {preview.skipped.length > 0 && (
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Skipped:{' '}
                  {preview.skipped
                    .map((s) => `${s.date} (${s.reason})`)
                    .join(', ')}
                </p>
              )}
              {preview.balances.map((b) => (
                <p
                  key={b.year}
                  className="mt-1 text-slate-600 dark:text-slate-300"
                >
                  {b.year} balance:{' '}
                  {b.before === null ? 'Unlimited' : `${b.before} → ${b.after}`}
                </p>
              ))}
            </div>
          ) : null}

          <Field label="Reason" required>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={Boolean(previewError)}
              loading={applyMut.isPending}
            >
              Submit leave
            </Button>
          </div>
        </form>
      </Modal>

      {/* Leave Type Modal */}
      <Modal
        open={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title={editingType ? 'Edit Leave Type' : 'Create Leave Type'}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveTypeMut.mutate();
          }}
          className="space-y-4"
        >
          <Field label="Name" required>
            <Input
              value={typeName}
              onChange={(e) => setTypeName(e.target.value)}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Days / year (blank = ∞)">
              <Input
                type="number"
                step="0.5"
                min="0"
                value={typeDays}
                onChange={(e) => setTypeDays(e.target.value)}
              />
            </Field>
            <Field label="Backdate days">
              <Input
                type="number"
                min="0"
                value={typeBackdate}
                onChange={(e) => setTypeBackdate(e.target.value)}
              />
            </Field>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">Paid leave</span>
            <Switch checked={typePaid} onChange={setTypePaid} />
          </div>
          {editingType && (
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">Active</span>
              <Switch checked={typeActive} onChange={setTypeActive} />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTypeModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saveTypeMut.isPending}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {/* Leave Detail / Approval Drawer */}
      <Drawer
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title="Leave Details"
        width="max-w-lg"
      >
        {detailQuery.isLoading ? (
          <Skeleton className="h-48" />
        ) : detailQuery.data ? (
          <div className="space-y-5 text-xs">
            <div className="space-y-2 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Avatar
                    name={detailQuery.data.leave.user.fullName}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {detailQuery.data.leave.user.fullName}
                    </p>
                    <p className="text-slate-500">
                      {detailQuery.data.leave.leaveType.name}
                    </p>
                  </div>
                </div>
                <StatusPill status={detailQuery.data.leave.status} />
              </div>
              <p className="pt-2 text-slate-600 dark:text-slate-300">
                <strong>Dates:</strong>{' '}
                {formatDate(detailQuery.data.leave.startDate)} –{' '}
                {formatDate(detailQuery.data.leave.endDate)} (
                {detailQuery.data.leave.days} days)
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>Reason:</strong> {detailQuery.data.leave.reason}
              </p>
              {detailQuery.data.leave.decisionNote && (
                <p className="text-slate-500">
                  <strong>Decision note:</strong>{' '}
                  {detailQuery.data.leave.decisionNote}
                </p>
              )}
            </div>

            {detailQuery.data.colleaguesAway.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-700 dark:text-slate-200">
                  Colleagues Away During This Time
                </h4>
                {detailQuery.data.colleaguesAway.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                  >
                    <span className="font-medium">{c.user.fullName}</span>
                    <span className="text-slate-500">
                      {formatDate(c.startDate)} – {formatDate(c.endDate)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {detailQuery.data.tasksDue.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-700 dark:text-slate-200">
                  Open Tasks Due During Leave
                </h4>
                {detailQuery.data.tasksDue.map((t) => (
                  <div
                    key={t.id}
                    className="flex justify-between rounded-xl bg-amber-50/70 dark:bg-amber-500/10 px-3 py-2"
                  >
                    <span className="font-medium">{t.title}</span>
                    <span>{formatDate(t.dueDate)}</span>
                  </div>
                ))}
              </div>
            )}

            {detailQuery.data.canDecide &&
              detailQuery.data.leave.status === 'PENDING' && (
                <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <Field label="Approve note (optional)">
                    <Input
                      value={approveNote}
                      onChange={(e) => setApproveNote(e.target.value)}
                      placeholder="e.g. Enjoy your time off"
                    />
                  </Field>
                  <Button
                    variant="success"
                    className="w-full"
                    loading={approveMut.isPending}
                    icon={<Check className="h-4 w-4" />}
                    onClick={() =>
                      approveMut.mutate(detailQuery.data!.leave.id)
                    }
                  >
                    Approve leave
                  </Button>
                  <Field label="Reject reason (required to reject)">
                    <Input
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder="Please explain why"
                    />
                  </Field>
                  <Button
                    variant="danger"
                    className="w-full"
                    disabled={!rejectNote.trim()}
                    loading={rejectMut.isPending}
                    icon={<X className="h-4 w-4" />}
                    onClick={() => rejectMut.mutate(detailQuery.data!.leave.id)}
                  >
                    Reject leave
                  </Button>
                </div>
              )}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
