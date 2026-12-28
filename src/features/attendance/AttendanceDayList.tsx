import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { attendanceApi, departmentsApi } from '@/services/api';
import { useDebounce } from '@/hooks/useDebounce';
import {
  formatDate,
  formatTimeOnly,
  getTodayDateInput,
  humanizeEnum,
} from '@/utils/format';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  StatusPill,
} from '@/components/ui';
import type { AttendanceDayEntry, AttendanceDayQuery } from '@/types/api';

type DayStatus = NonNullable<AttendanceDayQuery['status']>;

const STATUSES: DayStatus[] = [
  'PRESENT',
  'HALF_DAY',
  'LEAVE',
  'ABSENT',
  'HOLIDAY',
  'WEEKEND',
];
const NOT_RECORDED = 'NOT_RECORDED';

const SORTS = [
  { value: 'user,asc', label: 'Name' },
  { value: 'lateMinutes,desc', label: 'Latest first' },
  { value: 'checkInAt,asc', label: 'Check-in time' },
  { value: 'status,asc', label: 'Status' },
];

/**
 * Everyone on one day, also the people without an entry. The filters are in
 * the address, so the dashboard numbers can link to the list behind them.
 */
export function AttendanceDayList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300).trim();
  const [departmentId, setDepartmentId] = useState('');

  const date = searchParams.get('date') || getTodayDateInput();
  const statusParam = searchParams.get('status') ?? '';
  const notRecorded = statusParam === NOT_RECORDED;
  const status = STATUSES.find((s) => s === statusParam);
  const sortParam = searchParams.get('sort');
  const sort = SORTS.find((s) => s.value === sortParam)?.value ?? 'user,asc';

  const setParam = (name: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(name, value);
    else params.delete(name);
    setSearchParams(params, { replace: true });
    setPage(0);
  };

  const query: AttendanceDayQuery = {
    page,
    size: 20,
    date,
    status,
    notRecorded: notRecorded || undefined,
    departmentId: departmentId ? Number(departmentId) : undefined,
    search: debouncedSearch || undefined,
    sort,
  };
  const dayQuery = useQuery({
    queryKey: ['attendance', 'day', query],
    queryFn: () => attendanceApi.day(query),
  });

  const deptsQuery = useQuery({
    queryKey: ['departments', 'dropdown'],
    queryFn: () => departmentsApi.list({ active: true, size: 100 }),
  });

  const filtered = Boolean(
    status || notRecorded || departmentId || debouncedSearch,
  );

  return (
    <div className="animate-enter space-y-4">
      <Card className="flex flex-wrap items-center gap-2.5 p-3.5">
        <Input
          type="date"
          aria-label="Day"
          value={date}
          onChange={(e) => setParam('date', e.target.value)}
          className="w-40"
        />
        <SearchInput
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(0);
          }}
          placeholder="Search by name..."
          className="min-w-44 flex-1"
        />
        <Select
          aria-label="Status"
          value={notRecorded ? NOT_RECORDED : (status ?? '')}
          onChange={(e) => setParam('status', e.target.value)}
          className="w-40"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {humanizeEnum(s)}
            </option>
          ))}
          <option value={NOT_RECORDED}>Not recorded yet</option>
        </Select>
        {(deptsQuery.data?.items.length ?? 0) > 0 && (
          <Select
            aria-label="Department"
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setPage(0);
            }}
            className="w-44"
          >
            <option value="">All departments</option>
            {deptsQuery.data?.items.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        )}
        <Select
          aria-label="Sort by"
          value={sort}
          onChange={(e) => setParam('sort', e.target.value)}
          className="w-40"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              Sort: {s.label}
            </option>
          ))}
        </Select>
      </Card>

      {dayQuery.isLoading ? (
        <Skeleton className="h-64" />
      ) : dayQuery.isError ? (
        <ErrorState error={dayQuery.error} onRetry={() => dayQuery.refetch()} />
      ) : (dayQuery.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title={filtered ? 'Nobody matches these filters' : 'Nobody to show'}
          description={
            filtered
              ? 'Change the filters to see more people.'
              : 'There are no active users below your role level.'
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                Attendance on {formatDate(date)}
              </caption>
              <thead className="border-b border-slate-200/80 bg-slate-50/70 font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/40">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">In / Out</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-5 py-3">Late</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {dayQuery.data?.items.map((entry) => (
                  <tr key={entry.user.id}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar name={entry.user.fullName} size="xs" />
                        <span className="whitespace-nowrap font-medium text-slate-900 dark:text-white">
                          {entry.user.fullName}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {entry.status ? (
                        <StatusPill status={entry.status} />
                      ) : (
                        <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">
                          Not recorded yet
                        </span>
                      )}
                      <DayNote entry={entry} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                      {entry.checkInAt
                        ? `${formatTimeOnly(entry.checkInAt)} – ${formatTimeOnly(entry.checkOutAt)}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={entry.workMode} />
                    </td>
                    <td className="px-5 py-3">
                      {entry.lateMinutes > 0 ? (
                        <Badge tone="amber">{entry.lateMinutes}m</Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {dayQuery.data && (
            <Pagination
              page={dayQuery.data.page}
              totalPages={dayQuery.data.totalPages}
              totalItems={dayQuery.data.totalItems}
              size={dayQuery.data.size}
              onPageChange={setPage}
            />
          )}
        </Card>
      )}
    </div>
  );
}

/** The leave of the day, and what the other half of a half day was. */
function DayNote({ entry }: { entry: AttendanceDayEntry }) {
  const notes = entry.leave.map((l) =>
    l.halfDay ? `${l.leaveType} (${humanizeEnum(l.halfDay)})` : l.leaveType,
  );
  if (entry.otherHalf === 'ABSENT') notes.push('Other half absent');
  if (entry.otherHalf === 'LEAVE' && notes.length === 0)
    notes.push('Other half on leave');
  if (notes.length === 0) return null;
  return (
    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
      {notes.join(', ')}
    </p>
  );
}
