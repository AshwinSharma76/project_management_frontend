import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FileEdit,
  Users,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatDate, humanizeEnum } from '@/utils/format';
import { AnimatedNumber, Badge, Card } from '@/components/ui';
import type { AttendanceToday, PendingApprovals } from '@/types/api';

const STATUS_TILES = [
  { status: 'PRESENT', dot: 'bg-emerald-500' },
  { status: 'HALF_DAY', dot: 'bg-amber-500' },
  { status: 'LEAVE', dot: 'bg-blue-500' },
  { status: 'ABSENT', dot: 'bg-rose-500' },
  { status: 'HOLIDAY', dot: 'bg-cyan-500', hideZero: true },
  { status: 'WEEKEND', dot: 'bg-slate-400', hideZero: true },
] as const;

/** Each number opens the list of the people behind it. */
export function TeamTodayCard({
  data,
  className,
}: {
  data: AttendanceToday;
  className?: string;
}) {
  const dayLink = (params: string) =>
    `/attendance?tab=day&date=${data.date}${params}`;
  const tiles = [
    ...STATUS_TILES.map((t) => ({
      key: t.status as string,
      label: humanizeEnum(t.status),
      dot: t.dot as string,
      count: data.byStatus[t.status] ?? 0,
      hideZero: 'hideZero' in t,
    })).filter((t) => t.count > 0 || !t.hideZero),
    {
      key: 'NOT_RECORDED',
      label: 'Not recorded yet',
      dot: 'border-2 border-slate-400 dark:border-slate-500',
      count: data.notRecorded,
    },
  ];

  return (
    <Card className={cn('p-5', className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Users className="h-4 w-4 text-brand-500" />
          Team today
          <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
            {formatDate(data.date)}
          </span>
          {data.holiday && <Badge tone="cyan">{data.holiday}</Badge>}
        </h2>
        <Link
          to={dayLink('')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
        >
          All {data.total} {data.total === 1 ? 'person' : 'people'}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]">
        {tiles.map((t) => (
          <li key={t.key}>
            <Link
              to={dayLink(`&status=${t.key}`)}
              className="block h-full rounded-xl border border-slate-200/80 px-3.5 py-3 transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:bg-slate-50 dark:border-slate-800 dark:hover:border-brand-500/40 dark:hover:bg-slate-800/50"
            >
              <span className="block text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                <AnimatedNumber value={t.count} />
              </span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <span
                  className={cn('h-2 w-2 shrink-0 rounded-full', t.dot)}
                  aria-hidden
                />
                {t.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-3.5 text-xs text-slate-500 dark:text-slate-400">
        {data.fromHome} working from home,{' '}
        <Link
          to={dayLink('&sort=lateMinutes,desc')}
          className="font-medium text-brand-600 hover:underline dark:text-brand-400"
        >
          {data.late} came in late
        </Link>
      </p>
    </Card>
  );
}

/** Requests that wait for a decision of the user who is logged in. */
export function PendingApprovalsCard({
  data,
  className,
}: {
  data: PendingApprovals;
  className?: string;
}) {
  const rows = [
    {
      label: 'Leave requests',
      count: data.leave,
      to: '/leave?tab=approvals',
      icon: <CalendarClock className="h-4 w-4 text-cyan-500" />,
    },
    {
      label: 'Attendance corrections',
      count: data.corrections,
      to: '/attendance?tab=approvals',
      icon: <FileEdit className="h-4 w-4 text-amber-500" />,
    },
  ].filter((r) => r.count !== null);

  return (
    <Card className={cn('p-5', className)}>
      <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
        Waiting for your approval
      </h2>
      {data.total === 0 ? (
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          Nothing is waiting for you.
        </p>
      ) : (
        <ul className="-mx-2">
          {rows.map((r) => (
            <li key={r.label}>
              <Link
                to={r.to}
                className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                {r.icon}
                <span className="flex-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                  {r.label}
                </span>
                <span className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  <AnimatedNumber value={r.count ?? 0} />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
