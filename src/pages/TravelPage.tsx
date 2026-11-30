import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Plane, MapPin, Users, Calendar, CheckSquare, Square, Trash2, Hotel, Car } from 'lucide-react';
import { apiFetch, formatCurrency, formatDate } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

function getDestinationImage(destination: string): { src: string; alt: string } {
  const d = (destination || '').toLowerCase();
  if (d.includes('bangalore') || d.includes('bengaluru') || d.includes('city') || d.includes('mumbai') || d.includes('delhi')) {
    return { src: '/assets/travel/bangalore-city.jpg', alt: `Tree-lined city avenue in ${destination}` };
  }
  if (d.includes('beach') || d.includes('goa') || d.includes('island') || d.includes('coast') || d.includes('andaman')) {
    return { src: '/assets/travel/goa-beach.jpg', alt: `Sunlit coastal beach in ${destination}` };
  }
  if (d.includes('road') || d.includes('drive') || d.includes('highway') || d.includes('nilgiri') || d.includes('ooty')) {
    return { src: '/assets/travel/nilgiri-road.jpg', alt: `Scenic mountain road in ${destination}` };
  }
  return { src: '/assets/travel/coorg-mountains.jpg', alt: `Misty green mountains in ${destination}` };
}

const TRAVEL_INSPIRATION = [
  {
    destination: 'Bangalore, India',
    title: 'Garden City & Cafes',
    subtitle: '3 days • Parks, coffee roasteries & boutiques',
    image: '/assets/travel/bangalore-city.jpg',
    preferences: 'Cafes, parks, relaxed pace',
  },
  {
    destination: 'Coorg & Chikmagalur',
    title: 'Misty Mountain Lakes',
    subtitle: '3–4 days • Coffee estates & highland trails',
    image: '/assets/travel/coorg-mountains.jpg',
    preferences: 'Mountains, nature trails, homestays',
  },
  {
    destination: 'Goa Coastline',
    title: 'Calm Coastal Escape',
    subtitle: '3 days • Quiet beaches & seaside dining',
    image: '/assets/travel/goa-beach.jpg',
    preferences: 'Beaches, sunset walks, seafood',
  },
  {
    destination: 'Nilgiri Scenic Drive',
    title: 'Lush Hill Road Trip',
    subtitle: '2–3 days • Winding scenic drives & viewpoints',
    image: '/assets/travel/nilgiri-road.jpg',
    preferences: 'Road trip, viewpoints, botanical gardens',
  },
];

export function TravelPage() {
  const { user, showToast } = useApp();
  const [trips, setTrips] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const [form, setForm] = useState({
    title: '',
    destination: '',
    start_date: '',
    end_date: '',
    budget: '',
    travelers: 2,
    preferences: '',
  });

  const loadTrips = useCallback(async () => {
    try {
      const res = await apiFetch<any[]>('/api/trips');
      setTrips(res);
      if (res.length > 0 && !selectedId) setSelectedId(res[0].id);
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedId, showToast]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<any>('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          budget: Number(form.budget || 0),
          travelers: Number(form.travelers || 1),
          generate_ai: true,
        }),
      });
      showToast('Trip itinerary generated and saved');
      setModalOpen(false);
      setForm({ title: '', destination: '', start_date: '', end_date: '', budget: '', travelers: 2, preferences: '' });
      setTrips((prev) => [...prev, created]);
      setSelectedId(created.id);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const toggleChecklist = async (trip: any, idx: number) => {
    let list: Array<{ item: string; done: boolean }> = [];
    try {
      list = JSON.parse(trip.checklist || '[]');
    } catch {
      list = [];
    }
    list[idx] = { ...list[idx], done: !list[idx].done };
    const updated = await apiFetch<any>(`/api/trips/${trip.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ checklist: list }),
    });
    setTrips((prev) => prev.map((t) => (t.id === trip.id ? updated : t)));
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/trips/${deleteTarget.id}`, { method: 'DELETE' });
    showToast('Trip deleted');
    const rem = trips.filter((t) => t.id !== deleteTarget.id);
    setTrips(rem);
    if (selectedId === deleteTarget.id) setSelectedId(rem[0]?.id || null);
  };

  const currency = user?.currency || 'INR';
  const dateFormat = user?.date_format || 'DD/MM/YYYY';
  const activeTrip = trips.find((t) => t.id === selectedId) || trips[0];

  let itinerary: Array<{ day: number; title: string; activities: string[] }> = [];
  let checklist: Array<{ item: string; done: boolean }> = [];
  if (activeTrip) {
    try { itinerary = JSON.parse(activeTrip.itinerary || '[]'); } catch { itinerary = []; }
    try { checklist = JSON.parse(activeTrip.checklist || '[]'); } catch { checklist = []; }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202923]">Travel Planner</h2>
          <p className="text-xs text-[#77827B] mt-0.5">Plan itineraries, estimated budgets, and travel checklists</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="lp-btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Plan New Trip
        </button>
      </div>

      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading trips...</div>
      ) : trips.length === 0 ? (
        <div className="lp-card p-12 text-center">
          <Plane className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#202923]">No trips planned yet</p>
          <p className="text-xs text-[#77827B] mt-1">Click &quot;Plan New Trip&quot; to generate a structured itinerary.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Trip List */}
          <div className="space-y-3">
            {trips.map((t) => {
              const img = getDestinationImage(t.destination);
              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`lp-card overflow-hidden cursor-pointer transition-all ${
                    activeTrip?.id === t.id ? 'border-[#25866B] ring-1 ring-[#25866B]/20 bg-[#EFF8F2]/40' : 'hover:bg-[#F8FAF8]'
                  }`}
                >
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#EFF8F2]">
                    <SmartImage src={img.src} alt={img.alt} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-[#202923]">{t.title}</div>
                      <DemoBadge isDemo={t.is_demo} />
                    </div>
                    <div className="text-xs text-[#77827B] mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {t.destination}
                    </div>
                    <div className="text-[11px] text-[#77827B] mt-1">
                      {formatDate(t.start_date, dateFormat)} – {formatDate(t.end_date, dateFormat)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Trip Details */}
          {activeTrip && (
            <div className="lg:col-span-3 space-y-5">
              {/* Overview Card with 16:9 Destination Header */}
              <div className="lp-card overflow-hidden">
                <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-[#EFF8F2]">
                  <SmartImage
                    src={getDestinationImage(activeTrip.destination).src}
                    alt={getDestinationImage(activeTrip.destination).alt}
                    eager
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#202923]/60 via-[#202923]/15 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3 text-white">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg sm:text-xl font-bold">{activeTrip.title}</h3>
                        <DemoBadge isDemo={activeTrip.is_demo} />
                      </div>
                      <div className="flex items-center gap-4 text-xs text-white/90 mt-1.5 flex-wrap">
                        <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {activeTrip.destination}</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {formatDate(activeTrip.start_date, dateFormat)} – {formatDate(activeTrip.end_date, dateFormat)}</span>
                        <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {activeTrip.travelers} Traveler{activeTrip.travelers > 1 ? 's' : ''}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setDeleteTarget(activeTrip)}
                      className="p-2 rounded-lg bg-white/90 text-[#202923] hover:text-[#DC2626] transition-colors"
                      aria-label="Delete trip"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="p-6 pt-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-[12px] bg-[#F8FAF8]">
                      <div className="text-[11px] text-[#77827B]">Target Budget</div>
                      <div className="text-base font-bold text-[#202923] mt-0.5">
                        {activeTrip.budget > 0 ? formatCurrency(activeTrip.budget, currency) : 'Flexible'}
                      </div>
                    </div>
                    <div className="p-3 rounded-[12px] bg-[#EFF8F2]">
                      <div className="text-[11px] text-[#25866B]">Estimated Cost (Estimate Only)</div>
                      <div className="text-base font-bold text-[#202923] mt-0.5">
                        ~{formatCurrency(activeTrip.estimated_cost, currency)}
                      </div>
                    </div>
                    <div className="p-3 rounded-[12px] bg-[#F8FAF8]">
                      <div className="text-[11px] text-[#77827B]">Preferences</div>
                      <div className="text-xs font-medium text-[#202923] mt-1">{activeTrip.preferences || 'Standard'}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    <div className="p-3 rounded-[12px] border border-[#E8EEE9] flex items-center gap-3">
                      <SmartImage
                        src="/assets/travel/boutique-hotel.jpg"
                        alt="Boutique hotel room preview"
                        className="w-16 h-12 rounded-[8px] object-cover shrink-0 border border-[#E8EEE9]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#202923] flex items-center gap-1.5">
                          <Hotel className="w-3.5 h-3.5 text-[#25866B]" /> Accommodation
                        </div>
                        <div className="text-xs text-[#77827B] mt-0.5">{activeTrip.hotel_details}</div>
                      </div>
                    </div>
                    <div className="p-3 rounded-[12px] border border-[#E8EEE9] flex items-start gap-2.5">
                      <Car className="w-4 h-4 text-[#25866B] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-semibold text-[#202923]">Transport</div>
                        <div className="text-xs text-[#77827B] mt-0.5">{activeTrip.transport_details}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Day-by-Day Itinerary & Checklist */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="md:col-span-2 lp-card p-5 space-y-4">
                  <h4 className="text-sm font-semibold text-[#202923]">Day-by-Day Itinerary</h4>
                  {itinerary.map((day) => (
                    <div key={day.day} className="p-3.5 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9]">
                      <div className="text-xs font-semibold text-[#25866B]">Day {day.day} — {day.title}</div>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#202923]">
                        {day.activities.map((act, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#25866B] mt-1.5 shrink-0" />
                            <span>{act}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="lp-card p-5">
                  <h4 className="text-sm font-semibold text-[#202923] mb-3">Travel Checklist</h4>
                  <div className="space-y-2.5">
                    {checklist.map((c, idx) => (
                      <button
                        key={idx}
                        onClick={() => toggleChecklist(activeTrip, idx)}
                        className="w-full flex items-start gap-2.5 text-left text-xs p-2 rounded-lg hover:bg-[#F8FAF8] transition-colors"
                      >
                        {c.done ? (
                          <CheckSquare className="w-4 h-4 text-[#25866B] shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-[#77827B] shrink-0" />
                        )}
                        <span className={c.done ? 'line-through text-[#77827B]' : 'text-[#202923]'}>{c.item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Travel Inspiration Section */}
      <div className="space-y-3 pt-2">
        <div>
          <h3 className="text-base font-semibold text-[#202923]">Destination Inspiration</h3>
          <p className="text-xs text-[#77827B]">Pick a curated getaway to draft a structured itinerary</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {TRAVEL_INSPIRATION.map((item) => (
            <div
              key={item.destination}
              onClick={() => {
                setForm({ ...form, destination: item.destination, preferences: item.preferences });
                setModalOpen(true);
              }}
              className="lp-card-hover overflow-hidden cursor-pointer group"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-[#EFF8F2]">
                <SmartImage
                  src={item.image}
                  alt={item.destination}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <div className="text-xs font-semibold text-[#25866B]">{item.destination}</div>
                <div className="text-sm font-bold text-[#202923] mt-0.5">{item.title}</div>
                <div className="text-xs text-[#77827B] mt-1">{item.subtitle}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Plan New Trip" subtitle="AI will generate a structured itinerary & budget estimate">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Destination *</label>
              <input value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="e.g., Bangalore" className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Trip Title (optional)</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Weekend Getaway" className="lp-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Start Date *</label>
              <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">End Date *</label>
              <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="lp-input" required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Budget ({currency})</label>
              <input type="number" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder="25000" className="lp-input" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Travelers</label>
              <input type="number" min={1} value={form.travelers} onChange={(e) => setForm({ ...form, travelers: Number(e.target.value) })} className="lp-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferences</label>
            <input value={form.preferences} onChange={(e) => setForm({ ...form, preferences: e.target.value })} placeholder="Cafes, nature, museums..." className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">Generate Trip Plan</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Trip"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
