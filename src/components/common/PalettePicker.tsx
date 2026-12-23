import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Palette } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { PALETTES } from '@/utils/palettes';
import { cn } from '@/utils/cn';

/** Header button with the colour themes. */
export function PalettePicker() {
  const { palette, setPalette } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Colour theme"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        <Palette className="h-[18px] w-[18px]" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute -right-20 z-40 mt-2 max-h-[calc(100vh-5rem)] w-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:right-0"
          >
            <p className="px-1 text-xs font-semibold text-slate-900 dark:text-white">
              Colour theme
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {PALETTES.map((p) => {
                const selected = p.id === palette;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={(e) => {
                      if (selected) return;
                      const box = e.currentTarget.getBoundingClientRect();
                      setPalette(p.id, {
                        x: box.left + box.width / 2,
                        y: box.top + box.height / 2,
                      });
                    }}
                    className={cn(
                      'rounded-xl border p-1.5 text-left transition-colors',
                      selected
                        ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/15'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800',
                    )}
                  >
                    <span className="relative flex h-6 overflow-hidden rounded-lg">
                      {p.swatch.map((color, i) => (
                        <span
                          key={color}
                          className={i === 0 ? 'flex-[2]' : 'flex-1'}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                      {selected && (
                        <Check className="absolute left-1 top-1 h-4 w-4 text-white" />
                      )}
                    </span>
                    <span className="mt-1 block truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                      {p.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
