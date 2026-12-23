import { useState, type ReactNode } from 'react';
import { Button, ConfirmDialog, Drawer, Switch } from '@/components/ui';
import type { PermissionItem } from '@/types/api';

export interface PermissionRow extends PermissionItem {
  checked: boolean;
  disabled: boolean;
  note?: ReactNode;
}

/** "USER_ACCESS_MANAGE" -> "User access manage" */
const permissionTitle = (code: string) => {
  const words = code.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Permission switches grouped by module; nothing is sent before "Save". */
export function PermissionDrawer({
  title,
  subtitle,
  rows,
  status,
  changeCount,
  saving,
  onToggle,
  onDiscard,
  onSave,
  onClose,
}: {
  title: string;
  subtitle: string;
  rows: PermissionRow[];
  /** Shown instead of the list, for loading and errors. */
  status?: ReactNode;
  changeCount: number;
  saving: boolean;
  onToggle: (row: PermissionRow, checked: boolean) => void;
  onDiscard: () => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const [confirmClose, setConfirmClose] = useState(false);
  const modules = [...new Set(rows.map((r) => r.module))];

  return (
    <>
      <Drawer
        open
        onClose={() => {
          if (saving) return;
          if (changeCount > 0) setConfirmClose(true);
          else onClose();
        }}
        title={title}
        subtitle={subtitle}
        width="max-w-xl"
      >
        {status ?? (
          <div className="space-y-5">
            {modules.map((module) => (
              <section key={module} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {module.replace(/_/g, ' ')}
                </h3>
                <div className="space-y-1.5">
                  {rows
                    .filter((r) => r.module === module)
                    .map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 px-3.5 py-2.5 text-xs transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {permissionTitle(r.code)}
                          </p>
                          <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-300">
                            {r.description}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {r.note}
                          <Switch
                            checked={r.checked}
                            disabled={r.disabled || saving}
                            onChange={(next) => onToggle(r, next)}
                            label={permissionTitle(r.code)}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            ))}
            {changeCount > 0 && (
              <div className="sticky -bottom-4 -mx-5 -mb-4 flex animate-enter items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {changeCount} unsaved change{changeCount === 1 ? '' : 's'}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={saving}
                    onClick={onDiscard}
                  >
                    Discard
                  </Button>
                  <Button size="sm" loading={saving} onClick={onSave}>
                    Save changes
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={onClose}
        title="Discard changes?"
        message="The permission changes have not been saved."
        confirmLabel="Discard"
      />
    </>
  );
}
