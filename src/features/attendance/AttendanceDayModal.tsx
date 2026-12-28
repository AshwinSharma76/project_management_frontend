import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BreaksEditor } from '@/components/common/BreaksEditor';
import {
  Button,
  ErrorState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
} from '@/components/ui';
import { attendanceApi, usersApi } from '@/services/api';
import { getErrorMessage } from '@/services/api-client';
import type {
  AttendanceDayPayload,
  AttendanceDayStatus,
  AttendanceRecord,
  WorkMode,
} from '@/types/api';
import {
  DAY_STATUSES,
  hasIncompleteBreak,
  toBreakPayload,
  toBreakRows,
  type BreakRow,
} from '@/utils/attendance';
import {
  formatDate,
  getTodayDateInput,
  humanizeEnum,
  localDateTimeToUtcIso,
  shiftTimeToUtcIso,
  utcIsoToLocalTimeInput,
} from '@/utils/format';

/** The recorded day to edit, or no record to pick a person and a date. */
export interface AttendanceDayTarget {
  record?: AttendanceRecord;
}

export function AttendanceDayModal({
  target,
  onClose,
}: {
  target: AttendanceDayTarget | null;
  onClose: () => void;
}) {
  const record = target?.record;
  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={record ? 'Edit Attendance Day' : 'Enter Attendance Day'}
      description={
        record
          ? `${record.user.fullName} — ${formatDate(record.date)}`
          : 'Record one day of one person.'
      }
      size="sm"
    >
      {record ? (
        <DayForm
          userId={record.user.id}
          date={record.date}
          existing={record}
          onClose={onClose}
        />
      ) : (
        <DayPicker onClose={onClose} />
      )}
    </Modal>
  );
}

function DayPicker({ onClose }: { onClose: () => void }) {
  const [userId, setUserId] = useState('');
  const [date, setDate] = useState(getTodayDateInput());

  const usersQuery = useQuery({
    queryKey: ['users', 'select'],
    queryFn: () => usersApi.list({ active: true, size: 100 }),
  });

  // Saving replaces the whole day, so what is recorded must be shown first.
  const dayQuery = useQuery({
    queryKey: ['attendance', 'day', userId, date],
    queryFn: () =>
      attendanceApi.listTeam({
        userId: Number(userId),
        from: date,
        to: date,
        size: 1,
      }),
    enabled: Boolean(userId && date),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const existing = dayQuery.data?.items[0];

  return (
    <div className="space-y-4">
      {usersQuery.isError && (
        <ErrorState
          error={usersQuery.error}
          onRetry={() => usersQuery.refetch()}
        />
      )}
      <Field label="Person" required>
        <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Choose a person</option>
          {usersQuery.data?.items.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Date" required>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>
      {userId &&
        date &&
        (dayQuery.isPending ? (
          <Skeleton className="h-32" />
        ) : dayQuery.isError ? (
          <ErrorState
            error={dayQuery.error}
            onRetry={() => dayQuery.refetch()}
          />
        ) : (
          <DayForm
            key={`${userId}-${date}-${existing?.id}`}
            userId={Number(userId)}
            date={date}
            existing={existing}
            onClose={onClose}
          />
        ))}
    </div>
  );
}

/** Keeps the recorded seconds when the time was not changed in the form. */
function keepSeconds(iso: string, recorded: string | null | undefined): string {
  const minute = (value: string) => Math.floor(Date.parse(value) / 60_000);
  return recorded && minute(recorded) === minute(iso) ? recorded : iso;
}

function DayForm({
  userId,
  date,
  existing,
  onClose,
}: {
  userId: number;
  date: string;
  existing?: AttendanceRecord;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isFuture = date > getTodayDateInput();
  const [status, setStatus] = useState<AttendanceDayStatus>(
    existing?.status ?? (isFuture ? 'LEAVE' : 'PRESENT'),
  );
  const [workMode, setWorkMode] = useState<WorkMode>(
    existing?.workMode ?? 'OFFICE',
  );
  const [checkIn, setCheckIn] = useState(
    utcIsoToLocalTimeInput(existing?.checkInAt),
  );
  const [checkOut, setCheckOut] = useState(
    utcIsoToLocalTimeInput(existing?.checkOutAt),
  );
  const [breaks, setBreaks] = useState<BreakRow[]>(
    toBreakRows(existing?.breaks),
  );
  const [confirmRemove, setConfirmRemove] = useState(false);

  const worked = status === 'PRESENT' || status === 'HALF_DAY';
  const missingCheckIn = worked && Boolean(checkOut) && !checkIn;

  const buildPayload = (): AttendanceDayPayload => {
    if (!worked) return { userId, date, status };
    return {
      userId,
      date,
      status,
      workMode,
      ...(checkIn && {
        checkInAt: keepSeconds(
          localDateTimeToUtcIso(date, checkIn),
          existing?.checkInAt,
        ),
        breaks: toBreakPayload(breaks, date, checkIn),
      }),
      ...(checkOut && {
        checkOutAt: keepSeconds(
          shiftTimeToUtcIso(date, checkOut, checkIn),
          existing?.checkOutAt,
        ),
      }),
    };
  };

  const saveMut = useMutation({
    mutationFn: (payload: AttendanceDayPayload) =>
      attendanceApi.setDay(payload),
    onSuccess: (saved, payload) => {
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        !payload.status
          ? 'Entry removed'
          : payload.status === 'PRESENT' && saved?.status === 'HALF_DAY'
            ? 'Saved as a half day, because the check-out is early'
            : 'Attendance saved',
      );
      onClose();
    },
    onError: (err) => {
      setConfirmRemove(false);
      toast.error(getErrorMessage(err));
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (missingCheckIn || (worked && checkIn && hasIncompleteBreak(breaks))) {
      return;
    }
    saveMut.mutate(buildPayload());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field
        label="Status"
        hint={
          isFuture ? 'A future day can only be leave or holiday.' : undefined
        }
        required
      >
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value as AttendanceDayStatus)}
        >
          {DAY_STATUSES.filter(
            (s) => !isFuture || s === 'LEAVE' || s === 'HOLIDAY',
          ).map((s) => (
            <option key={s} value={s}>
              {humanizeEnum(s)}
            </option>
          ))}
        </Select>
      </Field>
      {status === 'LEAVE' && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          This does not take anything from the leave balance.
        </p>
      )}

      {worked && (
        <>
          <Field label="Work mode">
            <Select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value as WorkMode)}
            >
              <option value="OFFICE">Office</option>
              <option value="HOME">Work from home</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Check-in time"
              error={
                missingCheckIn ? 'Needed with a check-out time' : undefined
              }
            >
              <Input
                type="time"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
              />
            </Field>
            <Field
              label="Check-out time"
              hint={
                checkOut && checkIn && checkOut < checkIn
                  ? 'On the next day'
                  : undefined
              }
            >
              <Input
                type="time"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </Field>
          </div>
          {checkIn && <BreaksEditor rows={breaks} onChange={setBreaks} />}
        </>
      )}

      {confirmRemove ? (
        <div className="space-y-3" role="alert">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Take back the manual entry for {formatDate(date)}? Its status and
            times are removed.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              disabled={saveMut.isPending}
              onClick={() => setConfirmRemove(false)}
            >
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={saveMut.isPending}
              onClick={() => saveMut.mutate({ userId, date })}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {existing && (
            <Button
              variant="ghost"
              className="mr-auto"
              disabled={saveMut.isPending}
              onClick={() => setConfirmRemove(true)}
            >
              Remove entry
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saveMut.isPending}>
            Save
          </Button>
        </div>
      )}
    </form>
  );
}
