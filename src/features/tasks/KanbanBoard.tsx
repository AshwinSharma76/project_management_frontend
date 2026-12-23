import { useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { Flag } from 'lucide-react';
import { Avatar, StatusPill } from '@/components/ui';
import { cn } from '@/utils/cn';
import { formatDate, isOverdueDate } from '@/utils/format';
import { BOARD_COLUMNS } from '@/features/tasks/boardColumns';
import type { TaskItem, TaskStatus } from '@/types/api';

type PointerLike = MouseEvent | TouchEvent | PointerEvent;

function columnAt(e: PointerLike): TaskStatus | null {
  if (!('clientX' in e)) return null;
  // Not closest(): the dragged card still belongs to the column it came from.
  const column = document
    .elementsFromPoint(e.clientX, e.clientY)
    .find((el) => el.matches('[data-board-status]'));
  return (column?.getAttribute('data-board-status') ??
    null) as TaskStatus | null;
}

function BoardCard({
  task,
  movable,
  onHover,
  onMove,
  onOpen,
}: {
  task: TaskItem;
  movable: boolean;
  onHover: (status: TaskStatus | null) => void;
  onMove: (status: TaskStatus) => void;
  onOpen: () => void;
}) {
  const controls = useDragControls();
  const dragged = useRef(false);
  const overdue = task.status !== 'DONE' && isOverdueDate(task.dueDate);

  return (
    <motion.div
      layoutId={`board-task-${task.id}`}
      transition={{ type: 'spring', stiffness: 380, damping: 36 }}
      drag={movable}
      dragControls={controls}
      dragListener={false}
      dragSnapToOrigin
      dragMomentum={false}
      whileDrag={{ scale: 1.04, rotate: 2, zIndex: 40, cursor: 'grabbing' }}
      onPointerDown={(e) => {
        // Touch keeps scrolling the page; the status menu works there.
        const onMenu = (e.target as HTMLElement).closest('select');
        if (movable && e.pointerType === 'mouse' && e.button === 0 && !onMenu) {
          controls.start(e);
        }
      }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDrag={(e) => onHover(columnAt(e))}
      onDragEnd={(e) => {
        const target = columnAt(e);
        onHover(null);
        if (target && target !== task.status) onMove(target);
        // The browser still sends a click after the drop: ignore that one.
        setTimeout(() => {
          dragged.current = false;
        }, 50);
      }}
      onClick={() => {
        if (!dragged.current) onOpen();
      }}
      className={cn(
        'relative select-none rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-brand-300 hover:shadow-lg hover:shadow-brand-900/5 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-500/40',
        movable ? 'cursor-grab' : 'cursor-pointer',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <StatusPill status={task.priority} />
        {task.dueDate && (
          <span
            className={cn(
              'text-[11px]',
              overdue
                ? 'font-semibold text-rose-600 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400',
            )}
          >
            {formatDate(task.dueDate)}
          </span>
        )}
      </div>
      <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
        {task.title}
      </p>
      {task.milestone && (
        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-cyan-700 dark:text-cyan-400">
          <Flag className="h-3 w-3" />
          {task.milestone.name}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
        {task.assignee ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <Avatar name={task.assignee.fullName} size="xs" />
            <span className="max-w-[100px] truncate">
              {task.assignee.fullName.split(' ')[0]}
            </span>
          </span>
        ) : (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Unassigned
          </span>
        )}
        {movable && (
          <select
            value={task.status}
            aria-label={`Change status for ${task.title}`}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onMove(e.target.value as TaskStatus)}
            className="h-6 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="TODO">Todo</option>
            <option value="IN_PROGRESS">Progress</option>
            <option value="IN_REVIEW">Review</option>
            <option value="DONE">Done</option>
          </select>
        )}
      </div>
    </motion.div>
  );
}

/** Board with one column per status; cards can be dragged with the mouse. */
export function KanbanBoard({
  tasks,
  canMove,
  onMove,
  onOpen,
}: {
  tasks: TaskItem[];
  canMove: (task: TaskItem) => boolean;
  onMove: (taskId: number, status: TaskStatus) => void;
  onOpen: (taskId: number) => void;
}) {
  const [target, setTarget] = useState<TaskStatus | null>(null);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {BOARD_COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.status);
        return (
          <div
            key={col.status}
            data-board-status={col.status}
            className={cn(
              'flex flex-col rounded-2xl border p-3 transition-[background-color,border-color,box-shadow] duration-200',
              target === col.status
                ? 'border-brand-400 bg-brand-50 ring-2 ring-brand-500/20 dark:border-brand-500/60 dark:bg-brand-500/10'
                : 'border-slate-200/60 bg-slate-100/80 dark:border-slate-800/80 dark:bg-slate-900/60',
            )}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span className={cn('h-2 w-2 rounded-full', col.dot)} />
                {col.label}
              </span>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={colTasks.length}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  {colTasks.length}
                </motion.span>
              </AnimatePresence>
            </div>

            <div className="flex-1 space-y-2.5">
              {colTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300/70 py-8 text-center text-[11px] text-slate-500 dark:border-slate-700/70 dark:text-slate-400">
                  {target === col.status ? 'Drop here' : 'No tasks'}
                </div>
              ) : (
                colTasks.map((t) => (
                  <BoardCard
                    key={t.id}
                    task={t}
                    movable={canMove(t)}
                    onHover={setTarget}
                    onMove={(status) => onMove(t.id, status)}
                    onOpen={() => onOpen(t.id)}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
