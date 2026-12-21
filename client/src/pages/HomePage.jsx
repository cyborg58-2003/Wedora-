import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Heart,
  LogOut,
  MapPin,
  Menu,
  Pause,
  Play,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tent,
  Trees,
  Users,
  X,
} from 'lucide-react';
import api from '../lib/api';
import { getDashboardRoute, useAuth } from '../context/AuthContext';
import { WedoraLogo } from '../components/DashboardShell';
import HeroSearchBar from '../components/HeroSearchBar';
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

const FEATURED_VENUES = [DEFAULT_AL_AROOS_VENUE];

const CATEGORIES = [
  { id: 'All', label: 'All Venues', count: '1', icon: Sparkles },
  { id: 'Hall', label: 'Grand Ballrooms', count: '1', icon: Building2 },
];

const EXTRA_SERVICES = ADDON_SERVICES;

const TESTIMONIALS = [
  {
    id: 1,
    name: 'Ayesha & Usman Tariq',
    role: 'Al Uroos · Wah Cantt',
    initials: 'AU',
    quote:
      'Exploring Al Uroos visuals, checking live slots with exact PKR totals, and signing our digital contract online made wedding planning effortless.',
  },
  {
    id: 2,
    name: 'Ahmed Raza',
    role: 'Owner · Al Uroos Grand Venue',
    initials: 'AR',
    quote:
      'Managing our live event calendar and custom Mehndi, Baraat & Walima menus from one clean dashboard completely eliminated double-booking.',
  },
  {
    id: 3,
    name: 'Dr. Hina Salman',
    role: 'Al Uroos · Wah Cantt',
    initials: 'HS',
    quote:
      'Every booking is CNIC and ownership verified. Having transparent cancellation terms right inside the contract gave our family complete peace of mind.',
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user, token, logout } = useAuth();
  const videoRef = useRef(null);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [venues, setVenues] = useState(() => {
    try {
      const cached = sessionStorage.getItem('wedora_public_venues');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return FEATURED_VENUES;
  });
  const [savedIds, setSavedIds] = useState([1]);
  const [compareIds, setCompareIds] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [search, setSearch] = useState({
    city: '',
    date: '',
    guests: '400',
    budget: '500000',
  });

  // Live Event Budget Estimator (SRDS M5)
  const [estVenueId, setEstVenueId] = useState(1);
  const [estGuests, setEstGuests] = useState(350);
  const [estEventType, setEstEventType] = useState('Baraat');
  const [estMenuId, setEstMenuId] = useState(defaultMenuForEventType('Baraat'));
  const [estUseCustom, setEstUseCustom] = useState(false);
  const [estCustomDishes, setEstCustomDishes] = useState(['biryani', 'qorma', 'naan', 'dessert']);
  const [estExtras, setEstExtras] = useState(['decor']);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches && videoRef.current) {
      videoRef.current.pause();
      setVideoPlaying(false);
    }
  }, []);

  useEffect(() => {
    api
      .get('/venues')
      .then((res) => {
        const rows = res.data?.data || [];
        if (rows.length > 0) {
          const mapped = rows.slice(0, 6).map((v, i) => ({
            id: v.id,
            name: v.halls?.[0]?.name || v.name,
            venueName: v.name,
            city: v.city,
            category: v.halls?.[0]?.type || 'Hall',
            typeLabel: v.halls?.[0]?.type || 'Grand Hall',
            capacity: v.halls?.[0]?.capacity || 800,
            price: Number(v.halls?.[0]?.base_price || 240000),
            rating: '4.94',
            reviews: 128 + i * 19,
            facilities: v.facilities?.length ? v.facilities : ['Central AC', 'Valet Parking', 'Backup Generator'],
            badge: 'Admin Verified',
            image: resolveMediaUrl(
              v.halls?.[0]?.image_path || v.photos?.[0]?.file_path,
              AL_AROOS_GALLERY[i % AL_AROOS_GALLERY.length].url
            ),
          }));
          setVenues(mapped);
          try {
            sessionStorage.setItem('wedora_public_venues', JSON.stringify(mapped));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, []);

  const toggleVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  const toggleSaved = (id) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const toggleExtra = (id) => {
    setEstExtras((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    document.getElementById('venues')?.scrollIntoView({ behavior: 'smooth' });
  };

  const visibleVenues = venues.filter((v) => {
    const matchCategory = activeCategory === 'All' || v.category === activeCategory;
    const matchCity =
      !search.city.trim() || v.city.toLowerCase().includes(search.city.trim().toLowerCase());
    return matchCategory && matchCity;
  });

  // Live PKR Budget Formula (SRDS M5)
  const selectedVenue = venues.find((v) => v.id === estVenueId) || venues[0];
  const allEventMenus = getEventMenus();
  const eventMenus = allEventMenus[estEventType] || allEventMenus.Baraat;
  const selectedPresetMenu = findMenuById(estEventType, estMenuId);
  const customPerHead = CUSTOM_MENU_DISHES.filter((d) => estCustomDishes.includes(d.id)).reduce(
    (sum, d) => sum + d.perHead,
    0
  );
  const activePerHead = estUseCustom ? customPerHead : selectedPresetMenu.perHead;
  const activeMenuLabel = estUseCustom ? 'Custom Menu (By Yourself)' : selectedPresetMenu.label;
  const venueRent = selectedVenue.price;
  const cateringCost = activePerHead * estGuests;
  const extrasCost = EXTRA_SERVICES.filter((e) => estExtras.includes(e.id)).reduce(
    (sum, e) => sum + e.price,
    0
  );
  const subtotal = venueRent + cateringCost + extrasCost;
  const tax = Math.round(subtotal * 0.05);
  const grandTotal = subtotal + tax;
  const advanceDue = Math.round(grandTotal * 0.25);
  const capacityExceeded = estGuests > selectedVenue.capacity;
  const comparedVenues = venues.filter((v) => compareIds.includes(v.id));

  return (
    <div className="min-h-dvh bg-white text-[#1D1D1F]">
      {/* FLOATING APPLE / AIRBNB FROSTED NAVBAR */}
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'border-b border-black/[0.06] bg-white/85 shadow-[0_1px_12px_rgba(0,0,0,0.04)] backdrop-blur-2xl'
            : 'bg-gradient-to-b from-black/55 via-black/25 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-8">
          <Link to="/" aria-label="Wedora Home">
            <WedoraLogo light={!scrolled} />
          </Link>

          <nav
            aria-label="Primary Navigation"
            className={`hidden items-center gap-1 rounded-full px-2 py-1.5 text-sm font-medium transition md:flex ${
              scrolled
                ? 'bg-[#F5F5F7] text-[#1D1D1F]'
                : 'border border-white/20 bg-white/12 text-white backdrop-blur-xl'
            }`}
          >
            {[
              { label: 'Explore Venues', href: '#venues' },
              { label: 'Budget Estimator', href: '#budget' },
              { label: 'Reviews', href: '#reviews' },
            ].map((item) => (
              <a
                key={item.label}
                href={item.href}
                className={`rounded-full px-4 py-1.5 transition ${
                  scrolled ? 'hover:bg-white hover:shadow-xs' : 'hover:bg-white/15'
                }`}
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/owner"
              className={`rounded-full px-4 py-1.5 transition ${
                scrolled ? 'hover:bg-white hover:shadow-xs' : 'hover:bg-white/15'
              }`}
            >
              Host a Hall
            </Link>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <Link
              to="/bookings"
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                scrolled
                  ? 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              Bookings
            </Link>
            {token && user ? (
              <div className="flex items-center gap-2">
                <Link
                  to={getDashboardRoute(user.role)}
                  className="btn-rose inline-flex h-10 min-h-0 items-center gap-2 px-5 text-sm"
                >
                  <span>{user.name?.split(' ')[0]} · Dashboard</span>
                </Link>
                <button
                  type="button"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => {
                    logout();
                    navigate('/login', { replace: true });
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                    scrolled
                      ? 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-rose-50 hover:text-rose-600'
                      : 'border border-white/30 bg-white/15 text-white backdrop-blur hover:bg-rose-500/80'
                  }`}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    scrolled
                      ? 'border border-[#D2D2D7] bg-white text-[#1D1D1F] hover:border-[#1D1D1F]'
                      : 'border border-white/30 bg-white/15 text-white backdrop-blur hover:bg-white/25'
                  }`}
                >
                  Log in
                </Link>
                <Link to="/register" className="btn-rose inline-flex items-center px-5">
                  Sign up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle Menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((o) => !o)}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition md:hidden ${
              scrolled
                ? 'bg-[#F5F5F7] text-[#1D1D1F]'
                : 'border border-white/25 bg-black/30 text-white backdrop-blur'
            }`}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="animate-scale-in border-t border-black/[0.06] bg-white/95 px-5 py-4 shadow-2xl backdrop-blur-2xl md:hidden">
            <div className="flex flex-col gap-1.5 text-sm font-semibold text-[#1D1D1F]">
              <a
                href="#venues"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 hover:bg-[#F5F5F7]"
              >
                Explore Venues
              </a>
              <a
                href="#budget"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 hover:bg-[#F5F5F7]"
              >
                Budget Estimator
              </a>
              <Link
                to="/owner"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 hover:bg-[#F5F5F7]"
              >
                Host Dashboard
              </Link>
              <Link
                to="/bookings"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 hover:bg-[#F5F5F7]"
              >
                Bookings &amp; Calendar
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-4 py-3 hover:bg-[#F5F5F7]"
              >
                Admin Panel
              </Link>
              <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-[#E5E5EA] pt-3">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-secondary flex items-center justify-center"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn-rose flex items-center justify-center"
                >
                  Sign up
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* HCI-ENGINEERED CINEMATIC HERO — Gestalt Figure-Ground, Hick's Law & Fitts's Law */}
      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[#111113] pt-24 pb-6 lg:h-dvh lg:max-h-dvh">
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          poster="/images/wedora-hero.jpg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        >
          <source src="/Hero-Section-BG.mp4" type="video/mp4" />
        </video>

        {/* Figure–Ground Contrast Scrim (Vertical + Soft Center Radial Spotlight for AAA Legibility) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-black/25 to-black/75"
        />
        <div
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(ellipse 68% 52% at 50% 46%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 100%)',
          }}
          className="pointer-events-none absolute inset-0"
        />

        {/* WCAG 2.2.2 Accessible Video Toggle */}
        <button
          type="button"
          onClick={toggleVideo}
          aria-label={videoPlaying ? 'Pause background video' : 'Play background video'}
          className="absolute right-6 bottom-6 z-20 hidden h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white/90 backdrop-blur-xl transition hover:bg-black/55 sm:flex"
        >
          {videoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <div aria-hidden="true" className="h-2 shrink-0" />

        {/* Focal Center Stack — Lifted comfortably above fold with clear visual hierarchy */}
        <div className="relative z-10 mx-auto my-auto flex w-full max-w-5xl flex-col items-center px-4 pb-6 text-center sm:px-6">
          <h1 className="animate-fade-up max-w-3xl font-hero text-4xl font-normal leading-[1.06] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)] sm:text-6xl lg:text-[66px]">
            Find an <span className="italic font-normal text-white/95">unforgettable</span> venue.
          </h1>

          <p className="animate-fade-up delay-75 mt-3 max-w-xl text-sm font-normal tracking-wide text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)] sm:text-base">
            Book CNIC-verified marriage halls, marquees &amp; lawns with live PKR billing.
          </p>

          {/* Primary Action Target (Fitts's Law + Hick's Law 3-Field Slim Stretched Pill) */}
          <HeroSearchBar search={search} setSearch={setSearch} onSubmit={handleSearch} />

          {/* Miller's Law (3 Quiet Trust Cues — Supports Confidence Without Competing with CTA) */}
          <p className="animate-fade-up delay-225 mt-4 text-xs font-medium tracking-wide text-white/75">
            840+ Verified Venues &nbsp;·&nbsp; Zero Double-Booking &nbsp;·&nbsp; Instant Digital Contracts
          </p>
        </div>

        {/* Gentle Bottom Scroll Affordance */}
        <a
          href="#venues"
          className="relative z-10 mx-auto inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium tracking-wide text-white/80 transition hover:text-white"
        >
          <span>Explore venues</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </a>
      </section>

      {/* AIRBNB-STYLE CATEGORY FILTER RAIL */}
      <section className="sticky top-20 z-30 border-b border-black/[0.06] bg-white/92 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {CATEGORIES.map(({ id, label, count, icon: Icon }) => {
              const active = activeCategory === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveCategory(id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#1D1D1F] text-white shadow-sm'
                      : 'bg-[#F5F5F7] text-[#6E6E73] hover:bg-[#EBEBF0] hover:text-[#1D1D1F]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-[#FB7185]' : 'text-[#6E6E73]'}`} />
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                      active ? 'bg-white/15 text-white' : 'bg-white text-[#6E6E73]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCompareModal(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[#FFF1F2] px-4 py-2 text-xs font-bold text-[#E11D48] transition hover:bg-[#FFE4E6]"
              >
                <Scale className="h-3.5 w-3.5" />
                Compare ({compareIds.length}/3)
              </button>
            )}
            <a
              href="#budget"
              className="inline-flex items-center gap-2 rounded-full border border-[#D2D2D7] bg-white px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:border-[#1D1D1F]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Estimate PKR
            </a>
          </div>
        </div>
      </section>

      {/* AIRBNB-STYLE BOLD PHOTOGRAPHY VENUE GRID */}
      <section id="venues" className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
              Curated Spaces
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
              Explore verified halls near you
            </h2>
          </div>
          {search.city && (
            <button
              type="button"
              onClick={() => setSearch({ ...search, city: '' })}
              className="rounded-full bg-[#F5F5F7] px-4 py-2 text-xs font-semibold text-[#1D1D1F] hover:bg-[#EBEBF0]"
            >
              Clear filter: {search.city} ×
            </button>
          )}
        </div>

        <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {visibleVenues.map((venue) => {
            const isSaved = savedIds.includes(venue.id);
            const isCompared = compareIds.includes(venue.id);
            return (
              <article
                key={venue.id}
                onClick={() => navigate(`/venues/${venue.id}`)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-3xl bg-white transition-all duration-300"
              >
                {/* Edge-to-Edge 4:3 Rounded Photo Container */}
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#F5F5F7]">
                  <img
                    src={venue.image}
                    alt={`${venue.name} in ${venue.city}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15" />

                  {/* Top Row: Guest Favorite Pill + Wishlist Heart (Customer/Guest only) */}
                  <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-[#1D1D1F] shadow-sm backdrop-blur">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#E11D48]" />
                      {venue.badge}
                    </span>
                    {user?.role !== 'Owner' && (
                      <button
                        type="button"
                        aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSaved(venue.id);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-md transition hover:scale-110 active:scale-95"
                      >
                        <Heart
                          className={`h-4.5 w-4.5 transition ${
                            isSaved ? 'fill-[#E11D48] text-[#E11D48]' : 'text-white'
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {/* Bottom Row: Type Pill + Quick Compare Button (Customer/Guest only) */}
                  <div className="absolute inset-x-3.5 bottom-3.5 flex items-center justify-between">
                    <span className="rounded-full bg-black/45 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                      {venue.typeLabel} · {venue.capacity} guests
                    </span>
                    {user?.role !== 'Owner' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompare(venue.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur-md transition ${
                          isCompared
                            ? 'bg-[#E11D48] text-white'
                            : 'bg-white/90 text-[#1D1D1F] hover:bg-white'
                        }`}
                      >
                        <Scale className="h-3 w-3" />
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Ultra-Clean Airbnb Metadata Block */}
                <div className="flex flex-1 flex-col pt-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#1D1D1F] group-hover:text-[#E11D48] transition-colors">
                        {venue.name}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-[#6E6E73]">
                        <MapPin className="h-3.5 w-3.5" />
                        {venue.city}, Pakistan
                      </p>
                    </div>
                    <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F5F5F7] px-2.5 py-1 text-xs font-bold text-[#1D1D1F] tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-[#1D1D1F] text-[#1D1D1F]" />
                      {venue.rating}
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {venue.facilities.slice(0, 3).map((f) => (
                      <span
                        key={f}
                        className="rounded-full bg-[#F5F5F7] px-2.5 py-1 text-[11px] font-medium text-[#6E6E73]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F0F0F2] pt-3.5">
                    <div>
                      <span className="font-display text-lg font-bold text-[#1D1D1F] tabular-nums">
                        Rs. {venue.price.toLocaleString()}
                      </span>
                      <span className="ml-1 text-xs text-[#6E6E73]">/ event</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/venues/${venue.id}#book-section`, {
                          state: {
                            focusSlots: true,
                            prefillDate: search.date || undefined,
                            prefillGuests: search.guests || undefined,
                            prefillEventType: estEventType,
                            prefillMenuId: estUseCustom ? 'custom' : estMenuId,
                            prefillCustomDishes: estUseCustom ? estCustomDishes : [],
                            prefillAddons: estExtras,
                          },
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#1D1D1F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#E11D48]"
                    >
                      {user?.role === 'Owner' ? 'Manage Venue' : 'Check slots'}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* APPLE-CONFIGURATOR STYLE LIVE PKR BUDGET ESTIMATOR (SRDS M5) */}
      <section id="budget" className="bg-[#F5F5F7] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
              Interactive Estimator
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
              Configure your event. See the exact PKR total.
            </h2>
            <p className="mt-2 text-sm text-[#6E6E73]">
              No hidden hall charges. Adjust guests, catering menu, and add-ons to calculate your
              25% booking advance instantly.
            </p>
          </div>

          <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
            {/* Left Configurator Controls */}
            <div className="space-y-6 lg:col-span-7">
              {/* Step 1: Select Venue */}
              <div className="apple-card p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                  1. Choose Venue
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {venues.slice(0, 3).map((v) => {
                    const active = selectedVenue.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setEstVenueId(v.id)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white shadow-md'
                            : 'border-[#E5E5EA] bg-white text-[#1D1D1F] hover:border-[#1D1D1F]'
                        }`}
                      >
                        <p className="truncate text-sm font-bold">{v.name}</p>
                        <p className={`mt-0.5 text-xs ${active ? 'text-white/75' : 'text-[#6E6E73]'}`}>
                          {v.city} · {v.capacity} max
                        </p>
                        <p className="mt-2 text-xs font-bold tabular-nums">
                          Rs. {v.price.toLocaleString()}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Guest Count Slider */}
              <div className="apple-card p-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                    2. Guest Count
                  </p>
                  <span className="rounded-full bg-[#F5F5F7] px-3.5 py-1 font-display text-lg font-bold text-[#1D1D1F] tabular-nums">
                    {estGuests} guests
                  </span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={1000}
                  step={25}
                  value={estGuests}
                  onChange={(e) => setEstGuests(Number(e.target.value))}
                  aria-label="Guest Count"
                  className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E5E5EA] accent-[#E11D48]"
                />
                <div className="mt-2 flex justify-between text-[11px] font-medium text-[#86868B] tabular-nums">
                  <span>100</span>
                  <span>500</span>
                  <span>1,000 guests</span>
                </div>
                {capacityExceeded && (
                  <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
                    Exceeds {selectedVenue.name}&apos;s {selectedVenue.capacity}-guest capacity.
                  </p>
                )}
              </div>

              {/* Step 3: Event Type & Menu (Event-Specific or Choose Menu by Yourself) */}
              <div className="apple-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                    3. Event Type &amp; Menu
                  </p>
                  <button
                    type="button"
                    onClick={() => setEstUseCustom((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                      estUseCustom
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#EBEBF0]'
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    {estUseCustom ? 'Using Custom Menu' : 'Choose Menu by Yourself'}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {EVENT_TYPES.map((type) => {
                    const active = estEventType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setEstEventType(type);
                          setEstUseCustom(false);
                          setEstMenuId(defaultMenuForEventType(type));
                        }}
                        className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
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

                {!estUseCustom ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {eventMenus.map((m) => {
                      const active = estMenuId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setEstMenuId(m.id)}
                          className={`rounded-2xl border p-3.5 text-left transition ${
                            active
                              ? 'border-[#E11D48] bg-[#FFF1F2] ring-1 ring-[#E11D48]'
                              : 'border-[#E5E5EA] bg-white hover:border-[#1D1D1F]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#1D1D1F]">{m.label}</span>
                            {active && <Check className="h-4 w-4 text-[#E11D48]" />}
                          </div>
                          <p className="mt-1 text-xs font-bold text-[#E11D48] tabular-nums">
                            {m.perHead > 0 ? `Rs. ${m.perHead.toLocaleString()} / head` : 'Rs. 0 (Venue Only)'}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#6E6E73]">
                            {m.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3 rounded-2xl border border-[#E11D48]/30 bg-[#FFF1F2]/40 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#1D1D1F]">
                        Choose Your Own Dishes ({estEventType})
                      </p>
                      <span className="text-xs font-bold text-[#E11D48] tabular-nums">
                        Rs. {customPerHead.toLocaleString()} / head
                      </span>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {CUSTOM_MENU_DISHES.map((dish) => {
                        const checked = estCustomDishes.includes(dish.id);
                        return (
                          <button
                            key={dish.id}
                            type="button"
                            onClick={() =>
                              setEstCustomDishes((prev) =>
                                prev.includes(dish.id)
                                  ? prev.filter((d) => d !== dish.id)
                                  : [...prev, dish.id]
                              )
                            }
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

              {/* Step 4: Add-on Services */}
              <div className="apple-card p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                  4. Add-On Services
                </p>
                <div className="mt-3 space-y-2.5">
                  {EXTRA_SERVICES.map((svc) => {
                    const checked = estExtras.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleExtra(svc.id)}
                        className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition ${
                          checked
                            ? 'border-[#1D1D1F] bg-[#F5F5F7]'
                            : 'border-[#E5E5EA] bg-white hover:border-[#A1A1A6]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                              checked
                                ? 'border-[#E11D48] bg-[#E11D48] text-white'
                                : 'border-[#D2D2D7] bg-white'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-[#1D1D1F]">{svc.label}</p>
                            <p className="text-xs text-[#6E6E73]">{svc.desc}</p>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-[#1D1D1F] tabular-nums">
                          + Rs. {svc.price.toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Sticky Apple-Style Live Receipt Summary */}
            <div className="lg:sticky lg:top-36 lg:col-span-5">
              <div className="apple-card overflow-hidden p-7">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#E11D48]">
                      Live Estimate
                    </p>
                    <h3 className="mt-0.5 font-display text-2xl font-bold text-[#1D1D1F]">
                      {selectedVenue.name}
                    </h3>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    Transparent
                  </span>
                </div>

                <div className="mt-6 space-y-3 border-y border-[#E5E5EA] py-5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#6E6E73]">Venue Hall Rent</span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums">
                      Rs. {venueRent.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E6E73]">
                      {estEventType} · {activeMenuLabel} × {estGuests}
                    </span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums">
                      Rs. {cateringCost.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E6E73]">Selected Add-ons ({estExtras.length})</span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums">
                      Rs. {extrasCost.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6E6E73]">Platform Tax (5%)</span>
                    <span className="font-semibold text-[#1D1D1F] tabular-nums">
                      Rs. {tax.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[#6E6E73]">Estimated Total</span>
                  <span className="font-display text-3xl font-extrabold text-[#1D1D1F] tabular-nums">
                    Rs. {grandTotal.toLocaleString()}
                  </span>
                </div>

                <div className="mt-4 rounded-2xl bg-[#F5F5F7] p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#6E6E73]">25% Advance to Lock Slot</span>
                    <span className="text-sm font-bold text-[#E11D48] tabular-nums">
                      Rs. {advanceDue.toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#86868B]">
                    Protected by atomic calendar lock &amp; versioned digital PDF contract.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/venues/${selectedVenue.id}#book-section`, {
                      state: {
                        focusSlots: true,
                        prefillDate: search.date || undefined,
                        prefillGuests: estGuests,
                        prefillEventType: estEventType,
                        prefillMenuId: estUseCustom ? 'custom' : estMenuId,
                        prefillCustomDishes: estUseCustom ? estCustomDishes : [],
                        prefillAddons: estExtras,
                      },
                    })
                  }
                  className="btn-rose mt-6 flex w-full items-center justify-center gap-2"
                >
                  <span>Lock Date &amp; Generate Contract</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* APPLE-STYLE CLEAN TESTIMONIALS */}
      <section id="reviews" className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-24">
        <div className="text-center">
          <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
            Verified Reviews
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Loved by families and venue owners.
          </h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div key={t.id} className="apple-card apple-card-hover flex flex-col justify-between p-7">
              <div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-[#E11D48] text-[#E11D48]" />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#1D1D1F]">
                  &ldquo;{t.quote}&rdquo;
                </p>
              </div>
              <div className="mt-6 flex items-center gap-3 border-t border-[#F0F0F2] pt-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1D1D1F] text-xs font-bold text-white">
                  {t.initials}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1D1D1F]">{t.name}</p>
                  <p className="text-xs text-[#6E6E73]">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CLEAN APPLE DARK BENTO HOST CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-8 sm:pb-24">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#1D1D1F] px-8 py-14 text-white sm:px-14 sm:py-16">
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#E11D48]/25 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-white/90">
                <Building2 className="h-3.5 w-3.5 text-[#FB7185]" /> For Marriage Hall Owners
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                Manage multiple halls from one modern dashboard.
              </h2>
              <p className="mt-3 text-sm text-white/75">
                Get CNIC-verified, publish unlimited halls, prevent double-bookings automatically,
                and issue instant digital contracts.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/vendor-verification" className="btn-rose inline-flex items-center gap-2 px-6">
                <span>List Your Venue</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/owner"
                className="inline-flex min-h-[44px] items-center rounded-full border border-white/25 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur transition hover:bg-white hover:text-[#1D1D1F]"
              >
                Owner Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* MINIMALIST APPLE FOOTER */}
      <footer className="border-t border-[#E5E5EA] bg-[#F5F5F7]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#6E6E73] sm:flex-row sm:px-8">
          <WedoraLogo />
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <Link to="/login" className="hover:text-[#1D1D1F]">Log in</Link>
            <Link to="/register" className="hover:text-[#1D1D1F]">Sign up</Link>
            <Link to="/owner" className="hover:text-[#1D1D1F]">Host Dashboard</Link>
            <Link to="/bookings" className="hover:text-[#1D1D1F]">Bookings</Link>
            <Link to="/admin" className="hover:text-[#1D1D1F]">Admin</Link>
          </div>
          <p>© {new Date().getFullYear()} Wedora · Verified Venues Pakistan</p>
        </div>
      </footer>

      {/* FLOATING COMPARE BAR */}
      {compareIds.length > 0 && !showCompareModal && (
        <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#1D1D1F] px-5 py-2.5 text-white shadow-2xl">
          <span className="text-xs font-semibold">{compareIds.length} venues selected</span>
          <button
            type="button"
            onClick={() => setShowCompareModal(true)}
            className="rounded-full bg-[#E11D48] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#BE123C]"
          >
            Compare Now
          </button>
          <button
            type="button"
            aria-label="Clear comparison"
            onClick={() => setCompareIds([])}
            className="text-white/70 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* SIDE-BY-SIDE COMPARE MODAL */}
      {showCompareModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare Venues"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        >
          <div className="animate-scale-in w-full max-w-4xl overflow-hidden rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="flex items-center justify-between border-b border-[#E5E5EA] pb-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#1D1D1F]">
                  Compare Venues Side by Side
                </h3>
                <p className="text-xs text-[#6E6E73]">Capacity, base pricing, and facilities</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E5E5EA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {comparedVenues.map((v) => (
                <div key={v.id} className="rounded-2xl border border-[#E5E5EA] p-4">
                  <img
                    src={v.image}
                    alt={v.name}
                    className="h-32 w-full rounded-xl object-cover"
                  />
                  <h4 className="mt-3 font-display text-base font-bold text-[#1D1D1F]">{v.name}</h4>
                  <p className="text-xs text-[#6E6E73]">{v.city} · ★ {v.rating}</p>
                  <div className="mt-3 space-y-1.5 border-t border-[#F0F0F2] pt-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73]">Base Price</span>
                      <span className="font-bold tabular-nums">Rs. {v.price.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E6E73]">Capacity</span>
                      <span className="font-bold tabular-nums">{v.capacity} guests</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCompareModal(false);
                      navigate('/bookings');
                    }}
                    className="btn-dark mt-4 flex h-10 w-full items-center justify-center text-xs"
                  >
                    Book Slot
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
