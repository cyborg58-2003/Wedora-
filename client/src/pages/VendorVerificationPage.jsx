import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import api from '../lib/api';
import { WedoraLogo } from '../components/DashboardShell';

const ALL_FACILITIES = ['Parking', 'AC', 'Catering', 'Decoration', 'WiFi', 'Generator', 'Valet'];

export default function VendorVerificationPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    legal_name: '',
    business_name: '',
    cnic: '',
    contact_phone: '',
    address: '',
    city: 'Wah Cantt',
    seating_capacity: '500',
    base_pricing: '250000',
    facilities: ['Parking', 'AC', 'Catering', 'Decoration', 'WiFi'],
  });
  const [ownershipFile, setOwnershipFile] = useState(null);
  const [venuePhotoFile, setVenuePhotoFile] = useState(null);
  const [liveStatus, setLiveStatus] = useState(null);

  useEffect(() => {
    api
      .get('/owner/verification')
      .then((res) => {
        if (res.data) {
          setLiveStatus({
            status: res.data.verification_status || res.data.latest_request?.status || 'Draft',
            reason: res.data.latest_request?.rejection_reason || '',
          });
        }
      })
      .catch(() => {});
  }, []);

  const toggleFacility = (tag) => {
    setForm((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(tag)
        ? prev.facilities.filter((f) => f !== tag)
        : [...prev.facilities, tag],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!ownershipFile) {
      setError('Please upload your CNIC or Ownership/Rent Proof document (PDF, JPG, or PNG).');
      return;
    }

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (Array.isArray(v)) v.forEach((item, i) => fd.append(`${k}[${i}]`, item));
      else fd.append(k, v);
    });

    fd.append('documents[0][doc_type]', 'ownership_proof');
    fd.append('documents[0][file]', ownershipFile);
    if (venuePhotoFile) {
      fd.append('documents[1][doc_type]', 'venue_photo');
      fd.append('documents[1][file]', venuePhotoFile);
    }

    setSubmitting(true);
    try {
      const res = await api.post('/owner/verification', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccess(res.data.message || 'Verification submitted for admin review.');
      setTimeout(() => navigate('/owner'), 1500);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          Object.values(err.response?.data?.errors || {})[0]?.[0] ||
          'Submission failed. Please make sure you are logged in as a Hall Owner.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F5F5F7] pb-16 text-[#1D1D1F]">
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link to="/">
            <WedoraLogo />
          </Link>
          <Link to="/owner" className="btn-secondary inline-flex h-10 min-h-0 items-center px-5 text-xs">
            Host Dashboard
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 pt-10">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-3 py-1 text-xs font-bold text-[#E11D48]">
            <ShieldCheck className="h-3.5 w-3.5" /> Partner Onboarding · Module M1
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-4xl">
            Verify your venue
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6E73]">
            Submit your encrypted CNIC and ownership documents to publish verified halls on Wedora.
          </p>
        </div>

        <div
          className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
            liveStatus?.status === 'Approved'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : liveStatus?.status === 'Rejected'
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {liveStatus?.status === 'Approved' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
          )}
          <div className="text-xs">
            <p className="font-bold">
              {liveStatus?.status === 'Approved'
                ? 'Verification Approved'
                : liveStatus?.status === 'Submitted'
                  ? 'Submitted · Under Admin Review'
                  : liveStatus?.status === 'Rejected'
                    ? 'Action Needed · Verification Rejected'
                    : 'Admin Review Required'}
            </p>
            <p className="opacity-90">
              {liveStatus?.status === 'Approved'
                ? 'Your venue partner account is verified and ready to publish halls.'
                : liveStatus?.status === 'Rejected' && liveStatus.reason
                  ? `Reason: ${liveStatus.reason}. Please resubmit corrected documents below.`
                  : 'Your halls become searchable automatically once an Admin approves your verification.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="apple-card mt-5 p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
            Business &amp; Venue Details
          </h2>

          {error && (
            <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}
          {success && (
            <div role="status" aria-live="polite" className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {success}
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="v-legal" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                Legal Name *
              </label>
              <input
                id="v-legal"
                required
                placeholder="Ahmed Khan"
                value={form.legal_name}
                onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>

            <div>
              <label htmlFor="v-biz" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                Business / Venue Name *
              </label>
              <input
                id="v-biz"
                required
                placeholder="Royal Heritage Banquets"
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>

            <div>
              <label htmlFor="v-cnic" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                CNIC (Encrypted at rest) *
              </label>
              <input
                id="v-cnic"
                required
                placeholder="37405-1234567-1"
                value={form.cnic}
                onChange={(e) => setForm({ ...form, cnic: e.target.value })}
                className="apple-input w-full px-3.5 tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="v-phone" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                Contact Number *
              </label>
              <input
                id="v-phone"
                required
                placeholder="+92 300 1234567"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="apple-input w-full px-3.5 tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="v-addr" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                Venue Address *
              </label>
              <div className="relative">
                <MapPin aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#86868B]" />
                <input
                  id="v-addr"
                  required
                  placeholder="123 Garden Avenue, Wah Cantt / Islamabad"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="apple-input w-full pr-4 pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="v-city" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                City *
              </label>
              <input
                id="v-city"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="v-cap" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                  Capacity *
                </label>
                <input
                  id="v-cap"
                  required
                  type="number"
                  min={20}
                  value={form.seating_capacity}
                  onChange={(e) => setForm({ ...form, seating_capacity: e.target.value })}
                  className="apple-input w-full px-3.5 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="v-price" className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">
                  Base Price (PKR) *
                </label>
                <input
                  id="v-price"
                  required
                  type="number"
                  min={1000}
                  value={form.base_pricing}
                  onChange={(e) => setForm({ ...form, base_pricing: e.target.value })}
                  className="apple-input w-full px-3.5 tabular-nums"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">Ownership / Rent Proof *</span>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D2D2D7] bg-[#F5F5F7] px-4 py-6 text-center transition hover:border-[#1D1D1F] hover:bg-white">
                <UploadCloud className="h-6 w-6 text-[#E11D48]" />
                <span className="mt-2 text-xs font-semibold text-[#1D1D1F]">
                  {ownershipFile ? ownershipFile.name : 'Upload Document'}
                </span>
                <span className="mt-0.5 text-[11px] text-[#6E6E73]">PDF, JPG, PNG (Max 5MB)</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => setOwnershipFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#1D1D1F]">Venue Sample Photo</span>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D2D2D7] bg-[#F5F5F7] px-4 py-6 text-center transition hover:border-[#1D1D1F] hover:bg-white">
                <UploadCloud className="h-6 w-6 text-[#E11D48]" />
                <span className="mt-2 text-xs font-semibold text-[#1D1D1F]">
                  {venuePhotoFile ? venuePhotoFile.name : 'Upload Photo'}
                </span>
                <span className="mt-0.5 text-[11px] text-[#6E6E73]">JPG, PNG (Max 5MB)</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  className="hidden"
                  onChange={(e) => setVenuePhotoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="sm:col-span-2">
              <span className="mb-2 block text-xs font-semibold text-[#1D1D1F]">Facilities Provided</span>
              <div className="flex flex-wrap gap-2">
                {ALL_FACILITIES.map((tag) => {
                  const active = form.facilities.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleFacility(tag)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#1D1D1F] text-white'
                          : 'border border-[#D2D2D7] bg-white text-[#6E6E73] hover:border-[#1D1D1F] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {tag}
                      {active && <X className="h-3 w-3" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-rose mt-7 flex w-full items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>{submitting ? 'Submitting...' : 'Submit for Verification'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
