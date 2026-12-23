import { useState, type FormEvent, type MouseEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { heartbeatApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { env } from '@/config/env';
import { ChristmasDecor } from '@/components/common/ChristmasDecor';
import { SeasonalBackground } from '@/components/common/SeasonalBackground';
import { BrandMark, Button, Field, Input } from '@/components/ui';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  // Glows on the brand panel drift with the pointer
  const reduceMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const glowX = useSpring(pointerX, { stiffness: 60, damping: 20 });
  const glowY = useSpring(pointerY, { stiffness: 60, damping: 20 });
  const counterX = useTransform(glowX, (v) => -v);
  const counterY = useTransform(glowY, (v) => -v);
  const followPointer = (e: MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const box = e.currentTarget.getBoundingClientRect();
    pointerX.set(((e.clientX - box.left) / box.width - 0.5) * 90);
    pointerY.set(((e.clientY - box.top) / box.height - 0.5) * 90);
  };

  const heartbeat = useQuery({
    queryKey: ['heartbeat'],
    queryFn: heartbeatApi.check,
    staleTime: 60_000,
    retry: false,
  });

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('Please enter both username/email and password.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setIsLocked(false);
    const timer = setTimeout(() => setSlowHint(true), 3500);

    try {
      const me = await login({ username: username.trim(), password });
      toast.success(`Welcome back, ${me.fullName}!`);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.status === 429) {
          setIsLocked(true);
        }
      } else {
        setErrorMsg('Unable to sign in. Please try again.');
      }
    } finally {
      clearTimeout(timer);
      setSlowHint(false);
      setSubmitting(false);
    }
  };

  const serverUp = heartbeat.data?.status === 'UP';

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-[var(--bg)]">
      {/* Brand showcase panel */}
      <div
        onMouseMove={followPointer}
        className="relative isolate hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-brand-950 to-slate-900 p-12 text-white"
      >
        <SeasonalBackground onDark />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.13)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(circle_at_60%_40%,black,transparent_75%)]" />
        <motion.div
          style={{ x: glowX, y: glowY }}
          className="pointer-events-none absolute -left-24 -top-24"
        >
          <div className="h-96 w-96 animate-drift rounded-full bg-brand-500/35 blur-3xl" />
        </motion.div>
        <motion.div
          style={{ x: counterX, y: counterY }}
          className="pointer-events-none absolute -bottom-24 -right-24"
        >
          <div className="h-[28rem] w-[28rem] animate-drift rounded-full bg-sky-500/25 blur-3xl [animation-direction:alternate-reverse]" />
        </motion.div>

        <div className="relative flex items-center gap-3">
          <BrandMark size="md" />
          <span className="text-lg font-bold tracking-tight">
            {env.appName}
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative max-w-md space-y-6"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-200 ring-1 ring-white/15">
            <Sparkles className="h-3.5 w-3.5" />
            Real-time team workspace
          </span>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Ship projects, track tasks, and manage teams effortlessly.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            One unified workspace for projects, milestones, Kanban tasks,
            threaded comments, attendance, shifts, and leave approvals with live
            updates.
          </p>

          <div className="stagger grid gap-3 pt-2 text-xs text-slate-200">
            {[
              'Role & permission-based access control',
              'Live Server-Sent Events (SSE) sync with zero reloads',
              'Attendance check-in/out, shifts & leave balance previews',
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <div className="relative flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>Secured with short-lived JWTs & rotating refresh tokens</span>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative isolate flex flex-col items-center justify-center p-6 sm:p-10">
        <SeasonalBackground />
        <ChristmasDecor className="absolute bottom-2 right-6 -z-10 w-36" />
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md"
        >
          <div className="mb-8 flex items-center justify-between">
            <div className="flex items-center gap-2.5 lg:hidden">
              <BrandMark />
              <span className="text-base font-bold text-slate-900 dark:text-white">
                {env.appName}
              </span>
            </div>

            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-slate-800">
              <span
                className={`h-2 w-2 rounded-full ${
                  heartbeat.isLoading
                    ? 'animate-pulse bg-amber-400'
                    : serverUp
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                }`}
              />
              {heartbeat.isLoading
                ? 'Checking server...'
                : serverUp
                  ? `API ${heartbeat.data?.environment ?? 'Online'}`
                  : 'Server waking / unavailable'}
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-8 shadow-xl shadow-slate-900/5">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Sign in
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Enter your username or email to access your workspace.
            </p>

            {errorMsg && (
              <motion.div
                key={errorMsg}
                role="alert"
                animate={{ x: [0, -8, 7, -5, 3, 0] }}
                transition={{ duration: 0.4 }}
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-medium">{errorMsg}</p>
                  {isLocked && (
                    <Link
                      to="/forgot-password"
                      className="inline-block font-semibold underline"
                    >
                      Reset your password to unlock now
                    </Link>
                  )}
                </div>
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Field label="Username or Email" required>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="text"
                    autoComplete="username"
                    placeholder="e.g. meera or meera@example.com"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="pl-9"
                    disabled={submitting}
                  />
                </div>
              </Field>

              <Field label="Password" required>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 pr-10"
                    maxLength={72}
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>

              <div className="flex items-center justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={submitting}
              >
                Sign in
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </Button>

              {slowHint && (
                <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                  Waking up the server (first request after idle can take
                  ~15s)...
                </p>
              )}
            </form>

            <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No public sign-up. Contact your administrator for an account.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
