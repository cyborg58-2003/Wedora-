import { useEffect, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDate(iso) {
  if (!iso) return 'Select date';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${d}, ${y}`;
}

export default function AppleDatePicker({
  id,
  value,
  onChange,
  minDate,
  disabled = false,
  error = false,
  placeholder = 'Select date',
  align = 'left',
}) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);

  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  const effectiveMin = minDate ?? todayIso;

  const [viewYear, setViewYear] = useState(() => {
    if (value) return Number(value.split('-')[0]) || now.getFullYear();
    return now.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    if (value) return (Number(value.split('-')[1]) || now.getMonth() + 1) - 1;
    return now.getMonth();
  });

  useEffect(() => {
    if (value) {
      const [y, m] = value.split('-').map(Number);
      if (y && m) {
        setViewYear(y);
        setViewMonth(m - 1);
      }
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();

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
    if (effectiveMin && iso < effectiveMin) return;
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`apple-input flex w-full items-center justify-between gap-2 px-3.5 text-left tabular-nums ${
          error ? 'apple-input-error' : ''
        } ${disabled ? 'cursor-not-allowed bg-[#F5F5F7] text-[#86868B]' : ''}`}
      >
        <span className={`truncate text-sm font-medium ${value ? 'text-[#1D1D1F]' : 'text-[#86868B]'}`}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-[#6E6E73]" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose date"
          className={`animate-scale-in absolute top-full z-50 mt-2 w-[300px] rounded-3xl border border-black/[0.08] bg-white p-4 shadow-[0_24px_64px_rgba(0,0,0,0.18)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {/* Month Navigation */}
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

          {/* Weekday Header */}
          <div className="mt-3 grid grid-cols-7 text-center text-[11px] font-semibold text-[#86868B]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="mt-1 grid grid-cols-7 gap-y-1 text-center">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const iso = toIsoDate(viewYear, viewMonth, day);
              const isSelected = value === iso;
              const isToday = iso === todayIso;
              const isPast = Boolean(effectiveMin && iso < effectiveMin);
              return (
                <button
                  key={day}
                  type="button"
                  disabled={isPast}
                  onClick={() => selectDate(day)}
                  className={`relative mx-auto flex h-8.5 w-8.5 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition ${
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

          {/* Quick Presets */}
          <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-[#F0F0F2] pt-3">
            {[
              { label: 'Today', offset: 0 },
              { label: '+7 days', offset: 7 },
              { label: '+30 days', offset: 30 },
            ].map((q) => {
              const target = new Date(now.getTime() + q.offset * 86400000);
              const iso = toIsoDate(target.getFullYear(), target.getMonth(), target.getDate());
              if (effectiveMin && iso < effectiveMin) return null;
              return (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className="flex-1 rounded-full bg-[#F5F5F7] py-1.5 text-[11px] font-semibold text-[#1D1D1F] transition hover:bg-[#1D1D1F] hover:text-white"
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
