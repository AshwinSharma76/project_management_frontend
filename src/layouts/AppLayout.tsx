import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Building2,
  CalendarOff,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessagesSquare,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useSeason, type SeasonSetting } from '@/hooks/useSeason';
import { useLiveUpdates } from '@/hooks/useLiveUpdates';
import { useChatUnread } from '@/features/chat/useChatUnread';
import { UnreadBadge } from '@/features/chat/UnreadBadge';
import { PERMISSIONS } from '@/utils/permissions';
import { SCENES } from '@/utils/season';
import { cn } from '@/utils/cn';
import {
  Avatar,
  BrandLogo,
  BrandMark,
  PageSkeleton,
  Select,
} from '@/components/ui';
import { BackToTop } from '@/components/common/BackToTop';
import { ChristmasDecor } from '@/components/common/ChristmasDecor';
import { LoadingBar } from '@/components/common/LoadingBar';
import { NotificationBell } from '@/components/common/NotificationBell';
import { PalettePicker } from '@/components/common/PalettePicker';
import { SeasonalBackground } from '@/components/common/SeasonalBackground';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: string;
}

const MAIN_NAV: NavEntry[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  {
    to: '/projects',
    label: 'Projects',
    icon: FolderKanban,
    permission: PERMISSIONS.PROJECT_VIEW,
  },
  {
    to: '/tasks/my',
    label: 'My Tasks',
    icon: CheckSquare,
    permission: PERMISSIONS.TASK_VIEW,
  },
  { to: '/attendance', label: 'Attendance', icon: Clock },
  { to: '/leave', label: 'Leave', icon: CalendarOff },
  { to: '/chat', label: 'Chat', icon: MessagesSquare },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];

const ADMIN_NAV: NavEntry[] = [
  {
    to: '/users',
    label: 'Users',
    icon: Users,
    permission: PERMISSIONS.USER_VIEW,
  },
  {
    to: '/departments',
    label: 'Departments',
    icon: Building2,
    permission: PERMISSIONS.DEPARTMENT_MANAGE,
  },
  {
    to: '/roles',
    label: 'Roles',
    icon: ShieldCheck,
    permission: PERMISSIONS.ROLE_VIEW,
  },
];

function LiveIndicator({
  state,
}: {
  state: ReturnType<typeof useLiveUpdates>;
}) {
  const meta =
    state === 'connected'
      ? { color: 'bg-emerald-500', pulse: true, label: 'Live' }
      : state === 'polling'
        ? { color: 'bg-amber-500', pulse: false, label: 'Sync 60s' }
        : state === 'connecting' || state === 'reconnecting'
          ? { color: 'bg-amber-400', pulse: true, label: 'Connecting' }
          : { color: 'bg-slate-400', pulse: false, label: 'Offline' };
  return (
    <span
      className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300"
      title={`Live updates: ${meta.label}`}
    >
      <span className="relative flex h-2 w-2">
        {meta.pulse && (
          <span
            className={cn(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75',
              meta.color,
            )}
          />
        )}
        <span
          className={cn(
            'relative inline-flex h-2 w-2 rounded-full',
            meta.color,
          )}
        />
      </span>
      {meta.label}
    </span>
  );
}

function NavSection({
  title,
  items,
  collapsed,
  indicatorId,
  unread,
  onNavigate,
}: {
  title: string;
  items: NavEntry[];
  collapsed: boolean;
  indicatorId: string;
  unread: Record<string, number>; // number to show, by path
  onNavigate: () => void;
}) {
  return (
    <nav aria-label={title} className="space-y-1">
      {!collapsed && (
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const count = unread[item.to] ?? 0;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-label={count > 0 ? `${item.label}, ${count} unread` : item.label}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                isActive
                  ? 'text-brand-700 dark:text-brand-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                collapsed ? 'justify-center' : 'px-3',
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId={indicatorId}
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-brand-50 dark:bg-brand-500/15"
                  />
                )}
                <Icon className="relative h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                {!collapsed && (
                  <span className="relative truncate">{item.label}</span>
                )}
                <UnreadBadge
                  count={count}
                  className={
                    collapsed ? 'absolute right-1 top-1' : 'relative ml-auto'
                  }
                />
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

export function AppLayout() {
  const { user, can, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const season = useSeason();
  const liveState = useLiveUpdates();
  const { messages: unreadMessages } = useChatUnread();
  const unread = { '/chat': unreadMessages };
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [userMenuOpen]);

  const visibleMain = MAIN_NAV.filter(
    (item) => !item.permission || can(item.permission),
  );
  const visibleAdmin = ADMIN_NAV.filter(
    (item) => !item.permission || can(item.permission),
  );

  const currentPage = [...MAIN_NAV, ...ADMIN_NAV].find((item) =>
    location.pathname.startsWith(item.to),
  );
  const pageTitle =
    currentPage?.label ??
    { '/settings/password': 'Change password', '/profile': 'My profile' }[
      location.pathname
    ] ??
    '';

  const renderNavLinks = (isCollapsed: boolean, indicatorId: string) => (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      <NavSection
        title="Workspace"
        items={visibleMain}
        collapsed={isCollapsed}
        indicatorId={indicatorId}
        unread={unread}
        onNavigate={() => setMobileOpen(false)}
      />
      {visibleAdmin.length > 0 && (
        <NavSection
          title="Administration"
          items={visibleAdmin}
          collapsed={isCollapsed}
          indicatorId={indicatorId}
          unread={unread}
          onNavigate={() => setMobileOpen(false)}
        />
      )}
      {!isCollapsed && (
        <ChristmasDecor className="mx-auto mt-auto w-40 shrink-0 [@media(max-height:700px)]:hidden" />
      )}
    </div>
  );

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-bg isolate flex min-h-screen text-[var(--text)]">
      {/* 64px: the header covers the top of the page */}
      <SeasonalBackground className="fixed" top={64} />
      <LoadingBar />

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 transition-[width] duration-200 ease-out z-20',
          collapsed ? 'w-[72px]' : 'w-60',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-slate-200/80 dark:border-slate-800 px-4',
            collapsed ? 'justify-center px-0' : 'justify-between',
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {collapsed ? <BrandMark /> : <BrandLogo />}
          </div>
        </div>

        {renderNavLinks(collapsed, 'nav-active-desktop')}

        <div className="border-t border-slate-200/80 dark:border-slate-800 p-3">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-2 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="relative z-10 flex h-full w-64 flex-col bg-white dark:bg-slate-900 shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4">
                <BrandLogo />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNavLinks(false, 'nav-active-mobile')}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <LiveIndicator state={liveState} />
            <button
              type="button"
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                toggleTheme({
                  x: box.left + box.width / 2,
                  y: box.top + box.height / 2,
                });
              }}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <motion.span
                key={theme}
                initial={{ rotate: -60, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                transition={{ duration: 0.25 }}
              >
                {theme === 'dark' ? (
                  <Sun className="h-[18px] w-[18px]" />
                ) : (
                  <Moon className="h-[18px] w-[18px]" />
                )}
              </motion.span>
            </button>

            <PalettePicker />

            <NotificationBell />

            <div ref={menuRef} className="relative pl-1">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-xl p-1 pr-2.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Avatar name={user?.fullName} size="sm" />
                <span className="hidden sm:block text-left leading-tight">
                  <span className="block max-w-[140px] truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {user?.fullName}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                    {user?.role}
                  </span>
                </span>
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-40"
                  >
                    <div className="border-b border-slate-100 dark:border-slate-800 px-4 py-3">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {user?.fullName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {user?.email}
                      </p>
                    </div>
                    <label className="block border-b border-slate-100 px-4 py-3 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Background animation
                      <Select
                        value={season.setting}
                        onChange={(e) =>
                          season.setSetting(e.target.value as SeasonSetting)
                        }
                        className="mt-1.5 w-full"
                      >
                        <option value="auto">
                          Automatic ({SCENES[season.today]})
                        </option>
                        <option value="off">Off</option>
                        {Object.entries(SCENES).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </Select>
                    </label>
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          navigate('/profile');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <UserRound className="h-4 w-4 text-slate-400" />
                        My profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          navigate('/settings/password');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <KeyRound className="h-4 w-4 text-slate-400" />
                        Change password
                      </button>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Keeps the sidebar and header mounted while a page chunk loads */}
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </motion.div>
        </main>

        <BackToTop />
      </div>
    </div>
  );
}
