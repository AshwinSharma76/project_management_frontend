import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { BrandMark, Button, EmptyState } from '@/components/ui';

export function ProtectedRoute({
  children,
  permission,
}: {
  children: ReactNode;
  permission?: string;
}) {
  const { isLoading, isAuthenticated, slowServer, can } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg)] p-6 text-center">
        <BrandMark size="lg" />
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          Loading workspace...
        </div>
        {slowServer && (
          <p className="max-w-xs text-xs text-slate-500 dark:text-slate-400">
            The server is waking up from idle. This usually takes ~15 seconds on
            the first request.
          </p>
        )}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (permission && !can(permission)) {
    return (
      <div className="py-12">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6 text-rose-500" />}
          title="Access restricted"
          description={`You don't have the required permission (${permission}) to view this page.`}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.history.back()}
            >
              Go back
            </Button>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
