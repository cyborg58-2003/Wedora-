export const EVENT_TYPES = ['Mehndi', 'Baraat', 'Walima', 'Birthday Party', 'Nikah / Other'];

export const EVENT_MENUS = {
  Mehndi: [
    { id: 'mehndi-none', label: 'Venue Only (No Food)', perHead: 0, desc: 'Hall rental without catering' },
    {
      id: 'mehndi-dholki',
      label: 'Dholki Street Chaat & BBQ',
      perHead: 1550,
      desc: 'Gol Gappay, Chicken Tikka, Seekh Kabab, Kashmiri Chai & Jalebi',
    },
    {
      id: 'mehndi-festive',
      label: 'Mehndi Festive Platter',
      perHead: 2150,
      desc: 'Live Chaat Bar, Malai Boti, Biryani, Halwa Puri & Rabri',
    },
    {
      id: 'mehndi-shahi',
      label: 'Shahi Mehndi Dawat',
      perHead: 2800,
      desc: 'Live BBQ, Lahori Karahi, Gol Gappay, Kulfi & Kashmiri Chai',
    },
  ],
  Baraat: [
    { id: 'baraat-none', label: 'Venue Only (No Food)', perHead: 0, desc: 'Hall rental without catering' },
    {
      id: 'baraat-classic',
      label: 'Classic Baraat Menu',
      perHead: 1950,
      desc: 'Chicken Biryani, Mutton Qorma, Roghni Naan, Raita & Kheer',
    },
    {
      id: 'baraat-grand',
      label: 'Grand Baraat Dawat',
      perHead: 2650,
      desc: 'Mutton Kunna, Malai Boti, Kabuli Pulao, Live Naan & Gulab Jamun',
    },
    {
      id: 'baraat-shahi',
      label: 'Shahi Baraat Royal',
      perHead: 3450,
      desc: 'Whole Mutton Roast, Mutton Karahi, Live BBQ & 4 Desserts',
    },
  ],
  Walima: [
    { id: 'walima-none', label: 'Venue Only (No Food)', perHead: 0, desc: 'Hall rental without catering' },
    {
      id: 'walima-classic',
      label: 'Elegant Walima Menu',
      perHead: 1850,
      desc: 'Mutton Pulao, Chicken Roast, Shahi Tukray & Mint Raita',
    },
    {
      id: 'walima-exec',
      label: 'Executive Walima Buffet',
      perHead: 2550,
      desc: 'Mutton Roast, Chicken Handi, Afghani Pulao, Live Grill & 3 Desserts',
    },
    {
      id: 'walima-royal',
      label: 'Royal Walima Banquet',
      perHead: 3350,
      desc: 'Whole Lamb Roast, Mutton Biryani, Fried Fish, Mocktails & 5 Desserts',
    },
  ],
  'Birthday Party': [
    { id: 'bday-none', label: 'Venue Only (No Food)', perHead: 0, desc: 'Hall rental without catering' },
    {
      id: 'bday-hitea',
      label: 'Birthday Hi-Tea & Snacks',
      perHead: 1200,
      desc: 'Club Sandwiches, Mini Burgers, Fries, Nuggets, Pastries & Cold Drinks',
    },
    {
      id: 'bday-bbq',
      label: 'Birthday BBQ & Cake Feast',
      perHead: 1950,
      desc: 'Chicken Tikka, Malai Boti, Alfredo Pasta, Biryani & Custom Cake Table',
    },
    {
      id: 'bday-grand',
      label: 'Grand Birthday Dinner',
      perHead: 2600,
      desc: 'Mutton Karahi, Live Grill, Chinese Fried Rice, Mocktails & Dessert Bar',
    },
  ],
  'Nikah / Other': [
    { id: 'other-none', label: 'Venue Only (No Food)', perHead: 0, desc: 'Hall rental without catering' },
    {
      id: 'other-hitea',
      label: 'Nikah Hi-Tea & Dates',
      perHead: 1250,
      desc: 'Club Sandwiches, Samosas, Chicken Patties, Tea & Dessert',
    },
    {
      id: 'other-std',
      label: 'Standard Celebration Menu',
      perHead: 2100,
      desc: 'Chicken Biryani, Mutton Karahi, BBQ & Kheer',
    },
  ],
};

export const CUSTOM_MENU_DISHES = [
  { id: 'biryani', label: 'Chicken / Mutton Biryani', perHead: 450 },
  { id: 'qorma', label: 'Mutton Qorma / Karahi', perHead: 650 },
  { id: 'bbq', label: 'Live BBQ (Tikka & Seekh Kabab)', perHead: 550 },
  { id: 'pulao', label: 'Kabuli / Afghani Pulao', perHead: 480 },
  { id: 'roast', label: 'Chicken Steam Roast', perHead: 420 },
  { id: 'chaat', label: 'Live Chaat & Gol Gappay', perHead: 300 },
  { id: 'naan', label: 'Roghni Naan, Salad & Raita', perHead: 180 },
  { id: 'dessert', label: 'Kheer / Gulab Jamun / Shahi Tukray', perHead: 280 },
  { id: 'drinks', label: 'Mocktails, Soft Drinks & Tea', perHead: 220 },
];

export const ADDON_SERVICES = [
  {
    id: 'decor',
    label: 'Floral Stage & Walkway',
    desc: 'Fresh seasonal florals & backdrop',
    price: 85000,
  },
  {
    id: 'sound',
    label: 'Concert Sound & Lighting',
    desc: 'Ambient uplighting & acoustic rig',
    price: 35000,
  },
  {
    id: 'photo',
    label: 'Bridal Photo Lounge',
    desc: 'Curated studio backdrop & lighting',
    price: 25000,
  },
];

export const AL_AROOS_GALLERY = [
  {
    url: '/images/wedora-hero.jpg',
    caption: 'Al Uroos Grand Ballroom — Crystal Chandeliers & Royal Stage',
  },
  {
    url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
    caption: 'Main Banquet Hall — Luxury Seating for up to 800 Guests',
  },
  {
    url: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',
    caption: 'Evening Reception Setup — Warm Ambient Lighting & Floral Tables',
  },
  {
    url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80',
    caption: 'VIP Dining & Catering Presentation',
  },
];

export const DEFAULT_AL_AROOS_VENUE = {
  id: 1,
  name: 'Al Uroos Grand Hall',
  city: 'Wah Cantt',
  address: 'GT Road, Sector 4, Wah Cantt',
  category: 'Hall',
  typeLabel: 'Grand Ballroom',
  capacity: 800,
  price: 240000,
  rating: '4.94',
  reviews: 128,
  description:
    'Premier luxury marriage hall & banquet destination in Wah Cantt featuring crystal chandeliers, grand bridal suite, valet parking, and curated Pakistani wedding & celebration menus.',
  parking_info: 'Valet parking for 300+ vehicles',
  contact_phone: '+923001234567',
  terms: '25% advance confirms date. Remaining balance due 7 days prior to event.',
  facilities: ['Central AC', 'Valet Parking', 'Bridal Suite', 'Backup Generator', 'Floral Stage', 'Dedicated Catering'],
  badge: 'Admin Verified',
  image: AL_AROOS_GALLERY[0].url,
  images: AL_AROOS_GALLERY,
  halls: [
    {
      id: 1,
      name: 'Al Uroos Grand Hall',
      type: 'Hall',
      capacity: 800,
      base_price: 240000,
      description: 'Crystal chandelier grand ballroom for Mehndi, Baraat, Walima, and Birthday celebrations.',
      working_slots: ['day', 'evening'],
    },
  ],
};

const MENUS_STORAGE_KEY = 'wedora_custom_event_menus';

export function getEventMenus() {
  try {
    const raw = localStorage.getItem(MENUS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...EVENT_MENUS, ...parsed };
      }
    }
  } catch {
    // fallback to defaults
  }
  return EVENT_MENUS;
}

export function saveEventMenus(menus) {
  try {
    localStorage.setItem(MENUS_STORAGE_KEY, JSON.stringify(menus));
  } catch {
    // ignore storage quota
  }
}

export function resetEventMenus() {
  try {
    localStorage.removeItem(MENUS_STORAGE_KEY);
  } catch {
    // ignore
  }
  return EVENT_MENUS;
}

export function resolveMediaUrl(path, fallback = '/images/wedora-hero.jpg') {
  if (!path) return fallback;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('/') || path.startsWith('blob:')) {
    return path;
  }
  const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';
  const origin = apiBase.replace(/\/api\/v1\/?$/, '');
  return `${origin}/storage/${path.replace(/^\/+/, '')}`;
}

export function defaultMenuForEventType(eventType) {
  const all = getEventMenus();
  const list = all[eventType] || all.Baraat;
  return list[1]?.id || list[0].id;
}

export function findMenuById(eventType, menuId) {
  const all = getEventMenus();
  const list = all[eventType] || all.Baraat;
  return list.find((m) => m.id === menuId) || list[1] || list[0];
}
