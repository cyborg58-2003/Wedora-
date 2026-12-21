import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Images,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import api from '../lib/api';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import DashboardShell, { WedoraLogo } from '../components/DashboardShell';
import AppleDatePicker from '../components/AppleDatePicker';
import AppleSelect from '../components/AppleSelect';
import OwnerVenueStudio from '../components/OwnerVenueStudio';
import {
  ADDON_SERVICES,
  AL_AROOS_GALLERY,
  CUSTOM_MENU_DISHES,
  DEFAULT_AL_AROOS_VENUE,
  EVENT_TYPES,
  defaultMenuForEventType,
  findMenuById,
  getEventMenus,
  resolveMediaUrl,
} from '../lib/menus';

function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysIso(iso, daysToAdd) {
  const dt = new Date(`${iso}T00:00:00`);
  dt.setDate(dt.getDate() + daysToAdd);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function makeDayEntry(dateStr, eventType, guests, overrides = {}) {
  return {
    event_date: dateStr,
    time_slot: overrides.time_slot || 'evening',
    guest_count: String(Math.max(20, Number(guests) || 350)),
    event_type: eventType,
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

export default function VenueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, token } = useAuth();
  const navState = location.state || {};
  const todayIso = getTodayIso();

  const initialDate =
    navState.prefillDate && navState.prefillDate >= todayIso ? navState.prefillDate : todayIso;

  const [venue, setVenue] = useState(() => {
    try {
      const cached = sessionStorage.getItem(`wedora_venue_${id || 1}`);
      if (cached) return JSON.parse(cached);
    } catch {
      // ignore
    }
    return DEFAULT_AL_AROOS_VENUE;
  });
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Booking & Multi-Day State
  const [selectedHallId, setSelectedHallId] = useState(DEFAULT_AL_AROOS_VENUE.halls[0].id);
  const [eventTitle, setEventTitle] = useState(navState.prefillTitle || '');
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [days, setDays] = useState(() => [
    makeDayEntry(initialDate, navState.prefillEventType || 'Baraat', navState.prefillGuests || 350, {
      menu_id: navState.prefillMenuId,
      use_custom_menu: navState.prefillMenuId === 'custom',
      custom_dishes: navState.prefillCustomDishes,
      addons: navState.prefillAddons,
    }),
  ]);

  // Validation & Live Calendar Availability
  const [fieldErrors, setFieldErrors] = useState({});
  const [calendarSlots, setCalendarSlots] = useState([]);
  const [checkingSlots, setCheckingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') {
        setActivePhotoIdx((i) => (i + 1) % (venue.images?.length || AL_AROOS_GALLERY.length));
      }
      if (e.key === 'ArrowLeft') {
        const len = venue.images?.length || AL_AROOS_GALLERY.length;
        setActivePhotoIdx((i) => (i - 1 + len) % len);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, venue.images?.length]);

  useEffect(() => {
    const venueId = id || 1;
    api
      .get(`/venues/${venueId}`)
      .then((res) => {
        const v = res.data?.venue;
        if (v) {
          const photos =
            v.photos?.length > 0
              ? v.photos.map((p, idx) => ({
                  url: resolveMediaUrl(
                    p.file_path,
                    AL_AROOS_GALLERY[idx % AL_AROOS_GALLERY.length].url
                  ),
                  caption: p.caption || `${v.name} View #${idx + 1}`,
                }))
              : AL_AROOS_GALLERY;

          const halls = v.halls?.length ? v.halls : DEFAULT_AL_AROOS_VENUE.halls;
          const nextVenue = {
            ...DEFAULT_AL_AROOS_VENUE,
            ...v,
            price: Number(halls[0]?.base_price || 240000),
            capacity: Number(halls[0]?.capacity || 800),
            facilities: v.facilities?.length ? v.facilities : DEFAULT_AL_AROOS_VENUE.facilities,
            images: photos,
            image: photos[0]?.url || DEFAULT_AL_AROOS_VENUE.image,
            halls,
          };
          setVenue(nextVenue);
          try {
            sessionStorage.setItem(`wedora_venue_${venueId}`, JSON.stringify(nextVenue));
          } catch {
            // ignore
          }
          if (halls[0]?.id) {
            setSelectedHallId(halls[0].id);
          }
        }
      })
      .catch(() => {});
  }, [id]);

  const currentDay = days[activeDayIdx] || days[0];

  // Fetch live calendar slots for the active day's date range
  useEffect(() => {
    if (!selectedHallId || !currentDay?.event_date) return;
    const from = currentDay.event_date >= todayIso ? currentDay.event_date : todayIso;
    const to = addDaysIso(from, 14);
    setCheckingSlots(true);

    api
      .get(`/halls/${selectedHallId}/calendar`, { params: { from, to } })
      .then((res) => {
        setCalendarSlots(res.data?.slots || []);
      })
      .catch(() => {
        setCalendarSlots([]);
      })
      .finally(() => setCheckingSlots(false));
  }, [selectedHallId, currentDay?.event_date, todayIso]);

  useEffect(() => {
    if (location.hash === '#book-section' || navState.focusSlots) {
      setTimeout(() => {
        document.getElementById('book-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    }
  }, [location.hash, navState.focusSlots]);

  const activeHall = useMemo(
    () =>
      venue.halls?.find((h) => String(h.id) === String(selectedHallId)) ||
      venue.halls?.[0] ||
      DEFAULT_AL_AROOS_VENUE.halls[0],
    [venue.halls, selectedHallId]
  );

  const maxCapacity = Number(activeHall?.capacity || venue.capacity || 800);
  const venueRent = Number(activeHall?.base_price || venue.price || 240000);

  const getSlotStatusForDate = (dateStr, slot) => {
    if (!dateStr || dateStr < todayIso) return 'Past Date';
    const match = calendarSlots.find((s) => s.date === dateStr && s.slot === slot);
    const raw = match?.state || 'Available';
    return raw === 'Free' ? 'Available' : raw;
  };

  const daySlotStatus = useMemo(
    () => getSlotStatusForDate(currentDay?.event_date, 'day'),
    [calendarSlots, currentDay?.event_date, todayIso]
  );

  const eveningSlotStatus = useMemo(
    () => getSlotStatusForDate(currentDay?.event_date, 'evening'),
    [calendarSlots, currentDay?.event_date, todayIso]
  );

  const selectedSlotStatus =
    currentDay?.time_slot === 'day' ? daySlotStatus : eveningSlotStatus;
  const isSlotAvailable = selectedSlotStatus === 'Available';

  const updateDay = (idx, patch) => {
    setDays((prev) =>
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

  const addEventDay = () => {
    if (days.length >= 7) return;
    const lastDate = days[days.length - 1]?.event_date || todayIso;
    const nextDate = addDaysIso(lastDate >= todayIso ? lastDate : todayIso, 1);
    const nextType = days.length === 1 ? 'Baraat' : days.length === 2 ? 'Walima' : 'Nikah / Other';
    setDays((prev) => [...prev, makeDayEntry(nextDate, nextType, currentDay?.guest_count || 350)]);
    setActiveDayIdx(days.length);
  };

  const removeEventDay = (idx) => {
    if (days.length <= 1) return;
    setDays((prev) => prev.filter((_, i) => i !== idx));
    setActiveDayIdx((curr) => Math.max(0, curr >= idx ? curr - 1 : curr));
  };

  const toggleDish = (dishId) => {
    const curr = currentDay.custom_dishes || [];
    updateDay(activeDayIdx, {
      custom_dishes: curr.includes(dishId) ? curr.filter((d) => d !== dishId) : [...curr, dishId],
    });
  };

  const toggleAddon = (addonId) => {
    const curr = currentDay.addons || [];
    updateDay(activeDayIdx, {
      addons: curr.includes(addonId) ? curr.filter((a) => a !== addonId) : [...curr, addonId],
    });
  };

  const dayBills = useMemo(() => {
    return days.map((d) => {
      const g = Math.max(0, Number(d.guest_count) || 0);
      let menuLabel;
      let perHead;
      if (d.use_custom_menu) {
        const picked = CUSTOM_MENU_DISHES.filter((dish) => (d.custom_dishes || []).includes(dish.id));
        perHead = picked.reduce((s, dish) => s + dish.perHead, 0);
        menuLabel =
          picked.length > 0
            ? `Custom Menu (${picked.slice(0, 3).map((x) => x.label).join(', ')}${picked.length > 3 ? ` +${picked.length - 3}` : ''})`
            : 'Custom Menu (Venue Only)';
      } else {
        const preset = findMenuById(d.event_type, d.menu_id);
        perHead = preset.perHead;
        menuLabel = preset.label;
      }
      const catering = perHead * g;
      const extras = ADDON_SERVICES.filter((e) => (d.addons || []).includes(e.id)).reduce(
        (sum, e) => sum + e.price,
        0
      );
      const subtotal = venueRent + catering + extras;
      const tax = Math.round(subtotal * 0.05);
      const total = subtotal + tax;
      return { guests: g, perHead, menuLabel, catering, extras, tax, total };
    });
  }, [days, venueRent]);

  const combinedVenueRent = venueRent * days.length;
  const combinedCatering = dayBills.reduce((s, b) => s + b.catering, 0);
  const combinedExtras = dayBills.reduce((s, b) => s + b.extras, 0);
  const combinedTax = dayBills.reduce((s, b) => s + b.tax, 0);
  const grandTotal = dayBills.reduce((s, b) => s + b.total, 0);
  const advanceDue = Math.round(grandTotal * 0.25);

  const currentBill = dayBills[activeDayIdx] || dayBills[0];
  const allEventMenus = getEventMenus();
  const currentEventMenus = allEventMenus[currentDay.event_type] || allEventMenus.Baraat;
  const currentGuestsNum = Number(currentDay.guest_count);
  const guestInvalid =
    currentDay.guest_count === '' ||
    Number.isNaN(currentGuestsNum) ||
    currentGuestsNum < 20 ||
    currentGuestsNum > maxCapacity;
  const dateInvalid = !currentDay.event_date || currentDay.event_date < todayIso;

  const validateAll = () => {
    const errs = {};
    if (!eventTitle.trim()) {
      errs.eventTitle = 'Please enter a Family or Event Title.';
    }
    for (let i = 0; i < days.length; i++) {
      const d = days[i];
      if (!d.event_date || d.event_date < todayIso) {
        errs[`day_${i}_date`] = `Day ${i + 1}: Past dates cannot be booked. Select today (${todayIso}) or later.`;
        setActiveDayIdx(i);
        break;
      }
      const g = Number(d.guest_count);
      if (!d.guest_count || Number.isNaN(g) || g < 20) {
        errs[`day_${i}_guests`] = `Day ${i + 1}: Minimum 20 guests required (no negative or zero values).`;
        setActiveDayIdx(i);
        break;
      }
      if (g > maxCapacity) {
        errs[`day_${i}_guests`] = `Day ${i + 1}: Guest count (${g}) exceeds max capacity (${maxCapacity}).`;
        setActiveDayIdx(i);
        break;
      }
    }
    // Check duplicate date + slot within multi-day selection
    const seen = new Set();
    for (let i = 0; i < days.length; i++) {
      const key = `${days[i].event_date}__${days[i].time_slot}`;
      if (seen.has(key)) {
        errs.duplicate = `Day ${i + 1} has the same date and time slot as another day.`;
        setActiveDayIdx(i);
        break;
      }
      seen.add(key);
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleBookNow = async (e) => {
    e.preventDefault();
    setBookingError('');

    if (!validateAll()) {
      setBookingError('Please fix the highlighted validation errors before continuing.');
      return;
    }

    if (!isSlotAvailable) {
      setBookingError(
        `The ${currentDay.time_slot} slot on ${currentDay.event_date} is ${selectedSlotStatus}. Please choose another date or slot.`
      );
      return;
    }

    if (!token || user?.role !== 'Customer') {
      navigate('/bookings', {
        state: {
          prefillDate: days[0].event_date,
          prefillSlot: days[0].time_slot,
          prefillGuests: Number(days[0].guest_count),
          prefillHallId: activeHall.id,
          prefillEventType: days[0].event_type,
          prefillMenuId: days[0].use_custom_menu ? 'custom' : days[0].menu_id,
          prefillCustomDishes: days[0].use_custom_menu ? days[0].custom_dishes : [],
          prefillAddons: days[0].addons,
          prefillTitle: eventTitle.trim(),
          prefillDays: days,
        },
      });
      return;
    }

    setSubmitting(true);
    try {
      const baseTitle = eventTitle.trim();
      const daysPayload = days.map((d, idx) => ({
        event_date: d.event_date,
        time_slot: d.time_slot,
        guest_count: dayBills[idx].guests,
        event_type: d.event_type,
        menu_name: dayBills[idx].menuLabel,
        catering_cost: dayBills[idx].catering,
        extras_cost: dayBills[idx].extras,
        special_requests: `${baseTitle} — ${d.event_type}`,
      }));

      const res = await api.post('/bookings', {
        hall_id: activeHall.id,
        days: daysPayload,
      });
      const created = res.data?.bookings || [res.data?.booking];
      setBookingSuccess({
        bookings: created,
        booking_code: created[0]?.booking_code || 'LOCKED',
        advance_amount: created.reduce((s, b) => s + Number(b?.advance_amount || 0), 0) || advanceDue,
      });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        Object.values(err.response?.data?.errors || {})[0]?.[0] ||
        'Could not complete booking. Please try again.';
      setBookingError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const gallery = venue.images?.length ? venue.images : AL_AROOS_GALLERY;

  const pageBody = (
    <>
    <main className={token && user ? 'mx-auto max-w-7xl' : 'mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12'}>
        {/* VENUE TITLE HEADER */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-[#E11D48]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {venue.badge || 'Admin Verified'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-bold text-[#1D1D1F]">
                <Star className="h-3.5 w-3.5 fill-[#1D1D1F]" />
                {venue.rating} ({venue.reviews} reviews)
              </span>
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-5xl">
              {activeHall?.name || venue.name}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#6E6E73]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#E11D48]" />
                {venue.address || `${venue.city}, Pakistan`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#E11D48]" />
                Up to {maxCapacity} guests
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-[#E11D48]" />
                {venue.contact_phone}
              </span>
            </p>
          </div>

          <a
            href="#book-section"
            className="btn-rose inline-flex items-center gap-2 px-6 text-sm"
          >
            <CalendarCheck className="h-4 w-4" />
            {user?.role === 'Owner' ? 'Manage Venue & Menus' : 'Check Slots & Book'}
          </a>
        </div>

        {/* VISUAL GALLERY (BENTO PHOTO GRID) */}
        <section aria-label="Venue Visuals" className="mt-7">
          <div className="grid gap-3 md:grid-cols-12">
            <div
              onClick={() => {
                setActivePhotoIdx(0);
                setLightboxOpen(true);
              }}
              className="group relative aspect-[16/10] cursor-pointer overflow-hidden rounded-3xl bg-[#F5F5F7] md:col-span-7 md:aspect-auto md:h-[420px]"
            >
              <img
                src={gallery[0]?.url}
                alt={gallery[0]?.caption || venue.name}
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between text-white">
                <p className="text-xs font-semibold drop-shadow">{gallery[0]?.caption}</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
                  <Images className="h-3.5 w-3.5" />
                  {gallery.length} Photos
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:col-span-5 md:h-[420px]">
              {gallery.slice(1, 5).map((photo, idx) => (
                <div
                  key={photo.url + idx}
                  onClick={() => {
                    setActivePhotoIdx(idx + 1);
                    setLightboxOpen(true);
                  }}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl bg-[#F5F5F7]"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-black/15 opacity-0 transition group-hover:opacity-100" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* VENUE DETAILS + INTEGRATED BOOKING & SLOT CHECKER */}
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-12">
          {/* LEFT COLUMN: ABOUT, FACILITIES, POLICIES */}
          <div className="space-y-8 lg:col-span-5">
            <div className="apple-card p-6 sm:p-7">
              <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
                About {venue.name}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#1D1D1F]">
                Grand Celebration Destination
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#6E6E73]">{venue.description}</p>

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#F0F0F2] pt-5 text-xs">
                <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                  <Building2 className="h-4 w-4 text-[#E11D48]" />
                  <p className="mt-2 font-bold text-[#1D1D1F]">{activeHall.name}</p>
                  <p className="text-[#6E6E73]">
                    {activeHall.type} · {maxCapacity} guests
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F5F5F7] p-3.5">
                  <Car className="h-4 w-4 text-[#E11D48]" />
                  <p className="mt-2 font-bold text-[#1D1D1F]">Parking</p>
                  <p className="text-[#6E6E73]">{venue.parking_info || 'Valet Parking Available'}</p>
                </div>
              </div>
            </div>

            <div className="apple-card p-6 sm:p-7">
              <h3 className="font-display text-lg font-bold text-[#1D1D1F]">
                Included Facilities &amp; Amenities
              </h3>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {venue.facilities.map((fac) => (
                  <div
                    key={fac}
                    className="flex items-center gap-2 rounded-xl bg-[#F5F5F7] px-3.5 py-2.5 text-xs font-semibold text-[#1D1D1F]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{fac}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="apple-card p-6 sm:p-7">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1D1D1F]">
                <FileText className="h-4 w-4 text-[#E11D48]" />
                Booking Terms &amp; Contract
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#6E6E73]">
                {venue.terms || '25% advance confirms date. Remaining balance due 7 days prior to event.'}
              </p>
              <div className="mt-4 rounded-2xl bg-[#F5F5F7] p-4 text-xs text-[#6E6E73]">
                <p className="font-bold text-[#1D1D1F]">Atomic Slot Lock Guarantee</p>
                <p className="mt-1">
                  Every confirmed booking locks the selected date &amp; time slot (Day or Evening) in real time to prevent double-booking.
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: OWNER STUDIO OR CUSTOMER BOOKING */}
          <div id="book-section" className="lg:col-span-7">
            {user?.role === 'Owner' ? (
              <OwnerVenueStudio
                venue={venue}
                activeHall={activeHall}
                onVenueUpdated={(updated) => setVenue((prev) => ({ ...prev, ...updated }))}
              />
            ) : (
            <div className="apple-card p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F2] pb-5">
                <div>
                  <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
                    Live Slot Check &amp; Booking
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#1D1D1F]">
                    Reserve {venue.name}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-extrabold text-[#1D1D1F] tabular-nums">
                    Rs. {venueRent.toLocaleString()}
                  </p>
                  <p className="text-xs text-[#6E6E73]">Base hall rent / day</p>
                </div>
              </div>

              {bookingSuccess ? (
                <div className="mt-6 rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <h3 className="mt-3 font-display text-xl font-bold text-[#1D1D1F]">
                    {bookingSuccess.bookings?.length > 1
                      ? `${bookingSuccess.bookings.length} Event Days Locked!`
                      : `Slot Locked! (${bookingSuccess.booking_code})`}
                  </h3>
                  <p className="mt-1 text-xs text-[#6E6E73]">
                    {days.map((d) => `${d.event_type} (${d.event_date})`).join(' · ')}
                  </p>
                  <p className="mt-3 text-sm font-bold text-[#E11D48] tabular-nums">
                    25% Advance Due: Rs. {Number(bookingSuccess.advance_amount).toLocaleString()}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/bookings')}
                      className="btn-rose px-6 text-xs"
                    >
                      View in Bookings &amp; Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookingSuccess(null)}
                      className="btn-secondary px-5 text-xs"
                    >
                      Book Another Date
                    </button>
                  </div>
                </div>
              ) : (
                <form noValidate onSubmit={handleBookNow} className="mt-6 space-y-5">
                  {bookingError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{bookingError}</span>
                    </div>
                  )}

                  {/* Family / Event Title */}
                  <div>
                    <label htmlFor="vd-title" className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">
                      Family / Event Title *
                    </label>
                    <input
                      id="vd-title"
                      type="text"
                      required
                      placeholder="e.g. Khan Family Baraat or Zara's Birthday"
                      value={eventTitle}
                      onChange={(e) => {
                        setEventTitle(e.target.value);
                        if (fieldErrors.eventTitle) {
                          setFieldErrors((prev) => ({ ...prev, eventTitle: undefined }));
                        }
                      }}
                      className={`apple-input w-full px-3.5 ${
                        fieldErrors.eventTitle ? 'apple-input-error' : ''
                      }`}
                    />
                    {fieldErrors.eventTitle && (
                      <p className="mt-1 text-[11px] font-semibold text-[#E11D48]">
                        {fieldErrors.eventTitle}
                      </p>
                    )}
                  </div>

                  {/* Single Day vs Full Event (Multi-Day) Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5F5F7] p-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {days.map((d, idx) => (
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
                              ({d.event_date?.slice(5)})
                            </span>
                          </button>
                          {days.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Remove Day ${idx + 1}`}
                              onClick={() => removeEventDay(idx)}
                              className="ml-0.5 rounded-full p-1 text-[#86868B] hover:text-rose-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {days.length < 7 && (
                      <button
                        type="button"
                        onClick={addEventDay}
                        className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#E11D48] shadow-xs transition hover:bg-[#FFF1F2]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Event Day
                      </button>
                    )}
                  </div>

                  {/* Step 1: Date, Time Slot & Guest Count */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label htmlFor="vd-date" className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">
                        Event Date *
                      </label>
                      <AppleDatePicker
                        id="vd-date"
                        minDate={todayIso}
                        value={currentDay.event_date}
                        error={dateInvalid || Boolean(fieldErrors[`day_${activeDayIdx}_date`])}
                        onChange={(val) => {
                          updateDay(activeDayIdx, { event_date: val });
                          setFieldErrors((prev) => ({
                            ...prev,
                            [`day_${activeDayIdx}_date`]: undefined,
                          }));
                        }}
                      />
                      {dateInvalid && (
                        <p className="mt-1 text-[11px] font-semibold text-[#E11D48]">
                          Past dates cannot be booked.
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="vd-slot" className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">
                        Time Slot *
                      </label>
                      <AppleSelect
                        id="vd-slot"
                        value={currentDay.time_slot}
                        onChange={(val) => updateDay(activeDayIdx, { time_slot: val })}
                        options={[
                          {
                            value: 'day',
                            label: 'Day (Lunch)',
                            sub: `12:00 PM – 4:30 PM · ${daySlotStatus}`,
                          },
                          {
                            value: 'evening',
                            label: 'Evening (Dinner)',
                            sub: `6:30 PM – 11:00 PM · ${eveningSlotStatus}`,
                          },
                        ]}
                      />
                    </div>

                    <div>
                      <label htmlFor="vd-guests" className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">
                        Guests (Max {maxCapacity}) *
                      </label>
                      <input
                        id="vd-guests"
                        type="number"
                        min={20}
                        max={maxCapacity}
                        required
                        value={currentDay.guest_count}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw.startsWith('-')) return;
                          updateDay(activeDayIdx, { guest_count: raw });
                        }}
                        className={`apple-input w-full px-3.5 tabular-nums ${
                          guestInvalid || fieldErrors[`day_${activeDayIdx}_guests`]
                            ? 'apple-input-error'
                            : ''
                        }`}
                      />
                      {guestInvalid && (
                        <p className="mt-1 text-[11px] font-semibold text-[#E11D48]">
                          {currentGuestsNum > maxCapacity
                            ? `Max ${maxCapacity} guests allowed.`
                            : 'Enter 20 or more guests.'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Live Slot Availability Banner */}
                  <div
                    role="status"
                    aria-live="polite"
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-semibold ${
                      isSlotAvailable
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-rose-50 text-rose-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Clock className="h-4 w-4 shrink-0" />
                      {checkingSlots
                        ? 'Checking live slot availability...'
                        : selectedSlotStatus === 'Past Date'
                          ? 'Past date selected — please select today or a future date.'
                          : `${currentDay.event_date} (${currentDay.time_slot.toUpperCase()}) is ${selectedSlotStatus}`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { key: 'day', label: 'Day', status: daySlotStatus },
                        { key: 'evening', label: 'Evening', status: eveningSlotStatus },
                      ].map((s) => {
                        const active = currentDay.time_slot === s.key;
                        const free = s.status === 'Available';
                        return (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() => updateDay(activeDayIdx, { time_slot: s.key })}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                              active
                                ? free
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-rose-600 text-white'
                                : 'bg-white text-[#1D1D1F] hover:bg-[#F5F5F7]'
                            }`}
                          >
                            {s.label}: {s.status}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Event Type Selector */}
                  <div>
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                      1. Select Event Type {days.length > 1 ? `(Day ${activeDayIdx + 1})` : ''}
                    </p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {EVENT_TYPES.map((type) => {
                        const active = currentDay.event_type === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() =>
                              updateDay(activeDayIdx, { event_type: type, use_custom_menu: false })
                            }
                            className={`rounded-xl px-2.5 py-2.5 text-xs font-bold transition ${
                              active
                                ? 'bg-[#1D1D1F] text-white shadow-sm'
                                : 'bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Event-Specific Menus + Choose Menu by Yourself */}
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                        <Utensils className="h-3.5 w-3.5 text-[#E11D48]" />
                        2. {currentDay.event_type} Food Menu
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          updateDay(activeDayIdx, { use_custom_menu: !currentDay.use_custom_menu })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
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
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {currentEventMenus.map((m) => {
                          const active = currentDay.menu_id === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => updateDay(activeDayIdx, { menu_id: m.id })}
                              className={`rounded-2xl border p-3.5 text-left transition ${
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
                              <p className="mt-1 text-[11px] leading-snug text-[#6E6E73]">{m.desc}</p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#E11D48]/30 bg-[#FFF1F2]/40 p-4">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-[#1D1D1F]">
                            Build Your Own {currentDay.event_type} Menu
                          </p>
                          <span className="text-xs font-bold text-[#E11D48] tabular-nums">
                            Rs. {currentBill.perHead.toLocaleString()} / head
                          </span>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {CUSTOM_MENU_DISHES.map((dish) => {
                            const checked = (currentDay.custom_dishes || []).includes(dish.id);
                            return (
                              <button
                                key={dish.id}
                                type="button"
                                onClick={() => toggleDish(dish.id)}
                                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                                  checked
                                    ? 'border-[#1D1D1F] bg-white font-semibold text-[#1D1D1F]'
                                    : 'border-[#E5E5EA] bg-white/70 text-[#6E6E73]'
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                                      checked
                                        ? 'border-[#E11D48] bg-[#E11D48] text-white'
                                        : 'border-[#D2D2D7]'
                                    }`}
                                  >
                                    {checked && <Check className="h-2.5 w-2.5" />}
                                  </span>
                                  {dish.label}
                                </span>
                                <span className="text-[11px] font-bold text-[#E11D48] tabular-nums">
                                  +{dish.perHead}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Add-On Services */}
                  <div>
                    <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                      3. Add-On Services
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {ADDON_SERVICES.map((svc) => {
                        const checked = (currentDay.addons || []).includes(svc.id);
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => toggleAddon(svc.id)}
                            className={`rounded-2xl border p-3 text-left transition ${
                              checked
                                ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                                : 'border-[#E5E5EA] bg-white hover:border-[#A1A1A6]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-[#1D1D1F]">{svc.label}</span>
                              {checked && <Check className="h-3.5 w-3.5 text-[#E11D48]" />}
                            </div>
                            <p className="mt-1 text-[11px] font-semibold text-[#6E6E73] tabular-nums">
                              + Rs. {svc.price.toLocaleString()}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live PKR Billing Breakdown */}
                  <div className="rounded-3xl bg-[#1D1D1F] p-5 text-white tabular-nums">
                    <div className="space-y-1.5 text-xs text-white/80">
                      <div className="flex justify-between">
                        <span>
                          {activeHall.name} Rent ({days.length} {days.length === 1 ? 'day' : 'days'})
                        </span>
                        <span>Rs. {combinedVenueRent.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>
                          Food &amp; Catering ({days.map((d) => d.event_type).join(' + ')})
                        </span>
                        <span>Rs. {combinedCatering.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Add-ons + Tax (5%)</span>
                        <span>Rs. {(combinedExtras + combinedTax).toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between border-t border-white/15 pt-3">
                      <div>
                        <p className="text-xs text-white/75">Grand Total</p>
                        <p className="text-xs font-bold text-[#FB7185]">
                          25% Advance to Lock Slot: Rs. {advanceDue.toLocaleString()}
                        </p>
                      </div>
                      <span className="font-display text-2xl font-extrabold">
                        Rs. {grandTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-rose flex w-full items-center justify-center gap-2 text-sm disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {submitting
                        ? 'Locking Slot...'
                        : token && user?.role === 'Customer'
                          ? days.length > 1
                            ? `Lock ${days.length} Event Days & Book ${venue.name}`
                            : `Lock Slot & Book ${venue.name}`
                          : `Continue to Book ${venue.name}`}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
            )}
          </div>
        </div>
      </main>

      {/* PHOTO LIGHTBOX MODAL (Escape / Arrow keys supported) */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Venue Photo Gallery"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            aria-label="Close gallery"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-5 right-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() => setActivePhotoIdx((i) => (i - 1 + gallery.length) % gallery.length)}
                className="absolute left-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <img
                src={gallery[activePhotoIdx]?.url}
                alt={gallery[activePhotoIdx]?.caption}
                className="max-h-[70vh] w-full rounded-2xl object-contain"
              />
              <button
                type="button"
                aria-label="Next photo"
                onClick={() => setActivePhotoIdx((i) => (i + 1) % gallery.length)}
                className="absolute right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-center text-sm font-medium text-white">
              {gallery[activePhotoIdx]?.caption}{' '}
              <span className="ml-2 text-xs text-white/60 tabular-nums">
                ({activePhotoIdx + 1} / {gallery.length})
              </span>
            </p>
            <div className="mt-4 flex justify-center gap-2 overflow-x-auto pb-1">
              {gallery.map((p, idx) => (
                <button
                  key={p.url + idx}
                  type="button"
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    activePhotoIdx === idx
                      ? 'border-[#E11D48]'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={p.url} alt={p.caption} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (token && user) {
    return (
      <DashboardShell
        navItems={[]}
        roleLabel={user.role === 'Owner' ? 'Venue Studio' : user.role === 'Admin' ? 'Venue Overview' : 'Venue Details'}
        searchPlaceholder="Search or press ⌘K..."
      >
        {pageBody}
      </DashboardShell>
    );
  }

  return (
    <div className="min-h-dvh bg-white text-[#1D1D1F]">
      {/* TOP BAR */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/90 backdrop-blur-2xl">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#EBEBF0]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Venues
            </Link>
            <Link to="/" aria-label="Wedora Home" className="hidden sm:block">
              <WedoraLogo />
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/bookings"
              className="rounded-full px-4 py-2 text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7]"
            >
              Bookings &amp; Calendar
            </Link>
            <Link to="/login" className="btn-rose inline-flex h-9 min-h-0 items-center px-4 text-xs">
              Log in
            </Link>
          </div>
        </div>
      </header>

      {pageBody}
    </div>
  );
}
