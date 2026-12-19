import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function AppleSelect({
  id,
  value,
  onChange,
  options = [],
  disabled = false,
  error = false,
  placeholder = 'Select option',
}) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);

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

  const selected = options.find((opt) => String(opt.value) === String(value));

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`apple-input flex w-full items-center justify-between gap-2 px-3.5 text-left ${
          error ? 'apple-input-error' : ''
        } ${disabled ? 'cursor-not-allowed bg-[#F5F5F7] text-[#86868B]' : ''}`}
      >
        <span className={`truncate text-sm font-medium ${selected ? 'text-[#1D1D1F]' : 'text-[#86868B]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6E6E73] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#1D1D1F]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="animate-scale-in absolute top-full right-0 left-0 z-50 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-black/[0.08] bg-white p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.16)]"
        >
          {options.map((opt) => {
            const active = String(opt.value) === String(value);
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                  active
                    ? 'bg-[#FFF1F2] font-bold text-[#E11D48]'
                    : 'font-medium text-[#1D1D1F] hover:bg-[#F5F5F7]'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate">{opt.label}</p>
                  {opt.sub && <p className="truncate text-[10px] text-[#6E6E73]">{opt.sub}</p>}
                </div>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
