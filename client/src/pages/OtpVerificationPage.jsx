import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, RefreshCw, Sparkles } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { WedoraLogo } from '../components/DashboardShell';

const BURST_PARTICLES = [
  { tx: '-58px', ty: '-52px', color: '#E11D48', size: 'h-2 w-2' },
  { tx: '58px', ty: '-48px', color: '#10B981', size: 'h-2 w-2' },
  { tx: '-70px', ty: '4px', color: '#F59E0B', size: 'h-1.5 w-1.5' },
  { tx: '70px', ty: '8px', color: '#E11D48', size: 'h-1.5 w-1.5' },
  { tx: '-46px', ty: '54px', color: '#10B981', size: 'h-2 w-2' },
  { tx: '48px', ty: '52px', color: '#F59E0B', size: 'h-2 w-2' },
  { tx: '0px', ty: '-68px', color: '#34D399', size: 'h-2 w-2' },
  { tx: '0px', ty: '68px', color: '#FB7185', size: 'h-1.5 w-1.5' },
];

export default function OtpVerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const state = location.state || {};

  const [identifier, setIdentifier] = useState(state.identifier || 'owner@example.com');
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(45);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [verifiedUser, setVerifiedUser] = useState(null);
  const [message, setMessage] = useState(() => {
    if (state.emailSent) {
      return `We emailed a 6-digit verification code to ${state.identifier || 'your inbox'}.`;
    }
    return '';
  });
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef([]);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const triggerErrorShake = (msg) => {
    setError(msg);
    setShake(false);
    setTimeout(() => setShake(true), 10);
    setTimeout(() => setShake(false), 450);
  };

  const handleChange = (idx, val) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    setError('');
    if (clean && idx < 5) inputRefs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setDigits(pasted.split(''));
      setError('');
      inputRefs.current[5]?.focus();
    }
  };

  const goToDestination = (user) => {
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    if (user?.role === 'Owner') navigate('/vendor-verification', { replace: true });
    else navigate('/bookings', { replace: true });
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 6) {
      triggerErrorShake('Please enter all 6 digits of your OTP.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { identifier, otp });
      setSession(res.data.token, res.data.user);
      setVerifiedUser(res.data.user);
      redirectTimerRef.current = setTimeout(() => goToDestination(res.data.user), 2100);
    } catch (err) {
      triggerErrorShake(err.response?.data?.message || 'Invalid OTP code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setError('');
    try {
      const res = await api.post('/auth/resend-otp', { identifier });
      setCountdown(60);
      setMessage(
        res.data.email_sent
          ? `A new verification code has been emailed to ${identifier}.`
          : 'A new verification code has been sent.'
      );
    } catch (err) {
      triggerErrorShake(err.response?.data?.message || 'Unable to resend OTP.');
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#F5F5F7] text-[#1D1D1F]">
      <header className="border-b border-black/[0.06] bg-white/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link to="/">
            <WedoraLogo />
          </Link>
          <Link to="/login" className="btn-secondary inline-flex h-10 min-h-0 items-center px-5 text-xs">
            Sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto my-auto w-full max-w-md px-4 py-10">
        {verifiedUser ? (
          /* APPLE PAY / STRIPE-STYLE OTP VERIFIED CELEBRATION SCREEN */
          <div className="apple-card animate-scale-in overflow-hidden p-8 text-center sm:p-10">
            <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
              {/* Expanding Emerald Halo */}
              <span
                aria-hidden="true"
                className="animate-otp-halo absolute inset-0 rounded-full bg-emerald-400/35"
              />

              {/* Celebratory Burst Particles */}
              {BURST_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  style={{ '--tx': p.tx, '--ty': p.ty, backgroundColor: p.color }}
                  className={`animate-otp-particle absolute top-1/2 left-1/2 rounded-full ${p.size}`}
                />
              ))}

              {/* Animated SVG Circle + Draw-In Checkmark */}
              <svg
                viewBox="0 0 88 88"
                className="relative h-22 w-22"
                role="img"
                aria-label="Account verified checkmark"
              >
                <circle cx="44" cy="44" r="38" fill="#ECFDF5" />
                <circle
                  cx="44"
                  cy="44"
                  r="38"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  transform="rotate(-90 44 44)"
                  className="animate-otp-circle"
                />
                <path
                  d="M 28 45 L 39 56 L 61 33"
                  fill="none"
                  stroke="#059669"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-otp-check"
                />
              </svg>
            </div>

            <div className="animate-fade-up delay-150">
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                Verified Successfully
              </span>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
                Welcome, {verifiedUser.name?.split(' ')[0]}!
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73]">
                {verifiedUser.role === 'Owner'
                  ? 'Your account is verified. Taking you to Vendor Verification...'
                  : 'Your account is active. Taking you to your Bookings Dashboard...'}
              </p>

              {/* Smooth Auto-Redirect Progress Bar */}
              <div className="mx-auto mt-6 h-1.5 w-full overflow-hidden rounded-full bg-[#F0F0F2]">
                <div className="animate-otp-progress h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#E11D48]" />
              </div>

              <button
                type="button"
                onClick={() => goToDestination(verifiedUser)}
                className="btn-dark mt-6 inline-flex w-full items-center justify-center gap-2 text-xs"
              >
                <span>Continue now</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          /* OTP INPUT CARD */
          <div className="apple-card animate-scale-in p-8 text-center sm:p-10">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#E11D48]">
              <Mail className="h-6 w-6" />
            </div>

            <h1 className="mt-5 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F]">
              Verify your account
            </h1>
            <p className="mt-1.5 text-xs text-[#6E6E73]">
              Enter the 6-digit verification code sent to
            </p>

            <div className="mt-3 rounded-xl bg-[#F5F5F7] px-3 py-2.5 text-xs font-semibold text-[#1D1D1F]">
              <label htmlFor="otp-identifier" className="sr-only">
                Email or phone
              </label>
              <input
                id="otp-identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full bg-transparent text-center focus:outline-none"
              />
            </div>

            {message && (
              <div
                role="status"
                aria-live="polite"
                className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
              >
                {message}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleVerify} className="mt-6">
              <div
                className={`flex justify-center gap-2 sm:gap-2.5 ${shake ? 'animate-otp-shake' : ''}`}
                onPaste={handlePaste}
              >
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => (inputRefs.current[i] = el)}
                    type="text"
                    inputMode="numeric"
                    aria-label={`OTP digit ${i + 1}`}
                    maxLength={1}
                    value={d}
                    onChange={(e) => handleChange(i, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(i, e)}
                    className={`h-13 w-11 rounded-2xl border bg-white text-center font-display text-2xl font-bold tabular-nums transition focus:outline-none sm:w-12 ${
                      error
                        ? 'border-rose-400 text-rose-600 focus:border-rose-500 focus:ring-2 focus:ring-rose-200'
                        : d
                          ? 'border-[#1D1D1F] text-[#1D1D1F] shadow-xs'
                          : 'border-[#D2D2D7] text-[#1D1D1F] focus:border-[#E11D48] focus:ring-2 focus:ring-[#E11D48]/15'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 text-xs text-[#6E6E73] tabular-nums">
                <RefreshCw className="h-3.5 w-3.5 text-[#E11D48]" />
                {countdown > 0 ? (
                  <span>Resend code in 00:{String(countdown).padStart(2, '0')}</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    className="font-semibold text-[#E11D48] hover:underline"
                  >
                    Resend code now
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-rose mt-6 flex w-full items-center justify-center gap-2 disabled:opacity-60"
              >
                <span>{loading ? 'Verifying...' : 'Verify & Continue'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <Link
              to="/register"
              className="mt-5 inline-block text-xs font-semibold text-[#6E6E73] hover:text-[#1D1D1F]"
            >
              Change email or mobile number
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
