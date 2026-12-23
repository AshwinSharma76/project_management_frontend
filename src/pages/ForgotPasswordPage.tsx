import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { Button, Field, Input } from '@/components/ui';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      await authApi.forgotPassword({ email: email.trim() });
      setInfoMsg(
        'If an active account uses this email, a 6-digit OTP is on its way (valid for 15 minutes).',
      );
      setStep('reset');
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.errors) setFieldErrors(err.errors);
      } else {
        setErrorMsg('Could not send OTP. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      await authApi.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });
      toast.success('Password changed. Please sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.errors) setFieldErrors(err.errors);
      } else {
        setErrorMsg('Could not reset password.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-xl shadow-slate-900/5"
      >
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to sign in
        </Link>

        <div className="mt-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
          {step === 'email' ? (
            <Mail className="h-5 w-5" />
          ) : (
            <KeyRound className="h-5 w-5" />
          )}
        </div>

        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          {step === 'email' ? 'Forgot password?' : 'Enter OTP & new password'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {step === 'email'
            ? 'We will send a 6-digit one-time code to your registered email.'
            : 'Check your inbox for the 6-digit OTP and choose a new password.'}
        </p>

        {infoMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{infoMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleRequestOtp} className="mt-6 animate-enter space-y-4">
            <Field label="Email address" error={fieldErrors.email} required>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                error={Boolean(fieldErrors.email)}
                required
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Send OTP
            </Button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-6 animate-enter space-y-4">
            <Field label="6-digit OTP" error={fieldErrors.otp} required>
              <Input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="font-mono tracking-[0.25em]"
                error={Boolean(fieldErrors.otp)}
                required
              />
            </Field>
            <Field
              label="New password"
              hint="8 to 72 characters, at least one letter and one number"
              error={fieldErrors.newPassword}
              required
            >
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Choose a strong password"
                maxLength={72}
                error={Boolean(fieldErrors.newPassword)}
                required
              />
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Reset password
            </Button>
            <button
              type="button"
              onClick={() => setStep('email')}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Use a different email / resend OTP
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
