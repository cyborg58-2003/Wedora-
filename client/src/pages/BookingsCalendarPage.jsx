import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Ban,
  Calendar as CalendarIcon,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  FileText,
  LayoutDashboard,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import DashboardShell from '../components/DashboardShell';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const BOOKING_NAV = [
  { to: '/owner', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
  { to: '/vendor-verification', label: 'Verification', icon: ShieldCheck },
  { to: '/admin', label: 'Admin Panel', icon: CalendarIcon },
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const FOOD_MENUS = [
  { id: 'none', label: 'Venue Only (No Food)', perHead: 0, desc: 'Hall rental without catering' },
  { id: 'silver', label: 'Silver Menu', perHead: 1650, desc: 'Biryani, Qorma, Naan & Kheer' },
  { id: 'gold', label: 'Gold Menu', perHead: 2350, desc: 'Mutton Karahi, Live BBQ & Desserts' },
  { id: 'platinum', label: 'Platinum Royal', perHead: 3200, desc: 'Mutton Roast, Live Grill & Mocktails' },
];

const ADDON_SERVICES = [
  { id: 'decor', label: 'Floral Stage & Walkway', price: 85000 },
  { id: 'sound', label: 'Concert Sound & Lighting', price: 35000 },
  { id: 'photo', label: 'Bridal Photo Lounge', price: 25000 },
];

const INITIAL_BOOKINGS = [
  {
    id: 1,
    booking_code: 'WED-8F92A1',
    title: "Ayesha Khan's Wedding",
    hall: 'Royal Grand Hall',
    hall_id: 1,
    date: '2026-12-14',
    monthKey: '2026-12',
    day: 14,
    slot: 'evening',
    guests: 350,
    venue_rent: 240000,
    catering_cost: 340000,
    extras_cost: 20000,
    tax_amount: 30000,
    total_amount: 630000,
    advance_amount: 157500,
    status: 'Confirmed',
    contractAccepted: true,
    rescheduleRequests: [],
  },
];

const BADGE_STYLE = {
  Confirmed: 'bg-emerald-50 text-emerald-700',
  'Pending Payment': 'bg-amber-50 text-amber-700',
  Cancelled: 'bg-rose-50 text-rose-700',
  Expired: 'bg-slate-100 text-slate-600',
};

export default function BookingsCalendarPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navState = location.state || {};
  const initDate = navState.prefillDate || '2026-12-22';

  const [viewYear, setViewYear] = useState(() => Number(initDate.split('-')[0]) || 2026);
  const [viewMonth, setViewMonth] = useState(() => (Number(initDate.split('-')[1]) || 12) - 1);
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [liveHalls, setLiveHalls] = useState([]);
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null);

  // Modals: New/Edit Booking, Confirmation Receipt, Contract, Reschedule
  const [showBookingModal, setShowBookingModal] = useState(Boolean(navState.prefillDate));
  const [editingBookingId, setEditingBookingId] = useState(null);
  const [confirmationReceipt, setConfirmationReceipt] = useState(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [toast, setToast] = useState(null); // { message, type: 'success' | 'danger' | 'info' }
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const [form, setForm] = useState({
    hall_id: '1',
    title: '',
    event_date: initDate,
    time_slot: 'evening',
    guest_count: String(navState.prefillGuests || '300'),
    food_menu: 'gold',
    addons: ['decor'],
  });

  const [rescheduleForm, setRescheduleForm] = useState({
    new_event_date: '2026-12-28',
    new_time_slot: 'evening',
    reason: '',
  });

  const mapServerBooking = (b) => {
    const dateStr = (b.event_date || '').slice(0, 10);
    const [yyyy, mm, dd] = dateStr.split('-');
    return {
      id: b.id,
      booking_code: b.booking_code,
      title: b.special_requests || `${b.customer?.name || 'Event'} Booking`,
      hall: b.hall?.name || 'Hall',
      hall_id: b.hall_id || b.hall?.id || 1,
      date: dateStr,
      monthKey: `${yyyy}-${mm}`,
      day: Number(dd) || 1,
      slot: b.time_slot || 'evening',
      guests: Number(b.guest_count || 0),
      venue_rent: Number(b.venue_rent || 0),
      catering_cost: Number(b.catering_cost || 0),
      extras_cost: Number(b.extras_cost || 0),
      tax_amount: Number(b.tax_amount || 0),
      total_amount: Number(b.total_amount || 0),
      advance_amount: Number(b.advance_amount || 0),
      status: b.status,
      contractId: b.latest_contract?.id || null,
      contractAccepted: Boolean(b.latest_contract?.accepted_at),
      rescheduleRequests: b.reschedule_requests || [],
    };
  };

  const loadBookings = () => {
    if (!user) return;
    const endpoint =
      user.role === 'Admin'
        ? '/admin/bookings'
        : user.role === 'Owner'
          ? '/owner/bookings'
          : '/my-bookings';

    setLoadingBookings(true);
    api
      .get(endpoint)
      .then((res) => {
        const rows = (res.data?.data || []).map(mapServerBooking);
        setBookings(rows);
        setSelected((prev) => (prev ? rows.find((r) => r.id === prev.id) || rows[0] || null : rows[0] || null));
      })
      .catch(() => {
        setBookings(INITIAL_BOOKINGS);
        setSelected(INITIAL_BOOKINGS[0]);
      })
      .finally(() => setLoadingBookings(false));
  };

  useEffect(() => {
    api
      .get('/venues')
      .then((res) => {
        const halls = (res.data?.data || []).flatMap((v) =>
          (v.halls || []).map((h) => ({
            id: h.id,
            name: h.name,
            city: v.city,
            capacity: Number(h.capacity || 500),
            base_price: Number(h.base_price || 200000),
          }))
        );
        if (halls.length > 0) {
          setLiveHalls(halls);
          setForm((prev) => ({ ...prev, hall_id: String(halls[0].id) }));
        }
      })
      .catch(() => {});

    loadBookings();
  }, [user]);

  const currentMonth = {
    key: `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`,
    label: `${MONTH_NAMES[viewMonth]} ${viewYear}`,
    days: new Date(viewYear, viewMonth + 1, 0).getDate(),
    startOffset: new Date(viewYear, viewMonth, 1).getDay(),
  };
  const daysArray = Array.from({ length: currentMonth.days }, (_, i) => i + 1);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const isCustomer = !user || user.role === 'Customer';

  const filtered = bookings.filter((b) => {
    if (filter === 'All') return true;
    if (filter === 'Pending') return b.status === 'Pending Payment';
    return b.status === filter;
  });

  // Live Modal Billing Calculation
  const activeHall = liveHalls.find((h) => String(h.id) === String(form.hall_id)) || {
    id: 1,
    name: 'Royal Grand Hall',
    city: 'Wah Cantt',
    capacity: 650,
    base_price: 240000,
  };
  const activeMenu = FOOD_MENUS.find((m) => m.id === form.food_menu) || FOOD_MENUS[0];
  const guestNum = Math.max(1, Number(form.guest_count) || 0);
  const calcVenueRent = activeHall.base_price;
  const calcCatering = activeMenu.perHead * guestNum;
  const calcExtras = ADDON_SERVICES.filter((a) => form.addons.includes(a.id)).reduce(
    (s, a) => s + a.price,
    0
  );
  const calcSubtotal = calcVenueRent + calcCatering + calcExtras;
  const calcTax = Math.round(calcSubtotal * 0.05);
  const calcTotal = calcSubtotal + calcTax;
  const calcAdvance = Math.round(calcTotal * 0.25);
  const capacityWarning = guestNum > activeHall.capacity;

  const openNewBookingModal = (dateStr) => {
    setEditingBookingId(null);
    setModalError('');
    setForm((prev) => ({
      ...prev,
      title: '',
      event_date: dateStr || prev.event_date,
      food_menu: 'gold',
      addons: ['decor'],
    }));
    setShowBookingModal(true);
  };

  const openEditBookingModal = (b) => {
    setEditingBookingId(b.id);
    setModalError('');
    const perHead = b.guests > 0 ? Math.round(b.catering_cost / b.guests) : 0;
    const matchedMenu =
      perHead === 0
        ? 'none'
        : FOOD_MENUS.reduce((best, curr) =>
            Math.abs(curr.perHead - perHead) < Math.abs(best.perHead - perHead) ? curr : best
          ).id;

    setForm({
      hall_id: String(b.hall_id || liveHalls[0]?.id || 1),
      title: b.title || '',
      event_date: b.date,
      time_slot: b.slot || 'evening',
      guest_count: String(b.guests || 300),
      food_menu: matchedMenu,
      addons: b.extras_cost >= 85000 ? ['decor'] : [],
    });
    setShowBookingModal(true);
  };

  const handleDayClick = (day) => {
    const existing = bookings.find((b) => b.monthKey === currentMonth.key && b.day === day);
    if (existing) {
      setSelected(existing);
      setConfirmCancelId(null);
      setConfirmDeleteId(null);
    } else if (isCustomer) {
      const padded = String(day).padStart(2, '0');
      openNewBookingModal(`${currentMonth.key}-${padded}`);
    } else {
      showToast(
        `Slot ${currentMonth.key}-${String(day).padStart(2, '0')} is free. Only Customer accounts can create bookings.`,
        'info'
      );
    }
  };

  const handleSaveBooking = async (e) => {
    e.preventDefault();
    setModalError('');
    if (capacityWarning) {
      setModalError(
        `Guest count (${guestNum}) exceeds ${activeHall.name} capacity (${activeHall.capacity}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      if (editingBookingId) {
        const res = await api.put(`/bookings/${editingBookingId}`, {
          guest_count: guestNum,
          catering_cost: calcCatering,
          extras_cost: calcExtras,
          special_requests: form.title,
        });
        const updated = mapServerBooking(res.data.booking);
        setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setSelected(updated);
        setShowBookingModal(false);
        showToast(`Booking ${updated.booking_code} updated! New Total: Rs. ${updated.total_amount.toLocaleString()}.`);
      } else {
        const res = await api.post('/bookings', {
          hall_id: Number(form.hall_id),
          event_date: form.event_date,
          time_slot: form.time_slot,
          guest_count: guestNum,
          catering_cost: calcCatering,
          extras_cost: calcExtras,
          special_requests: form.title,
        });
        const created = mapServerBooking(res.data.booking);
        setBookings((prev) => [created, ...prev]);
        setSelected(created);
        setShowBookingModal(false);
        setConfirmationReceipt({
          type: 'hold',
          booking: created,
        });
        showToast(`Slot locked for 30 minutes (${created.booking_code})!`);
      }
    } catch (err) {
      setModalError(
        err.response?.data?.message ||
          Object.values(err.response?.data?.errors || {})[0]?.[0] ||
          'Could not save booking.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBooking = async (booking) => {
    try {
      const res = await api.post(`/bookings/${booking.id}/confirm`);
      const confirmed = mapServerBooking(res.data.booking);
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? confirmed : b)));
      setSelected(confirmed);
      setConfirmationReceipt({ type: 'confirmed', booking: confirmed });
      showToast(`Booking ${booking.booking_code} confirmed & Digital Contract v1 generated!`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not confirm booking.', 'danger');
    }
  };

  const handleAcceptContract = async (booking) => {
    if (booking.contractId) {
      try {
        await api.post(`/contracts/${booking.contractId}/accept`);
      } catch (err) {
        showToast(err.response?.data?.message || 'Sign in as the booking customer to accept.', 'danger');
        return;
      }
    }
    const updated = bookings.map((b) =>
      b.id === booking.id ? { ...b, contractAccepted: true } : b
    );
    setBookings(updated);
    setSelected({ ...booking, contractAccepted: true });
    showToast(`Digital contract for ${booking.booking_code} signed & accepted!`);
  };

  const handleCancelConfirmed = async (booking) => {
    try {
      await api.post(`/bookings/${booking.id}/cancel`, { reason: 'Cancelled by user' });
      const updated = bookings.map((b) =>
        b.id === booking.id ? { ...b, status: 'Cancelled' } : b
      );
      setBookings(updated);
      setSelected({ ...booking, status: 'Cancelled' });
      setConfirmCancelId(null);
      showToast(`Booking ${booking.booking_code} cancelled and calendar slot released.`, 'info');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel booking.', 'danger');
    }
  };

  const handleDeleteBooking = async (booking) => {
    try {
      await api.delete(`/bookings/${booking.id}`);
      const remaining = bookings.filter((b) => b.id !== booking.id);
      setBookings(remaining);
      if (selected?.id === booking.id) {
        setSelected(remaining[0] || null);
      }
      setConfirmDeleteId(null);
      showToast(`Booking ${booking.booking_code} deleted successfully.`, 'danger');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not delete booking.', 'danger');
    }
  };

  const handleSubmitReschedule = async (e) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await api.post(`/bookings/${selected.id}/reschedule`, rescheduleForm);
      setShowRescheduleModal(false);
      showToast(`Reschedule request for ${selected.booking_code} sent to Hall Owner.`);
      loadBookings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not submit reschedule request.', 'danger');
    }
  };

  const handleRespondReschedule = async (rescheduleId, decision) => {
    try {
      await api.post(`/owner/reschedules/${rescheduleId}/respond`, { decision });
      showToast(`Reschedule request ${decision.toLowerCase()}.`);
      loadBookings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not respond to reschedule.', 'danger');
    }
  };

  const toggleAddon = (id) => {
    setForm((prev) => ({
      ...prev,
      addons: prev.addons.includes(id)
        ? prev.addons.filter((x) => x !== id)
        : [...prev.addons, id],
    }));
  };

  return (
    <DashboardShell
      navItems={BOOKING_NAV}
      roleLabel="Booking Engine"
      searchPlaceholder="Search bookings or press ⌘K..."
      primaryCta={isCustomer ? { label: 'New Booking', onClick: () => openNewBookingModal() } : undefined}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
            Reservations, Food &amp; Billing · M6
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Bookings &amp; Live Calendar
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73]">
            {isCustomer
              ? 'Tap any free date to select food packages, view live PKR billing, and lock your slot.'
              : 'Live calendar overview of reservations, reschedule requests, and digital contracts.'}
          </p>
        </div>
        {isCustomer && (
          <button
            onClick={() => openNewBookingModal()}
            className="btn-rose inline-flex items-center gap-2 px-5"
          >
            <Plus className="h-4 w-4" />
            New Booking
          </button>
        )}
      </div>

      {/* Apple Pill Filter Strip */}
      <div className="mt-5 inline-flex flex-wrap gap-1.5 rounded-full bg-white p-1.5 shadow-xs ring-1 ring-black/[0.06]">
        {['All', 'Confirmed', 'Pending', 'Cancelled'].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`h-9 rounded-full px-4 text-xs font-semibold transition ${
              filter === tab
                ? 'bg-[#1D1D1F] text-white shadow-xs'
                : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        {/* Left 8 Cols */}
        <div className="space-y-6 xl:col-span-8">
          <div className="apple-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1D1D1F]">
                  {currentMonth.label}
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  {isCustomer ? 'Click any available day to book with food & live billing' : 'Click any booking to inspect'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition hover:bg-[#EBEBF0]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition hover:bg-[#EBEBF0]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#86868B]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-2">
              {Array.from({ length: currentMonth.startOffset }).map((_, i) => (
                <div key={`blank-${i}`} />
              ))}
              {daysArray.map((day) => {
                const dayBooking = bookings.find(
                  (b) => b.monthKey === currentMonth.key && b.day === day
                );
                const isSelected =
                  selected?.monthKey === currentMonth.key && selected?.day === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleDayClick(day)}
                    className={`flex min-h-[68px] flex-col items-start justify-between rounded-2xl border p-2 text-left transition ${
                      isSelected
                        ? 'border-[#1D1D1F] bg-[#F5F5F7] ring-1 ring-[#1D1D1F]'
                        : 'border-black/[0.06] bg-white hover:border-[#1D1D1F]/35 hover:bg-[#FAFAFC]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                        isSelected ? 'bg-[#E11D48] text-white' : 'text-[#1D1D1F]'
                      }`}
                    >
                      {day}
                    </span>
                    {dayBooking ? (
                      <span
                        className={`w-full truncate rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                          BADGE_STYLE[dayBooking.status] || 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                      >
                        {dayBooking.status === 'Pending Payment' ? 'Held' : dayBooking.status}
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-[#AEAEB2]">Free</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ledger */}
          <div className="apple-card p-6">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Event Bookings ({filtered.length})
            </h2>
            <div className="mt-4 divide-y divide-[#F0F0F2]">
              {loadingBookings && bookings.length === 0 ? (
                <p className="py-8 text-center text-xs font-medium text-[#6E6E73]">
                  Loading live bookings from MySQL...
                </p>
              ) : filtered.length === 0 ? (
                <p className="py-8 text-center text-xs font-medium text-[#6E6E73]">
                  No bookings in this filter yet. {isCustomer ? 'Click any free date above to book your venue.' : ''}
                </p>
              ) : (
                filtered.map((b) => {
                  const isActive = b.status === 'Pending Payment' || b.status === 'Confirmed';
                  const confirmingCancel = confirmCancelId === b.id;
                  const confirmingDelete = confirmDeleteId === b.id;
                  return (
                    <div
                      key={b.id}
                      onClick={() => setSelected(b)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-3.5 transition hover:bg-[#F5F5F7] ${
                        selected?.id === b.id ? 'bg-[#F5F5F7]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1D1D1F]">{b.title}</p>
                        <p className="text-xs text-[#6E6E73] tabular-nums">
                          {b.hall} · {b.date} ({b.slot}) · Rs. {b.total_amount.toLocaleString()}
                        </p>
                      </div>
                      <div
                        className="flex flex-wrap items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                            BADGE_STYLE[b.status] || 'bg-[#F5F5F7] text-[#6E6E73]'
                          }`}
                        >
                          {b.status}
                        </span>

                        {isActive && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelected(b);
                              openEditBookingModal(b);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-[#1D1D1F] ring-1 ring-black/[0.08] transition hover:bg-[#1D1D1F] hover:text-white"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                        )}

                        {isActive && (
                          confirmingCancel ? (
                            <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 p-1 pl-2.5 ring-1 ring-amber-200">
                              <span className="text-[10px] font-bold text-amber-800">Cancel?</span>
                              <button
                                type="button"
                                onClick={() => handleCancelConfirmed(b)}
                                className="rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1D1D1F]"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                setConfirmCancelId(b.id);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-50"
                            >
                              <Ban className="h-3 w-3" />
                              Cancel
                            </button>
                          )
                        )}

                        {confirmingDelete ? (
                          <div className="inline-flex items-center gap-1 rounded-full bg-rose-50 p-1 pl-2.5 ring-1 ring-rose-200">
                            <span className="text-[10px] font-bold text-rose-700">Delete?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteBooking(b)}
                              className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1D1D1F]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmCancelId(null);
                              setConfirmDeleteId(b.id);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-600 hover:text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right 4 Cols — Selected Reservation, Itemized Billing & Actions */}
        <div className="xl:col-span-4">
          {selected && (
            <div className="apple-card p-6 lg:sticky lg:top-22">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
                  Reservation &amp; Bill
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                    BADGE_STYLE[selected.status]
                  }`}
                >
                  {selected.status}
                </span>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-lg font-bold text-[#1D1D1F]">{selected.hall}</h3>
                <p className="text-xs text-[#6E6E73]">{selected.title}</p>

                {/* Itemized Billing Card */}
                <div className="mt-4 space-y-2 rounded-2xl bg-[#F5F5F7] p-4 text-xs text-[#1D1D1F] tabular-nums">
                  <p className="flex items-center gap-2 font-medium">
                    <Clock className="h-3.5 w-3.5 text-[#E11D48]" />
                    {selected.date} · {selected.slot.toUpperCase()} · {selected.booking_code}
                  </p>
                  <p className="flex items-center gap-2 font-medium">
                    <Users className="h-3.5 w-3.5 text-[#E11D48]" />
                    {selected.guests} Guests
                  </p>
                  <div className="mt-2 space-y-1 border-t border-black/[0.06] pt-2 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73]">Venue Rent</span>
                      <span className="font-semibold">Rs. {selected.venue_rent.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73]">Food / Catering</span>
                      <span className="font-semibold">Rs. {selected.catering_cost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73]">Add-on Services</span>
                      <span className="font-semibold">Rs. {selected.extras_cost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73]">Tax (5%)</span>
                      <span className="font-semibold">Rs. {selected.tax_amount.toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-black/[0.08] pt-2 text-xs font-bold">
                    <span>Total / 25% Advance</span>
                    <span className="text-[#E11D48]">
                      Rs. {selected.total_amount.toLocaleString()} / Rs.{' '}
                      {selected.advance_amount.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Owner Reschedule Request Review */}
                {user?.role === 'Owner' &&
                  selected.rescheduleRequests?.some((r) => r.status === 'Pending') && (
                    <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs">
                      {selected.rescheduleRequests
                        .filter((r) => r.status === 'Pending')
                        .map((req) => (
                          <div key={req.id}>
                            <p className="font-bold text-amber-900">
                              Reschedule Requested → {req.new_event_date?.slice(0, 10)} ({req.new_time_slot})
                            </p>
                            <div className="mt-2 flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleRespondReschedule(req.id, 'Approved')}
                                className="flex-1 rounded-full bg-emerald-600 py-1.5 font-bold text-white"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRespondReschedule(req.id, 'Rejected')}
                                className="flex-1 rounded-full bg-rose-600 py-1.5 font-bold text-white"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                <div className="mt-4 space-y-2.5">
                  {selected.status === 'Pending Payment' && (
                    <button
                      onClick={() => handleConfirmBooking(selected)}
                      className="btn-rose flex w-full items-center justify-center gap-2 text-xs"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm Advance &amp; Issue Contract
                    </button>
                  )}

                  {selected.status === 'Confirmed' && !selected.contractAccepted && (
                    <button
                      onClick={() => handleAcceptContract(selected)}
                      className="btn-rose flex w-full items-center justify-center gap-2 text-xs"
                    >
                      <FileText className="h-4 w-4" />
                      Accept Digital Contract
                    </button>
                  )}

                  {selected.status === 'Confirmed' && isCustomer && (
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleForm({
                          new_event_date: selected.date,
                          new_time_slot: selected.slot,
                          reason: '',
                        });
                        setShowRescheduleModal(true);
                      }}
                      className="btn-secondary flex h-10 min-h-0 w-full items-center justify-center gap-2 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Request Date Change
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowContractModal(true)}
                    className="btn-dark flex h-10 min-h-0 w-full items-center justify-center gap-2 text-xs"
                  >
                    <Eye className="h-4 w-4" />
                    Preview Digital Contract
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* BOOKING CONFIRMATION RECEIPT MODAL */}
      {confirmationReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Booking Confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div className="apple-card animate-scale-in w-full max-w-md p-6 text-center sm:p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-3 py-1 text-[11px] font-bold text-[#E11D48]">
              <Sparkles className="h-3 w-3" />
              {confirmationReceipt.type === 'confirmed'
                ? 'Booking Confirmed'
                : 'Slot Held for 30 Minutes'}
            </span>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#1D1D1F]">
              {confirmationReceipt.booking.hall}
            </h3>
            <p className="mt-1 text-xs text-[#6E6E73] tabular-nums">
              Ref: <strong>{confirmationReceipt.booking.booking_code}</strong> ·{' '}
              {confirmationReceipt.booking.date} ({confirmationReceipt.booking.slot})
            </p>

            <div className="mt-5 space-y-1.5 rounded-2xl bg-[#F5F5F7] p-4 text-left text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">Venue + Food + Add-ons</span>
                <span className="font-semibold">
                  Rs.{' '}
                  {(
                    confirmationReceipt.booking.venue_rent +
                    confirmationReceipt.booking.catering_cost +
                    confirmationReceipt.booking.extras_cost
                  ).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E6E73]">Platform Tax (5%)</span>
                <span className="font-semibold">
                  Rs. {confirmationReceipt.booking.tax_amount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between border-t border-black/[0.08] pt-2 text-sm font-bold">
                <span>Grand Total</span>
                <span>Rs. {confirmationReceipt.booking.total_amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-bold text-[#E11D48]">
                <span>25% Advance Due</span>
                <span>Rs. {confirmationReceipt.booking.advance_amount.toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {confirmationReceipt.type === 'hold' && (
                <button
                  type="button"
                  onClick={() => handleConfirmBooking(confirmationReceipt.booking)}
                  className="btn-rose w-full text-xs"
                >
                  Confirm Advance &amp; Generate Contract
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmationReceipt(null)}
                className="btn-secondary h-10 min-h-0 w-full text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WEDDING PLANNER CREATE / EDIT BOOKING MODAL (WITH FOOD & LIVE BILLING) */}
      {showBookingModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-booking-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div className="apple-card animate-scale-in max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-7">
            <div className="flex items-center justify-between border-b border-[#F0F0F2] pb-3.5">
              <div>
                <h3 id="new-booking-title" className="font-display text-2xl font-bold text-[#1D1D1F]">
                  {editingBookingId ? 'Edit Booking & Catering' : 'Book Venue & Select Food'}
                </h3>
                <p className="text-xs text-[#6E6E73]">
                  Customize menu, add-ons &amp; view exact PKR billing before locking
                </p>
              </div>
              <button
                aria-label="Close modal"
                onClick={() => setShowBookingModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveBooking} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {liveHalls.length > 0 && (
                  <div className="sm:col-span-2">
                    <label htmlFor="nb-hall" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                      Select Hall *
                    </label>
                    <select
                      id="nb-hall"
                      disabled={Boolean(editingBookingId)}
                      value={form.hall_id}
                      onChange={(e) => setForm({ ...form, hall_id: e.target.value })}
                      className="apple-input w-full px-3 disabled:bg-[#F5F5F7]"
                    >
                      {liveHalls.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.city}) — Max {h.capacity} guests · Rs. {h.base_price.toLocaleString()}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="nb-title" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                    Event Title / Ceremony *
                  </label>
                  <input
                    id="nb-title"
                    required
                    placeholder="e.g. Ali & Hina Walima"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="apple-input w-full px-3.5"
                  />
                </div>

                <div>
                  <label htmlFor="nb-guests" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                    Guest Count (Max {activeHall.capacity}) *
                  </label>
                  <input
                    id="nb-guests"
                    required
                    type="number"
                    min={20}
                    value={form.guest_count}
                    onChange={(e) => setForm({ ...form, guest_count: e.target.value })}
                    className="apple-input w-full px-3.5 tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="nb-date" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                    Event Date *
                  </label>
                  <input
                    id="nb-date"
                    required
                    disabled={Boolean(editingBookingId)}
                    type="date"
                    value={form.event_date}
                    onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                    className="apple-input w-full px-3 tabular-nums disabled:bg-[#F5F5F7]"
                  />
                </div>

                <div>
                  <label htmlFor="nb-slot" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                    Time Slot *
                  </label>
                  <select
                    id="nb-slot"
                    disabled={Boolean(editingBookingId)}
                    value={form.time_slot}
                    onChange={(e) => setForm({ ...form, time_slot: e.target.value })}
                    className="apple-input w-full px-3 disabled:bg-[#F5F5F7]"
                  >
                    <option value="day">Day (Lunch / Afternoon)</option>
                    <option value="evening">Evening (Dinner / Night)</option>
                  </select>
                </div>
              </div>

              {/* Food / Catering Menu Picker */}
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1D1D1F]">
                  <Utensils className="h-3.5 w-3.5 text-[#E11D48]" />
                  Select Food / Catering Menu
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {FOOD_MENUS.map((m) => {
                    const active = form.food_menu === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setForm({ ...form, food_menu: m.id })}
                        className={`rounded-2xl border p-3 text-left transition ${
                          active
                            ? 'border-[#E11D48] bg-[#FFF1F2] ring-1 ring-[#E11D48]'
                            : 'border-[#E5E5EA] bg-white hover:border-[#1D1D1F]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1D1D1F]">{m.label}</span>
                          <span className="text-xs font-bold text-[#E11D48] tabular-nums">
                            {m.perHead > 0 ? `Rs. ${m.perHead.toLocaleString()}/hd` : 'Rs. 0'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#6E6E73]">{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Add-On Services */}
              <div>
                <p className="mb-2 text-xs font-bold text-[#1D1D1F]">Optional Add-On Services</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {ADDON_SERVICES.map((a) => {
                    const checked = form.addons.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleAddon(a.id)}
                        className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                          checked
                            ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                            : 'border-[#E5E5EA] bg-white hover:border-[#A1A1A6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-[#1D1D1F]">{a.label}</span>
                          {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />}
                        </div>
                        <span className="mt-1 text-[11px] font-semibold text-[#6E6E73] tabular-nums">
                          + Rs. {a.price.toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Itemized PKR Billing Preview */}
              <div className="rounded-2xl bg-[#1D1D1F] p-4 text-white tabular-nums">
                <div className="flex items-center justify-between text-xs text-white/75">
                  <span>Venue Rent ({activeHall.name})</span>
                  <span>Rs. {calcVenueRent.toLocaleString()}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-white/75">
                  <span>
                    {activeMenu.label} ({guestNum} guests)
                  </span>
                  <span>Rs. {calcCatering.toLocaleString()}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-white/75">
                  <span>Add-ons ({form.addons.length}) + 5% Tax</span>
                  <span>Rs. {(calcExtras + calcTax).toLocaleString()}</span>
                </div>
                <div className="mt-2.5 flex items-baseline justify-between border-t border-white/15 pt-2.5">
                  <div>
                    <p className="text-xs font-semibold text-white/80">Total Bill</p>
                    <p className="text-[11px] text-[#FB7185]">
                      25% Advance Due: Rs. {calcAdvance.toLocaleString()}
                    </p>
                  </div>
                  <span className="font-display text-2xl font-extrabold">
                    Rs. {calcTotal.toLocaleString()}
                  </span>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-rose w-full disabled:opacity-60">
                {submitting
                  ? 'Saving...'
                  : editingBookingId
                    ? 'Save Booking Changes'
                    : 'Lock Slot & View Confirmation'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE REQUEST MODAL */}
      {showRescheduleModal && selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div className="apple-card animate-scale-in w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-[#F0F0F2] pb-3">
              <h3 className="font-display text-xl font-bold text-[#1D1D1F]">Request Date Change</h3>
              <button
                onClick={() => setShowRescheduleModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReschedule} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold">New Event Date *</label>
                <input
                  required
                  type="date"
                  value={rescheduleForm.new_event_date}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, new_event_date: e.target.value })
                  }
                  className="apple-input w-full px-3"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Time Slot *</label>
                <select
                  value={rescheduleForm.new_time_slot}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, new_time_slot: e.target.value })
                  }
                  className="apple-input w-full px-3"
                >
                  <option value="day">Day</option>
                  <option value="evening">Evening</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Reason</label>
                <input
                  placeholder="Optional reason for Hall Owner"
                  value={rescheduleForm.reason}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
                  className="apple-input w-full px-3"
                />
              </div>
              <button type="submit" className="btn-rose w-full text-xs">
                Send Reschedule Request
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Digital Contract Preview Modal */}
      {showContractModal && selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Digital Contract Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setShowContractModal(false)}
        >
          <div
            className="apple-card animate-scale-in max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E5E5EA] pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#E11D48]">
                  Wedora Digital Agreement · v1
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#1D1D1F]">
                  Venue Booking Contract
                </h3>
                <p className="text-xs text-[#6E6E73] tabular-nums">
                  Ref: {selected.booking_code} · Date: {selected.date} ({selected.slot})
                </p>
              </div>
              <button
                aria-label="Close contract preview"
                onClick={() => setShowContractModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#1D1D1F]">
              <div className="grid gap-3 rounded-2xl bg-[#F5F5F7] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#86868B]">
                    Event &amp; Venue
                  </p>
                  <p className="mt-1 font-bold">{selected.title}</p>
                  <p className="text-xs text-[#6E6E73]">{selected.hall} · {selected.guests} Guests</p>
                </div>
                <div className="tabular-nums">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#86868B]">
                    Payment Milestones (PKR)
                  </p>
                  <p className="mt-1 font-bold text-[#E11D48]">
                    Total: Rs. {selected.total_amount.toLocaleString()}
                  </p>
                  <p className="text-xs text-[#6E6E73]">
                    Advance: Rs. {selected.advance_amount.toLocaleString()} · Balance: Rs.{' '}
                    {(selected.total_amount - selected.advance_amount).toLocaleString()}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1D1D1F]">
                  Cancellation &amp; Refund Policy
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#6E6E73]">
                  <li>30+ days before event: 80% refund of advance paid</li>
                  <li>15 to 29 days before event: 50% refund of advance paid</li>
                  <li>7 to 14 days before event: 25% refund of advance paid</li>
                  <li>Under 7 days before event: 0% refund (disputes mediated by Admin)</li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5EA] pt-4">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    selected.contractAccepted
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {selected.contractAccepted ? 'Digitally Signed & Accepted' : 'Pending Customer Acceptance'}
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-rose inline-flex items-center gap-2 px-5 text-xs"
                >
                  <Download className="h-4 w-4" />
                  Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* FLOATING TOAST NOTIFIER */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-scale-in fixed right-5 bottom-20 z-50 flex max-w-sm items-center gap-3 rounded-2xl bg-[#1D1D1F] px-4 py-3 text-xs font-semibold text-white shadow-[0_18px_45px_rgba(0,0,0,0.28)] lg:bottom-6"
        >
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              toast.type === 'danger'
                ? 'bg-rose-500/20 text-rose-400'
                : toast.type === 'info'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/20 text-emerald-400'
            }`}
          >
            {toast.type === 'danger' ? (
              <Trash2 className="h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="text-white/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </DashboardShell>
  );
}
