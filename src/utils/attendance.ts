import {
  formatTimeOnly,
  shiftTimeToUtcIso,
  utcIsoToLocalTimeInput,
} from '@/utils/format';
import type { AttendanceBreak, AttendanceRecord } from '@/types/api';

export const MAX_BREAKS = 20;

/** One break in a form. `original` keeps the seconds of an unedited break. */
export interface BreakRow {
  start: string;
  end: string;
  original?: AttendanceBreak;
}

/**
 * Which attendance step comes next. Servers without break support do not send
 * `breaks`; there a check-out ends the day and a second check-in is refused.
 */
export function getAttendanceState(
  today: AttendanceRecord | null | undefined,
): 'idle' | 'working' | 'away' | 'finished' {
  if (!today) return 'idle';
  if (!today.checkOutAt) return 'working';
  return today.breaks ? 'away' : 'finished';
}

export function getBreakSeconds(record: AttendanceRecord | null | undefined) {
  return Math.floor(
    (record?.breaks ?? []).reduce(
      (sum, b) => sum + (Date.parse(b.endAt) - Date.parse(b.startAt)),
      0,
    ) / 1000,
  );
}

export function formatBreaks(
  breaks: AttendanceBreak[] | null | undefined,
): string {
  return (breaks ?? [])
    .map((b) => `${formatTimeOnly(b.startAt)} – ${formatTimeOnly(b.endAt)}`)
    .join(', ');
}

export function toBreakRows(
  breaks: AttendanceBreak[] | null | undefined,
): BreakRow[] {
  return (breaks ?? []).map((b) => ({
    start: utcIsoToLocalTimeInput(b.startAt),
    end: utcIsoToLocalTimeInput(b.endAt),
    original: b,
  }));
}

export function toBreakPayload(
  rows: BreakRow[],
  date: string,
  checkInTime: string,
): AttendanceBreak[] {
  return rows.map(({ start, end, original }) => ({
    startAt:
      original && utcIsoToLocalTimeInput(original.startAt) === start
        ? original.startAt
        : shiftTimeToUtcIso(date, start, checkInTime),
    endAt:
      original && utcIsoToLocalTimeInput(original.endAt) === end
        ? original.endAt
        : shiftTimeToUtcIso(date, end, checkInTime),
  }));
}

export function hasIncompleteBreak(rows: BreakRow[] | null): boolean {
  return Boolean(rows?.some((r) => !r.start || !r.end));
}
