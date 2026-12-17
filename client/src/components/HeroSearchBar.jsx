import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Minus,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';

const SUGGESTED_CITIES = [
  { name: 'Wah Cantt', sub: '140+ verified ballrooms & marquees' },
  { name: 'Islamabad', sub: '280+ luxury marquees & farmhouses' },
  { name: 'Rawalpindi', sub: '190+ heritage halls & lawns' },
  { name: 'Lahore', sub: '230+ grand banquets & palaces' },
];

const GUEST_PRESETS = [150, 300, 500, 800, 1000];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatDisplayDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${d}, ${y}`;
}

function toIsoDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function HeroSearchBar({ search, setSearch, onSubmit }) {
  const containerRef = useRef(null);
  const [activePanel, setActivePanel] = useState(null); // 'where' | 'date' | 'guests' | null

  const now = new Date();
  const [viewYear, setViewYear] = useState(() => {
    if (search.date) return Number(search.date.split('-')[0]) || now.getFullYear();
    return now.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    if (search.date) return (Number(search.date.split('-')[1]) || now.getMonth() + 1) - 1;
    return now.getMonth();
  });

  useEffect(() => {
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setActivePanel(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActivePanel(null);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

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

  const selectDate = (day) => {
    const iso = toIsoDate(viewYear, viewMonth, day);
    setSearch((prev) => ({ ...prev, date: iso }));
    setActivePanel('guests');
  };

  const adjustGuests = (delta) => {
    const curr = Number(search.guests) || 300;
    const next = Math.min(3000, Math.max(50, curr + delta));
    setSearch((prev) => ({ ...prev, guests: String(next) }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    setActivePanel(null);
    onSubmit(e);
  };

  const guestCount = Number(search.guests) || 400;

  return (
    <div ref={containerRef} className="relative mt-6 w-full max-w-[920px]">
      {/* FLOATING POPOVERS — Open smoothly upward inside open hero canvas */}
      {activePanel === 'where' && (
        <div className="animate-scale-in absolute right-0 bottom-full left-0 z-30 mb-3 sm:right-auto sm:w-[340px]">
          <div className="overflow-hidden rounded-3xl border border-black/[0.08] bg-white p-3 text-left shadow-[0_24px_64px_rgba(0,0,0,0.28)]">
            <p className="px-3 pt-1 pb-2 text-[11px] font-bold tracking-wider uppercase text-[#86868B]">
              Popular Destinations
            </p>
            <div className="space-y-1">
              {SUGGESTED_CITIES.map((c) => {
                const selected = search.city.toLowerCase() === c.name.toLowerCase();
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setSearch((prev) => ({ ...prev, city: c.name }));
                      setActivePanel('date');
                    }}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                      selected ? 'bg-[#FFF1F2]' : 'hover:bg-[#F5F5F7]'
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F5F7] text-[#E11D48]">
                      <MapPin className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#1D1D1F]">{c.name}</p>
                      <p className="text-xs text-[#6E6E73]">{c.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activePanel === 'date' && (
        <div className="animate-scale-in absolute right-0 bottom-full left-0 z-30 mb-3 sm:left-1/2 sm:w-[336px] sm:-translate-x-1/2">
          <div className="overflow-hidden rounded-3xl border border-black/[0.08] bg-white p-5 text-left shadow-[0_24px_64px_rgba(0,0,0,0.3)]">
            {/* Calendar Month Header */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                onClick={prevMonth}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition hover:bg-[#E5E5EA]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-display text-sm font-bold text-[#1D1D1F]">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={nextMonth}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition hover:bg-[#E5E5EA]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Row */}
            <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-semibold text-[#86868B]">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                const iso = toIsoDate(viewYear, viewMonth, day);
                const isSelected = search.date === iso;
                const isToday = iso === todayIso;
                const isPast = iso < todayIso;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={isPast}
                    onClick={() => selectDate(day)}
                    className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition ${
                      isSelected
                        ? 'bg-[#E11D48] text-white shadow-sm'
                        : isPast
                          ? 'cursor-not-allowed text-[#D2D2D7]'
                          : 'text-[#1D1D1F] hover:bg-[#F5F5F7] hover:ring-1 hover:ring-[#1D1D1F]/20'
                    }`}
                  >
                    {day}
                    {isToday && !isSelected && (
                      <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#E11D48]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quick Presets Footer */}
            <div className="mt-4 flex items-center justify-between border-t border-[#F0F0F2] pt-3">
              <div className="flex gap-1.5">
                {[
                  { label: '+7 days', offset: 7 },
                  { label: '+30 days', offset: 30 },
                ].map((q) => {
                  const target = new Date(now.getTime() + q.offset * 86400000);
                  const iso = toIsoDate(target.getFullYear(), target.getMonth(), target.getDate());
                  return (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => {
                        setViewYear(target.getFullYear());
                        setViewMonth(target.getMonth());
                        setSearch((prev) => ({ ...prev, date: iso }));
                        setActivePanel('guests');
                      }}
                      className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[11px] font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
              {search.date && (
                <button
                  type="button"
                  onClick={() => setSearch((prev) => ({ ...prev, date: '' }))}
                  className="text-[11px] font-semibold text-[#6E6E73] hover:text-[#E11D48]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {activePanel === 'guests' && (
        <div className="animate-scale-in absolute right-0 bottom-full left-0 z-30 mb-3 sm:left-auto sm:w-[320px]">
          <div className="overflow-hidden rounded-3xl border border-black/[0.08] bg-white p-5 text-left shadow-[0_24px_64px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[#1D1D1F]">Guest Capacity</p>
                <p className="text-xs text-[#6E6E73]">Estimated attendees</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease guests by 50"
                  onClick={() => adjustGuests(-50)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D2D2D7] text-[#1D1D1F] transition hover:border-[#1D1D1F] hover:bg-[#F5F5F7]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-12 text-center font-display text-base font-bold text-[#1D1D1F] tabular-nums">
                  {guestCount}
                </span>
                <button
                  type="button"
                  aria-label="Increase guests by 50"
                  onClick={() => adjustGuests(50)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D2D2D7] text-[#1D1D1F] transition hover:border-[#1D1D1F] hover:bg-[#F5F5F7]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F0F0F2] pt-3.5">
              {GUEST_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setSearch((prev) => ({ ...prev, guests: String(n) }));
                    setActivePanel(null);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition ${
                    guestCount === n
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E5E5EA]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MAIN AIRBNB / APPLE FLOATING PILL BAR — Slim & Wide */}
      <form
        onSubmit={handleFormSubmit}
        className={`animate-fade-up delay-150 w-full rounded-2xl border border-white/80 p-1 shadow-[0_18px_48px_rgba(0,0,0,0.32)] backdrop-blur-2xl transition-colors md:rounded-full ${
          activePanel ? 'bg-[#EBEBED]/95' : 'bg-white/95'
        }`}
      >
        <div className="flex flex-col items-stretch gap-1 md:flex-row md:items-center md:gap-0">
          {/* Segment 1: Where */}
          <div
            onClick={() => setActivePanel('where')}
            className={`group relative flex flex-[1.45] cursor-pointer items-center justify-between rounded-xl px-5 py-1.5 text-left transition md:rounded-full ${
              activePanel === 'where'
                ? 'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)]'
                : 'hover:bg-black/[0.045]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <span className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-[#6E6E73]">
                <MapPin className="h-3 w-3 text-[#E11D48]" />
                Where
              </span>
              <input
                type="text"
                placeholder="City or area (e.g. Islamabad)"
                value={search.city}
                onFocus={() => setActivePanel('where')}
                onChange={(e) => setSearch((prev) => ({ ...prev, city: e.target.value }))}
                className="w-full bg-transparent text-[13px] font-medium leading-tight text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none"
              />
            </div>
            {search.city && (
              <button
                type="button"
                aria-label="Clear city"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearch((prev) => ({ ...prev, city: '' }));
                }}
                className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#EBEBF0] text-[#1D1D1F] hover:bg-[#D2D2D7]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Crisp Straight Hairline Divider */}
          <div
            aria-hidden="true"
            className={`hidden h-5 w-px shrink-0 bg-[#E5E5EA] transition-opacity md:block ${
              activePanel === 'where' || activePanel === 'date' ? 'opacity-0' : 'opacity-100'
            }`}
          />

          {/* Segment 2: Custom Interactive Calendar Trigger */}
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'date' ? null : 'date')}
            className={`flex flex-[1.1] flex-col rounded-xl px-5 py-1.5 text-left transition md:rounded-full ${
              activePanel === 'date'
                ? 'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)]'
                : 'hover:bg-black/[0.045]'
            }`}
          >
            <span className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-[#6E6E73]">
              <Calendar className="h-3 w-3 text-[#E11D48]" />
              Event date
            </span>
            <span
              className={`truncate text-[13px] font-medium leading-tight tabular-nums ${
                search.date ? 'text-[#1D1D1F]' : 'text-[#86868B]'
              }`}
            >
              {search.date ? formatDisplayDate(search.date) : 'Add date'}
            </span>
          </button>

          {/* Crisp Straight Hairline Divider */}
          <div
            aria-hidden="true"
            className={`hidden h-5 w-px shrink-0 bg-[#E5E5EA] transition-opacity md:block ${
              activePanel === 'date' || activePanel === 'guests' ? 'opacity-0' : 'opacity-100'
            }`}
          />

          {/* Segment 3: Custom Interactive Guest Stepper + Search CTA */}
          <div
            className={`flex flex-[1.2] items-center justify-between gap-2 rounded-xl py-1 pr-1 pl-5 transition md:rounded-full ${
              activePanel === 'guests'
                ? 'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)]'
                : 'hover:bg-black/[0.045]'
            }`}
          >
            <button
              type="button"
              onClick={() => setActivePanel(activePanel === 'guests' ? null : 'guests')}
              className="flex flex-1 flex-col py-0.5 text-left"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-[#6E6E73]">
                <Users className="h-3 w-3 text-[#E11D48]" />
                Guests
              </span>
              <span className="text-[13px] font-medium leading-tight text-[#1D1D1F] tabular-nums">
                {guestCount} guests
              </span>
            </button>

            <button
              type="submit"
              className="btn-rose flex h-9.5 min-h-0 shrink-0 items-center justify-center gap-1.5 px-6 text-xs"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
