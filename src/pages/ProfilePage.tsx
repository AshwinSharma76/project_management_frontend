import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, KeyRound, Mail, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { usersApi } from '@/services/api';
import { ApiError, getErrorMessage } from '@/services/api-client';
import {
  formatDate,
  formatShiftTime,
  isNotAvailableYetError,
} from '@/utils/format';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  StatusPill,
} from '@/components/ui';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-slate-900 dark:text-white">
        {children}
      </dd>
    </div>
  );
}

function ChangeEmailForm({ onDone }: { onDone: () => void }) {
  const { refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');

  const emailMut = useMutation({
    mutationFn: () => usersApi.changeMyEmail(currentPassword, email.trim()),
    onSuccess: () => {
      toast.success('Email address changed');
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void refreshMe().catch(() => undefined);
      onDone();
    },
  });
  const fieldErrors =
    emailMut.error instanceof ApiError ? emailMut.error.errors : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    emailMut.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {emailMut.isError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          {getErrorMessage(emailMut.error)}
        </p>
      )}
      <Field label="New email address" error={fieldErrors?.email} required>
        <Input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={255}
          required
        />
      </Field>
      <Field
        label="Current password"
        error={fieldErrors?.currentPassword}
        required
      >
        <Input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={emailMut.isPending}>
          Change email
        </Button>
      </div>
    </form>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [emailOpen, setEmailOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: usersApi.myProfile,
  });
  const profile = profileQuery.data;
  // Older servers have no profile call: show what the login already told us.
  const basicOnly = !profile && isNotAvailableYetError(profileQuery.error);
  const person = profile ?? user;
  // Everybody else asks somebody above them, who edits it on the Users page.
  const canChangeEmail = user?.level === 1;

  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Your account, working hours, team and projects."
        actions={
          <>
            {profile && canChangeEmail && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Mail className="h-3.5 w-3.5" />}
                onClick={() => setEmailOpen(true)}
              >
                Change email
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={<KeyRound className="h-3.5 w-3.5" />}
              onClick={() => navigate('/settings/password')}
            >
              Change password
            </Button>
          </>
        }
      />

      {profileQuery.isLoading ? (
        <Skeleton className="h-60" />
      ) : profileQuery.isError && !profile && !basicOnly ? (
        <ErrorState
          error={profileQuery.error}
          onRetry={() => profileQuery.refetch()}
        />
      ) : person ? (
        <div className="grid animate-enter items-start gap-5 lg:grid-cols-3">
          <Card className="p-5 sm:p-6 lg:col-span-2">
            <div className="flex items-center gap-4">
              <Avatar name={person.fullName} size="lg" />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-slate-900 dark:text-white">
                  {person.fullName}
                </h2>
                <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                  @{person.username}
                </p>
              </div>
            </div>
            <dl className="mt-6 grid gap-x-6 gap-y-4 border-t border-slate-100 pt-5 dark:border-slate-800 sm:grid-cols-2">
              <Detail label="Email">
                {person.email}
                {!canChangeEmail && (
                  <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                    Somebody above your role can change it for you.
                  </span>
                )}
              </Detail>
              <Detail label="Role">
                {profile ? profile.role.name : user?.role}
              </Detail>
              <Detail label="Department">
                {person.department?.name ?? '—'}
              </Detail>
              <Detail label="Reports to">
                {person.manager?.fullName ?? '—'}
              </Detail>
              {profile && (
                <>
                  <Detail label="Joining date">
                    {formatDate(profile.joiningDate)}
                  </Detail>
                  <Detail label="Shift">
                    {profile.shift ? (
                      <>
                        {profile.shift.name},{' '}
                        {formatShiftTime(profile.shift.startTime)} –{' '}
                        {formatShiftTime(profile.shift.endTime)}
                        <span className="block text-xs font-normal text-slate-500 dark:text-slate-400">
                          {profile.shift.graceMinutes} min grace
                          {profile.shift.breakMinutes > 0 &&
                            `, ${profile.shift.breakMinutes} min break`}
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </Detail>
                </>
              )}
            </dl>
            {basicOnly && (
              <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
                Working hours, team and projects will appear here after the next
                backend update.
              </p>
            )}
          </Card>

          {profile && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                My team
              </h2>
              {profile.team.length === 0 ? (
                <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <Users className="h-4 w-4" />
                  Nobody reports to you.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {profile.team.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5">
                      <Avatar name={m.fullName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {m.fullName}
                        </p>
                        {m.username && (
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            @{m.username}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {profile && (
            <Card className="overflow-hidden lg:col-span-3">
              <h2 className="px-5 py-4 text-sm font-semibold text-slate-900 dark:text-white sm:px-6">
                My projects
              </h2>
              {profile.projects.length === 0 ? (
                <div className="px-5 pb-5">
                  <EmptyState
                    icon={<FolderKanban className="h-5 w-5" />}
                    title="No projects yet"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800/70 dark:border-slate-800/70">
                  {profile.projects.map((p) => (
                    <li key={p.id}>
                      <Link
                        to={`/projects/${p.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 sm:px-6"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {p.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {formatDate(p.startDate)} – {formatDate(p.endDate)}{' '}
                            • Owner: {p.owner.fullName}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {p.openTasks !== null && (
                            <Badge>
                              {p.openTasks} open task
                              {p.openTasks === 1 ? '' : 's'}
                            </Badge>
                          )}
                          {p.myRole && <StatusPill status={p.myRole} />}
                          <StatusPill status={p.status} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      ) : null}

      <Modal
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        title="Change Email Address"
        description="OTPs and notification emails go to this address."
        size="sm"
      >
        <ChangeEmailForm onDone={() => setEmailOpen(false)} />
      </Modal>
    </div>
  );
}
