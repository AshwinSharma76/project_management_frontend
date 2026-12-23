import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { usersApi } from '@/services/api';
import { ApiError } from '@/services/api-client';
import { isNotAvailableYetError } from '@/utils/format';
import { Button, Card, Field, Input, PageHeader } from '@/components/ui';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

export function ChangePasswordPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const showError = (err: unknown) => {
    if (err instanceof ApiError) {
      setErrorMsg(err.message);
      if (err.errors) setFieldErrors(err.errors);
    } else {
      setErrorMsg('Failed to update password.');
    }
  };

  /**
   * Emails an OTP and reveals the code field. Returns true when the server
   * works without one: no email account (503), or a version before OTPs.
   */
  const requestOtp = async (): Promise<boolean> => {
    try {
      const { message } = await usersApi.requestPasswordOtp();
      setOtp('');
      setOtpMessage(message);
      return false;
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 503 || isNotAvailableYetError(err)) return true;
        if (err.status === 429) {
          // An OTP sent earlier can still be valid.
          setOtpMessage((prev) => prev ?? 'Enter the last code we emailed you');
        }
      }
      throw err;
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      if (await requestOtp()) {
        setErrorMsg('The code could not be sent. Please try again later.');
      }
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!PASSWORD_RULE.test(newPassword)) {
      setFieldErrors({
        newPassword: '8 to 72 characters, at least one letter and one number',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'Passwords do not match' });
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      if (!otpMessage && !(await requestOtp())) return;
      await usersApi.changeMyPassword(
        currentPassword,
        newPassword,
        otpMessage ? otp : undefined,
      );
      clearSession();
      toast.success('Password changed. Please log in again.');
      navigate('/login', { replace: true });
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg">
      <PageHeader
        title="Change Password"
        description="Changing your password signs you out of all active sessions."
      />

      <Card className="p-6">
        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {errorMsg}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field
            label="Current password"
            error={fieldErrors.currentPassword}
            required
          >
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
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
              maxLength={72}
              required
            />
          </Field>
          <Field
            label="Confirm new password"
            error={fieldErrors.confirmPassword}
            required
          >
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              maxLength={72}
              required
            />
          </Field>
          {otpMessage && (
            <div className="animate-enter space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
              <p
                role="status"
                className="text-xs font-medium text-brand-700 dark:text-brand-300"
              >
                {otpMessage}
              </p>
              <Field
                label="6-digit code"
                hint="Valid for 15 minutes"
                error={fieldErrors.otp}
                required
              >
                <Input
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </Field>
              <Button
                variant="ghost"
                size="xs"
                disabled={loading}
                onClick={handleResend}
              >
                Send a new code
              </Button>
            </div>
          )}
          <Button
            type="submit"
            loading={loading}
            icon={<KeyRound className="h-4 w-4" />}
          >
            {otpMessage ? 'Update password' : 'Continue'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
