import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarCheck,
  CheckCheck,
  Compass,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const ROUTE_ROLES = {
  '/': ['Customer', 'Owner', 'Admin'],
  '/venues/1': ['Customer', 'Owner', 'Admin'],
  '/#budget': ['Customer', 'Owner', 'Admin'],
  '/owner': ['Owner'],
  '/vendor-verification': ['Owner'],
  '/bookings': ['Customer', 'Owner', 'Admin'],
  '/admin': ['Admin'],
};

const ROLE_NAV = {
  Owner: [
    { to: '/owner', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
    { to: '/venues/1', label: 'Venue & Menu Editor', icon: SlidersHorizontal },
    { to: '/vendor-verification', label: 'Verification', icon: ShieldCheck },
  ],
  Customer: [
    { to: '/', label: 'Explore Venues', icon: Compass },
    { to: '/venues/1', label: 'Al Uroos Details', icon: Building2 },
    { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
    { to: '/#budget', label: 'Budget Estimator', icon: Wallet },
  ],
  Admin: [
    { to: '/admin', label: 'Admin Panel', icon: LayoutDashboard },
    { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
    { to: '/venues/1', label: 'Al Uroos Overview', icon: Building2 },
  ],
};

const QUICK_COMMANDS = [
  { label: 'Home & Video Showcase', sub: 'Explore venues & live PKR budget', to: '/', icon: Home },
  { label: 'Al Uroos Gallery & Slots', sub: 'View photos, facilities & custom menus', to: '/venues/1', icon: Building2 },
  { label: 'Host Dashboard (M2)', sub: 'Manage halls, earnings & bookings', to: '/owner', icon: Building2 },
  { label: 'Booking Calendar & Contracts (M6)', sub: 'Check live slots & digital contracts', to: '/bookings', icon: CalendarCheck },
  { label: 'Main Admin Panel (M9)', sub: 'KPIs, vendor queue, users & policies', to: '/admin', icon: LayoutDashboard },
  { label: 'Vendor Verification (M1)', sub: 'Upload CNIC & ownership documents', to: '/vendor-verification', icon: ShieldCheck },
];

const DEMO_NOTIFICATIONS = [
  {
    id: 1,
    title: 'Booking Confirmed · WED-8F92A1',
    message: 'Advance received for Al Uroos Grand Hall (Dec 14). Digital Contract v1 issued.',
    time: '5m ago',
    is_read: false,
  },
  {
    id: 2,
    title: 'Policy Audit Recorded',
    message: 'Platform commission rate verified at 10% for new bookings.',
    time: '2h ago',
    is_read: true,
  },
];

export function WedoraLogo({ light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F43F5E] to-[#E11D48] font-display text-lg font-extrabold text-white shadow-[0_4px_12px_rgba(225,29,72,0.3)]"
      >
        W
      </div>
      <div className="leading-none">
        <span
          className={`block font-display text-xl font-extrabold tracking-[-0.03em] ${
            light ? 'text-white' : 'text-[#1D1D1F]'
          }`}
        >
          wedora
        </span>
        <span
          className={`mt-0.5 block text-[10px] font-medium ${
            light ? 'text-white/75' : 'text-[#6E6E73]'
          }`}
        >
          Verified Venues
        </span>
      </div>
    </div>
  );
}

export default function DashboardShell({
  navItems,
  roleLabel,
  searchPlaceholder = 'Search or press ⌘K...',
  primaryCta,
  children,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('wedora_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const cmdInputRef = useRef(null);

  useEffect(() => {
    const cacheKey = `wedora_notifs_${user?.id || '0'}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed?.items) && Date.now() - (parsed.ts || 0) < 60000) {
          if (parsed.items.length > 0) setNotifications(parsed.items);
          return;
        }
      }
    } catch {
      // ignore
    }

    api
      .get('/notifications')
      .then((res) => {
        const rows = res.data?.data || [];
        const mapped = rows.slice(0, 8).map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          time: 'Recent',
          is_read: n.is_read,
        }));
        if (mapped.length > 0) {
          setNotifications(mapped);
        }
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), items: mapped }));
        } catch {
          // ignore
        }
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        setNotifOpen(false);
      }
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setCmdOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (cmdOpen) setTimeout(() => cmdInputRef.current?.focus(), 40);
    else setCmdQuery('');
  }, [cmdOpen]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const markAllRead = () => {
    const unread = notifications.filter((n) => !n.is_read);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    unread.forEach((n) => {
      api.patch(`/notifications/${n.id}/read`).catch(() => {});
    });
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('wedora_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const canAccessRoute = (path) => {
    const allowed = ROUTE_ROLES[path];
    if (!allowed || !user?.role) return true;
    return allowed.includes(user.role);
  };

  const visibleNavItems =
    (user?.role && ROLE_NAV[user.role]) || navItems.filter((item) => canAccessRoute(item.to));

  const filteredCommands = QUICK_COMMANDS.filter(
    (c) =>
      canAccessRoute(c.to) &&
      (c.label.toLowerCase().includes(cmdQuery.toLowerCase()) ||
        c.sub.toLowerCase().includes(cmdQuery.toLowerCase()))
  );

  const displayName = user?.name || (roleLabel === 'Super Admin' ? 'Super Admin' : 'Ahmed Properties');
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    setMobileOpen(false);
    setProfileOpen(false);
    setNotifOpen(false);
    logout();
    navigate('/login', {
      replace: true,
      state: { reason: 'You have been signed out successfully.' },
    });
  };

  const renderSidebar = (isCompact) => (
    <div className="flex h-full flex-col border-r border-black/[0.06] bg-white text-[#1D1D1F]">
      <div
        className={`flex h-16 items-center border-b border-black/[0.06] ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          aria-label="Wedora Home"
          title="Wedora Home"
        >
          {isCompact ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#F43F5E] to-[#E11D48] font-display text-lg font-extrabold text-white shadow-[0_4px_12px_rgba(225,29,72,0.3)]">
              W
            </div>
          ) : (
            <WedoraLogo />
          )}
        </Link>

        {!isCompact && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#6E6E73] transition hover:bg-[#F5F5F7] hover:text-[#1D1D1F] lg:flex"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="flex h-9 w-9 items-center justify-center rounded-full text-[#6E6E73] hover:bg-[#F5F5F7] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {isCompact ? (
        <div className="flex justify-center pt-3 pb-1">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6E6E73] transition hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="px-5 pt-5 pb-2">
          <p className="text-[11px] font-semibold tracking-wider uppercase text-[#86868B]">
            Workspace
          </p>
        </div>
      )}

      <nav aria-label="Sidebar Navigation" className="flex-1 space-y-1 overflow-y-auto px-2.5">
        {visibleNavItems.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              title={label}
              aria-current={active ? 'page' : undefined}
              onClick={() => setMobileOpen(false)}
              className={`flex min-h-[42px] items-center rounded-xl text-sm font-semibold transition ${
                isCompact ? 'justify-center px-0' : 'gap-3 px-3.5'
              } ${
                active
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#FB7185]' : 'text-[#86868B]'}`} />
              {!isCompact && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1.5 border-t border-black/[0.06] p-3">
        {primaryCta && (
          <button
            onClick={() => {
              setMobileOpen(false);
              primaryCta.onClick?.();
            }}
            title={primaryCta.label}
            className={`btn-rose flex w-full items-center justify-center text-xs ${
              isCompact ? 'min-h-[40px] px-0' : 'gap-2'
            }`}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!isCompact && <span>{primaryCta.label}</span>}
          </button>
        )}

        <Link
          to="/"
          title="Explore Home"
          onClick={() => setMobileOpen(false)}
          className={`flex min-h-[40px] w-full items-center rounded-xl text-xs font-semibold text-[#6E6E73] transition hover:bg-[#F5F5F7] hover:text-[#1D1D1F] ${
            isCompact ? 'justify-center px-0' : 'gap-3 px-3.5'
          }`}
        >
          <Home className="h-4 w-4 shrink-0" />
          {!isCompact && <span>Explore Home</span>}
        </Link>

        <button
          type="button"
          title="Sign Out"
          onClick={handleLogout}
          className={`flex min-h-[40px] w-full items-center rounded-xl text-xs font-semibold text-rose-600 transition hover:bg-rose-50 ${
            isCompact ? 'justify-center px-0' : 'gap-3 px-3.5'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCompact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-[#F5F5F7] text-[#1D1D1F]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebar(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{renderSidebar(false)}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Apple Frosted Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-black/[0.06] bg-white/85 px-4 backdrop-blur-2xl sm:px-7">
          <div className="flex flex-1 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EBEBF0] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick command search"
              className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-full bg-[#F5F5F7] px-4 text-left text-sm text-[#6E6E73] transition hover:bg-[#EBEBF0]"
            >
              <Search className="h-4 w-4 text-[#86868B]" />
              <span className="flex-1 truncate text-xs font-medium">{searchPlaceholder}</span>
              <kbd className="hidden rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#6E6E73] shadow-xs sm:inline-block">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="relative flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition hover:bg-[#EBEBF0]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[#E11D48]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileOpen((o) => !o);
                setNotifOpen(false);
              }}
              aria-label="Account menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2.5 rounded-full bg-[#F5F5F7] py-1 pr-3.5 pl-1 transition hover:bg-[#EBEBF0]"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1D1D1F] text-xs font-bold text-white">
                {initials}
              </div>
              <div className="hidden text-left leading-tight sm:block">
                <p className="text-xs font-bold text-[#1D1D1F]">{displayName}</p>
                <p className="text-[10px] font-medium text-[#6E6E73]">{roleLabel}</p>
              </div>
            </button>

            {profileOpen && (
              <div className="animate-scale-in absolute top-13 right-0 z-50 w-60 overflow-hidden rounded-3xl border border-black/[0.08] bg-white p-2 shadow-2xl">
                <div className="border-b border-[#F0F0F2] px-3 py-2.5">
                  <p className="truncate text-xs font-bold text-[#1D1D1F]">{displayName}</p>
                  <p className="truncate text-[11px] text-[#6E6E73]">{user?.email || roleLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}

            {notifOpen && (
              <div className="animate-scale-in absolute top-13 right-0 z-50 w-80 max-w-[90vw] overflow-hidden rounded-3xl border border-black/[0.08] bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#F0F0F2] px-4 py-3">
                  <span className="text-xs font-bold text-[#1D1D1F]">
                    Notifications ({unreadCount})
                  </span>
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E11D48] hover:underline"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark read
                  </button>
                </div>
                <div className="max-h-72 divide-y divide-[#F0F0F2] overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 text-xs ${n.is_read ? 'bg-white' : 'bg-[#FFF1F2]/50'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[#1D1D1F]">{n.title}</p>
                        <span className="text-[10px] text-[#86868B]">{n.time}</span>
                      </div>
                      <p className="mt-1 leading-relaxed text-[#6E6E73]">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 pb-24 sm:px-7 sm:py-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-black/[0.06] bg-white/92 px-2 pt-2 backdrop-blur-2xl lg:hidden"
      >
        {visibleNavItems.slice(0, 4).map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-3 text-[10px] font-semibold ${
                active ? 'text-[#E11D48]' : 'text-[#86868B]'
              }`}
            >
              <Icon className="h-4.5 w-4.5" />
              <span className="max-w-[68px] truncate">{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Spotlight Command Palette Modal (⌘K) */}
      {cmdOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick Command Palette"
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-sm"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="animate-scale-in w-full max-w-lg overflow-hidden rounded-3xl border border-black/[0.08] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[#F0F0F2] px-5 py-4">
              <Sparkles className="h-4 w-4 text-[#E11D48]" />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to any page or module..."
                className="flex-1 bg-transparent text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[10px] font-semibold text-[#6E6E73]"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 divide-y divide-[#F5F5F7] overflow-y-auto p-2">
              {filteredCommands.map(({ label, sub, to, icon: Icon }) => (
                <button
                  key={to}
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    navigate(to);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-left transition hover:bg-[#F5F5F7]"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F5F7] text-[#1D1D1F]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#1D1D1F]">{label}</p>
                      <p className="text-xs text-[#6E6E73]">{sub}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#86868B]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
