import {
  formatTimeOnly,
  shiftTimeToUtcIso,
  utcIsoToLocalTimeInput,
} from '@/utils/format';
import type { AttendanceBreak, AttendanceDayStatus } from '@/types/api';

export const MAX_BREAKS = 20;

export const DAY_STATUSES: AttendanceDayStatus[] = [
  'PRESENT',
  'HALF_DAY',
  'ABSENT',
  'LEAVE',
  'HOLIDAY',
];

/** One break in a form. `original` keeps the seconds of an unedited break. */
export interface BreakRow {
  start: string;
  end: string;
  original?: AttendanceBreak;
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
