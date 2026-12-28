import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  FileEdit,
  FileSpreadsheet,
  Pencil,
  Plus,
  Settings2,
  Star,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { attendanceApi, shiftsApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import { PERMISSIONS } from '@/utils/permissions';
import {
  formatDate,
  formatMinutes,
  formatShiftTime,
  formatTimeOnly,
  getCurrentMonth,
  getTodayDateInput,
  humanizeEnum,
  localDateTimeToUtcIso,
  shiftTimeToUtcIso,
  utcIsoToLocalTimeInput,
} from '@/utils/format';
import {
  formatBreaks,
  DAY_STATUSES,
  hasIncompleteBreak,
  toBreakPayload,
  toBreakRows,
  type BreakRow,
} from '@/utils/attendance';
import { BreaksEditor } from '@/components/common/BreaksEditor';
import {
  AttendanceDayModal,
  type AttendanceDayTarget,
} from '@/features/attendance/AttendanceDayModal';
import { AttendanceDayList } from '@/features/attendance/AttendanceDayList';
import { AttendanceSheetPanel } from '@/features/attendance/AttendanceSheetPanel';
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
  Select,
  Skeleton,
  StatusPill,
  Switch,
  Tabs,
  Textarea,
} from '@/components/ui';
import type {
  AttendanceCorrection,
  AttendanceDayStatus,
  AttendanceRecord,
  CalendarDay,
  ShiftItem,
  WorkMode,
} from '@/types/api';

type AttendanceTab =
  | 'my'
  | 'calendar'
  | 'corrections'
  | 'day'
  | 'team'
  | 'sheet'
  | 'approvals'
  | 'shifts';

const CAL_DOT: Record<string, string> = {
  PRESENT: 'bg-emerald-500',
  HALF_DAY: 'bg-amber-500',
  LEAVE: 'bg-blue-500',
  HOLIDAY: 'bg-cyan-500',
  WEEKEND: 'bg-slate-300 dark:bg-slate-600',
  ABSENT: 'bg-rose-500',
};

export function AttendancePage() {
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const tab = (searchParams.get('tab') as AttendanceTab) || 'my';
  const setTab = (next: AttendanceTab) => {
    // The other parameters are filters of the tab that is left
    setSearchParams({ tab: next }, { replace: true });
  };
  const [month, setMonth] = useState(getCurrentMonth());
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);

  // Correction request modal
  const [corrModalOpen, setCorrModalOpen] = useState(false);
  const [corrDate, setCorrDate] = useState(getTodayDateInput());
  const [corrIn, setCorrIn] = useState('09:30');
  const [corrOut, setCorrOut] = useState('18:30');
  const [corrMode, setCorrMode] = useState<WorkMode>('OFFICE');
  const [corrReason, setCorrReason] = useState('');
  // null = not edited, so the recorded breaks are kept
  const [corrBreaks, setCorrBreaks] = useState<BreakRow[] | null>(null);

  // Team attendance filters & edit
  const [teamPage, setTeamPage] = useState(0);
  const [teamFrom, setTeamFrom] = useState(`${getCurrentMonth()}-01`);
  const [teamTo, setTeamTo] = useState(getTodayDateInput());
  const [teamLateOnly, setTeamLateOnly] = useState(false);
  const [teamStatus, setTeamStatus] = useState<AttendanceDayStatus | ''>('');
  const [dayTarget, setDayTarget] = useState<AttendanceDayTarget | null>(null);
  const [correctingRecord, setCorrectingRecord] =
    useState<AttendanceRecord | null>(null);
  const [editIn, setEditIn] = useState('');
  const [editOut, setEditOut] = useState('');
  const [editBreaks, setEditBreaks] = useState<BreakRow[] | null>(null);

  // Approval decision modal
  const [decisionTarget, setDecisionTarget] = useState<{
    item: AttendanceCorrection;
    action: 'approve' | 'reject';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');

  // Shift modal
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftItem | null>(null);
  const [shiftName, setShiftName] = useState('');
  const [shiftStart, setShiftStart] = useState('09:30');
  const [shiftEnd, setShiftEnd] = useState('18:30');
  const [shiftGrace, setShiftGrace] = useState('15');
  const [shiftBreak, setShiftBreak] = useState('0');
  const [shiftHalfDay, setShiftHalfDay] = useState('');

  const myMonthQuery = useQuery({
    queryKey: ['attendance', 'my', month],
    queryFn: () => attendanceApi.myMonth(month),
    enabled: tab === 'my',
  });

  // What is recorded on the day a correction is requested for
  const corrMonth = corrDate.slice(0, 7);
  const corrMonthQuery = useQuery({
    queryKey: ['attendance', 'my', corrMonth],
    queryFn: () => attendanceApi.myMonth(corrMonth),
    enabled: corrModalOpen && Boolean(corrMonth),
  });
  const corrRecord = corrMonthQuery.data?.days.find((d) => d.date === corrDate);
  const corrCheckIn = corrIn || utcIsoToLocalTimeInput(corrRecord?.checkInAt);

  const calendarQuery = useQuery({
    queryKey: ['attendance', 'calendar', month],
    queryFn: () => attendanceApi.calendar(month),
    enabled: tab === 'calendar',
  });

  const myCorrQuery = useQuery({
    queryKey: ['corrections', 'my'],
    queryFn: () => attendanceApi.myCorrections({ size: 50 }),
    enabled: tab === 'corrections',
  });

  const teamQuery = useQuery({
    queryKey: [
      'attendance',
      'team',
      { teamPage, teamFrom, teamTo, teamLateOnly, teamStatus },
    ],
    queryFn: () =>
      attendanceApi.listTeam({
        page: teamPage,
        size: 20,
        from: teamFrom || undefined,
        to: teamTo || undefined,
        late: teamLateOnly || undefined,
        status: teamStatus || undefined,
      }),
    enabled: tab === 'team' && can(PERMISSIONS.ATTENDANCE_VIEW),
  });

  const approvalsQuery = useQuery({
    queryKey: ['corrections', 'team'],
    queryFn: () =>
      attendanceApi.teamCorrections({ status: 'PENDING', size: 50 }),
    enabled: tab === 'approvals' && can(PERMISSIONS.ATTENDANCE_APPROVE),
  });

  const shiftsQuery = useQuery({
    queryKey: ['shifts'],
    queryFn: () => shiftsApi.list({ size: 100 }),
    enabled: tab === 'shifts' && can(PERMISSIONS.ATTENDANCE_MANAGE),
  });

  // Servers without break support do not send the field at all.
  const shiftBreaksSupported = Boolean(
    shiftsQuery.data?.items.some((s) => s.breakMinutes !== undefined),
  );
  const shiftHalfDaySupported = Boolean(
    shiftsQuery.data?.items.some((s) => s.halfDayBefore !== undefined),
  );

  const createCorrMut = useMutation({
    mutationFn: () =>
      attendanceApi.createCorrection({
        date: corrDate,
        checkInAt: corrIn ? localDateTimeToUtcIso(corrDate, corrIn) : undefined,
        checkOutAt: corrOut
          ? shiftTimeToUtcIso(corrDate, corrOut, corrCheckIn)
          : undefined,
        breaks: corrBreaks
          ? toBreakPayload(corrBreaks, corrDate, corrCheckIn)
          : undefined,
        workMode: corrMode,
        reason: corrReason.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['corrections'] });
      toast.success('Correction request submitted');
      setCorrModalOpen(false);
      setCorrReason('');
      setCorrBreaks(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelCorrMut = useMutation({
    mutationFn: (id: number) => attendanceApi.cancelCorrection(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['corrections'] });
      toast.success('Request cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const correctRecordMut = useMutation({
    mutationFn: () => {
      if (!correctingRecord) throw new Error('No record selected');
      return attendanceApi.correct(correctingRecord.id, {
        checkInAt: editIn
          ? localDateTimeToUtcIso(correctingRecord.date, editIn)
          : undefined,
        checkOutAt: editOut
          ? shiftTimeToUtcIso(correctingRecord.date, editOut, editIn)
          : undefined,
        breaks: editBreaks
          ? toBreakPayload(editBreaks, correctingRecord.date, editIn)
          : undefined,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Attendance updated');
      setCorrectingRecord(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const decideCorrMut = useMutation({
    mutationFn: () => {
      const { item, action } = decisionTarget!;
      return action === 'approve'
        ? attendanceApi.approveCorrection(
            item.id,
            decisionNote.trim() || undefined,
          )
        : attendanceApi.rejectCorrection(
            item.id,
            decisionNote.trim() || undefined,
          );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['corrections'] });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        decisionTarget?.action === 'approve'
          ? 'Correction approved'
          : 'Correction rejected',
      );
      setDecisionTarget(null);
      setDecisionNote('');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const saveShiftMut = useMutation({
    mutationFn: () => {
      const payload = {
        name: shiftName.trim(),
        startTime: shiftStart,
        endTime: shiftEnd,
        graceMinutes: Number(shiftGrace) || 0,
        ...(shiftBreaksSupported
          ? { breakMinutes: Number(shiftBreak) || 0 }
          : {}),
        ...(shiftHalfDay ? { halfDayBefore: shiftHalfDay } : {}),
      };
      return editingShift
        ? shiftsApi.update(editingShift.id, payload)
        : shiftsApi.create(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success(editingShift ? 'Shift updated' : 'Shift created');
      setShiftModalOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const toggleShiftMut = useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      shiftsApi.changeStatus(id, active),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success('Shift status updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const defaultShiftMut = useMutation({
    mutationFn: (id: number) => shiftsApi.setDefault(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success('Default shift updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const tabItems = [
    {
      key: 'my' as AttendanceTab,
      label: 'My Attendance',
      icon: <Clock className="h-3.5 w-3.5" />,
    },
    {
      key: 'calendar' as AttendanceTab,
      label: 'Calendar',
      icon: <CalendarIcon className="h-3.5 w-3.5" />,
    },
    {
      key: 'corrections' as AttendanceTab,
      label: 'Corrections',
      icon: <FileEdit className="h-3.5 w-3.5" />,
    },
    ...(can(PERMISSIONS.ATTENDANCE_VIEW)
      ? [
          {
            key: 'day' as AttendanceTab,
            label: "Who's here",
            icon: <UserCheck className="h-3.5 w-3.5" />,
          },
          {
            key: 'team' as AttendanceTab,
            label: 'Team',
            icon: <Users className="h-3.5 w-3.5" />,
          },
        ]
      : []),
    ...(can(PERMISSIONS.ATTENDANCE_APPROVE)
      ? [
          {
            key: 'approvals' as AttendanceTab,
            label: 'Approvals',
            icon: <CheckCircle2 className="h-3.5 w-3.5" />,
          },
        ]
      : []),
    ...(can(PERMISSIONS.ATTENDANCE_MANAGE)
      ? [
          {
            key: 'sheet' as AttendanceTab,
            label: 'Monthly Sheet',
            icon: <FileSpreadsheet className="h-3.5 w-3.5" />,
          },
          {
            key: 'shifts' as AttendanceTab,
            label: 'Shifts',
            icon: <Settings2 className="h-3.5 w-3.5" />,
          },
        ]
      : []),
  ];

  const handleCorrSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!corrReason.trim() || hasIncompleteBreak(corrBreaks)) return;
    createCorrMut.mutate();
  };

  const handleShiftSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveShiftMut.mutate();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance"
        description="Monthly attendance, calendars, corrections, and shifts."
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<FileEdit className="h-3.5 w-3.5" />}
            onClick={() => setCorrModalOpen(true)}
          >
            Request Correction
          </Button>
        }
      />

      <Tabs
        layoutId="attendance-tabs"
        active={tab}
        onChange={setTab}
        items={tabItems}
      />

      {/* ---------- MY ATTENDANCE ---------- */}
      {tab === 'my' && (
        <div className="animate-enter space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Monthly Summary
            </h3>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-44"
            />
          </div>

          {myMonthQuery.isLoading ? (
            <Skeleton className="h-44" />
          ) : myMonthQuery.isError ? (
            <ErrorState
              error={myMonthQuery.error}
              onRetry={() => myMonthQuery.refetch()}
            />
          ) : myMonthQuery.data ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
                {[
                  { label: 'Days Present', val: myMonthQuery.data.daysPresent },
                  ...(myMonthQuery.data.halfDays === undefined
                    ? []
                    : [
                        {
                          label: 'Half Days',
                          val: myMonthQuery.data.halfDays,
                        },
                      ]),
                  { label: 'WFH Days', val: myMonthQuery.data.daysFromHome },
                  { label: 'Days Late', val: myMonthQuery.data.daysLate },
                  {
                    label: 'Worked',
                    val: formatMinutes(myMonthQuery.data.workedMinutes),
                  },
                  ...(myMonthQuery.data.breakMinutes === undefined
                    ? []
                    : [
                        {
                          label: 'Breaks',
                          val: formatMinutes(myMonthQuery.data.breakMinutes),
                        },
                      ]),
                  {
                    label: 'Overtime',
                    val: formatMinutes(myMonthQuery.data.overtimeMinutes),
                  },
                ].map((stat) => (
                  <Card key={stat.label} className="p-4">
                    <p className="text-xs text-slate-500">{stat.label}</p>
                    <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      {stat.val}
                    </p>
                  </Card>
                ))}
              </div>

              <Card className="overflow-hidden">
                {myMonthQuery.data.days.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={<Clock className="h-5 w-5" />}
                      title="No records for this month"
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500">
                        <tr>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Check-In</th>
                          <th className="px-4 py-3">Check-Out</th>
                          <th className="px-4 py-3">Mode</th>
                          <th className="px-4 py-3">Worked</th>
                          <th className="px-4 py-3">Breaks</th>
                          <th className="px-4 py-3">Late</th>
                          <th className="px-5 py-3">OT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                        {myMonthQuery.data.days.map((d) => (
                          <tr key={d.id}>
                            <td className="whitespace-nowrap px-5 py-3 font-medium">
                              {formatDate(d.date)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusPill status={d.status} />
                            </td>
                            <td className="px-4 py-3">
                              {formatTimeOnly(d.checkInAt)}
                            </td>
                            <td className="px-4 py-3">
                              {formatTimeOnly(d.checkOutAt)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusPill status={d.workMode} />
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {formatMinutes(d.workedMinutes)}
                            </td>
                            <td
                              className="px-4 py-3"
                              title={formatBreaks(d.breaks)}
                            >
                              {d.breakMinutes
                                ? formatMinutes(d.breakMinutes)
                                : '—'}
                            </td>
                            <td className="px-4 py-3">
                              {d.lateMinutes > 0 ? (
                                <Badge tone="amber">{d.lateMinutes}m</Badge>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-5 py-3">
                              {d.overtimeMinutes > 0 ? (
                                <Badge tone="emerald">
                                  {formatMinutes(d.overtimeMinutes)}
                                </Badge>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          ) : null}
        </div>
      )}

      {/* ---------- CALENDAR ---------- */}
      {tab === 'calendar' && (
        <div className="animate-enter space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {calendarQuery.data &&
                Object.entries(calendarQuery.data.totals).map(([k, v]) => (
                  <Badge
                    key={k}
                    tone={
                      k === 'PRESENT'
                        ? 'emerald'
                        : k === 'ABSENT'
                          ? 'rose'
                          : k === 'HALF_DAY'
                            ? 'amber'
                            : k === 'LEAVE'
                              ? 'blue'
                              : k === 'HOLIDAY'
                                ? 'cyan'
                                : 'slate'
                    }
                  >
                    {k.replace('_', ' ')}: {v}
                  </Badge>
                ))}
            </div>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-44"
            />
          </div>

          {calendarQuery.isLoading ? (
            <Skeleton className="h-80" />
          ) : calendarQuery.isError ? (
            <ErrorState
              error={calendarQuery.error}
              onRetry={() => calendarQuery.refetch()}
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-4 lg:col-span-2">
                <div className="grid grid-cols-7 gap-2">
                  {calendarQuery.data?.days.map((d) => {
                    const dayNum = d.date.slice(8, 10);
                    const isSelected = selectedDay?.date === d.date;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => setSelectedDay(d)}
                        className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-xs transition-all ${
                          isSelected
                            ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15'
                            : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {dayNum}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            d.status
                              ? CAL_DOT[d.status]
                              : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card className="p-5">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Day Details
                </h3>
                {selectedDay ? (
                  <div className="mt-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-500">Date</span>
                      <span className="font-semibold">
                        {formatDate(selectedDay.date)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-500">Status</span>
                      <StatusPill status={selectedDay.status} />
                    </div>
                    {selectedDay.otherHalf && (
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-500">
                          Other half
                        </span>
                        <StatusPill status={selectedDay.otherHalf} />
                      </div>
                    )}
                    {selectedDay.holiday && (
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-500">
                          Holiday
                        </span>
                        <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                          {selectedDay.holiday}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-500">
                        Check-In
                      </span>
                      <span>{formatTimeOnly(selectedDay.checkInAt)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-500">
                        Check-Out
                      </span>
                      <span>{formatTimeOnly(selectedDay.checkOutAt)}</span>
                    </div>
                    {selectedDay.breakMinutes !== undefined && (
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-500">
                          Breaks
                        </span>
                        <span>
                          {selectedDay.breakMinutes > 0
                            ? formatMinutes(selectedDay.breakMinutes)
                            : '—'}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-500">Late</span>
                      <span>
                        {selectedDay.lateMinutes > 0
                          ? `${selectedDay.lateMinutes}m`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-500">
                        Overtime
                      </span>
                      <span>
                        {selectedDay.overtimeMinutes > 0
                          ? formatMinutes(selectedDay.overtimeMinutes)
                          : '—'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    Click any day on the calendar to inspect details.
                  </p>
                )}
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ---------- MY CORRECTIONS ---------- */}
      {tab === 'corrections' && (
        <Card className="animate-enter overflow-hidden">
          {myCorrQuery.isLoading ? (
            <div className="p-5">
              <Skeleton className="h-36" />
            </div>
          ) : myCorrQuery.isError ? (
            <div className="p-5">
              <ErrorState
                error={myCorrQuery.error}
                onRetry={() => myCorrQuery.refetch()}
                title="Corrections unavailable"
              />
            </div>
          ) : (myCorrQuery.data?.items.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<FileEdit className="h-5 w-5" />}
                title="No correction requests"
                description="Is a recorded day wrong? Request a correction above."
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {myCorrQuery.data?.items.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {formatDate(c.date)}
                      </span>
                      <StatusPill status={c.status} />
                    </div>
                    <p className="text-slate-500">
                      Requested: {formatTimeOnly(c.checkInAt)} –{' '}
                      {formatTimeOnly(c.checkOutAt)} • {c.reason}
                    </p>
                    {Boolean(c.breaks?.length) && (
                      <p className="text-slate-500">
                        Breaks: {formatBreaks(c.breaks)}
                      </p>
                    )}
                    {c.decisionNote && (
                      <p className="text-slate-400">Note: {c.decisionNote}</p>
                    )}
                  </div>
                  {c.status === 'PENDING' && (
                    <Button
                      variant="secondary"
                      size="xs"
                      loading={cancelCorrMut.isPending}
                      onClick={() => cancelCorrMut.mutate(c.id)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ---------- EVERYONE ON ONE DAY ---------- */}
      {tab === 'day' && can(PERMISSIONS.ATTENDANCE_VIEW) && (
        <AttendanceDayList />
      )}

      {/* ---------- TEAM ATTENDANCE ---------- */}
      {tab === 'team' && can(PERMISSIONS.ATTENDANCE_VIEW) && (
        <div className="animate-enter space-y-4">
          <Card className="flex flex-wrap items-center gap-2.5 p-3.5">
            <Input
              type="date"
              value={teamFrom}
              onChange={(e) => {
                setTeamFrom(e.target.value);
                setTeamPage(0);
              }}
              className="w-40"
            />
            <span className="text-xs text-slate-400">to</span>
            <Input
              type="date"
              value={teamTo}
              onChange={(e) => {
                setTeamTo(e.target.value);
                setTeamPage(0);
              }}
              className="w-40"
            />
            <label className="ml-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={teamLateOnly}
                onChange={(e) => {
                  setTeamLateOnly(e.target.checked);
                  setTeamPage(0);
                }}
                className="h-4 w-4 rounded accent-brand-600"
              />
              Late only
            </label>
            <Select
              aria-label="Status"
              value={teamStatus}
              onChange={(e) => {
                setTeamStatus(e.target.value as AttendanceDayStatus | '');
                setTeamPage(0);
              }}
              className="w-36"
            >
              <option value="">All statuses</option>
              {DAY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {humanizeEnum(s)}
                </option>
              ))}
            </Select>
            {can(PERMISSIONS.ATTENDANCE_MANAGE) &&
              can(PERMISSIONS.USER_VIEW) && (
                <Button
                  size="sm"
                  className="ml-auto"
                  icon={<Plus className="h-4 w-4" />}
                  onClick={() => setDayTarget({})}
                >
                  Enter a day
                </Button>
              )}
          </Card>

          {teamQuery.isLoading ? (
            <Skeleton className="h-64" />
          ) : teamQuery.isError ? (
            <ErrorState
              error={teamQuery.error}
              onRetry={() => teamQuery.refetch()}
            />
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Member</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">In / Out</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Worked</th>
                      <th className="px-4 py-3">Breaks</th>
                      <th className="px-4 py-3">Late</th>
                      {can(PERMISSIONS.ATTENDANCE_MANAGE) && (
                        <th className="px-5 py-3 text-right">Action</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                    {teamQuery.data?.items.map((r) => (
                      <tr key={r.id}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar name={r.user.fullName} size="xs" />
                            <span className="font-medium text-slate-900 dark:text-white">
                              {r.user.fullName}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {formatDate(r.date)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={r.status} />
                        </td>
                        <td className="px-4 py-3">
                          {r.checkInAt
                            ? `${formatTimeOnly(r.checkInAt)} – ${formatTimeOnly(r.checkOutAt)}`
                            : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={r.workMode} />
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {formatMinutes(r.workedMinutes)}
                        </td>
                        <td
                          className="px-4 py-3"
                          title={formatBreaks(r.breaks)}
                        >
                          {r.breakMinutes ? formatMinutes(r.breakMinutes) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          {r.lateMinutes > 0 ? (
                            <Badge tone="amber">{r.lateMinutes}m</Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        {can(PERMISSIONS.ATTENDANCE_MANAGE) && (
                          <td className="px-5 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="xs"
                              icon={<Pencil className="h-3.5 w-3.5" />}
                              onClick={() => {
                                if (r.status) {
                                  setDayTarget({ record: r });
                                  return;
                                }
                                setCorrectingRecord(r);
                                setEditIn(utcIsoToLocalTimeInput(r.checkInAt));
                                setEditOut(
                                  utcIsoToLocalTimeInput(r.checkOutAt),
                                );
                                setEditBreaks(null);
                              }}
                            >
                              {r.status ? 'Edit' : 'Correct'}
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {teamQuery.data && (
                <Pagination
                  page={teamQuery.data.page}
                  totalPages={teamQuery.data.totalPages}
                  totalItems={teamQuery.data.totalItems}
                  size={teamQuery.data.size}
                  onPageChange={setTeamPage}
                />
              )}
            </Card>
          )}
        </div>
      )}

      {/* ---------- MONTHLY SHEET ---------- */}
      {tab === 'sheet' && can(PERMISSIONS.ATTENDANCE_MANAGE) && (
        <AttendanceSheetPanel />
      )}

      {/* ---------- TEAM CORRECTION APPROVALS ---------- */}
      {tab === 'approvals' && can(PERMISSIONS.ATTENDANCE_APPROVE) && (
        <Card className="animate-enter overflow-hidden">
          {approvalsQuery.isLoading ? (
            <div className="p-5">
              <Skeleton className="h-36" />
            </div>
          ) : approvalsQuery.isError ? (
            <div className="p-5">
              <ErrorState
                error={approvalsQuery.error}
                onRetry={() => approvalsQuery.refetch()}
              />
            </div>
          ) : (approvalsQuery.data?.items.length ?? 0) === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No pending corrections"
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {approvalsQuery.data?.items.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Avatar name={c.user.fullName} size="xs" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {c.user.fullName}
                      </span>
                      <span className="text-slate-400">
                        • {formatDate(c.date)}
                      </span>
                    </div>
                    <p className="text-slate-500">
                      Old: {formatTimeOnly(c.oldCheckInAt)} –{' '}
                      {formatTimeOnly(c.oldCheckOutAt)} →{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        New: {formatTimeOnly(c.checkInAt)} –{' '}
                        {formatTimeOnly(c.checkOutAt)}
                      </strong>
                    </p>
                    {(Boolean(c.oldBreakMinutes) ||
                      Boolean(c.breaks?.length)) && (
                      <p className="text-slate-500">
                        Breaks: {formatMinutes(c.oldBreakMinutes ?? 0)} →{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {c.breaks
                            ? formatBreaks(c.breaks) || 'none'
                            : 'unchanged'}
                        </strong>
                      </p>
                    )}
                    <p className="text-slate-600 dark:text-slate-300">
                      Reason: {c.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="success"
                      size="xs"
                      icon={<Check className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setDecisionTarget({ item: c, action: 'approve' });
                        setDecisionNote('');
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      size="xs"
                      icon={<X className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setDecisionTarget({ item: c, action: 'reject' });
                        setDecisionNote('');
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ---------- SHIFTS ---------- */}
      {tab === 'shifts' && can(PERMISSIONS.ATTENDANCE_MANAGE) && (
        <div className="animate-enter space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingShift(null);
                setShiftName('');
                setShiftStart('09:30');
                setShiftEnd('18:30');
                setShiftGrace('15');
                setShiftBreak('0');
                setShiftHalfDay('');
                setShiftModalOpen(true);
              }}
            >
              New Shift
            </Button>
          </div>

          {shiftsQuery.isLoading ? (
            <Skeleton className="h-40" />
          ) : shiftsQuery.isError ? (
            <ErrorState
              error={shiftsQuery.error}
              onRetry={() => shiftsQuery.refetch()}
              title="Shifts unavailable"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shiftsQuery.data?.items.map((s) => (
                <Card key={s.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {s.name}
                        {s.defaultShift && (
                          <Badge tone="blue">
                            <Star className="h-3 w-3" /> Default
                          </Badge>
                        )}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatShiftTime(s.startTime)} –{' '}
                        {formatShiftTime(s.endTime)}
                        {s.endsNextDay ? ' (next day)' : ''}
                      </p>
                    </div>
                    <Switch
                      checked={s.active}
                      disabled={s.defaultShift}
                      onChange={(next) =>
                        toggleShiftMut.mutate({ id: s.id, active: next })
                      }
                      label={`Toggle ${s.name}`}
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Grace period: <strong>{s.graceMinutes} min</strong>
                    {s.breakMinutes !== undefined && (
                      <>
                        {' '}
                        • Planned break: <strong>{s.breakMinutes} min</strong>
                      </>
                    )}
                    {s.halfDayBefore && (
                      <>
                        {' '}
                        • Half day if leaving before{' '}
                        <strong>{formatShiftTime(s.halfDayBefore)}</strong>
                      </>
                    )}
                  </p>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      variant="secondary"
                      size="xs"
                      icon={<Pencil className="h-3 w-3" />}
                      onClick={() => {
                        setEditingShift(s);
                        setShiftName(s.name);
                        setShiftStart(formatShiftTime(s.startTime));
                        setShiftEnd(formatShiftTime(s.endTime));
                        setShiftGrace(String(s.graceMinutes));
                        setShiftBreak(String(s.breakMinutes ?? 0));
                        setShiftHalfDay(
                          s.halfDayBefore
                            ? formatShiftTime(s.halfDayBefore)
                            : '',
                        );
                        setShiftModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    {!s.defaultShift && s.active && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => defaultShiftMut.mutate(s.id)}
                      >
                        Set default
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <AttendanceDayModal
        target={dayTarget}
        onClose={() => setDayTarget(null)}
      />

      <Modal
        open={corrModalOpen}
        onClose={() => setCorrModalOpen(false)}
        title="Request Attendance Correction"
        description="Submit corrected times for today or the last 31 days."
      >
        <form onSubmit={handleCorrSubmit} className="space-y-4">
          <Field label="Date" required>
            <Input
              type="date"
              value={corrDate}
              onChange={(e) => {
                setCorrDate(e.target.value);
                setCorrBreaks(null);
              }}
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Check-in time">
              <Input
                type="time"
                value={corrIn}
                onChange={(e) => setCorrIn(e.target.value)}
              />
            </Field>
            <Field
              label="Check-out time"
              hint={
                corrOut && corrCheckIn && corrOut < corrCheckIn
                  ? 'On the next day'
                  : undefined
              }
            >
              <Input
                type="time"
                value={corrOut}
                onChange={(e) => setCorrOut(e.target.value)}
              />
            </Field>
          </div>
          {corrMonthQuery.data?.breakMinutes !== undefined && (
            <BreaksEditor
              rows={corrBreaks ?? toBreakRows(corrRecord?.breaks)}
              onChange={setCorrBreaks}
            />
          )}
          <Field label="Work mode">
            <Select
              value={corrMode}
              onChange={(e) => setCorrMode(e.target.value as WorkMode)}
            >
              <option value="OFFICE">Office</option>
              <option value="HOME">Work from home</option>
            </Select>
          </Field>
          <Field label="Reason" required>
            <Textarea
              value={corrReason}
              onChange={(e) => setCorrReason(e.target.value)}
              placeholder="Explain why a correction is needed"
              maxLength={500}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCorrModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createCorrMut.isPending}>
              Submit request
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(correctingRecord)}
        onClose={() => setCorrectingRecord(null)}
        title="Correct Attendance"
        description={
          correctingRecord
            ? `${correctingRecord.user.fullName} — ${formatDate(correctingRecord.date)}`
            : undefined
        }
        size="sm"
      >
        <div className="space-y-4">
          <Field label="Check-in time">
            <Input
              type="time"
              value={editIn}
              onChange={(e) => setEditIn(e.target.value)}
            />
          </Field>
          <Field
            label="Check-out time"
            hint={
              editOut && editIn && editOut < editIn
                ? 'On the next day'
                : undefined
            }
          >
            <Input
              type="time"
              value={editOut}
              onChange={(e) => setEditOut(e.target.value)}
            />
          </Field>
          {correctingRecord?.breaks && (
            <BreaksEditor
              rows={editBreaks ?? toBreakRows(correctingRecord.breaks)}
              onChange={setEditBreaks}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setCorrectingRecord(null)}
            >
              Cancel
            </Button>
            <Button
              loading={correctRecordMut.isPending}
              disabled={hasIncompleteBreak(editBreaks)}
              onClick={() => correctRecordMut.mutate()}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(decisionTarget)}
        onClose={() => setDecisionTarget(null)}
        title={
          decisionTarget?.action === 'approve'
            ? 'Approve Correction'
            : 'Reject Correction'
        }
        size="sm"
      >
        <div className="space-y-4">
          <Field label="Note (optional)">
            <Textarea
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              maxLength={500}
              placeholder="Visible to the employee"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDecisionTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={
                decisionTarget?.action === 'approve' ? 'success' : 'danger'
              }
              loading={decideCorrMut.isPending}
              onClick={() => decideCorrMut.mutate()}
            >
              {decisionTarget?.action === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        title={editingShift ? 'Edit Shift' : 'Create Shift'}
        size="sm"
      >
        <form onSubmit={handleShiftSubmit} className="space-y-4">
          <Field label="Shift name" required>
            <Input
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              maxLength={50}
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start time" required>
              <Input
                type="time"
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
                required
              />
            </Field>
            <Field label="End time" required>
              <Input
                type="time"
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field label="Grace minutes (0–240)" required>
            <Input
              type="number"
              min={0}
              max={240}
              value={shiftGrace}
              onChange={(e) => setShiftGrace(e.target.value)}
              required
            />
          </Field>
          {shiftBreaksSupported && (
            <Field
              label="Planned break minutes (0–240)"
              hint="For example 60 for lunch. Never counts as working time."
            >
              <Input
                type="number"
                min={0}
                max={240}
                value={shiftBreak}
                onChange={(e) => setShiftBreak(e.target.value)}
              />
            </Field>
          )}
          {shiftHalfDaySupported && (
            <Field
              label="Half day if leaving before"
              hint={
                editingShift
                  ? 'After the start and not after the end. Left empty, it stays as it is.'
                  : 'After the start and not after the end. Left empty: 2 hours before the end.'
              }
            >
              <Input
                type="time"
                value={shiftHalfDay}
                onChange={(e) => setShiftHalfDay(e.target.value)}
              />
            </Field>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setShiftModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saveShiftMut.isPending}>
              {editingShift ? 'Save' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
