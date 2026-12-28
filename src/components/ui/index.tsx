import {
  forwardRef,
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useSeason } from '@/hooks/useSeason';
import { cn } from '@/utils/cn';
import { prefersReducedMotion, ripple } from '@/utils/effects';
import { getInitials, humanizeEnum } from '@/utils/format';
import { ApiError } from '@/services/api-client';

// ---------- Brand ----------
const BRAND_NAME = 'SKYBRIDGE EAGLE';
const BRAND_TAGLINE = 'PMS & HRMS';

const brandLogoSizes = {
  sm: { name: 'text-lg', tagline: 'text-xs' },
  md: { name: 'text-2xl', tagline: 'text-base' },
  lg: { name: 'text-3xl', tagline: 'text-lg' },
};

/** The company name as the logo. `onDark` is for areas that are always dark. */
export function BrandLogo({
  size = 'sm',
  onDark = false,
}: {
  size?: 'sm' | 'md' | 'lg';
  onDark?: boolean;
}) {
  const { scene } = useSeason();
  const styles = brandLogoSizes[size];
  return (
    <span className="inline-flex flex-col text-left leading-tight">
      <span
        className={cn(
          'relative w-fit whitespace-nowrap font-bold tracking-tight',
          styles.name,
          onDark ? 'text-white' : 'text-slate-900 dark:text-white',
        )}
      >
        {BRAND_NAME}
        {scene === 'christmas' && (
          <SantaHat className="-right-[0.6em] -top-[0.3em] w-[1em]" />
        )}
      </span>
      <span
        className={cn(
          'font-medium',
          styles.tagline,
          onDark ? 'text-brand-200' : 'text-brand-600 dark:text-brand-400',
        )}
      >
        {BRAND_TAGLINE}
      </span>
    </span>
  );
}

/** The initials, for places that are too narrow for the full name. */
export function BrandMark() {
  const { scene } = useSeason();
  return (
    <span
      role="img"
      aria-label={`${BRAND_NAME} ${BRAND_TAGLINE}`}
      className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white shadow-sm shadow-brand-600/25"
    >
      SE
      {scene === 'christmas' && (
        <SantaHat className="-right-[28%] -top-[32%] w-[82%]" />
      )}
    </span>
  );
}

function SantaHat({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 28"
      aria-hidden="true"
      data-decor="hat"
      className={cn('absolute rotate-[18deg]', className)}
    >
      <path d="M5 21C7 6 22-2 34 11l1 6-6-3 2 7Z" fill="#dc2626" />
      <rect
        x="2"
        y="19"
        width="31"
        height="7"
        rx="3.5"
        fill="#ffffff"
        stroke="#cbd5e1"
      />
      <circle cx="35" cy="17" r="4" fill="#ffffff" stroke="#cbd5e1" />
    </svg>
  );
}

// ---------- AnimatedNumber ----------
export function AnimatedNumber({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const current = useMotionValue(0);
  const text = useTransform(current, (v) => String(Math.round(v)));

  useEffect(() => {
    const controls = animate(current, value, {
      duration: reduceMotion ? 0 : 0.7,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [current, value, reduceMotion]);

  return <motion.span>{text}</motion.span>;
}

// ---------- RollingTime ----------
/** A running clock ("00:12:07") whose digits roll when they change. */
export function RollingTime({ value }: { value: string }) {
  return (
    <span className="inline-flex tabular-nums">
      <span className="sr-only">{value}</span>
      {[...value].map((char, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="relative inline-flex overflow-hidden"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={char}
              initial={{ y: '80%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '-80%', opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              {char}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

// ---------- ProgressRing ----------
export function ProgressRing({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="img"
      aria-label={`${clamped}% ${label}`}
      className={cn('relative h-24 w-24 shrink-0', className)}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r="43"
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="opacity-20"
        />
        {clamped > 0 && (
          <motion.circle
            cx="50"
            cy="50"
            r="43"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: clamped / 100 }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
        <span className="text-xl font-bold tabular-nums">
          <AnimatedNumber value={clamped} />%
        </span>
        <span className="text-[10px] opacity-80">{label}</span>
      </div>
    </div>
  );
}

// ---------- Button ----------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'btn-shine bg-brand-600 text-white hover:bg-brand-700 active:scale-[0.96] shadow-sm shadow-brand-600/20 hover:shadow-md hover:shadow-brand-600/30 focus-visible:ring-brand-500',
  secondary:
    'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/70 active:scale-[0.96] focus-visible:ring-slate-400',
  ghost:
    'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.96] focus-visible:ring-slate-400',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.96] shadow-sm shadow-rose-600/20 focus-visible:ring-rose-500',
  success:
    'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.96] shadow-sm shadow-emerald-600/20 focus-visible:ring-emerald-500',
};

const sizeClasses: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs gap-1 rounded-lg',
  sm: 'h-8 px-3 text-xs font-medium gap-1.5 rounded-lg',
  md: 'h-9.5 px-4 text-sm font-medium gap-2 rounded-xl',
  lg: 'h-11 px-5 text-sm font-semibold gap-2 rounded-xl',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      disabled,
      children,
      type = 'button',
      onPointerDown,
      ...props
    },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      onPointerDown={(e) => {
        ripple(e.currentTarget, e.clientX, e.clientY);
        onPointerDown?.(e);
      }}
      className={cn(
        'relative overflow-hidden inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900 disabled:pointer-events-none disabled:opacity-55',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

// ---------- Field Wrapper ----------
export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      {label && (
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="block text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

// Full width unless the caller sets its own base width (e.g. "w-36").
function fieldWidth(className?: string) {
  return /(^|\s)w-/.test(className ?? '') ? undefined : 'w-full';
}

const inputBase =
  'rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60';

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { error?: boolean }
>(({ className, error, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      inputBase,
      fieldWidth(className),
      'h-9.5',
      error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }
>(({ className, error, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      inputBase,
      fieldWidth(className),
      'min-h-[84px] resize-y',
      error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }
>(({ className, error, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      inputBase,
      fieldWidth(className),
      'h-9.5 pr-2',
      error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20',
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

// ---------- SearchInput ----------
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputBase, 'h-9.5 w-full pl-9 pr-8')}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

// ---------- Card ----------
function followPointer(e: MouseEvent<HTMLDivElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - box.top}px`);
  if (prefersReducedMotion()) return;
  // Wide cards tilt less, so their edges never swing far
  const max = Math.min(5, 1500 / box.width);
  const tiltX = (0.5 - (e.clientY - box.top) / box.height) * max;
  const tiltY = ((e.clientX - box.left) / box.width - 0.5) * max;
  e.currentTarget.style.setProperty('--tilt-x', `${tiltX}deg`);
  e.currentTarget.style.setProperty('--tilt-y', `${tiltY}deg`);
}

function resetTilt(e: MouseEvent<HTMLDivElement>) {
  e.currentTarget.style.removeProperty('--tilt-x');
  e.currentTarget.style.removeProperty('--tilt-y');
}

export function Card({
  children,
  className,
  spotlight = false,
}: {
  children: ReactNode;
  className?: string;
  /** Glow and slight tilt that follow the pointer */
  spotlight?: boolean;
}) {
  return (
    <div
      onMouseMove={spotlight ? followPointer : undefined}
      onMouseLeave={spotlight ? resetTilt : undefined}
      className={cn(
        spotlight && 'spotlight',
        'rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

// ---------- Badge & StatusPill ----------
type BadgeTone =
  'slate' | 'blue' | 'sky' | 'cyan' | 'emerald' | 'amber' | 'rose';

const badgeTones: Record<BadgeTone, string> = {
  slate:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 ring-slate-200/60 dark:ring-slate-700/60',
  // Not the brand colour: a status looks the same in every colour theme
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 ring-blue-200/60 dark:ring-blue-500/30',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 ring-sky-200/60 dark:ring-sky-500/30',
  emerald:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 ring-emerald-200/60 dark:ring-emerald-500/30',
  amber:
    'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 ring-amber-200/60 dark:ring-amber-500/30',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 ring-rose-200/60 dark:ring-rose-500/30',
  cyan: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300 ring-cyan-200/60 dark:ring-cyan-500/30',
};

export function Badge({
  children,
  tone = 'slate',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  PLANNED: 'slate',
  ACTIVE: 'emerald',
  ON_HOLD: 'amber',
  COMPLETED: 'blue',
  TODO: 'slate',
  IN_PROGRESS: 'blue',
  IN_REVIEW: 'amber',
  DONE: 'emerald',
  LOW: 'slate',
  MEDIUM: 'amber',
  HIGH: 'rose',
  OWNER: 'blue',
  LEAD: 'cyan',
  MEMBER: 'sky',
  VIEWER: 'slate',
  PENDING: 'amber',
  APPROVED: 'emerald',
  REJECTED: 'rose',
  CANCELLED: 'slate',
  PRESENT: 'emerald',
  HALF_DAY: 'amber',
  LEAVE: 'blue',
  HOLIDAY: 'cyan',
  WEEKEND: 'slate',
  ABSENT: 'rose',
  OFFICE: 'sky',
  HOME: 'emerald',
};

export function StatusPill({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  if (!status) return <span className="text-xs text-slate-400">—</span>;
  const tone = STATUS_TONE_MAP[status] ?? 'slate';
  return (
    <Badge tone={tone} className={className}>
      {humanizeEnum(status)}
    </Badge>
  );
}

// ---------- Avatar ----------
const avatarColors = [
  'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300',
];

export function Avatar({
  name,
  size = 'sm',
  className,
}: {
  name: string | null | undefined;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const hash = (name ?? '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const color = avatarColors[hash % avatarColors.length];
  const dims =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
        ? 'h-8 w-8 text-xs'
        : size === 'md'
          ? 'h-10 w-10 text-sm'
          : 'h-12 w-12 text-base';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none',
        dims,
        color,
        className,
      )}
      title={name ?? undefined}
    >
      {getInitials(name)}
    </span>
  );
}

// ---------- ProgressBar ----------
export function ProgressBar({
  value,
  tone = 'blue',
  className,
}: {
  value: number;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose';
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const fill =
    tone === 'emerald'
      ? 'bg-emerald-500'
      : tone === 'amber'
        ? 'bg-amber-500'
        : tone === 'rose'
          ? 'bg-rose-500'
          : 'bg-brand-600';
  return (
    <div
      className={cn(
        'h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800',
        className,
      )}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className={cn('h-full rounded-full', fill)}
      />
    </div>
  );
}

// ---------- Skeleton ----------
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

// ---------- EmptyState ----------
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 animate-float items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ---------- ErrorState ----------
export function ErrorState({
  error,
  onRetry,
  title = 'Could not load data',
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}) {
  const message =
    error instanceof ApiError
      ? error.message
      : error instanceof Error
        ? error.message
        : 'An unexpected error occurred.';
  const requestId = error instanceof ApiError ? error.requestId : null;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200/70 bg-rose-50/50 dark:border-rose-500/20 dark:bg-rose-500/5 px-6 py-10 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-slate-300">
        {message}
      </p>
      {requestId && (
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(requestId);
            toast.success('Request ID copied');
          }}
          className="mt-2 inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200 hover:text-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700"
        >
          Ref: {requestId}
          <Copy className="h-3 w-3" />
        </button>
      )}
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          icon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

// ---------- Pagination (API page is 0-indexed, UI shows 1-indexed) ----------
export function Pagination({
  page,
  totalPages,
  totalItems,
  size,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  size: number;
  onPageChange: (page: number) => void;
}) {
  if (totalItems <= 0 || totalPages <= 1) return null;
  const start = page * size + 1;
  const end = Math.min(totalItems, (page + 1) * size);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
      <span>
        Showing{' '}
        <strong className="text-slate-700 dark:text-slate-200">
          {start}–{end}
        </strong>{' '}
        of{' '}
        <strong className="text-slate-700 dark:text-slate-200">
          {totalItems}
        </strong>
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="xs"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
          icon={<ChevronLeft className="h-3.5 w-3.5" />}
        >
          Prev
        </Button>
        <span className="px-2 font-medium text-slate-700 dark:text-slate-200">
          Page {page + 1} / {totalPages}
        </span>
        <Button
          variant="secondary"
          size="xs"
          disabled={page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ---------- Animated Tabs ----------
export interface TabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: ReactNode;
  badge?: number;
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
  layoutId = 'tabs-pill',
  className,
}: {
  items: TabItem<T>[];
  active: T;
  onChange: (key: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 p-1',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
              isActive
                ? 'text-brand-700 dark:text-brand-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-white dark:bg-slate-900 shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              {item.label}
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="ml-0.5 rounded-full bg-brand-600 px-1.5 py-0.2 text-[10px] font-semibold text-white">
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Modal ----------
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const maxW =
    size === 'sm'
      ? 'max-w-md'
      : size === 'lg'
        ? 'max-w-2xl'
        : size === 'xl'
          ? 'max-w-4xl'
          : 'max-w-lg';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative z-10 w-full max-h-[90vh] overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col',
              maxW,
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {title}
                </h2>
                {description && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ---------- Drawer ----------
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  width = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: ReactNode;
  width?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className={cn(
              'relative z-10 flex h-full w-full flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl',
              width,
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 px-5 py-4">
              <div className="min-w-0">
                <h2 className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">
                  {title}
                </h2>
                {subtitle && (
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {subtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

// ---------- ConfirmDialog ----------
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant={variant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

// ---------- Switch ----------
export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
        checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700',
      )}
    >
      <span
        className={cn(
          'inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-4.5' : 'translate-x-1',
        )}
      />
    </button>
  );
}

// ---------- PageHeader ----------
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
