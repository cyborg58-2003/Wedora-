import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogOut, ShieldAlert } from 'lucide-react';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { WedoraLogo } from './DashboardShell';

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, token, checking, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (checking) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F5F5F7] text-[#1D1D1F]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E5E5EA] border-t-[#E11D48]" />
        <p className="mt-3 text-xs font-semibold text-[#6E6E73]">Verifying session...</p>
      </div>
    );
  }

  // Not authenticated -> redirect strictly to /login
  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname,
          reason: `Please sign in to access ${location.pathname}.`,
        }}
      />
    );
  }

  // Authenticated but wrong RBAC role -> clean 403 Access Restricted screen
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homeRoute = getDashboardRoute(user.role);
    const handleSwitchAccount = async () => {
      await logout();
      navigate('/login', {
        replace: true,
        state: {
          from: location.pathname,
          reason: `Sign in with a ${allowedRoles.join(' / ')} account to access ${location.pathname}.`,
        },
      });
    };

    return (
      <div className="flex min-h-dvh flex-col bg-[#F5F5F7] text-[#1D1D1F]">
        <header className="border-b border-black/[0.06] bg-white/85 backdrop-blur-2xl">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
            <Link to="/">
              <WedoraLogo />
            </Link>
            <Link to={homeRoute} className="btn-secondary inline-flex h-10 min-h-0 items-center px-5 text-xs">
              My Dashboard
            </Link>
          </div>
        </header>

        <div className="mx-auto my-auto w-full max-w-md px-4 py-12">
          <div className="apple-card animate-scale-in p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-[#E11D48]">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#E11D48]">
              403 · Access Restricted
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#1D1D1F]">
              Permission required
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#6E6E73]">
              You are signed in as <span className="font-bold text-[#1D1D1F]">{user.role}</span> (
              {user.email}). The page <code className="rounded bg-[#F5F5F7] px-1.5 py-0.5 font-mono text-[#1D1D1F]">{location.pathname}</code>{' '}
              is restricted to <span className="font-bold text-[#1D1D1F]">{allowedRoles.join(', ')}</span> accounts.
            </p>

            <div className="mt-6 space-y-2.5">
              <Link
                to={homeRoute}
                className="btn-rose flex w-full items-center justify-center gap-2 text-xs"
              >
                <span>Go to {user.role} Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleSwitchAccount}
                className="btn-secondary flex w-full items-center justify-center gap-2 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign in with another account</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

export function GuestOnlyRoute({ children }) {
  const { user, token, checking } = useAuth();

  if (checking) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-white text-[#1D1D1F]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E5E5EA] border-t-[#E11D48]" />
      </div>
    );
  }

  if (token && user) {
    return <Navigate to={getDashboardRoute(user.role)} replace />;
  }

  return children;
}
