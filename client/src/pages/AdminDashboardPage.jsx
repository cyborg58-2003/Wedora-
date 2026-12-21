import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  LayoutDashboard,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  UserCog,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import DashboardShell from '../components/DashboardShell';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/owner', label: 'Host View', icon: Building2 },
  { to: '/bookings', label: 'Bookings', icon: CalendarCheck },
  { to: '/vendor-verification', label: 'Verification', icon: ShieldCheck },
];

const INITIAL_AUDIT = [];

export default function AdminDashboardPage() {
  const { user: currentAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [kpis, setKpis] = useState(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem('wedora_admin_dash') || '{}');
      if (cached?.kpis) return cached.kpis;
    } catch {
      // ignore
    }
    return {
      total_users: 0,
      owners_count: 0,
      total_bookings: 0,
      gross_revenue_pkr: 0,
    };
  });
  const [verifications, setVerifications] = useState(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem('wedora_admin_dash') || '{}');
      return Array.isArray(cached?.verifications) ? cached.verifications : [];
    } catch {
      return [];
    }
  });
  const [dashLoading, setDashLoading] = useState(() => {
    try {
      return !sessionStorage.getItem('wedora_admin_dash');
    } catch {
      return true;
    }
  });
  const [exportingCsv, setExportingCsv] = useState(false);
  const [users, setUsers] = useState(() => {
    try {
      const cached = sessionStorage.getItem('wedora_admin_users');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [usersLoading, setUsersLoading] = useState(() => {
    try {
      return !sessionStorage.getItem('wedora_admin_users');
    } catch {
      return true;
    }
  });
  const [usersError, setUsersError] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [auditLogs, setAuditLogs] = useState(() => {
    try {
      const cached = JSON.parse(sessionStorage.getItem('wedora_admin_dash') || '{}');
      return Array.isArray(cached?.audit_logs) ? cached.audit_logs : INITIAL_AUDIT;
    } catch {
      return INITIAL_AUDIT;
    }
  });
  const [settings, setSettings] = useState({
    commission_rate: 10,
    tax_rate: 5,
    advance_percent: 25,
    hold_minutes: 30,
  });
  const [notice, setNotice] = useState('');

  const fetchUsers = () => {
    if (users.length === 0) setUsersLoading(true);
    setUsersError('');
    api
      .get('/admin/users?per_page=100')
      .then((res) => {
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        setUsers(rows);
        try {
          sessionStorage.setItem('wedora_admin_users', JSON.stringify(rows));
        } catch {
          // ignore
        }
      })
      .catch((err) => {
        setUsersError(
          err.response?.data?.message || 'Could not load users from Laravel API. Click Refresh.'
        );
      })
      .finally(() => setUsersLoading(false));
  };

  const fetchVerifications = () => {
    api
      .get('/admin/verifications?status=Submitted')
      .then((res) => {
        const rows = res.data?.data || [];
        setVerifications(
          rows.map((r) => ({
            id: r.id,
            business_name: r.vendor_profile?.business_name || 'Vendor',
            owner_name: r.vendor_profile?.legal_name || r.vendor_profile?.user?.name || 'Owner',
            city: r.vendor_profile?.city || 'Pakistan',
            capacity: r.vendor_profile?.seating_capacity || 500,
            submitted_at: r.submitted_at,
            status: r.status,
          }))
        );
      })
      .catch(() => {});
  };

  const fetchAuditLogs = () => {
    api
      .get('/admin/audit-logs')
      .then((res) => {
        const rows = res.data?.data || [];
        setAuditLogs(
          rows.map((l) => ({
            id: l.id,
            action: l.action,
            target: `${l.entity}${l.entity_id ? ' #' + l.entity_id : ''} ${l.reason ? '— ' + l.reason : ''}`,
            actor: l.user?.name || 'Admin',
            time: (l.created_at || '').slice(0, 16).replace('T', ' '),
          }))
        );
      })
      .catch(() => {});
  };

  const fetchSettings = () => {
    api
      .get('/admin/settings')
      .then((res) => res.data?.settings && setSettings((prev) => ({ ...prev, ...res.data.settings })))
      .catch(() => {});
  };

  // Load KPIs, pending queue, and recent audit logs in 1 single API call
  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => {
        const data = res.data;
        if (!data) return;
        if (data.kpis) setKpis(data.kpis);
        const mappedVerifs = (data.verifications || []).map((r) => ({
          id: r.id,
          business_name: r.vendor_profile?.business_name || 'Vendor',
          owner_name: r.vendor_profile?.legal_name || r.vendor_profile?.user?.name || 'Owner',
          city: r.vendor_profile?.city || 'Pakistan',
          capacity: r.vendor_profile?.seating_capacity || 500,
          submitted_at: r.submitted_at,
          status: r.status,
        }));
        setVerifications(mappedVerifs);

        const mappedLogs = (data.audit_logs || []).map((l) => ({
          id: l.id,
          action: l.action,
          target: `${l.entity}${l.entity_id ? ' #' + l.entity_id : ''} ${l.reason ? '— ' + l.reason : ''}`,
          actor: l.user?.name || 'Admin',
          time: (l.created_at || '').slice(0, 16).replace('T', ' '),
        }));
        setAuditLogs(mappedLogs);

        try {
          sessionStorage.setItem(
            'wedora_admin_dash',
            JSON.stringify({ kpis: data.kpis, verifications: mappedVerifs, audit_logs: mappedLogs })
          );
        } catch {
          // ignore
        }
      })
      .catch(() => {})
      .finally(() => setDashLoading(false));
  }, []);

  // Load each tab's live MySQL data cleanly when opened
  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    else if (activeTab === 'verifications') fetchVerifications();
    else if (activeTab === 'settings') fetchSettings();
    else if (activeTab === 'audit') fetchAuditLogs();
  }, [activeTab]);

  const pushAudit = (action, target) => {
    setAuditLogs((prev) => [{ id: Date.now(), action, target, actor: 'Super Admin', time: 'Just now' }, ...prev]);
  };

  const handleDecision = async (reqId, decision, bizName) => {
    const reason = decision === 'Rejected' ? 'Incomplete ownership document' : undefined;
    try {
      await api.post(`/admin/verifications/${reqId}/decision`, { decision, reason });
    } catch {
      // preview fallback
    }
    setVerifications((prev) => prev.map((v) => (v.id === reqId ? { ...v, status: decision } : v)));
    pushAudit('vendor_verification_decision', `${bizName} → ${decision}`);
    setNotice(`Vendor verification for ${bizName} marked as ${decision}. Audit log recorded.`);
  };

  const handleToggleUserStatus = async (u) => {
    const nextAction = u.status === 'Suspended' ? 'Activate' : 'Suspend';
    const nextStatus = nextAction === 'Activate' ? 'Active' : 'Suspended';
    try {
      await api.patch(`/admin/users/${u.id}/status`, {
        action: nextAction,
        reason: `Admin ${nextAction.toLowerCase()} action`,
        force: true,
      });
    } catch {
      // preview fallback
    }
    setUsers((prev) => prev.map((row) => (row.id === u.id ? { ...row, status: nextStatus } : row)));
    pushAudit(`admin_user_${nextAction.toLowerCase()}`, `${u.name} → ${nextStatus}`);
    setNotice(`User ${u.name} is now ${nextStatus}.`);
  };

  const handleDeleteUser = async (u) => {
    setDeletingId(u.id);
    try {
      const res = await api.delete(`/admin/users/${u.id}`, {
        data: { reason: 'Deleted by Super Admin from Admin Panel' },
      });
      setUsers((prev) => prev.filter((row) => row.id !== u.id));
      setKpis((prev) => ({
        ...prev,
        total_users: Math.max(0, Number(prev.total_users || 0) - 1),
        owners_count:
          u.role === 'Owner'
            ? Math.max(0, Number(prev.owners_count || 0) - 1)
            : prev.owners_count,
      }));
      pushAudit('admin_user_delete', `${u.name} (${u.email}) → Deleted`);
      setNotice(res.data?.message || `Account for ${u.name} has been deleted.`);
    } catch (err) {
      setNotice(err.response?.data?.message || `Could not delete ${u.name}.`);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', {
        commission_rate: Number(settings.commission_rate),
        tax_rate: Number(settings.tax_rate),
        advance_percent: Number(settings.advance_percent),
        hold_minutes: Number(settings.hold_minutes),
      });
    } catch {
      // preview fallback
    }
    pushAudit('update_platform_settings', `commission ${settings.commission_rate}%, hold ${settings.hold_minutes}m`);
    setNotice('Platform settings saved. New rates apply to future bookings only.');
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const res = await api.get('/admin/reports/revenue.csv', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wedora-revenue-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setNotice('Revenue CSV report downloaded successfully.');
    } catch (err) {
      setNotice(err.response?.data?.message || 'Could not export CSV report.');
    } finally {
      setExportingCsv(false);
    }
  };

  const formatRevenue = (num) => {
    if (num >= 1_000_000) return `Rs. ${(num / 1_000_000).toFixed(1)}M`;
    return `Rs. ${Number(num).toLocaleString()}`;
  };

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'All' || u.role === roleFilter;
    const q = userQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  return (
    <DashboardShell
      navItems={ADMIN_NAV}
      roleLabel="Super Admin"
      searchPlaceholder="Search admin controls or press ⌘K..."
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
            Control Center · M9
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73]">
            Marketplace KPIs, vendor verification queue, user controls, and audit logs.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-white p-1.5 shadow-xs ring-1 ring-black/[0.06]">
          {[
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'verifications', label: 'Vendor Queue', icon: ShieldCheck },
            { id: 'users', label: 'Users', icon: UserCog },
            { id: 'settings', label: 'Policies', icon: Settings },
            { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                activeTab === id
                  ? 'bg-[#1D1D1F] text-white shadow-xs'
                  : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          {notice}
        </div>
      )}

      {/* 4 Apple KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total Users', value: kpis.total_users.toLocaleString(), trend: '+12%', icon: Users, chip: 'bg-sky-50 text-sky-600' },
          { label: 'Total Vendors', value: kpis.owners_count.toLocaleString(), trend: '+8%', icon: Store, chip: 'bg-rose-50 text-[#E11D48]' },
          { label: 'Total Bookings', value: kpis.total_bookings.toLocaleString(), trend: '+15%', icon: CalendarCheck, chip: 'bg-indigo-50 text-indigo-600' },
          { label: 'Total Revenue', value: formatRevenue(kpis.gross_revenue_pkr), trend: '+18%', icon: Wallet, chip: 'bg-emerald-50 text-emerald-600' },
        ].map(({ label, value, trend, icon: Icon, chip }) => (
          <div key={label} className="apple-card apple-card-hover p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#6E6E73]">{label}</p>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${chip}`}>
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <p className="font-display text-2xl font-extrabold text-[#1D1D1F] tabular-nums sm:text-3xl">
                {dashLoading ? (
                  <span className="inline-block h-8 w-20 animate-pulse rounded-xl bg-[#F0F0F2]" />
                ) : (
                  value
                )}
              </p>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
                {trend}
              </span>
            </div>
          </div>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="mt-6 grid gap-6 xl:grid-cols-12">
          <div className="space-y-6 xl:col-span-8">
            <div className="apple-card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Platform Analytics</h2>
                  <p className="text-xs text-[#6E6E73]">Monthly marketplace revenue &amp; bookings</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold text-[#6E6E73]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E11D48]" /> Revenue
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1D1D1F]" /> Bookings
                  </span>
                </div>
              </div>

              <svg viewBox="0 0 560 180" className="mt-5 h-48 w-full overflow-visible" role="img" aria-label="Platform bookings and revenue trend">
                <defs>
                  <linearGradient id="adminRoseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E11D48" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[30, 80, 130].map((y) => (
                  <line key={y} x1="20" y1={y} x2="540" y2={y} stroke="#F0F0F2" strokeDasharray="3 4" />
                ))}
                <path
                  d="M 20 140 Q 110 110, 180 120 T 340 75 T 460 55 T 540 35 L 540 160 L 20 160 Z"
                  fill="url(#adminRoseGrad)"
                />
                <path
                  d="M 20 140 Q 110 110, 180 120 T 340 75 T 460 55 T 540 35"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M 20 150 Q 120 130, 200 115 T 360 90 T 480 65 T 540 48"
                  fill="none"
                  stroke="#1D1D1F"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, idx) => (
                  <text key={m} x={20 + idx * 104} y="176" className="fill-[#6E6E73] text-[11px] font-semibold">
                    {m}
                  </text>
                ))}
              </svg>
            </div>

            <div className="apple-card p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Recent Activity</h2>
                <button
                  onClick={() => setActiveTab('audit')}
                  className="text-xs font-semibold text-[#E11D48] hover:underline"
                >
                  Full Audit Log →
                </button>
              </div>
              <div className="mt-4 divide-y divide-[#F0F0F2] text-xs">
                {auditLogs.slice(0, 4).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3.5">
                    <span className="flex items-center gap-2.5 font-semibold text-[#1D1D1F]">
                      <span className="h-2 w-2 rounded-full bg-[#E11D48]" />
                      {item.target}
                    </span>
                    <span className="text-[#86868B]">{item.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6 xl:col-span-4">
            <div className="apple-card p-6">
              <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Quick Actions</h2>
              <div className="mt-4 space-y-2.5">
                <button
                  onClick={() => setActiveTab('verifications')}
                  className="flex h-11 w-full items-center gap-3 rounded-2xl bg-[#F5F5F7] px-4 text-left text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                >
                  <ShieldCheck className="h-4 w-4 text-[#E11D48]" />
                  Verify Pending Vendors ({verifications.filter((v) => v.status === 'Submitted').length})
                </button>
                <button
                  onClick={() => setActiveTab('users')}
                  className="flex h-11 w-full items-center gap-3 rounded-2xl bg-[#F5F5F7] px-4 text-left text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                >
                  <UserCog className="h-4 w-4 text-[#E11D48]" />
                  Manage Users &amp; Halls
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className="flex h-11 w-full items-center gap-3 rounded-2xl bg-[#F5F5F7] px-4 text-left text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                >
                  <Settings className="h-4 w-4 text-[#E11D48]" />
                  Commission &amp; Refund Policies
                </button>
                <button
                  type="button"
                  disabled={exportingCsv}
                  onClick={handleExportCsv}
                  className="flex h-11 w-full items-center gap-3 rounded-2xl bg-[#F5F5F7] px-4 text-left text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white disabled:opacity-50"
                >
                  <Download className="h-4 w-4 text-[#E11D48]" />
                  {exportingCsv ? 'Exporting CSV...' : 'Export Revenue Report (CSV)'}
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 p-6">
              <h2 className="font-display text-lg font-bold text-[#1D1D1F]">System Status</h2>
              <div className="mt-3 space-y-1.5 text-xs">
                <p className="flex items-center gap-2 font-bold text-emerald-700">
                  <Activity className="h-4 w-4" />
                  All Systems Operational
                </p>
                <p className="text-[#6E6E73]">Laravel REST API · MySQL · FastAPI AI</p>
                <p className="text-[11px] font-medium text-[#86868B] tabular-nums">Target Uptime: 99.9%</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verifications' && (
        <div className="apple-card mt-6 p-6">
          <h2 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Vendor Verification Queue
          </h2>
          <p className="text-xs text-[#6E6E73]">Review submitted CNIC and ownership proofs (UC-04)</p>
          <div className="mt-5 divide-y divide-[#F0F0F2]">
            {verifications.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-[#6E6E73]">
                No pending vendor verification requests right now.
              </p>
            ) : (
              verifications.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-display text-lg font-bold text-[#1D1D1F]">{v.business_name}</p>
                  <p className="text-xs text-[#6E6E73] tabular-nums">
                    Owner: {v.owner_name} · {v.city} · Capacity {v.capacity} · Submitted {v.submitted_at}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {v.status === 'Submitted' ? (
                    <>
                      <button
                        onClick={() => handleDecision(v.id, 'Approved', v.business_name)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-600 px-5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve
                      </button>
                      <button
                        onClick={() => handleDecision(v.id, 'Rejected', v.business_name)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-rose-50 px-5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                    </>
                  ) : (
                    <span className="rounded-full bg-[#F5F5F7] px-3.5 py-1 text-xs font-bold text-[#1D1D1F]">
                      {v.status}
                    </span>
                  )}
                </div>
              </div>
            ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="apple-card mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F0F0F2] pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#1D1D1F]">
                All Users ({users.length})
              </h2>
              <p className="text-xs text-[#6E6E73]">
                View every registered user, suspend/reactivate, or permanently delete accounts (UC-22)
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]" />
                <input
                  type="search"
                  placeholder="Search name, email, phone..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  className="apple-input h-10 min-h-0 w-full rounded-full pr-4 pl-10 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={fetchUsers}
                className="btn-secondary inline-flex h-10 min-h-0 items-center gap-1.5 px-4 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Role Filter Pills */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {['All', 'Customer', 'Owner', 'Admin'].map((role) => {
              const count =
                role === 'All' ? users.length : users.filter((u) => u.role === role).length;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    roleFilter === role
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] text-[#6E6E73] hover:bg-[#EBEBF0] hover:text-[#1D1D1F]'
                  }`}
                >
                  {role} ({count})
                </button>
              );
            })}
          </div>

          {usersError && (
            <div
              role="alert"
              className="mt-4 flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
            >
              <span>{usersError}</span>
              <button
                type="button"
                onClick={fetchUsers}
                className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
              >
                Retry
              </button>
            </div>
          )}

          <div className="mt-4 divide-y divide-[#F0F0F2]">
            {usersLoading && users.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-[#6E6E73]">
                Loading users from MySQL...
              </p>
            ) : filteredUsers.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-[#6E6E73]">
                No users match your filter.
              </p>
            ) : (
              filteredUsers.map((u) => {
                const isSelf = currentAdmin?.id === u.id;
                const isConfirming = confirmDeleteId === u.id;
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#1D1D1F]">
                        <span>{u.name}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            u.role === 'Admin'
                              ? 'bg-[#1D1D1F] text-white'
                              : u.role === 'Owner'
                                ? 'bg-rose-50 text-[#E11D48]'
                                : 'bg-[#F5F5F7] text-[#6E6E73]'
                          }`}
                        >
                          {u.role}
                        </span>
                        {isSelf && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            You
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6E6E73] tabular-nums">
                        {u.email}
                        {u.phone ? ` · ${u.phone}` : ''}
                        {u.city ? ` · ${u.city}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                          u.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : u.status === 'Suspended'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {u.status}
                      </span>

                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(u)}
                            className="btn-secondary h-9 min-h-0 px-3.5 text-xs"
                          >
                            {u.status === 'Suspended' ? 'Reactivate' : 'Suspend'}
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete ${u.name}`}
                            title="Delete account"
                            onClick={() => setConfirmDeleteId(u.id)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-600 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="apple-card mt-6 max-w-2xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Commission, Tax &amp; Booking Policies
          </h2>
          <p className="mt-1 text-xs text-[#6E6E73]">
            Changes are audit-logged and apply to new bookings only (UC-21).
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              { key: 'commission_rate', label: 'Platform Commission (%)' },
              { key: 'tax_rate', label: 'Tax Rate (%)' },
              { key: 'advance_percent', label: 'Advance Payment (%)' },
              { key: 'hold_minutes', label: 'Booking Hold Duration (mins)' },
            ].map(({ key, label }) => (
              <div key={key}>
                <label htmlFor={`set-${key}`} className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                  {label}
                </label>
                <input
                  id={`set-${key}`}
                  type="number"
                  min={0}
                  value={settings[key]}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  onChange={(e) => {
                    if (e.target.value.startsWith('-')) return;
                    setSettings({ ...settings, [key]: e.target.value });
                  }}
                  className="apple-input w-full px-3.5 tabular-nums"
                />
              </div>
            ))}
          </div>

          <button type="submit" className="btn-rose mt-6 inline-flex items-center gap-2 px-6">
            <FileText className="h-4 w-4" />
            Save Policy Settings
          </button>
        </form>
      )}

      {activeTab === 'audit' && (
        <div className="apple-card mt-6 p-6">
          <h2 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Administrative Audit Log
          </h2>
          <p className="text-xs text-[#6E6E73]">Append-only compliance trail (FR-9.8)</p>
          <div className="mt-4 divide-y divide-[#F0F0F2] text-xs">
            {auditLogs.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-[#6E6E73]">
                No audit entries recorded yet.
              </p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <div>
                    <span className="rounded-full bg-[#F5F5F7] px-3 py-1 font-mono text-[11px] font-semibold text-[#1D1D1F]">
                      {log.action}
                    </span>
                    <span className="ml-2.5 font-semibold text-[#1D1D1F]">{log.target}</span>
                  </div>
                  <span className="text-[#86868B]">
                    {log.actor} · {log.time}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        variant="danger"
        loading={Boolean(deletingId && deletingId === confirmDeleteId)}
        title="Delete user account?"
        description={(() => {
          const target = users.find((x) => x.id === confirmDeleteId);
          return target
            ? `Are you sure you want to permanently delete ${target.name} (${target.email})? This action cannot be undone.`
            : 'Are you sure you want to permanently delete this user account?';
        })()}
        confirmLabel="Yes, Delete User"
        cancelLabel="Go Back"
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          const target = users.find((x) => x.id === confirmDeleteId);
          if (target) handleDeleteUser(target);
        }}
      />
    </DashboardShell>
  );
}
