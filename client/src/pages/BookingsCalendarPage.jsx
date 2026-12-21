import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Ban,
  Building2,
  Calendar as CalendarIcon,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Download,
  Edit3,
  Eye,
  FileText,
  LayoutDashboard,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import DashboardShell from '../components/DashboardShell';
import AppleDatePicker from '../components/AppleDatePicker';
import AppleSelect from '../components/AppleSelect';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import {
  ADDON_SERVICES,
  CUSTOM_MENU_DISHES,
  EVENT_TYPES,
  defaultMenuForEventType,
  findMenuById,
  getEventMenus,
} from '../lib/menus';

const BOOKING_NAV = [
  { to: '/', label: 'Explore Venues', icon: Compass },
  { to: '/venues/1', label: 'Al Uroos Details', icon: Building2 },
  { to: '/owner', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/bookings', label: 'Bookings & Calendar', icon: CalendarCheck },
  { to: '/#budget', label: 'Budget Estimator', icon: Wallet },
  { to: '/vendor-verification', label: 'Verification', icon: ShieldCheck },
  { to: '/admin', label: 'Admin Panel', icon: CalendarIcon },
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const BADGE_STYLE = {
  Confirmed: 'bg-emerald-50 text-emerald-700',
  'Pending Payment': 'bg-amber-50 text-amber-700',
  Cancelled: 'bg-rose-50 text-rose-700',
  Expired: 'bg-slate-100 text-slate-600',
};

function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultEventTypeForIndex(idx, total) {
  if (total === 1) return 'Baraat';
  if (total === 2) return idx === 0 ? 'Mehndi' : 'Baraat';
  if (idx === 0) return 'Mehndi';
  if (idx === 1) return 'Baraat';
  if (idx === 2) return 'Walima';
  return 'Nikah / Other';
}

function makeDayItem(dateStr, eventType, guests = 300, overrides = {}) {
  return {
    event_date: dateStr,
    event_type: eventType,
    time_slot: overrides.time_slot || 'evening',
    guest_count: String(guests),
    menu_id:
      overrides.menu_id && overrides.menu_id !== 'custom'
        ? overrides.menu_id
        : defaultMenuForEventType(eventType),
    use_custom_menu: Boolean(overrides.use_custom_menu),
    custom_dishes: overrides.custom_dishes?.length
      ? overrides.custom_dishes
      : ['biryani', 'qorma', 'naan', 'dessert'],
    addons: overrides.addons?.length ? overrides.addons : ['decor'],
  };
}

export default function BookingsCalendarPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navState = location.state || {};
  const todayIso = getTodayIso();
  const initDate =
    navState.prefillDate && navState.prefillDate >= todayIso ? navState.prefillDate : todayIso;

  const [viewYear, setViewYear] = useState(() => Number(initDate.split('-')[0]) || 2026);
  const [viewMonth, setViewMonth] = useState(() => (Number(initDate.split('-')[1]) || 12) - 1);
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [liveHalls, setLiveHalls] = useState([]);
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null);

  // Drag-to-select + Click-to-select multiple dates state
  const [dragStartDay, setDragStartDay] = useState(null);
  const [dragEndDay, setDragEndDay] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [pickedDates, setPickedDates] = useState([]);

  // Modals: New/Edit Booking, Confirmation Receipt, Contract, Reschedule
  const [showBookingModal, setShowBookingModal] = useState(Boolean(navState.prefillDate));
  const [editingBookingId, setEditingBookingId] = useState(null);
  const [confirmationReceipt, setConfirmationReceipt] = useState(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [toast, setToast] = useState(null);
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Multi-day booking form state
  const [hallId, setHallId] = useState(String(navState.prefillHallId || '1'));
  const [eventTitle, setEventTitle] = useState(navState.prefillTitle || '');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [bookingDays, setBookingDays] = useState(() => {
    if (Array.isArray(navState.prefillDays) && navState.prefillDays.length > 0) {
      return navState.prefillDays.map((d) => ({
        ...d,
        event_date: d.event_date >= todayIso ? d.event_date : todayIso,
        guest_count: String(Math.max(20, Number(d.guest_count) || 300)),
      }));
    }
    return [
      makeDayItem(initDate, navState.prefillEventType || 'Baraat', navState.prefillGuests || 300, {
        time_slot: navState.prefillSlot || 'evening',
        menu_id: navState.prefillMenuId,
        use_custom_menu: navState.prefillMenuId === 'custom',
        custom_dishes: navState.prefillCustomDishes,
        addons: navState.prefillAddons,
      }),
    ];
  });

  const [rescheduleForm, setRescheduleForm] = useState({
    new_event_date: todayIso,
    new_time_slot: 'evening',
    reason: '',
  });

  const showToast = (message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowBookingModal(false);
        setShowRescheduleModal(false);
        setShowContractModal(false);
        setConfirmationReceipt(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const mapServerBooking = (b) => {
    const dateStr = (b.event_date || '').slice(0, 10);
    const [yyyy, mm, dd] = dateStr.split('-');
    return {
      id: b.id,
      booking_code: b.booking_code,
      booking_group: b.booking_group || null,
      title: b.special_requests || `${b.customer?.name || 'Event'} Booking`,
      hall: b.hall?.name || 'Hall',
      hall_id: b.hall_id || b.hall?.id || 1,
      date: dateStr,
      monthKey: `${yyyy}-${mm}`,
      day: Number(dd) || 1,
      slot: b.time_slot || 'evening',
      event_type: b.event_type || '',
      menu_name: b.menu_name || '',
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
    const cacheKey = `wedora_bookings_${user.role}_${user.id}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        setBookings(parsed);
        setSelected((prev) => prev || parsed[0] || null);
        setLoadingBookings(false);
      } else {
        setLoadingBookings(true);
      }
    } catch {
      setLoadingBookings(true);
    }

    const endpoint =
      user.role === 'Admin'
        ? '/admin/bookings'
        : user.role === 'Owner'
          ? '/owner/bookings'
          : '/my-bookings';

    api
      .get(endpoint)
      .then((res) => {
        const rows = (res.data?.data || []).map(mapServerBooking);
        setBookings(rows);
        setSelected((prev) =>
          prev ? rows.find((r) => r.id === prev.id) || rows[0] || null : rows[0] || null
        );
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify(rows));
        } catch {
          // ignore storage quota
        }
      })
      .catch(() => {})
      .finally(() => setLoadingBookings(false));
  };

  useEffect(() => {
    const hallsEndpoint = user?.role === 'Owner' ? '/owner/venues' : '/venues';
    const hallsCacheKey = `wedora_halls_${user?.role || 'Public'}_${user?.id || '0'}`;
    try {
      const cachedHalls = sessionStorage.getItem(hallsCacheKey);
      if (cachedHalls) {
        const parsed = JSON.parse(cachedHalls);
        setLiveHalls(parsed);
        if (parsed.length > 0 && !navState.prefillHallId) {
          setHallId(String(parsed[0].id));
        }
      }
    } catch {
      // ignore
    }

    api
      .get(hallsEndpoint)
      .then((res) => {
        const halls = (res.data?.data || []).flatMap((v) =>
          (v.halls || []).map((h) => ({
            id: h.id,
            name: h.name,
            city: v.city,
            capacity: Number(h.capacity || 800),
            base_price: Number(h.base_price || 240000),
          }))
        );
        setLiveHalls(halls);
        if (halls.length > 0 && !navState.prefillHallId) {
          setHallId(String(halls[0].id));
        }
        try {
          sessionStorage.setItem(hallsCacheKey, JSON.stringify(halls));
        } catch {
          // ignore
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

  const activeHall = liveHalls.find((h) => String(h.id) === String(hallId)) || {
    id: 1,
    name: 'Al Uroos Grand Hall',
    city: 'Wah Cantt',
    capacity: 800,
    base_price: 240000,
  };

  // Open modal for 1 or multiple dates (Mehndi, Baraat, Walima)
  const openMultiDayModal = (dateStrings) => {
    setEditingBookingId(null);
    setModalError('');
    setEventTitle('');
    setActiveDayIdx(0);
    const items = dateStrings.map((d, idx) =>
      makeDayItem(d, defaultEventTypeForIndex(idx, dateStrings.length), navState.prefillGuests || 300)
    );
    setBookingDays(items);
    setShowBookingModal(true);
  };

  const openEditBookingModal = (b) => {
    setEditingBookingId(b.id);
    setModalError('');
    setHallId(String(b.hall_id || liveHalls[0]?.id || 1));
    setEventTitle(b.title || '');
    setActiveDayIdx(0);

    const evType = EVENT_TYPES.includes(b.event_type) ? b.event_type : 'Baraat';
    const menuList = EVENT_MENUS[evType] || EVENT_MENUS.Baraat;
    const perHead = b.guests > 0 ? Math.round(b.catering_cost / b.guests) : 0;
    const matchedByName = b.menu_name ? menuList.find((m) => m.label === b.menu_name) : null;
    const matchedMenu =
      matchedByName ||
      (perHead === 0
        ? menuList[0]
        : menuList.reduce((best, curr) =>
            Math.abs(curr.perHead - perHead) < Math.abs(best.perHead - perHead) ? curr : best
          ));

    setBookingDays([
      {
        event_date: b.date,
        event_type: evType,
        time_slot: b.slot || 'evening',
        guest_count: String(b.guests || 300),
        menu_id: matchedMenu.id,
        addons: b.extras_cost >= 85000 ? ['decor'] : [],
      },
    ]);
    setShowBookingModal(true);
  };

  // Drag & Multi-Select Handlers on Calendar Grid
  const togglePickedDate = (dateStr) => {
    if (dateStr < todayIso) {
      showToast('Past dates cannot be booked. Please select today or a future date.', 'danger');
      return;
    }
    const conflict = bookings.find(
      (b) =>
        b.date === dateStr &&
        (b.status === 'Confirmed' || b.status === 'Pending Payment')
    );
    if (conflict) {
      showToast(`Date ${dateStr} is already ${conflict.status}. Please select a free date.`, 'danger');
      return;
    }
    setPickedDates((prev) => {
      if (prev.includes(dateStr)) return prev.filter((d) => d !== dateStr);
      if (prev.length >= 7) {
        showToast('You can select up to 7 dates for a single full-event booking.', 'info');
        return prev;
      }
      return [...prev, dateStr].sort();
    });
  };

  const handleDayPointerDown = (day) => {
    const dateStr = `${currentMonth.key}-${String(day).padStart(2, '0')}`;
    if (multiSelectMode) {
      togglePickedDate(dateStr);
      return;
    }
    setDragStartDay(day);
    setDragEndDay(day);
    setIsDragging(true);
  };

  const handleDayPointerEnter = (day) => {
    if (!multiSelectMode && isDragging) {
      setDragEndDay(day);
    }
  };

  const finalizeDragSelection = () => {
    if (multiSelectMode || !isDragging || dragStartDay === null || dragEndDay === null) return;
    const start = Math.min(dragStartDay, dragEndDay);
    const end = Math.max(dragStartDay, dragEndDay);
    setIsDragging(false);
    setDragStartDay(null);
    setDragEndDay(null);

    // Single day click on an existing booking -> select it
    if (start === end) {
      const existing = bookings.find(
        (b) => b.monthKey === currentMonth.key && b.day === start && b.status !== 'Cancelled'
      ) || bookings.find((b) => b.monthKey === currentMonth.key && b.day === start);
      if (existing) {
        setSelected(existing);
        setConfirmCancelId(null);
        setConfirmDeleteId(null);
        return;
      }
    }

    if (!isCustomer) {
      showToast(
        `Selected ${currentMonth.key}-${String(start).padStart(2, '0')}. Only Customer accounts can create bookings.`,
        'info'
      );
      return;
    }

    if (end - start + 1 > 7) {
      showToast('You can select up to 7 days in a single multi-day event booking.', 'info');
      return;
    }

    const pickedDays = [];
    for (let d = start; d <= end; d++) {
      const dateStr = `${currentMonth.key}-${String(d).padStart(2, '0')}`;
      if (dateStr < todayIso) {
        showToast(
          `Past dates (${dateStr}) cannot be booked. Please select today or future dates.`,
          'danger'
        );
        return;
      }
      const conflict = bookings.find(
        (b) =>
          b.monthKey === currentMonth.key &&
          b.day === d &&
          (b.status === 'Confirmed' || b.status === 'Pending Payment')
      );
      if (conflict) {
        showToast(
          `Date ${dateStr} is already ${conflict.status}. Please drag across free dates.`,
          'danger'
        );
        return;
      }
      pickedDays.push(dateStr);
    }

    openMultiDayModal(pickedDays);
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMouseUp = () => finalizeDragSelection();
    window.addEventListener('mouseup', onMouseUp);
    return () => window.removeEventListener('mouseup', onMouseUp);
  });

  // Update a single day inside the multi-day modal
  const updateDayField = (idx, patch) => {
    setBookingDays((prev) =>
      prev.map((d, i) => {
        if (i !== idx) return d;
        const next = { ...d, ...patch };
        if (patch.event_type && patch.event_type !== d.event_type) {
          next.menu_id = defaultMenuForEventType(patch.event_type);
        }
        return next;
      })
    );
  };

  const toggleDayAddon = (idx, addonId) => {
    setBookingDays((prev) =>
      prev.map((d, i) => {
        if (i !== idx) return d;
        const has = d.addons.includes(addonId);
        return {
          ...d,
          addons: has ? d.addons.filter((x) => x !== addonId) : [...d.addons, addonId],
        };
      })
    );
  };

  const addExtraDayToModal = () => {
    if (bookingDays.length >= 7) return;
    const lastDate = bookingDays[bookingDays.length - 1]?.event_date || currentMonth.key + '-22';
    const dt = new Date(lastDate + 'T00:00:00');
    dt.setDate(dt.getDate() + 1);
    const nextIso = dt.toISOString().slice(0, 10);
    const nextType = defaultEventTypeForIndex(bookingDays.length, bookingDays.length + 1);
    setBookingDays((prev) => [...prev, makeDayItem(nextIso, nextType, 300)]);
    setActiveDayIdx(bookingDays.length);
  };

  const removeDayFromModal = (idx) => {
    if (bookingDays.length <= 1) return;
    setBookingDays((prev) => prev.filter((_, i) => i !== idx));
    setActiveDayIdx((curr) => Math.max(0, curr >= idx ? curr - 1 : curr));
  };

  // Per-day & Combined Billing Calculations
  const dayBills = bookingDays.map((d) => {
    const guests = Math.max(1, Number(d.guest_count) || 0);
    let menu;
    if (d.use_custom_menu) {
      const selectedDishes = CUSTOM_MENU_DISHES.filter((dish) =>
        (d.custom_dishes || []).includes(dish.id)
      );
      const customPerHead = selectedDishes.reduce((s, dish) => s + dish.perHead, 0);
      menu = {
        id: 'custom',
        label:
          selectedDishes.length > 0
            ? `Custom Menu (${selectedDishes.slice(0, 3).map((x) => x.label).join(', ')}${selectedDishes.length > 3 ? ` +${selectedDishes.length - 3}` : ''})`
            : 'Custom Menu (Venue Only)',
        perHead: customPerHead,
      };
    } else {
      menu = findMenuById(d.event_type, d.menu_id);
    }
    const catering = menu.perHead * guests;
    const extras = ADDON_SERVICES.filter((a) => d.addons.includes(a.id)).reduce(
      (s, a) => s + a.price,
      0
    );
    const subtotal = activeHall.base_price + catering + extras;
    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + tax;
    return { guests, menu, catering, extras, tax, total, exceeded: guests > activeHall.capacity };
  });

  const combinedVenueRent = activeHall.base_price * bookingDays.length;
  const combinedCatering = dayBills.reduce((s, b) => s + b.catering, 0);
  const combinedExtras = dayBills.reduce((s, b) => s + b.extras, 0);
  const combinedTax = dayBills.reduce((s, b) => s + b.tax, 0);
  const combinedTotal = dayBills.reduce((s, b) => s + b.total, 0);
  const combinedAdvance = Math.round(combinedTotal * 0.25);

  const currentDay = bookingDays[activeDayIdx] || bookingDays[0];
  const allEventMenus = getEventMenus();
  const currentDayMenus = allEventMenus[currentDay?.event_type] || allEventMenus.Baraat;

  const handleSaveBooking = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!eventTitle.trim()) {
      setModalError('Please enter a Family / Event Title.');
      return;
    }

    for (let i = 0; i < bookingDays.length; i++) {
      const d = bookingDays[i];
      if (!editingBookingId && (!d.event_date || d.event_date < todayIso)) {
        setActiveDayIdx(i);
        setModalError(`Day ${i + 1}: Past dates cannot be booked. Please select today (${todayIso}) or a future date.`);
        return;
      }
      const g = Number(d.guest_count);
      if (!d.guest_count || Number.isNaN(g) || g < 20) {
        setActiveDayIdx(i);
        setModalError(`Day ${i + 1}: Minimum 20 guests required (negative or zero values are not allowed).`);
        return;
      }
    }

    const overCapIdx = dayBills.findIndex((b) => b.exceeded);
    if (overCapIdx !== -1) {
      setActiveDayIdx(overCapIdx);
      setModalError(
        `Day ${overCapIdx + 1} guest count exceeds ${activeHall.name} capacity (${activeHall.capacity}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      if (editingBookingId) {
        const d = bookingDays[0];
        const bill = dayBills[0];
        const res = await api.put(`/bookings/${editingBookingId}`, {
          guest_count: bill.guests,
          event_type: d.event_type,
          menu_name: bill.menu.label,
          catering_cost: bill.catering,
          extras_cost: bill.extras,
          special_requests: eventTitle || `${d.event_type} Celebration`,
        });
        const updated = mapServerBooking(res.data.booking);
        setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setSelected(updated);
        setShowBookingModal(false);
        showToast(
          `Booking ${updated.booking_code} updated! Total: Rs. ${updated.total_amount.toLocaleString()}.`
        );
      } else {
        const baseTitle = eventTitle.trim() || 'Wedding Celebration';
        const daysPayload = bookingDays.map((d, idx) => ({
          event_date: d.event_date,
          time_slot: d.time_slot,
          guest_count: dayBills[idx].guests,
          event_type: d.event_type,
          menu_name: dayBills[idx].menu.label,
          catering_cost: dayBills[idx].catering,
          extras_cost: dayBills[idx].extras,
          special_requests: `${baseTitle} — ${d.event_type}`,
        }));

        const res = await api.post('/bookings', {
          hall_id: Number(hallId),
          days: daysPayload,
        });

        const createdList = (res.data.bookings || [res.data.booking]).map(mapServerBooking);
        setBookings((prev) => [...createdList, ...prev]);
        setSelected(createdList[0]);
        setShowBookingModal(false);
        setConfirmationReceipt({
          type: 'hold',
          bookings: createdList,
          booking: createdList[0],
        });
        showToast(
          createdList.length > 1
            ? `${createdList.length} event days (${createdList.map((c) => c.event_type).join(', ')}) locked for 30 minutes!`
            : `Slot locked for 30 minutes (${createdList[0].booking_code})!`
        );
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
      setConfirmationReceipt({ type: 'confirmed', booking: confirmed, bookings: [confirmed] });
      showToast(`Booking ${booking.booking_code} confirmed & Digital Contract v1 generated!`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not confirm booking.', 'danger');
    }
  };

  const handleConfirmAllInReceipt = async () => {
    if (!confirmationReceipt?.bookings?.length) return;
    try {
      const confirmedList = [];
      for (const b of confirmationReceipt.bookings) {
        const res = await api.post(`/bookings/${b.id}/confirm`);
        confirmedList.push(mapServerBooking(res.data.booking));
      }
      setBookings((prev) =>
        prev.map((row) => confirmedList.find((c) => c.id === row.id) || row)
      );
      setSelected(confirmedList[0]);
      setConfirmationReceipt({
        type: 'confirmed',
        booking: confirmedList[0],
        bookings: confirmedList,
      });
      showToast(
        confirmedList.length > 1
          ? `All ${confirmedList.length} event days confirmed & contracts generated!`
          : `Booking ${confirmedList[0].booking_code} confirmed!`
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not confirm all bookings.', 'danger');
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
    if (!rescheduleForm.new_event_date || rescheduleForm.new_event_date < todayIso) {
      showToast('Past dates cannot be selected for rescheduling.', 'danger');
      return;
    }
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

  const dragMin = dragStartDay !== null && dragEndDay !== null ? Math.min(dragStartDay, dragEndDay) : null;
  const dragMax = dragStartDay !== null && dragEndDay !== null ? Math.max(dragStartDay, dragEndDay) : null;

  const defaultModalDate =
    `${currentMonth.key}-22` >= todayIso ? `${currentMonth.key}-22` : todayIso;

  return (
    <DashboardShell
      navItems={BOOKING_NAV}
      roleLabel={isCustomer ? 'Customer Portal' : 'Booking Engine'}
      searchPlaceholder="Search bookings or press ⌘K..."
      primaryCta={
        isCustomer
          ? { label: 'New Booking', onClick: () => openMultiDayModal([defaultModalDate]) }
          : undefined
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
            Multi-Day Wedding &amp; Event Engine · M6
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Bookings &amp; Live Calendar
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73]">
            {isCustomer
              ? 'Drag across calendar dates to book Mehndi, Baraat & Walima together with separate menus and live billing.'
              : 'Live calendar overview of reservations, reschedule requests, and digital contracts.'}
          </p>
        </div>
        {isCustomer && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/venues/1"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D2D2D7] bg-white px-4 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#1D1D1F]"
            >
              <Building2 className="h-3.5 w-3.5 text-[#E11D48]" />
              Al Uroos Details
            </Link>
            <Link
              to="/#budget"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D2D2D7] bg-white px-4 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#1D1D1F]"
            >
              <Wallet className="h-3.5 w-3.5 text-[#E11D48]" />
              PKR Estimator
            </Link>
            <button
              onClick={() => openMultiDayModal([defaultModalDate])}
              className="btn-rose inline-flex items-center gap-2 px-5"
            >
              <Plus className="h-4 w-4" />
              New Booking
            </button>
          </div>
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
          <div className="apple-card p-6 select-none">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1D1D1F]">
                  {currentMonth.label}
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  {isCustomer
                    ? multiSelectMode
                      ? 'Click multiple future dates for your full event, then click Book Selected'
                      : 'Tip: Drag across dates or toggle Multi-Date Select for full-event bookings'
                    : 'Click any booking date to inspect details'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {isCustomer && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMultiSelectMode((v) => !v);
                        setPickedDates([]);
                      }}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        multiSelectMode
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EBEBF0]'
                      }`}
                    >
                      {multiSelectMode ? 'Cancel Multi-Select' : 'Select Multiple Dates'}
                    </button>
                    {multiSelectMode && pickedDates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          openMultiDayModal(pickedDates);
                          setMultiSelectMode(false);
                          setPickedDates([]);
                        }}
                        className="rounded-full bg-[#E11D48] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#BE123C]"
                      >
                        Book Selected ({pickedDates.length} {pickedDates.length === 1 ? 'Day' : 'Days'})
                      </button>
                    )}
                  </>
                )}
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
                const dateStr = `${currentMonth.key}-${String(day).padStart(2, '0')}`;
                const isPast = dateStr < todayIso;
                const dayBooking = bookings.find(
                  (b) => b.monthKey === currentMonth.key && b.day === day && b.status !== 'Cancelled'
                ) || bookings.find((b) => b.monthKey === currentMonth.key && b.day === day);
                const isSelected =
                  selected?.monthKey === currentMonth.key && selected?.day === day;
                const isPicked = pickedDates.includes(dateStr);
                const inDragRange =
                  isDragging && dragMin !== null && day >= dragMin && day <= dragMax;

                return (
                  <button
                    key={day}
                    type="button"
                    onMouseDown={() => handleDayPointerDown(day)}
                    onMouseEnter={() => handleDayPointerEnter(day)}
                    className={`flex min-h-[68px] flex-col items-start justify-between rounded-2xl border p-2 text-left transition ${
                      inDragRange || isPicked
                        ? 'border-[#E11D48] bg-[#FFF1F2] ring-2 ring-[#E11D48]/30'
                        : isSelected
                          ? 'border-[#1D1D1F] bg-[#F5F5F7] ring-1 ring-[#1D1D1F]'
                          : isPast && !dayBooking
                            ? 'border-black/[0.04] bg-[#F5F5F7]/70 opacity-50'
                            : 'border-black/[0.06] bg-white hover:border-[#1D1D1F]/35 hover:bg-[#FAFAFC]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                        inDragRange || isSelected || isPicked
                          ? 'bg-[#E11D48] text-white'
                          : 'text-[#1D1D1F]'
                      }`}
                    >
                      {day}
                    </span>
                    {inDragRange ? (
                      <span className="w-full truncate rounded-full bg-[#E11D48]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#E11D48]">
                        Day {day - dragMin + 1}
                      </span>
                    ) : isPicked ? (
                      <span className="w-full truncate rounded-full bg-[#E11D48]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#E11D48]">
                        Selected
                      </span>
                    ) : dayBooking ? (
                      <span
                        className={`w-full truncate rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                          BADGE_STYLE[dayBooking.status] || 'bg-[#F5F5F7] text-[#6E6E73]'
                        }`}
                      >
                        {dayBooking.event_type || (dayBooking.status === 'Pending Payment' ? 'Held' : dayBooking.status)}
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-[#AEAEB2]">
                        {isPast ? 'Past' : 'Free'}
                      </span>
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
                  No bookings in this filter yet. {isCustomer ? 'Drag or click any free date above to book.' : ''}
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
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#1D1D1F]">
                          <span>{b.title}</span>
                          {b.event_type && (
                            <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-bold text-[#E11D48]">
                              {b.event_type}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#6E6E73] tabular-nums">
                          {b.hall} · {b.date} ({b.slot})
                          {b.menu_name ? ` · ${b.menu_name}` : ''} · Rs. {b.total_amount.toLocaleString()}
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
                        )}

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
                    BADGE_STYLE[selected.status] || 'bg-[#F5F5F7] text-[#6E6E73]'
                  }`}
                >
                  {selected.status}
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#1D1D1F]">{selected.hall}</h3>
                  {selected.event_type && (
                    <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                      {selected.event_type}
                    </span>
                  )}
                </div>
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
                  {selected.menu_name && (
                    <p className="flex items-center gap-2 font-medium">
                      <Utensils className="h-3.5 w-3.5 text-[#E11D48]" />
                      {selected.menu_name}
                    </p>
                  )}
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

                  {isCustomer && selected.status === 'Confirmed' && !selected.contractAccepted && (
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

      {/* BOOKING CONFIRMATION RECEIPT MODAL (SUPPORTS MULTI-DAY) */}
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
                : `${confirmationReceipt.bookings.length} Day(s) Held for 30 Minutes`}
            </span>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#1D1D1F]">
              {confirmationReceipt.booking.hall}
            </h3>

            <div className="mt-4 max-h-40 space-y-1.5 overflow-y-auto text-left text-xs tabular-nums">
              {confirmationReceipt.bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-[#F5F5F7] px-3 py-2"
                >
                  <div>
                    <p className="font-bold text-[#1D1D1F]">
                      {b.event_type || 'Event'} · {b.date}
                    </p>
                    <p className="text-[11px] text-[#6E6E73]">{b.menu_name || 'Venue Only'}</p>
                  </div>
                  <span className="font-bold text-[#1D1D1F]">
                    Rs. {b.total_amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl bg-[#1D1D1F] p-4 text-left text-xs text-white tabular-nums">
              <div className="flex justify-between font-bold">
                <span>Combined Total</span>
                <span>
                  Rs.{' '}
                  {confirmationReceipt.bookings
                    .reduce((s, b) => s + b.total_amount, 0)
                    .toLocaleString()}
                </span>
              </div>
              <div className="mt-1 flex justify-between font-bold text-[#FB7185]">
                <span>25% Advance Due</span>
                <span>
                  Rs.{' '}
                  {confirmationReceipt.bookings
                    .reduce((s, b) => s + b.advance_amount, 0)
                    .toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {confirmationReceipt.type === 'hold' && (
                <button
                  type="button"
                  onClick={handleConfirmAllInReceipt}
                  className="btn-rose w-full text-xs"
                >
                  Confirm All &amp; Generate Contracts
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

      {/* MULTI-DAY WEDDING PLANNER MODAL (MEHNDI / BARAAT / WALIMA MENUS & BILLING) */}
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
                  {editingBookingId
                    ? 'Edit Event & Menu'
                    : bookingDays.length > 1
                      ? `Multi-Day Event Booking (${bookingDays.length} Days)`
                      : 'Book Venue & Select Menu'}
                </h3>
                <p className="text-xs text-[#6E6E73]">
                  Customize Mehndi, Baraat &amp; Walima menus per day with live PKR billing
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
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveBooking} className="mt-4 space-y-4">
              {/* Shared Hall & Event Title */}
              <div className="grid gap-3 sm:grid-cols-2">
                {liveHalls.length > 0 && (
                  <div>
                    <label htmlFor="nb-hall" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                      Select Hall *
                    </label>
                    <AppleSelect
                      id="nb-hall"
                      disabled={Boolean(editingBookingId)}
                      value={hallId}
                      onChange={(val) => setHallId(String(val))}
                      options={liveHalls.map((h) => ({
                        value: String(h.id),
                        label: `${h.name} (${h.city})`,
                        sub: `Rs. ${h.base_price.toLocaleString()} · Max ${h.capacity} guests`,
                      }))}
                    />
                  </div>
                )}

                <div className={liveHalls.length > 0 ? '' : 'sm:col-span-2'}>
                  <label htmlFor="nb-title" className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                    Family / Event Title *
                  </label>
                  <input
                    id="nb-title"
                    required
                    placeholder="e.g. Khan & Tariq Wedding"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    className="apple-input w-full px-3.5"
                  />
                </div>
              </div>

              {/* Multi-Day Switcher Tabs */}
              {!editingBookingId && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-[#F5F5F7] p-1.5">
                  {bookingDays.map((d, idx) => (
                    <div key={`${d.event_date}-${idx}`} className="flex items-center">
                      <button
                        type="button"
                        onClick={() => setActiveDayIdx(idx)}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          activeDayIdx === idx
                            ? 'bg-white text-[#1D1D1F] shadow-xs'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        <span className="text-[#E11D48]">Day {idx + 1}</span>
                        <span>· {d.event_type}</span>
                        <span className="text-[10px] font-medium text-[#86868B] tabular-nums">
                          ({d.event_date.slice(5)})
                        </span>
                      </button>
                      {bookingDays.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove day ${idx + 1}`}
                          onClick={() => removeDayFromModal(idx)}
                          className="ml-0.5 rounded-full p-1 text-[#86868B] hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}

                  {bookingDays.length < 7 && (
                    <button
                      type="button"
                      onClick={addExtraDayToModal}
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#E11D48] hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Day
                    </button>
                  )}
                </div>
              )}

              {/* Active Day Configuration */}
              {currentDay && (
                <div className="space-y-4 rounded-2xl border border-[#E5E5EA] p-4">
                  {/* Event Type Pills (Mehndi / Baraat / Walima / Birthday Party / Nikah) */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold text-[#1D1D1F]">
                      Event Type for Day {activeDayIdx + 1}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {EVENT_TYPES.map((type) => {
                        const active = currentDay.event_type === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() =>
                              updateDayField(activeDayIdx, { event_type: type, use_custom_menu: false })
                            }
                            className={`rounded-xl py-2 text-xs font-bold transition ${
                              active
                                ? 'bg-[#1D1D1F] text-white shadow-xs'
                                : 'bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                        Date *
                      </label>
                      <AppleDatePicker
                        disabled={Boolean(editingBookingId)}
                        minDate={editingBookingId ? undefined : todayIso}
                        value={currentDay.event_date}
                        error={!editingBookingId && currentDay.event_date < todayIso}
                        onChange={(val) => updateDayField(activeDayIdx, { event_date: val })}
                      />
                      {!editingBookingId && currentDay.event_date < todayIso && (
                        <p className="mt-1 text-[10px] font-semibold text-[#E11D48]">
                          Past dates cannot be booked.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                        Time Slot *
                      </label>
                      <AppleSelect
                        disabled={Boolean(editingBookingId)}
                        value={currentDay.time_slot}
                        onChange={(val) => updateDayField(activeDayIdx, { time_slot: val })}
                        options={[
                          { value: 'day', label: 'Day (Lunch)', sub: '12:00 PM – 4:30 PM' },
                          { value: 'evening', label: 'Evening (Dinner)', sub: '6:30 PM – 11:00 PM' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#1D1D1F]">
                        Guests (Max {activeHall.capacity}) *
                      </label>
                      <input
                        required
                        type="number"
                        min={20}
                        max={activeHall.capacity}
                        value={currentDay.guest_count}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          if (e.target.value.startsWith('-')) return;
                          updateDayField(activeDayIdx, { guest_count: e.target.value });
                        }}
                        className={`apple-input w-full px-3 tabular-nums ${
                          !currentDay.guest_count ||
                          Number(currentDay.guest_count) < 20 ||
                          Number(currentDay.guest_count) > activeHall.capacity
                            ? 'apple-input-error'
                            : ''
                        }`}
                      />
                      {(!currentDay.guest_count ||
                        Number(currentDay.guest_count) < 20 ||
                        Number(currentDay.guest_count) > activeHall.capacity) && (
                        <p className="mt-1 text-[10px] font-semibold text-[#E11D48]">
                          {Number(currentDay.guest_count) > activeHall.capacity
                            ? `Max ${activeHall.capacity} guests.`
                            : 'Min 20 guests required.'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Event-Specific Menu Selector (or Choose Menu by Yourself) */}
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-[#1D1D1F]">
                        <Utensils className="h-3.5 w-3.5 text-[#E11D48]" />
                        {currentDay.event_type} Food Menu Options
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          updateDayField(activeDayIdx, {
                            use_custom_menu: !currentDay.use_custom_menu,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          currentDay.use_custom_menu
                            ? 'bg-[#E11D48] text-white'
                            : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EBEBF0]'
                        }`}
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        {currentDay.use_custom_menu ? 'Using Custom Menu' : 'Choose Menu by Yourself'}
                      </button>
                    </div>

                    {!currentDay.use_custom_menu ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {currentDayMenus.map((m) => {
                          const active = currentDay.menu_id === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => updateDayField(activeDayIdx, { menu_id: m.id })}
                              className={`rounded-2xl border p-3 text-left transition ${
                                active
                                  ? 'border-[#E11D48] bg-[#FFF1F2] ring-1 ring-[#E11D48]'
                                  : 'border-[#E5E5EA] bg-white hover:border-[#1D1D1F]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[#1D1D1F]">{m.label}</span>
                                <span className="shrink-0 text-xs font-bold text-[#E11D48] tabular-nums">
                                  {m.perHead > 0 ? `Rs. ${m.perHead.toLocaleString()}/hd` : 'Rs. 0'}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-[#6E6E73]">
                                {m.desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#E11D48]/30 bg-[#FFF1F2]/40 p-3.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-[#1D1D1F]">Build Your Own {currentDay.event_type} Menu</span>
                          <span className="text-[#E11D48] tabular-nums">
                            Rs.{' '}
                            {CUSTOM_MENU_DISHES.filter((dish) =>
                              (currentDay.custom_dishes || []).includes(dish.id)
                            )
                              .reduce((s, dish) => s + dish.perHead, 0)
                              .toLocaleString()}
                            /hd
                          </span>
                        </div>
                        <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                          {CUSTOM_MENU_DISHES.map((dish) => {
                            const currDishes = currentDay.custom_dishes || [];
                            const checked = currDishes.includes(dish.id);
                            return (
                              <button
                                key={dish.id}
                                type="button"
                                onClick={() =>
                                  updateDayField(activeDayIdx, {
                                    custom_dishes: checked
                                      ? currDishes.filter((x) => x !== dish.id)
                                      : [...currDishes, dish.id],
                                  })
                                }
                                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-[11px] transition ${
                                  checked
                                    ? 'border-[#1D1D1F] bg-white font-semibold text-[#1D1D1F]'
                                    : 'border-[#E5E5EA] bg-white/70 text-[#6E6E73]'
                                }`}
                              >
                                <span>{dish.label}</span>
                                <span className="font-bold text-[#E11D48] tabular-nums">+{dish.perHead}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Add-On Services */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold text-[#1D1D1F]">
                      Add-Ons for {currentDay.event_type}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {ADDON_SERVICES.map((a) => {
                        const checked = currentDay.addons.includes(a.id);
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => toggleDayAddon(activeDayIdx, a.id)}
                            className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                              checked
                                ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                                : 'border-[#E5E5EA] bg-white hover:border-[#A1A1A6]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-[#1D1D1F]">{a.label}</span>
                              {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />}
                            </div>
                            <span className="mt-1 text-[10px] font-semibold text-[#6E6E73] tabular-nums">
                              + Rs. {a.price.toLocaleString()}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Live Combined PKR Billing Summary */}
              <div className="rounded-2xl bg-[#1D1D1F] p-4 text-white tabular-nums">
                <div className="flex items-center justify-between text-xs text-white/75">
                  <span>
                    Venue Rent ({bookingDays.length} {bookingDays.length === 1 ? 'day' : 'days'})
                  </span>
                  <span>Rs. {combinedVenueRent.toLocaleString()}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-white/75">
                  <span>Total Food / Catering ({bookingDays.map((d) => d.event_type).join(' + ')})</span>
                  <span>Rs. {combinedCatering.toLocaleString()}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-white/75">
                  <span>Add-ons + 5% Tax</span>
                  <span>Rs. {(combinedExtras + combinedTax).toLocaleString()}</span>
                </div>
                <div className="mt-2.5 flex items-baseline justify-between border-t border-white/15 pt-2.5">
                  <div>
                    <p className="text-xs font-semibold text-white/80">Grand Total</p>
                    <p className="text-[11px] text-[#FB7185]">
                      25% Advance Due: Rs. {combinedAdvance.toLocaleString()}
                    </p>
                  </div>
                  <span className="font-display text-2xl font-extrabold">
                    Rs. {combinedTotal.toLocaleString()}
                  </span>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-rose w-full disabled:opacity-60">
                {submitting
                  ? 'Saving...'
                  : editingBookingId
                    ? 'Save Event Changes'
                    : bookingDays.length > 1
                      ? `Lock ${bookingDays.length} Event Days & View Bill`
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
                <AppleDatePicker
                  minDate={todayIso}
                  value={rescheduleForm.new_event_date}
                  onChange={(val) =>
                    setRescheduleForm({ ...rescheduleForm, new_event_date: val })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Time Slot *</label>
                <AppleSelect
                  value={rescheduleForm.new_time_slot}
                  onChange={(val) =>
                    setRescheduleForm({ ...rescheduleForm, new_time_slot: val })
                  }
                  options={[
                    { value: 'day', label: 'Day (Lunch)' },
                    { value: 'evening', label: 'Evening (Dinner)' },
                  ]}
                />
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
                  <p className="text-xs text-[#6E6E73]">
                    {selected.hall} · {selected.guests} Guests
                    {selected.menu_name ? ` · ${selected.menu_name}` : ''}
                  </p>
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
      {/* Cancel Booking Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmCancelId)}
        variant="warning"
        title="Cancel this booking?"
        description={(() => {
          const target = bookings.find((x) => x.id === confirmCancelId);
          return target
            ? `Are you sure you want to cancel booking ${target.booking_code} (${target.date} · ${target.slot})? The calendar slot will be released immediately.`
            : 'Are you sure you want to cancel this booking?';
        })()}
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        onClose={() => setConfirmCancelId(null)}
        onConfirm={() => {
          const target = bookings.find((x) => x.id === confirmCancelId);
          if (target) handleCancelConfirmed(target);
        }}
      />

      {/* Delete Booking Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        variant="danger"
        title="Delete booking permanently?"
        description={(() => {
          const target = bookings.find((x) => x.id === confirmDeleteId);
          return target
            ? `This will permanently remove booking ${target.booking_code} (${target.date}) from your records. This action cannot be undone.`
            : 'This will permanently delete this booking.';
        })()}
        confirmLabel="Yes, Delete Booking"
        cancelLabel="Go Back"
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          const target = bookings.find((x) => x.id === confirmDeleteId);
          if (target) handleDeleteBooking(target);
        }}
      />
    </DashboardShell>
  );
}
