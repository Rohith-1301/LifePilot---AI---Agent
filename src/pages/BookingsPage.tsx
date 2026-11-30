import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CalendarCheck, MapPin, Pencil, Trash2 } from 'lucide-react';
import { apiFetch, formatCurrency } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const BOOKING_IMAGES: Record<string, string> = {
  Restaurant: '/assets/bookings/anniversary-restaurant.jpg',
  Hotel: '/assets/travel/boutique-hotel.jpg',
  Appointment: '/assets/bookings/dental-clinic.jpg',
  Service: '/assets/bookings/dental-clinic.jpg',
  Event: '/assets/bookings/event-venue.jpg',
};

const CATEGORIES = ['Appointment', 'Restaurant', 'Hotel', 'Event', 'Service'];

export function BookingsPage() {
  const { user, showToast } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Appointment',
    provider: '',
    date_time: '',
    location: '',
    confirmation_ref: '',
    status: 'confirmed',
    estimated_amount: '',
    notes: '',
  });

  const loadBookings = useCallback(async () => {
    try {
      setBookings(await apiFetch<any[]>('/api/bookings'));
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', category: 'Appointment', provider: '', date_time: '', location: '', confirmation_ref: '', status: 'confirmed', estimated_amount: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (b: any) => {
    setEditing(b);
    setForm({
      name: b.name,
      category: b.category,
      provider: b.provider,
      date_time: b.date_time,
      location: b.location || '',
      confirmation_ref: b.confirmation_ref || '',
      status: b.status,
      estimated_amount: String(b.estimated_amount || ''),
      notes: b.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...form, estimated_amount: Number(form.estimated_amount || 0) };
      if (editing) {
        await apiFetch(`/api/bookings/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Booking updated');
      } else {
        await apiFetch('/api/bookings', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Booking added');
      }
      setModalOpen(false);
      loadBookings();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/bookings/${deleteTarget.id}`, { method: 'DELETE' });
    showToast('Booking deleted');
    loadBookings();
  };

  const currency = user?.currency || 'INR';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#202923]">Bookings Manager</h2>
          <p className="text-xs text-[#77827B] mt-0.5">Restaurants, hotels, appointments, and service reservations</p>
        </div>
        <button onClick={openNew} className="lp-btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" /> Add Booking
        </button>
      </div>

      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="lp-card p-12 text-center">
          <CalendarCheck className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#202923]">No bookings recorded</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {bookings.map((b) => (
            <div key={b.id} className="lp-card overflow-hidden flex flex-col justify-between">
              <div>
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#F8FAF8] border-b border-[#E8EEE9]">
                  <SmartImage
                    src={BOOKING_IMAGES[b.category] || BOOKING_IMAGES.Appointment}
                    alt={`${b.category} - ${b.name}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-semibold text-[#202923]">{b.name}</h3>
                      <DemoBadge isDemo={b.is_demo} />
                    </div>
                    <span className="lp-badge bg-[#EDE9FE] text-[#6D28D9] mt-1.5">{b.category}</span>
                  </div>
                  <span
                    className={`lp-badge capitalize ${
                      b.status === 'confirmed'
                        ? 'bg-[#DFF3E9] text-[#25866B]'
                        : b.status === 'pending'
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#FEE2E2] text-[#B91C1C]'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-[#77827B]">
                  <div>Provider: <span className="text-[#202923] font-medium">{b.provider}</span></div>
                  <div>Date &amp; Time: <span className="text-[#202923] font-medium">{b.date_time.replace('T', ' • ')}</span></div>
                  {b.location && (
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#25866B]" /> {b.location}
                    </div>
                  )}
                  {b.confirmation_ref && <div>Ref: <span className="font-mono text-[#202923]">{b.confirmation_ref}</span></div>}
                  {b.estimated_amount > 0 && <div>Est. Amount: <span className="text-[#202923] font-medium">{formatCurrency(b.estimated_amount, currency)}</span></div>}
                </div>
                {b.notes && <p className="text-xs text-[#77827B] mt-3 bg-[#F8FAF8] p-2.5 rounded-lg">{b.notes}</p>}
                </div>
              </div>

              <div className="flex items-center justify-end gap-1 mx-5 mb-4 mt-4 pt-3 border-t border-[#E8EEE9]">
                <button onClick={() => openEdit(b)} className="p-1.5 rounded-lg text-[#77827B] hover:bg-[#EFF8F2]">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => setDeleteTarget(b)} className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Booking' : 'Add Booking'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Booking Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Dinner Reservation" className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="lp-input">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Provider *</label>
              <input value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} className="lp-input" required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date &amp; Time *</label>
              <input type="datetime-local" value={form.date_time} onChange={(e) => setForm({ ...form, date_time: e.target.value })} className="lp-input" required />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Location</label>
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="lp-input" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Confirmation Ref</label>
              <input value={form.confirmation_ref} onChange={(e) => setForm({ ...form, confirmation_ref: e.target.value })} className="lp-input" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="lp-input">
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="lp-input" />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">{editing ? 'Save Changes' : 'Add Booking'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Booking"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
