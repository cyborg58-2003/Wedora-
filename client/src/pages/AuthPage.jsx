import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { WedoraLogo } from "../components/DashboardShell";

export default function AuthPage({ defaultMode = "login" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const [mode, setMode] = useState(defaultMode);
  const [role, setRole] = useState("Customer");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(location.state?.reason || "");

  useEffect(() => {
    setMode(defaultMode);
    setError("");
    setInfo(location.state?.reason || "");
  }, [defaultMode, location.state]);

  const [form, setForm] = useState({
    name: "",
    identifier: "",
    email: "",
    phone: "",
    password: "",
    agree: true,
  });

  const hasMinLen = form.password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(form.password);
  const hasDigit = /[0-9]/.test(form.password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSubmitting(true);

    try {
      if (mode === "login") {
        const res = await api.post("/auth/login", {
          identifier: form.identifier,
          password: form.password,
        });
        setSession(res.data.token, res.data.user);
        const userRole = res.data.user?.role;
        const from = location.state?.from;
        if (from === "/admin" && userRole === "Admin")
          navigate("/admin", { replace: true });
        else if (
          (from === "/owner" || from === "/vendor-verification") &&
          userRole === "Owner"
        )
          navigate(from, { replace: true });
        else if (from === "/bookings") navigate("/bookings", { replace: true });
        else if (userRole === "Admin") navigate("/admin", { replace: true });
        else if (userRole === "Owner") navigate("/owner", { replace: true });
        else navigate("/bookings", { replace: true });
      } else {
        const res = await api.post("/auth/register", {
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password,
          role,
        });
        navigate("/verify-otp", {
          state: {
            identifier: form.email,
            phone: form.phone,
            emailSent: Boolean(res.data.email_sent),
            role,
          },
        });
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        Object.values(err.response?.data?.errors || {})[0]?.[0] ||
        "Could not reach Laravel API on port 8000.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "h-10 w-full rounded-xl border border-[#D2D2D7] bg-white text-sm text-[#1D1D1F] placeholder:text-[#86868B] transition hover:border-[#A1A1A6] focus:border-[#1D1D1F] focus:ring-2 focus:ring-[#1D1D1F]/10 focus:outline-none";

  return (
    <div className="grid min-h-dvh bg-white text-[#1D1D1F] md:h-dvh md:max-h-dvh md:grid-cols-12 md:overflow-hidden">
      {/* LEFT HALF — Ultra-Clean Apple/Airbnb Viewport-Fit Form */}
      <div className="flex flex-col justify-between px-5 py-3.5 sm:px-8 md:col-span-6 md:h-full md:overflow-y-auto lg:px-12 lg:py-5">
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between">
          <Link
            to="/"
            aria-label="Wedora Home"
            className="origin-left scale-95"
          >
            <WedoraLogo />
          </Link>
          <Link
            to="/"
            className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3.5 text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#EBEBF0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        {/* Centered Form Body — Fits cleanly in 100dvh in both Sign In & Create Account */}
        <div className="mx-auto my-auto w-full max-w-[440px] py-2">
          {/* iOS-Style Pill Segmented Control */}
          <div className="grid grid-cols-2 rounded-full bg-[#F5F5F7] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setInfo("");
              }}
              className={`h-9 rounded-full text-xs font-semibold transition-all ${
                mode === "login"
                  ? "bg-white text-[#1D1D1F] shadow-sm"
                  : "text-[#6E6E73] hover:text-[#1D1D1F]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
                setInfo("");
              }}
              className={`h-9 rounded-full text-xs font-semibold transition-all ${
                mode === "register"
                  ? "bg-white text-[#1D1D1F] shadow-sm"
                  : "text-[#6E6E73] hover:text-[#1D1D1F]"
              }`}
            >
              Create account
            </button>
          </div>

          {/* Crisp Apple Heading */}
          <div className="mt-4">
            <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F]">
              {mode === "login" ? "Welcome back" : "Create your account"}
            </h1>
            <p className="mt-1 text-xs text-[#6E6E73]">
              {mode === "login"
                ? "Sign in to access live bookings, calendars & digital contracts."
                : "Choose your role to book verified halls or host your venue."}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700"
            >
              {error}
            </div>
          )}
          {info && (
            <div
              role="status"
              aria-live="polite"
              className="mt-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700"
            >
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
            {mode === "login" ? (
              <>
                <div>
                  <label
                    htmlFor="auth-id"
                    className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                  >
                    Email or mobile
                  </label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                    />
                    <input
                      id="auth-id"
                      required
                      autoComplete="username"
                      type="text"
                      placeholder="you@wedora.pk or +92 300 ..."
                      value={form.identifier}
                      onChange={(e) =>
                        setForm({ ...form, identifier: e.target.value })
                      }
                      className={`${inputCls} pr-3.5 pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-pass"
                      className="text-xs font-semibold text-[#1D1D1F]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setInfo(
                          "Reset OTP is available via POST /api/v1/auth/forgot-password.",
                        )
                      }
                      className="text-xs font-semibold text-[#E11D48] hover:underline"
                    >
                      Forgot?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]"
                    />
                    <input
                      id="auth-pass"
                      required
                      autoComplete="current-password"
                      type={showPass ? "text" : "password"}
                      placeholder="Enter your password"
                      value={form.password}
                      onChange={(e) =>
                        setForm({ ...form, password: e.target.value })
                      }
                      className={`${inputCls} pr-10 pl-10`}
                    />
                    <button
                      type="button"
                      aria-label={showPass ? "Hide password" : "Show password"}
                      onClick={() => setShowPass(!showPass)}
                      className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
                    >
                      {showPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Crisp Apple-Style Role Selector */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      value: "Customer",
                      title: "Customer",
                      sub: "Book venues",
                      icon: User,
                    },
                    {
                      value: "Owner",
                      title: "Hall Owner",
                      sub: "Host halls",
                      icon: Building2,
                    },
                  ].map(({ value, title, sub, icon: Icon }) => {
                    const active = role === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRole(value)}
                        className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition ${
                          active
                            ? "border-[#1D1D1F] bg-[#F5F5F7] ring-1 ring-[#1D1D1F]"
                            : "border-[#E5E5EA] bg-white hover:border-[#A1A1A6]"
                        }`}
                      >
                        <span
                          className={`flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-xl ${
                            active
                              ? "bg-[#1D1D1F] text-white"
                              : "bg-[#F5F5F7] text-[#6E6E73]"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-xs font-bold text-[#1D1D1F]">
                            {title}
                          </p>
                          <p className="truncate text-[10px] text-[#6E6E73]">
                            {sub}
                          </p>
                        </div>
                        {active && (
                          <span className="ml-auto flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E11D48] text-white">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* 2x2 Compact Field Grid */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                    >
                      Full name
                    </label>
                    <div className="relative">
                      <User
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#86868B]"
                      />
                      <input
                        id="auth-name"
                        required
                        autoComplete="name"
                        type="text"
                        placeholder="Ayesha Khan"
                        value={form.name}
                        onChange={(e) =>
                          setForm({ ...form, name: e.target.value })
                        }
                        className={`${inputCls} pr-2.5 pl-8.5`}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-phone"
                      className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                    >
                      Mobile
                    </label>
                    <div className="relative">
                      <Phone
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#86868B]"
                      />
                      <input
                        id="auth-phone"
                        required
                        autoComplete="tel"
                        type="tel"
                        placeholder="+92 300 1234567"
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value })
                        }
                        className={`${inputCls} pr-2.5 pl-8.5 tabular-nums`}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                    >
                      Email
                    </label>
                    <div className="relative">
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#86868B]"
                      />
                      <input
                        id="auth-email"
                        required
                        autoComplete="email"
                        type="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={(e) =>
                          setForm({ ...form, email: e.target.value })
                        }
                        className={`${inputCls} pr-2.5 pl-8.5`}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-pass"
                      className="mb-1 block text-xs font-semibold text-[#1D1D1F]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#86868B]"
                      />
                      <input
                        id="auth-pass"
                        required
                        autoComplete="new-password"
                        type={showPass ? "text" : "password"}
                        placeholder="Min 8 chars"
                        value={form.password}
                        onChange={(e) =>
                          setForm({ ...form, password: e.target.value })
                        }
                        className={`${inputCls} pr-8 pl-8.5`}
                      />
                      <button
                        type="button"
                        aria-label={
                          showPass ? "Hide password" : "Show password"
                        }
                        onClick={() => setShowPass(!showPass)}
                        className="absolute top-1/2 right-1 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#6E6E73] hover:bg-[#F5F5F7]"
                      >
                        {showPass ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Combined Terms + Live Password Criteria Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <label className="flex items-center gap-1.5 text-[11px] text-[#6E6E73]">
                    <input
                      required
                      type="checkbox"
                      checked={form.agree}
                      onChange={(e) =>
                        setForm({ ...form, agree: e.target.checked })
                      }
                      className="accent-[#E11D48]"
                    />
                    <span>
                      Agree to{" "}
                      <span className="font-semibold text-[#1D1D1F]">
                        Terms &amp; Privacy
                      </span>
                    </span>
                  </label>
                  <div className="flex items-center gap-1 text-[10px]">
                    {[
                      { ok: hasMinLen, label: "8+" },
                      { ok: hasLetter, label: "Aa" },
                      { ok: hasDigit, label: "123" },
                    ].map((c) => (
                      <span
                        key={c.label}
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${
                          c.ok
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-[#F5F5F7] text-[#86868B]"
                        }`}
                      >
                        <Check className="h-2.5 w-2.5" />
                        {c.label}
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-rose flex w-full items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>
                {submitting
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign in"
                    : "Create account & send OTP"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Fast Login (3 Quick-Fill Buttons) */}
          {mode === 'login' && (
            <div className="mt-3.5 flex items-center justify-between gap-2 rounded-2xl bg-[#F5F5F7] px-3 py-2">
              <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-[#6E6E73]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Fast login
              </span>
              <div className="grid flex-1 grid-cols-3 gap-1.5">
                {[
                  { label: 'Admin', id: 'admin@wedora.pk', pass: 'Admin1234' },
                  { label: 'Owner', id: 'owner@wedora.pk', pass: 'Owner1234' },
                  { label: 'Customer', id: 'customer@wedora.pk', pass: 'Customer1234' },
                ].map((acc) => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, identifier: acc.id, password: acc.pass }))
                    }
                    className="h-7.5 rounded-full bg-white text-[11px] font-semibold text-[#1D1D1F] shadow-xs transition hover:bg-[#1D1D1F] hover:text-white"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subtle Links */}
          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#F0F0F2] pt-3 text-xs">
            <Link
              to="/vendor-verification"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1D1D1F] hover:text-[#E11D48]"
            >
              <ShieldCheck className="h-4 w-4 text-[#E11D48]" />
              Vendor Verification
            </Link>
            <Link
              to="/verify-otp"
              className="font-medium text-[#6E6E73] hover:text-[#1D1D1F]"
            >
              6-digit OTP →
            </Link>
          </div>
        </div>

        {/* Footer */}
        <p className="shrink-0 text-center text-[11px] text-[#86868B] md:text-left">
          5-attempt lockout · bcrypt · encrypted CNIC (SRDS M1)
        </p>
      </div>

      {/* RIGHT HALF — Apple-Framed Rounded Cinematic Video Card */}
      <div className="hidden h-full p-3 md:col-span-6 md:block lg:p-4">
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[2rem] bg-[#111113] p-7 text-white lg:p-9">
          <video
            autoPlay
            loop
            muted
            playsInline
            poster="/images/wedora-hero.jpg"
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
          >
            <source src="/Hero-Section-BG.mp4" type="video/mp4" />
          </video>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/35"
          />

          {/* Top Floating Pill */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/30 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xl">
              <span className="h-2 w-2 rounded-full bg-[#FB7185]" />
              Only Verified Pakistani Venues
            </span>
            <span className="rounded-full border border-white/20 bg-black/30 px-3 py-1.5 text-[11px] font-medium text-white/90 backdrop-blur-xl">
              Wah Cantt · Islamabad · Lahore
            </span>
          </div>

          {/* Bottom Headline + Floating White Apple Testimonial Card */}
          <div className="relative z-10 max-w-md space-y-4">
            <div>
              <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-white lg:text-4xl">
                Every celebration deserves a verified stage.
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-white/85">
                Compare packages transparently, lock dates with zero
                double-booking, and sign digital contracts online.
              </p>
            </div>

            <div className="rounded-3xl bg-white/95 p-4.5 text-[#1D1D1F] shadow-2xl backdrop-blur-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="h-3.5 w-3.5 fill-[#E11D48] text-[#E11D48]"
                    />
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Verified Booking
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#1D1D1F]">
                &ldquo;We booked Al Aroos for 450 guests with our exact PKR
                budget and signed our digital contract online in under 5
                minutes.&rdquo;
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-[#F0F0F2] pt-2.5 text-[11px]">
                <div>
                  <p className="font-bold text-[#1D1D1F]">
                    Ayesha &amp; Usman Tariq
                  </p>
                  <p className="text-[10px] text-[#6E6E73]">
                    Wah Cantt · Dec 2026
                  </p>
                </div>
                <div className="flex items-center gap-2.5 text-[10px] font-semibold text-[#6E6E73]">
                  <span className="inline-flex items-center gap-1">
                    <CalendarCheck className="h-3.5 w-3.5 text-[#E11D48]" />{" "}
                    Slot Lock
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-[#E11D48]" /> Contract
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
