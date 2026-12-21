import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import api from '../lib/api';
import AppleSelect from './AppleSelect';
import ConfirmDialog from './ConfirmDialog';
import {
  EVENT_TYPES,
  getEventMenus,
  resetEventMenus,
  saveEventMenus,
} from '../lib/menus';

export default function OwnerVenueStudio({ venue, activeHall, onVenueUpdated }) {
  const [tab, setTab] = useState('details'); // 'details' | 'menus' | 'bookings'
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Venue & Hall Edit Form
  const [venueForm, setVenueForm] = useState({
    name: venue.name || '',
    city: venue.city || '',
    address: venue.address || '',
    parking_info: venue.parking_info || '',
    contact_phone: venue.contact_phone || '',
    description: venue.description || '',
    terms: venue.terms || '',
    facilities: venue.facilities || [],
  });
  const [newFacility, setNewFacility] = useState('');

  const activeHalls = (venue.halls || []).filter((h) => !h.status || h.status === 'Active');
  const hallsList = activeHalls.length > 0 ? activeHalls : venue.halls || [];
  const [selectedHallId, setSelectedHallId] = useState(
    () => activeHall?.id || hallsList[0]?.id || null
  );
  const targetHall =
    hallsList.find((h) => String(h.id) === String(selectedHallId)) ||
    hallsList[0] ||
    activeHall;

  const [hallForm, setHallForm] = useState({
    name: targetHall?.name || '',
    type: targetHall?.type || 'Hall',
    capacity: String(targetHall?.capacity || 800),
    base_price: String(targetHall?.base_price || 240000),
  });

  // Menus Editor State
  const [menusMap, setMenusMap] = useState(() => getEventMenus());
  const [menuEventType, setMenuEventType] = useState('Baraat');
  const [menusDirty, setMenusDirty] = useState(false);
  const [confirmResetMenus, setConfirmResetMenus] = useState(false);

  // Owner Bookings State
  const [ownerBookings, setOwnerBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState(null);

  useEffect(() => {
    setVenueForm({
      name: venue.name || '',
      city: venue.city || '',
      address: venue.address || '',
      parking_info: venue.parking_info || '',
      contact_phone: venue.contact_phone || '',
      description: venue.description || '',
      terms: venue.terms || '',
      facilities: venue.facilities || [],
    });
  }, [venue]);

  useEffect(() => {
    if (targetHall) {
      setHallForm({
        name: targetHall.name || '',
        type: targetHall.type || 'Hall',
        capacity: String(targetHall.capacity || 800),
        base_price: String(targetHall.base_price || 240000),
      });
    }
  }, [targetHall?.id]);

  const loadOwnerBookings = () => {
    setLoadingBookings(true);
    api
      .get('/owner/bookings')
      .then((res) => {
        setOwnerBookings(res.data?.data || []);
      })
      .catch(() => {})
      .finally(() => setLoadingBookings(false));
  };

  useEffect(() => {
    if (tab === 'bookings') {
      loadOwnerBookings();
    }
  }, [tab]);

  const handleSaveVenueAndHall = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!venueForm.name.trim() || !venueForm.address.trim() || !venueForm.city.trim()) {
      setError('Venue Name, City, and Address are required.');
      return;
    }
    const cap = Number(hallForm.capacity);
    const price = Number(hallForm.base_price);
    if (!hallForm.name.trim() || Number.isNaN(cap) || cap < 20) {
      setError('Hall Name is required and capacity must be at least 20.');
      return;
    }
    if (Number.isNaN(price) || price < 1000) {
      setError('Base rent must be at least Rs. 1,000 (no negative values).');
      return;
    }

    setSaving(true);
    try {
      const venueRes = await api.put(`/owner/venues/${venue.id}`, {
        name: venueForm.name.trim(),
        city: venueForm.city.trim(),
        address: venueForm.address.trim(),
        parking_info: venueForm.parking_info.trim(),
        contact_phone: venueForm.contact_phone.trim(),
        description: venueForm.description.trim(),
        terms: venueForm.terms.trim(),
        facilities: venueForm.facilities,
      });

      let updatedHall = targetHall;
      if (targetHall?.id) {
        const hallRes = await api.put(`/owner/halls/${targetHall.id}`, {
          name: hallForm.name.trim(),
          type: hallForm.type,
          capacity: cap,
          base_price: price,
        });
        updatedHall = hallRes.data?.hall || { ...targetHall, ...hallForm, capacity: cap, base_price: price };
      }

      onVenueUpdated?.({
        ...venue,
        ...(venueRes.data?.venue || venueForm),
        price,
        capacity: cap,
        halls: venue.halls?.map((h) => (h.id === updatedHall.id ? updatedHall : h)) || [updatedHall],
      });

      setNotice('Venue & hall details saved successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save venue updates.');
    } finally {
      setSaving(false);
    }
  };

  const addFacility = () => {
    const val = newFacility.trim();
    if (!val || venueForm.facilities.includes(val)) return;
    setVenueForm((prev) => ({ ...prev, facilities: [...prev.facilities, val] }));
    setNewFacility('');
  };

  const removeFacility = (fac) => {
    setVenueForm((prev) => ({
      ...prev,
      facilities: prev.facilities.filter((f) => f !== fac),
    }));
  };

  const updateMenuItem = (idx, patch) => {
    setMenusDirty(true);
    setMenusMap((prev) => {
      const list = [...(prev[menuEventType] || [])];
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, [menuEventType]: list };
    });
  };

  const addMenuItem = () => {
    setMenusDirty(true);
    setMenusMap((prev) => {
      const list = [...(prev[menuEventType] || [])];
      list.push({
        id: `${menuEventType.toLowerCase().replace(/\W+/g, '-')}-${Date.now()}`,
        label: `Custom ${menuEventType} Package`,
        perHead: 2200,
        desc: 'Biryani, Qorma, Live BBQ, Naan & Dessert',
      });
      return { ...prev, [menuEventType]: list };
    });
  };

  const removeMenuItem = (idx) => {
    setMenusDirty(true);
    setMenusMap((prev) => {
      const list = [...(prev[menuEventType] || [])];
      if (list.length <= 1) return prev;
      list.splice(idx, 1);
      return { ...prev, [menuEventType]: list };
    });
  };

  const handleSaveMenus = () => {
    setError('');
    const currentList = menusMap[menuEventType] || [];
    for (const m of currentList) {
      if (!m.label.trim()) {
        setError('Every menu item must have a title.');
        return;
      }
      if (Number(m.perHead) < 0 || Number.isNaN(Number(m.perHead))) {
        setError('Menu per-head price cannot be negative.');
        return;
      }
    }
    saveEventMenus(menusMap);
    setMenusDirty(false);
    setNotice(`${menuEventType} menus saved! Customers will now see your updated menus.`);
  };

  const handleResetMenus = () => {
    const defaults = resetEventMenus();
    setMenusMap(defaults);
    setMenusDirty(false);
    setConfirmResetMenus(false);
    setNotice('All event menus restored to defaults.');
  };

  const handleCancelBooking = async (bookingId) => {
    setError('');
    try {
      await api.post(`/bookings/${bookingId}/cancel`, { reason: 'Cancelled by Hall Owner' });
      setOwnerBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelled' } : b))
      );
      setConfirmCancelId(null);
      setNotice('Booking cancelled and calendar slot released.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel booking.');
    }
  };

  const handleConfirmBooking = async (bookingId) => {
    setError('');
    try {
      await api.post(`/bookings/${bookingId}/confirm`);
      setOwnerBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: 'Confirmed' } : b))
      );
      setNotice('Booking confirmed & digital contract issued.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm booking.');
    }
  };

  const currentMenus = menusMap[menuEventType] || [];

  return (
    <div className="apple-card p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0F0F2] pb-5">
        <div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#E11D48]">
            Owner Creative Studio
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#1D1D1F]">
            Manage {venue.name}
          </h2>
          <p className="mt-0.5 text-xs text-[#6E6E73]">
            Edit your venue details, hall pricing, event menus, and active bookings
          </p>
        </div>

        <Link
          to="/owner"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 py-2 text-xs font-semibold text-[#1D1D1F] transition hover:bg-[#EBEBF0]"
        >
          <Building2 className="h-3.5 w-3.5 text-[#E11D48]" />
          Owner Dashboard
        </Link>
      </div>

      {/* Studio Tabs */}
      <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F5F5F7] p-1.5">
        {[
          { id: 'details', label: 'Venue & Hall', icon: SlidersHorizontal },
          { id: 'menus', label: 'Edit Menus', icon: Utensils },
          { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
        ].map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError('');
                setNotice('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                active ? 'bg-white text-[#1D1D1F] shadow-xs' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#E11D48]' : ''}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TAB 1: VENUE & HALL EDITOR */}
      {tab === 'details' && (
        <form onSubmit={handleSaveVenueAndHall} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Venue Name *</label>
              <input
                required
                value={venueForm.name}
                onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">City *</label>
              <input
                required
                value={venueForm.city}
                onChange={(e) => setVenueForm({ ...venueForm, city: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Address *</label>
              <input
                required
                value={venueForm.address}
                onChange={(e) => setVenueForm({ ...venueForm, address: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Contact Phone</label>
              <input
                value={venueForm.contact_phone}
                onChange={(e) => setVenueForm({ ...venueForm, contact_phone: e.target.value })}
                className="apple-input w-full px-3.5"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Parking Info</label>
            <input
              value={venueForm.parking_info}
              onChange={(e) => setVenueForm({ ...venueForm, parking_info: e.target.value })}
              className="apple-input w-full px-3.5"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Venue Description</label>
            <textarea
              rows={3}
              value={venueForm.description}
              onChange={(e) => setVenueForm({ ...venueForm, description: e.target.value })}
              className="apple-input w-full p-3.5"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Booking Terms</label>
            <textarea
              rows={2}
              value={venueForm.terms}
              onChange={(e) => setVenueForm({ ...venueForm, terms: e.target.value })}
              className="apple-input w-full p-3.5"
            />
          </div>

          {/* Facilities Tag Editor */}
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[#1D1D1F]">Facilities</label>
            <div className="flex flex-wrap gap-2">
              {venueForm.facilities.map((fac) => (
                <span
                  key={fac}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-3 py-1 text-xs font-semibold text-[#1D1D1F]"
                >
                  {fac}
                  <button
                    type="button"
                    aria-label={`Remove ${fac}`}
                    onClick={() => removeFacility(fac)}
                    className="text-[#6E6E73] hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                placeholder="Add facility (e.g. Valet Parking)"
                value={newFacility}
                onChange={(e) => setNewFacility(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFacility();
                  }
                }}
                className="apple-input flex-1 px-3.5"
              />
              <button
                type="button"
                onClick={addFacility}
                className="rounded-xl bg-[#1D1D1F] px-4 text-xs font-bold text-white hover:bg-[#E11D48]"
              >
                Add
              </button>
            </div>
          </div>

          {/* Active Halls Selector & Pricing Editor */}
          <div className="rounded-2xl border border-[#E5E5EA] bg-[#F5F5F7]/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6E6E73]">
                Active Halls ({hallsList.length}) — Select to Edit
              </p>
            </div>
            {hallsList.length > 0 && (
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {hallsList.map((h) => {
                  const selected = String(h.id) === String(targetHall?.id);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setSelectedHallId(h.id)}
                      className={`rounded-xl border p-3 text-left transition ${
                        selected
                          ? 'border-[#1D1D1F] bg-[#1D1D1F] text-white shadow-xs'
                          : 'border-[#E5E5EA] bg-white text-[#1D1D1F] hover:border-[#1D1D1F]'
                      }`}
                    >
                      <p className="truncate text-xs font-bold">{h.name}</p>
                      <p
                        className={`mt-0.5 text-[11px] tabular-nums ${
                          selected ? 'text-white/75' : 'text-[#6E6E73]'
                        }`}
                      >
                        {h.type} · {h.capacity} guests · Rs. {Number(h.base_price).toLocaleString()}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Hall Name *</label>
                <input
                  required
                  value={hallForm.name}
                  onChange={(e) => setHallForm({ ...hallForm, name: e.target.value })}
                  className="apple-input w-full px-3.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Hall Type *</label>
                <AppleSelect
                  value={hallForm.type}
                  onChange={(val) => setHallForm({ ...hallForm, type: val })}
                  options={[
                    { value: 'Hall', label: 'Hall' },
                    { value: 'Marquee', label: 'Marquee' },
                    { value: 'Lawn', label: 'Lawn' },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Max Capacity *</label>
                <input
                  required
                  type="number"
                  min={20}
                  value={hallForm.capacity}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  onChange={(e) => {
                    if (e.target.value.startsWith('-')) return;
                    setHallForm({ ...hallForm, capacity: e.target.value });
                  }}
                  className="apple-input w-full px-3.5 tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Base Rent (PKR) *</label>
                <input
                  required
                  type="number"
                  min={1000}
                  value={hallForm.base_price}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  onChange={(e) => {
                    if (e.target.value.startsWith('-')) return;
                    setHallForm({ ...hallForm, base_price: e.target.value });
                  }}
                  className="apple-input w-full px-3.5 tabular-nums"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-rose flex w-full items-center justify-center gap-2 text-sm disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving Changes...' : 'Save Venue & Hall Changes'}</span>
          </button>
        </form>
      )}

      {/* TAB 2: EDIT EVENT MENUS */}
      {tab === 'menus' && (
        <div className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {EVENT_TYPES.map((type) => {
              const active = menuEventType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMenuEventType(type)}
                  className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>

          <div className="space-y-3">
            {currentMenus.map((m, idx) => (
              <div key={m.id} className="rounded-2xl border border-[#E5E5EA] bg-white p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-[#6E6E73]">
                      Menu Title
                    </label>
                    <input
                      value={m.label}
                      onChange={(e) => updateMenuItem(idx, { label: e.target.value })}
                      className="apple-input w-full px-3"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#6E6E73]">
                      Per Head (PKR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={m.perHead}
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                      }}
                      onChange={(e) => {
                        if (e.target.value.startsWith('-')) return;
                        updateMenuItem(idx, { perHead: Number(e.target.value) || 0 });
                      }}
                      className="apple-input w-full px-3 tabular-nums"
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex items-end gap-2">
                  <div className="flex-1">
                    <label className="mb-1 block text-[11px] font-bold text-[#6E6E73]">
                      Dishes &amp; Description
                    </label>
                    <input
                      value={m.desc}
                      onChange={(e) => updateMenuItem(idx, { desc: e.target.value })}
                      className="apple-input w-full px-3"
                    />
                  </div>
                  {currentMenus.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove menu"
                      onClick={() => removeMenuItem(idx)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addMenuItem}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F5F7] px-4 py-2 text-xs font-bold text-[#1D1D1F] hover:bg-[#EBEBF0]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Menu Option
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetMenus(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#6E6E73] ring-1 ring-[#E5E5EA] hover:text-[#1D1D1F]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
              {menusDirty && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                  Unsaved changes
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSaveMenus}
              className="btn-rose inline-flex items-center gap-2 px-6 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              Save {menuEventType} Menus
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: OWNER BOOKINGS & CANCELLATIONS */}
      {tab === 'bookings' && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[#6E6E73]">
              Active Bookings for Your Halls ({ownerBookings.length})
            </p>
            <Link to="/bookings" className="text-xs font-bold text-[#E11D48] hover:underline">
              Open Full Calendar →
            </Link>
          </div>

          {loadingBookings ? (
            <p className="py-8 text-center text-xs text-[#6E6E73]">Loading your bookings...</p>
          ) : ownerBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D2D2D7] p-8 text-center text-xs text-[#6E6E73]">
              No bookings yet for your venue.
            </div>
          ) : (
            <div className="space-y-3">
              {ownerBookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E5EA] bg-white p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#1D1D1F]">
                        {b.customer?.name || 'Customer'}
                      </span>
                      <span className="rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-[10px] font-bold text-[#1D1D1F]">
                        {b.booking_code}
                      </span>
                      {b.event_type && (
                        <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[10px] font-bold text-[#E11D48]">
                          {b.event_type}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#6E6E73] tabular-nums">
                      {b.event_date?.slice(0, 10)} · {b.time_slot} · {b.guest_count} guests
                      {b.menu_name ? ` · ${b.menu_name}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#1D1D1F] tabular-nums">
                      Rs. {Number(b.owner_share ?? b.total_amount).toLocaleString()}
                    </span>

                    {b.status === 'Pending Payment' && (
                      <button
                        type="button"
                        onClick={() => handleConfirmBooking(b.id)}
                        className="rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                      >
                        Confirm
                      </button>
                    )}

                    {(b.status === 'Confirmed' || b.status === 'Pending Payment') && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(b.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100"
                      >
                        <Ban className="h-3 w-3" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Reset Menus Confirmation Dialog */}
      <ConfirmDialog
        open={confirmResetMenus}
        variant="danger"
        title="Reset all event menus?"
        description="This will restore all Mehndi, Baraat, Walima, Birthday Party, and Nikah menus back to their default packages and prices."
        confirmLabel="Yes, Reset Menus"
        cancelLabel="Keep Custom Menus"
        onClose={() => setConfirmResetMenus(false)}
        onConfirm={handleResetMenus}
      />

      {/* Cancel Booking Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmCancelId)}
        variant="warning"
        title="Cancel customer booking?"
        description={(() => {
          const target = ownerBookings.find((b) => b.id === confirmCancelId);
          return target
            ? `Are you sure you want to cancel booking ${target.booking_code} for ${target.customer?.name || 'Customer'}? The calendar slot will be released.`
            : 'Are you sure you want to cancel this booking?';
        })()}
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        onClose={() => setConfirmCancelId(null)}
        onConfirm={() => {
          if (confirmCancelId) handleCancelBooking(confirmCancelId);
        }}
      />
    </div>
  );
}
