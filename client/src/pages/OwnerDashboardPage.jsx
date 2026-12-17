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
  Wallet,
  X,
} from 'lucide-react';
import DashboardShell from '../components/DashboardShell';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const OWNER_NAV = [
  { to: '/owner', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
  { to: '/vendor-verification', label: 'Verification', icon: ShieldCheck },
  { to: '/admin', label: 'Admin Panel', icon: BarChart3 },
];

const DEMO_HALLS = [
  {
    id: 1,
    name: 'Royal Grand Hall',
    venueName: 'Al-Uroos Grand Venue',
    city: 'Wah Cantt, Pakistan',
    type: 'Hall',
    capacity: 650,
    base_price: 240000,
    status: 'Active',
    rating: '4.9',
    image: '/images/wedora-hero.jpg',
  },
  {
    id: 2,
    name: 'Garden Paradise Marquee',
    venueName: 'Al-Uroos Grand Venue',
    city: 'Wah Cantt, Pakistan',
    type: 'Marquee',
    capacity: 900,
    base_price: 320000,
    status: 'Active',
    rating: '4.8',
    image:
      'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 3,
    name: 'The Elite Ballroom',
    venueName: 'Al-Uroos Grand Venue',
    city: 'Islamabad, Pakistan',
    type: 'Hall',
    capacity: 450,
    base_price: 195000,
    status: 'Active',
    rating: '4.9',
    image:
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80',
  },
];

const DEMO_BOOKINGS = [
  {
    id: 101,
    customer: 'Ayesha Khan',
    hall: 'Royal Grand Hall',
    date: 'Dec 14, 2026',
    amount: 'Rs. 630,000',
    status: 'Confirmed',
  },
  {
    id: 102,
    customer: 'Hamza Ahmed',
    hall: 'Garden Paradise',
    date: 'Dec 20, 2026',
    amount: 'Rs. 420,000',
    status: 'Pending',
  },
  {
    id: 103,
    customer: 'Sarah Malik',
    hall: 'The Elite Ballroom',
    date: 'Dec 25, 2026',
    amount: 'Rs. 510,000',
    status: 'Confirmed',
  },
];

const PERF_POINTS = [
  { month: 'Aug', revenue: 'Rs. 1.2M', x: 20, y: 96 },
  { month: 'Sep', revenue: 'Rs. 1.65M', x: 135, y: 74 },
  { month: 'Oct', revenue: 'Rs. 2.1M', x: 255, y: 48 },
  { month: 'Nov', revenue: 'Rs. 1.95M', x: 375, y: 56 },
  { month: 'Dec', revenue: 'Rs. 2.45M', x: 485, y: 24 },
];

const STATUS_BADGE = {
  Confirmed: 'bg-emerald-50 text-emerald-700',
  Pending: 'bg-amber-50 text-amber-700',
  'Pending Payment': 'bg-amber-50 text-amber-700',
  Cancelled: 'bg-rose-50 text-rose-700',
};

export default function OwnerDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState({
    halls_count: 3,
    upcoming_bookings_count: 48,
    earnings_summary: { confirmed_owner_share: 2450000 },
    pending_actions: { pending_reschedules: 5 },
  });
  const [halls, setHalls] = useState(DEMO_HALLS);
  const [bookings, setBookings] = useState(DEMO_BOOKINGS);
  const [venues, setVenues] = useState([]);
  const [activePoint, setActivePoint] = useState(PERF_POINTS[4]);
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

  useEffect(() => {
    api.get('/owner/dashboard').then((res) => res.data && setSummary(res.data)).catch(() => {});
    api
      .get('/owner/venues')
      .then((res) => {
        const list = res.data?.data || [];
        setVenues(list);
        const flatHalls = list.flatMap((v) =>
          (v.halls || []).map((h, i) => ({
            ...h,
            venueName: v.name,
            city: v.city,
            rating: '4.9',
            image: DEMO_HALLS[i % DEMO_HALLS.length].image,
          }))
        );
        if (flatHalls.length > 0) setHalls(flatHalls);
      })
      .catch(() => {});
    api
      .get('/owner/bookings')
      .then((res) => {
        const rows = res.data?.data || [];
        if (rows.length > 0) {
          setBookings(
            rows.slice(0, 5).map((b) => ({
              id: b.id,
              customer: b.customer?.name || 'Customer',
              hall: b.hall?.name || 'Hall',
              date: b.event_date,
              amount: `Rs. ${Number(b.total_amount).toLocaleString()}`,
              status: b.status,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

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
    setShowModal(true);
  };

  const handleSaveHall = async (e) => {
    e.preventDefault();
    setModalError('');
    try {
      if (editingHall) {
        const res = await api.put(`/owner/halls/${editingHall.id}`, {
          name: hallForm.name,
          type: hallForm.type,
          capacity: Number(hallForm.capacity),
          base_price: Number(hallForm.base_price),
        });
        const updated = res.data.hall;
        setHalls((prev) =>
          prev.map((h) => (h.id === editingHall.id ? { ...h, ...updated } : h))
        );
        setToast(res.data.message || `Updated "${hallForm.name}" successfully.`);
      } else {
        const targetVenueId = venues[0]?.id;
        if (targetVenueId) {
          const res = await api.post(`/owner/venues/${targetVenueId}/halls`, {
            name: hallForm.name,
            type: hallForm.type,
            capacity: Number(hallForm.capacity),
            base_price: Number(hallForm.base_price),
            working_slots: ['day', 'evening'],
          });
          setHalls((prev) => [
            {
              ...res.data.hall,
              venueName: venues[0].name,
              city: venues[0].city,
              rating: '5.0',
              image: DEMO_HALLS[0].image,
            },
            ...prev,
          ]);
        }
        setToast(`Added "${hallForm.name}" to your venue portfolio.`);
      }
      setHallForm({ name: '', type: 'Marquee', capacity: '500', base_price: '220000' });
      setEditingHall(null);
      setShowModal(false);
    } catch (err) {
      setModalError(err.response?.data?.message || 'Could not save hall.');
    }
  };

  const handleBlockDate = async (e) => {
    e.preventDefault();
    if (!blockingHall) return;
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

  const kpis = [
    {
      label: 'Active Halls',
      value: halls.filter((h) => h.status === 'Active').length,
      icon: Building2,
      chip: 'bg-rose-50 text-[#E11D48]',
    },
    {
      label: 'Total Bookings',
      value: summary.upcoming_bookings_count ?? 48,
      icon: CalendarCheck,
      chip: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Monthly Earnings',
      value: `Rs. ${Number(summary.earnings_summary?.confirmed_owner_share || 2450000).toLocaleString()}`,
      icon: Wallet,
      chip: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending Actions',
      value: summary.pending_actions?.pending_reschedules ?? 5,
      icon: Clock,
      chip: 'bg-amber-50 text-amber-600',
    },
  ];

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
              {value}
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
              {halls.map((hall) => {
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

                      {/* Owner Quick Actions: Edit Hall & Block Maintenance Dates */}
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openEditHallModal(hall)}
                          className="inline-flex h-8.5 items-center justify-center gap-1 rounded-full bg-[#F5F5F7] text-[11px] font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit Hall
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
                          Block Date
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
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
              {PERF_POINTS.map((pt) => {
                const selected = activePoint.month === pt.month;
                return (
                  <g
                    key={pt.month}
                    className="cursor-pointer"
                    onMouseEnter={() => setActivePoint(pt)}
                    onClick={() => setActivePoint(pt)}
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
              {bookings.map((b) => (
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
              ))}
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
                  <select
                    id="nh-type"
                    value={hallForm.type}
                    onChange={(e) => setHallForm({ ...hallForm, type: e.target.value })}
                    className="apple-input w-full px-3"
                  >
                    <option value="Hall">Hall</option>
                    <option value="Marquee">Marquee</option>
                    <option value="Lawn">Lawn</option>
                  </select>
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
                    onChange={(e) => setHallForm({ ...hallForm, capacity: e.target.value })}
                    className="apple-input w-full px-3.5 tabular-nums"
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
                  onChange={(e) => setHallForm({ ...hallForm, base_price: e.target.value })}
                  className="apple-input w-full px-3.5 tabular-nums"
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
                <input
                  required
                  type="date"
                  value={blockForm.date}
                  onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
                  className="apple-input w-full px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Slot *</label>
                <select
                  value={blockForm.slot}
                  onChange={(e) => setBlockForm({ ...blockForm, slot: e.target.value })}
                  className="apple-input w-full px-3"
                >
                  <option value="day">Day</option>
                  <option value="evening">Evening</option>
                </select>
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
    </DashboardShell>
  );
}
