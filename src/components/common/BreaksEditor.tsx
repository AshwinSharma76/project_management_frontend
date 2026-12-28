import { Coffee, Plus, Trash2 } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { MAX_BREAKS, type BreakRow } from '@/utils/attendance';

export function BreaksEditor({
  rows,
  onChange,
}: {
  rows: BreakRow[];
  onChange: (rows: BreakRow[]) => void;
}) {
  const update = (index: number, patch: Partial<BreakRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
          <Coffee className="h-3.5 w-3.5 text-slate-400" />
          Breaks
        </span>
        <Button
          variant="ghost"
          size="xs"
          icon={<Plus className="h-3.5 w-3.5" />}
          disabled={rows.length >= MAX_BREAKS}
          onClick={() => onChange([...rows, { start: '', end: '' }])}
        >
          Add break
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No breaks on this day.
        </p>
      ) : (
        rows.map((row, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              type="time"
              className="min-w-0"
              aria-label={`Break ${i + 1} start`}
              value={row.start}
              onChange={(e) => update(i, { start: e.target.value })}
              required
            />
            <span className="text-xs text-slate-400">to</span>
            <Input
              type="time"
              className="min-w-0"
              aria-label={`Break ${i + 1} end`}
              value={row.end}
              onChange={(e) => update(i, { end: e.target.value })}
              required
            />
            <Button
              variant="ghost"
              size="xs"
              className="shrink-0"
              aria-label={`Remove break ${i + 1}`}
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => onChange(rows.filter((_, x) => x !== i))}
            />
          </div>
        ))
      )}
    </div>
  );
}
