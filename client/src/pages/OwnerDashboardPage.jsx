import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CalendarCheck,
  CalendarOff,
  Clock,
  Edit3,
  FileText,
  LayoutDashboard,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  Wallet,
  X,
} from 'lucide-react';
import DashboardShell from '../components/DashboardShell';
import AppleDatePicker from '../components/AppleDatePicker';
import AppleSelect from '../components/AppleSelect';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { resolveMediaUrl } from '../lib/menus';

const OWNER_NAV = [
  { to: '/owner', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
  { to: '/vendor-verification', label: 'Verification', icon: ShieldCheck },
];

const STATUS_BADGE = {
  Confirmed: 'bg-emerald-50 text-emerald-700',
  Pending: 'bg-amber-50 text-amber-700',
  'Pending Payment': 'bg-amber-50 text-amber-700',
  Cancelled: 'bg-rose-50 text-rose-700',
};

export default function OwnerDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(() => {
    try {
      const uid = JSON.parse(localStorage.getItem('wedora_user') || '{}')?.id || '0';
      const cached = sessionStorage.getItem(`wedora_owner_summary_${uid}`);
      if (cached) return JSON.parse(cached);
    } catch {
      // ignore
    }
    return {
      halls_count: 0,
      upcoming_bookings_count: 0,
      earnings_summary: { confirmed_owner_share: 0, completed_owner_share: 0 },
      pending_actions: { pending_reschedules: 0 },
    };
  });
  const [halls, setHalls] = useState(() => {
    try {
      const uid = JSON.parse(localStorage.getItem('wedora_user') || '{}')?.id || '0';
      const cached = sessionStorage.getItem(`wedora_owner_halls_${uid}`);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [bookings, setBookings] = useState(() => {
    try {
      const uid = JSON.parse(localStorage.getItem('wedora_user') || '{}')?.id || '0';
      const cached = sessionStorage.getItem(`wedora_owner_bookings_${uid}`);
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(() => {
    try {
      const uid = JSON.parse(localStorage.getItem('wedora_user') || '{}')?.id || '0';
      return !sessionStorage.getItem(`wedora_owner_summary_${uid}`);
    } catch {
      return true;
    }
  });
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(4);
  const [toast, setToast] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingHall, setEditingHall] = useState(null);
  const [blockingHall, setBlockingHall] = useState(null);
  const [blockForm, setBlockForm] = useState({ date: '2026-12-29', slot: 'evening', reason: 'Maintenance' });
  const [modalError, setModalError] = useState('');
  const [hallForm, setHallForm] = useState({
    name: '',
    type: 'Marquee',
    capacity: '500',
    base_price: '220000',
  });
  const [hallImageFile, setHallImageFile] = useState(null);
  const [hallImagePreview, setHallImagePreview] = useState('/images/wedora-hero.jpg');
  const [savingHall, setSavingHall] = useState(false);
  const [confirmDeleteHall, setConfirmDeleteHall] = useState(null);
  const [deletingHall, setDeletingHall] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id;

    api
      .get('/owner/dashboard')
      .then((res) => {
        const data = res.data;
        if (!data) return;
        setSummary(data);

        const list = data.venues || [];
        setVenues(list);
        const flatHalls = list.flatMap((v) =>
          (v.halls || []).map((h) => ({
            ...h,
            venueName: v.name,
            city: v.city,
            rating: '4.9',
            image: resolveMediaUrl(h.image_path || v.photos?.[0]?.file_path),
          }))
        );
        setHalls(flatHalls);

        const mappedBookings = (data.recent_bookings || []).map((b) => ({
          id: b.id,
          customer: b.customer?.name || 'Customer',
          hall: b.hall?.name || 'Hall',
          date: b.event_date,
          amount: `Rs. ${Number(b.owner_share ?? b.total_amount).toLocaleString()}`,
          status: b.status,
        }));
        setBookings(mappedBookings);

        try {
          sessionStorage.setItem(`wedora_owner_summary_${uid}`, JSON.stringify(data));
          sessionStorage.setItem(`wedora_owner_halls_${uid}`, JSON.stringify(flatHalls));
          sessionStorage.setItem(`wedora_owner_bookings_${uid}`, JSON.stringify(mappedBookings));
        } catch {
          // ignore
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.id]);

  const toggleHallStatus = async (hall) => {
    const nextStatus = hall.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await api.patch(`/owner/halls/${hall.id}/status`, { status: nextStatus });
    } catch {
      // preview fallback
    }
    setHalls((prev) => prev.map((h) => (h.id === hall.id ? { ...h, status: nextStatus } : h)));
    setToast(`${hall.name} is now ${nextStatus}. Existing confirmed bookings remain preserved.`);
  };

  const openCreateModal = () => {
    setEditingHall(null);
    setModalError('');
    setHallForm({ name: '', type: 'Marquee', capacity: '500', base_price: '220000' });
    setHallImageFile(null);
    setHallImagePreview('/images/wedora-hero.jpg');
    setShowModal(true);
  };

  const openEditHallModal = (hall) => {
    setEditingHall(hall);
    setModalError('');
    setHallForm({
      name: hall.name,
      type: hall.type || 'Hall',
      capacity: String(hall.capacity || 500),
      base_price: String(hall.base_price || 220000),
    });
    setHallImageFile(null);
    setHallImagePreview(resolveMediaUrl(hall.image));
    setShowModal(true);
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleSaveHall = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!hallForm.name.trim()) {
      setModalError('Hall Name is required.');
      return;
    }
    const cap = Number(hallForm.capacity);
    const price = Number(hallForm.base_price);
    if (!hallForm.capacity || Number.isNaN(cap) || cap < 20) {
      setModalError('Capacity must be at least 20 guests (negative or zero values are not allowed).');
      return;
    }
    if (!hallForm.base_price || Number.isNaN(price) || price < 1000) {
      setModalError('Base price must be at least Rs. 1,000 (negative values are not allowed).');
      return;
    }

    setSavingHall(true);
    try {
      const targetVenueId = editingHall?.venue_id || venues[0]?.id;

      if (editingHall) {
        const fd = new FormData();
        fd.append('_method', 'PUT');
        fd.append('name', hallForm.name.trim());
        fd.append('type', hallForm.type);
        fd.append('capacity', String(Number(hallForm.capacity)));
        fd.append('base_price', String(Number(hallForm.base_price)));
        if (hallImageFile) {
          fd.append('image', hallImageFile);
        }

        const res = await api.post(`/owner/halls/${editingHall.id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const updated = res.data.hall;
        const resolvedImg = updated?.image_path
          ? resolveMediaUrl(updated.image_path)
          : editingHall.image;

        setHalls((prev) => {
          const next = prev.map((h) =>
            h.id === editingHall.id ? { ...h, ...updated, image: resolvedImg } : h
          );
          if (user?.id) {
            try {
              sessionStorage.setItem(`wedora_owner_halls_${user.id}`, JSON.stringify(next));
              sessionStorage.removeItem('wedora_public_venues');
            } catch {
              // ignore
            }
          }
          return next;
        });
        setToast(res.data.message || `Updated "${hallForm.name}" successfully.`);
      } else if (targetVenueId) {
        const fd = new FormData();
        fd.append('name', hallForm.name.trim());
        fd.append('type', hallForm.type);
        fd.append('capacity', String(Number(hallForm.capacity)));
        fd.append('base_price', String(Number(hallForm.base_price)));
        fd.append('working_slots[]', 'day');
        fd.append('working_slots[]', 'evening');
        if (hallImageFile) {
          fd.append('image', hallImageFile);
        }

        const res = await api.post(`/owner/venues/${targetVenueId}/halls`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const created = res.data.hall;
        const resolvedImg = created?.image_path
          ? resolveMediaUrl(created.image_path)
          : resolveMediaUrl(venues[0]?.photos?.[0]?.file_path);

        setHalls((prev) => {
          const next = [
            {
              ...created,
              venueName: venues[0]?.name || 'Al Uroos',
              city: venues[0]?.city || 'Wah Cantt',
              rating: '5.0',
              image: resolvedImg,
            },
            ...prev,
          ];
          if (user?.id) {
            try {
              sessionStorage.setItem(`wedora_owner_halls_${user.id}`, JSON.stringify(next));
              sessionStorage.removeItem('wedora_public_venues');
            } catch {
              // ignore
            }
          }
          return next;
        });
        setToast(`Added "${hallForm.name}" to your venue portfolio.`);
      }
      setHallForm({ name: '', type: 'Marquee', capacity: '500', base_price: '220000' });
      setHallImageFile(null);
      setEditingHall(null);
      setShowModal(false);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Could not save hall.');
    } finally {
      setSavingHall(false);
    }
  };

  const handleBlockDate = async (e) => {
    e.preventDefault();
    if (!blockingHall) return;
    setModalError('');
    if (!blockForm.date || blockForm.date < todayIso) {
      setModalError(`Past dates cannot be blocked. Please select today (${todayIso}) or later.`);
      return;
    }
    try {
      await api.post(`/owner/halls/${blockingHall.id}/block-dates`, {
        dates: [{ date: blockForm.date, slot: blockForm.slot }],
        reason: blockForm.reason,
      });
      setToast(`Blocked ${blockingHall.name} on ${blockForm.date} (${blockForm.slot}).`);
      setBlockingHall(null);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Slot already has an active booking.');
    }
  };

  const handleDeleteHall = async (hall) => {
    if (!hall) return;
    setDeletingHall(true);
    try {
      const res = await api.delete(`/owner/halls/${hall.id}`);
      setHalls((prev) => {
        const next = prev.filter((h) => h.id !== hall.id);
        if (user?.id) {
          try {
            sessionStorage.setItem(`wedora_owner_halls_${user.id}`, JSON.stringify(next));
            sessionStorage.removeItem('wedora_public_venues');
          } catch {
            // ignore
          }
        }
        return next;
      });
      setToast(res.data?.message || `Deleted "${hall.name}".`);
      setConfirmDeleteHall(null);
    } catch (err) {
      setToast(err.response?.data?.message || `Could not delete "${hall.name}".`);
      setConfirmDeleteHall(null);
    } finally {
      setDeletingHall(false);
    }
  };

  const kpis = [
    {
      label: 'Active Halls',
      value: halls.filter((h) => h.status === 'Active').length,
      icon: Building2,
      chip: 'bg-rose-50 text-[#E11D48]',
    },
    {
      label: 'Total Bookings',
      value: summary.upcoming_bookings_count ?? 0,
      icon: CalendarCheck,
      chip: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Monthly Earnings',
      value: `Rs. ${Number(summary.earnings_summary?.confirmed_owner_share || 0).toLocaleString()}`,
      icon: Wallet,
      chip: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending Actions',
      value: summary.pending_actions?.pending_reschedules ?? 0,
      icon: Clock,
      chip: 'bg-amber-50 text-amber-600',
    },
  ];

  const ownerEarnings = Number(summary.earnings_summary?.confirmed_owner_share || 0) +
    Number(summary.earnings_summary?.completed_owner_share || 0);

  const perfPoints = [
    { month: 'Aug', revenue: 'Rs. 0', x: 20, y: 110 },
    { month: 'Sep', revenue: 'Rs. 0', x: 135, y: 110 },
    { month: 'Oct', revenue: 'Rs. 0', x: 255, y: 110 },
    { month: 'Nov', revenue: 'Rs. 0', x: 375, y: 110 },
    {
      month: 'Dec',
      revenue: `Rs. ${ownerEarnings.toLocaleString()}`,
      x: 485,
      y: ownerEarnings > 0 ? 28 : 110,
    },
  ];
  const activePoint = perfPoints[selectedMonthIdx] || perfPoints[4];

  return (
    <DashboardShell
      navItems={OWNER_NAV}
      roleLabel="Hall Owner"
      searchPlaceholder="Search halls, bookings or press ⌘K..."
      primaryCta={{ label: 'Add New Hall', onClick: openCreateModal }}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
            Host Overview · M2
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Welcome back, {user?.name?.split(' ')[0] || 'Partner'}
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73]">
            Manage your halls, live availability, and monthly PKR earnings.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="btn-rose inline-flex items-center gap-2 px-5"
        >
          <Plus className="h-4 w-4" />
          Add New Hall
        </button>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="mt-5 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <span>{toast}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast('')}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4 Apple KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, chip }) => (
          <div key={label} className="apple-card apple-card-hover p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#6E6E73]">{label}</p>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${chip}`}>
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-3 font-display text-2xl font-extrabold text-[#1D1D1F] tabular-nums sm:text-3xl">
              {loading ? (
                <span className="inline-block h-8 w-24 animate-pulse rounded-xl bg-[#F0F0F2]" />
              ) : (
                value
              )}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          {/* Your Halls */}
          <div className="apple-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Your Halls</h2>
                <p className="text-xs text-[#6E6E73]">Toggle live booking availability instantly</p>
              </div>
              <Link
                to="/bookings"
                className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
              >
                Calendar <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {loading && halls.length === 0 ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-2xl border border-black/[0.06] bg-white p-4"
                  >
                    <div className="aspect-[4/3] animate-pulse rounded-xl bg-[#F0F0F2]" />
                    <div className="mt-3 h-4 w-2/3 animate-pulse rounded-full bg-[#F0F0F2]" />
                    <div className="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-[#F0F0F2]" />
                  </div>
                ))
              ) : halls.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-dashed border-[#D2D2D7] bg-[#F5F5F7]/60 p-8 text-center">
                  <Building2 className="mx-auto h-8 w-8 text-[#86868B]" />
                  <p className="mt-2 text-sm font-bold text-[#1D1D1F]">No halls listed yet</p>
                  <p className="mt-1 text-xs text-[#6E6E73]">
                    Only halls created under your account appear here. Click &ldquo;Add New Hall&rdquo; to publish your first hall.
                  </p>
                </div>
              ) : (
                halls.map((hall) => {
                const isActive = hall.status === 'Active';
                return (
                  <div
                    key={hall.id}
                    className="group overflow-hidden rounded-2xl border border-black/[0.06] bg-white transition hover:shadow-lg"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F5F7]">
                      <img
                        src={hall.image}
                        alt={hall.name}
                        loading="lazy"
                        className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${
                          !isActive ? 'opacity-65 grayscale' : ''
                        }`}
                      />
                      <span
                        className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold backdrop-blur ${
                          isActive ? 'bg-white/95 text-emerald-700' : 'bg-black/70 text-white'
                        }`}
                      >
                        {hall.status}
                      </span>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-display text-base font-bold text-[#1D1D1F]">
                          {hall.name}
                        </h3>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-[#1D1D1F] tabular-nums">
                          <Star className="h-3 w-3 fill-[#1D1D1F] text-[#1D1D1F]" />
                          {hall.rating}
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6E6E73]">
                        <MapPin className="h-3 w-3" />
                        {hall.city}
                      </p>

                      <div className="mt-3 flex items-center justify-between border-t border-[#F0F0F2] pt-3">
                        <span className="text-sm font-bold text-[#1D1D1F] tabular-nums">
                          Rs. {Number(hall.base_price).toLocaleString()}
                        </span>
                        {/* iOS-Style Active/Inactive Toggle Switch */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isActive}
                          aria-label={`Toggle ${hall.name} active status`}
                          onClick={() => toggleHallStatus(hall)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            isActive ? 'bg-emerald-500' : 'bg-[#D2D2D7]'
                          }`}
                        >
                          <span
                            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                              isActive ? 'translate-x-5.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Owner Quick Actions: Edit, Block Date, Delete */}
                      <div className="mt-3 grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditHallModal(hall)}
                          className="inline-flex h-8.5 items-center justify-center gap-1 rounded-full bg-[#F5F5F7] text-[11px] font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setModalError('');
                            setBlockingHall(hall);
                          }}
                          className="inline-flex h-8.5 items-center justify-center gap-1 rounded-full bg-[#F5F5F7] text-[11px] font-semibold text-[#1D1D1F] transition hover:bg-[#E11D48] hover:text-white"
                        >
                          <CalendarOff className="h-3 w-3" />
                          Block
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteHall(hall)}
                          className="inline-flex h-8.5 items-center justify-center gap-1 rounded-full bg-rose-50 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-600 hover:text-white"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
              )}
            </div>
          </div>

          {/* Interactive Revenue Performance Chart */}
          <div className="apple-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Revenue Trajectory</h2>
                <p className="text-xs text-[#6E6E73]">Hover or tap any month to inspect</p>
              </div>
              <div className="rounded-2xl bg-[#F5F5F7] px-4 py-2 text-right tabular-nums">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#6E6E73]">
                  {activePoint.month} 2026
                </p>
                <p className="font-display text-lg font-extrabold text-[#E11D48]">
                  {activePoint.revenue}
                </p>
              </div>
            </div>

            <svg
              viewBox="0 0 510 140"
              className="mt-5 h-36 w-full overflow-visible"
              role="img"
              aria-label="Monthly revenue performance chart"
            >
              <defs>
                <linearGradient id="appleRoseGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E11D48" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[30, 70, 110].map((y) => (
                <line key={y} x1="20" y1={y} x2="485" y2={y} stroke="#F0F0F2" strokeDasharray="3 4" />
              ))}
              <path
                d="M 20 96 Q 80 65, 135 74 T 255 48 T 375 56 T 485 24 L 485 118 L 20 118 Z"
                fill="url(#appleRoseGrad)"
              />
              <path
                d="M 20 96 Q 80 65, 135 74 T 255 48 T 375 56 T 485 24"
                fill="none"
                stroke="#E11D48"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              {perfPoints.map((pt, idx) => {
                const selected = activePoint.month === pt.month;
                return (
                  <g
                    key={pt.month}
                    className="cursor-pointer"
                    onMouseEnter={() => setSelectedMonthIdx(idx)}
                    onClick={() => setSelectedMonthIdx(idx)}
                  >
                    <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={selected ? '6' : '4.5'}
                      fill={selected ? '#E11D48' : '#FFFFFF'}
                      stroke="#E11D48"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y="134"
                      textAnchor="middle"
                      className="fill-[#6E6E73] text-[11px] font-semibold"
                    >
                      {pt.month}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right 4 Columns */}
        <div className="space-y-6 xl:col-span-4">
          <div className="apple-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Recent Bookings</h2>
              <Link to="/bookings" className="text-xs font-semibold text-[#E11D48] hover:underline">
                View all →
              </Link>
            </div>

            <div className="mt-4 divide-y divide-[#F0F0F2]">
              {loading && bookings.length === 0 ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 py-3.5">
                    <div className="space-y-2">
                      <div className="h-3.5 w-28 animate-pulse rounded-full bg-[#F0F0F2]" />
                      <div className="h-3 w-36 animate-pulse rounded-full bg-[#F0F0F2]" />
                    </div>
                    <div className="h-6 w-16 animate-pulse rounded-full bg-[#F0F0F2]" />
                  </div>
                ))
              ) : bookings.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#6E6E73]">
                  No bookings yet for your halls.
                </div>
              ) : (
                bookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#1D1D1F]">{b.customer}</p>
                    <p className="truncate text-xs text-[#6E6E73]">
                      {b.hall} · {b.date}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-bold text-[#1D1D1F] tabular-nums">{b.amount}</p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        STATUS_BADGE[b.status] || 'bg-[#F5F5F7] text-[#6E6E73]'
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                </div>
              ))
              )}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-[#1D1D1F] p-6 text-white shadow-lg">
            <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-[#E11D48]/35 blur-2xl" />
            <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#FB7185]" />
              AI Dynamic Pricing
            </span>
            <h3 className="relative mt-3 font-display text-xl font-bold">
              Boost Peak-Season Revenue
            </h3>
            <p className="relative mt-1.5 text-xs leading-relaxed text-white/75">
              Complete vendor verification and enable catering packages to unlock AI demand-based
              price optimization.
            </p>
            <Link
              to="/vendor-verification"
              className="btn-rose relative mt-5 inline-flex h-10 min-h-0 items-center gap-2 px-5 text-xs"
            >
              <FileText className="h-3.5 w-3.5" />
              Verification Status
            </Link>
          </div>
        </div>
      </div>

      {/* Add / Edit Hall Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-hall-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div className="apple-card animate-scale-in w-full max-w-md p-6 sm:p-7">
            <div className="flex items-center justify-between border-b border-[#F0F0F2] pb-3.5">
              <h3 id="add-hall-title" className="font-display text-2xl font-bold text-[#1D1D1F]">
                {editingHall ? `Edit ${editingHall.name}` : 'Add New Hall'}
              </h3>
              <button
                aria-label="Close modal"
                onClick={() => {
                  setShowModal(false);
                  setEditingHall(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EBEBF0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {modalError && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {modalError}
              </div>
            )}
            <form onSubmit={handleSaveHall} className="mt-5 space-y-4">
              {/* Hall Photo Preview & Upload */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                  Hall Photo
                </label>
                <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5E5EA] bg-[#F5F5F7]/60 p-2.5">
                  <img
                    src={hallImagePreview}
                    alt="Hall preview"
                    className="h-16 w-22 shrink-0 rounded-xl object-cover bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="nh-photo"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#1D1D1F] shadow-xs ring-1 ring-black/[0.08] transition hover:bg-[#1D1D1F] hover:text-white"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      {hallImageFile ? 'Change Selected Photo' : 'Change Hall Photo'}
                    </label>
                    <input
                      id="nh-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setHallImageFile(file);
                          setHallImagePreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                    <p className="mt-1 truncate text-[10px] text-[#6E6E73]">
                      {hallImageFile ? hallImageFile.name : 'JPG or PNG (max 5 MB)'}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="nh-name" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                  Hall Name *
                </label>
                <input
                  id="nh-name"
                  required
                  placeholder="Crystal Banquet Hall"
                  value={hallForm.name}
                  onChange={(e) => setHallForm({ ...hallForm, name: e.target.value })}
                  className="apple-input w-full px-3.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nh-type" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                    Type *
                  </label>
                  <AppleSelect
                    id="nh-type"
                    value={hallForm.type}
                    onChange={(val) => setHallForm({ ...hallForm, type: val })}
                    options={[
                      { value: 'Hall', label: 'Hall' },
                      { value: 'Marquee', label: 'Marquee' },
                      { value: 'Lawn', label: 'Lawn' },
                    ]}
                  />
                </div>
                <div>
                  <label htmlFor="nh-cap" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                    Capacity *
                  </label>
                  <input
                    id="nh-cap"
                    required
                    type="number"
                    min={20}
                    value={hallForm.capacity}
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                    }}
                    onChange={(e) => {
                      if (e.target.value.startsWith('-')) return;
                      setHallForm({ ...hallForm, capacity: e.target.value });
                    }}
                    className={`apple-input w-full px-3.5 tabular-nums ${
                      !hallForm.capacity || Number(hallForm.capacity) < 20 ? 'apple-input-error' : ''
                    }`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="nh-price" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                  Base Price (PKR) *
                </label>
                <input
                  id="nh-price"
                  required
                  type="number"
                  min={1000}
                  value={hallForm.base_price}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  onChange={(e) => {
                    if (e.target.value.startsWith('-')) return;
                    setHallForm({ ...hallForm, base_price: e.target.value });
                  }}
                  className={`apple-input w-full px-3.5 tabular-nums ${
                    !hallForm.base_price || Number(hallForm.base_price) < 1000 ? 'apple-input-error' : ''
                  }`}
                />
              </div>
              <button type="submit" className="btn-rose w-full">
                {editingHall ? 'Update Hall Details' : 'Save Hall'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Block Maintenance / Private Dates Modal */}
      {blockingHall && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div className="apple-card animate-scale-in w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-[#F0F0F2] pb-3">
              <h3 className="font-display text-xl font-bold text-[#1D1D1F]">
                Block Date · {blockingHall.name}
              </h3>
              <button
                onClick={() => setBlockingHall(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {modalError && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {modalError}
              </div>
            )}
            <form onSubmit={handleBlockDate} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold">Date to Block *</label>
                <AppleDatePicker
                  minDate={todayIso}
                  value={blockForm.date}
                  error={blockForm.date < todayIso}
                  onChange={(val) => setBlockForm({ ...blockForm, date: val })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Slot *</label>
                <AppleSelect
                  value={blockForm.slot}
                  onChange={(val) => setBlockForm({ ...blockForm, slot: val })}
                  options={[
                    { value: 'day', label: 'Day (Lunch)' },
                    { value: 'evening', label: 'Evening (Dinner)' },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Reason</label>
                <input
                  placeholder="Maintenance / Private Event"
                  value={blockForm.reason}
                  onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
                  className="apple-input w-full px-3"
                />
              </div>
              <button type="submit" className="btn-rose w-full text-xs">
                Confirm Block Date
              </button>
            </form>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmDeleteHall)}
        variant="danger"
        loading={deletingHall}
        title="Delete this hall?"
        description={
          confirmDeleteHall
            ? `Are you sure you want to delete "${confirmDeleteHall.name}"? Halls with active upcoming bookings cannot be deleted.`
            : 'Are you sure you want to delete this hall?'
        }
        confirmLabel="Yes, Delete Hall"
        cancelLabel="Go Back"
        onClose={() => setConfirmDeleteHall(null)}
        onConfirm={() => handleDeleteHall(confirmDeleteHall)}
      />
    </DashboardShell>
  );
}
