import type { TaskStatus } from '@/types/api';

export const BOARD_COLUMNS: Array<{
  status: TaskStatus;
  label: string;
  dot: string;
}> = [
  { status: 'TODO', label: 'Todo', dot: 'bg-slate-400' },
  { status: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-brand-500' },
  { status: 'IN_REVIEW', label: 'In Review', dot: 'bg-amber-500' },
  { status: 'DONE', label: 'Done', dot: 'bg-emerald-500' },
];
