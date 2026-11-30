import React, { useEffect, useState, useCallback } from 'react';
import { Plus, ShoppingCart, CheckCircle2, Circle, Trash2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Modal, ConfirmDialog, DemoBadge } from '../components/Modal';
import { SmartImage } from '../components/SmartImage';

const GROCERY_IMAGES: Record<string, string> = {
  Fruits: '/assets/grocery/fruits.jpg',
  Vegetables: '/assets/grocery/vegetables.jpg',
  Dairy: '/assets/grocery/dairy.jpg',
  Bakery: '/assets/grocery/bakery.jpg',
  Snacks: '/assets/grocery/snacks.jpg',
  Beverages: '/assets/grocery/beverages.jpg',
  Household: '/assets/grocery/household.jpg',
  Other: '/assets/grocery/vegetables.jpg',
};

function getItemImage(name: string, category: string): string {
  const n = (name || '').toLowerCase();
  if (n.includes('avocado')) return '/assets/grocery/avocados.jpg';
  if (n.includes('banana')) return '/assets/grocery/bananas.jpg';
  if (n.includes('apple')) return '/assets/grocery/apples.jpg';
  if (n.includes('almond') || n.includes('nut')) return '/assets/grocery/snacks.jpg';
  if (n.includes('coffee') || n.includes('tea')) return '/assets/grocery/beverages.jpg';
  if (n.includes('bread') || n.includes('bun')) return '/assets/grocery/bakery.jpg';
  if (n.includes('dish') || n.includes('soap') || n.includes('clean')) return '/assets/grocery/household.jpg';
  return GROCERY_IMAGES[category] || GROCERY_IMAGES.Other;
}

const CATEGORIES = ['Fruits', 'Vegetables', 'Dairy', 'Snacks', 'Beverages', 'Household', 'Other'];

export function GroceriesPage() {
  const { showToast } = useApp();
  const navigate = useNavigate();
  const [lists, setLists] = useState<any[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemCat, setItemCat] = useState('Vegetables');
  const [itemPriority, setItemPriority] = useState('medium');

  const [newListOpen, setNewListOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [deleteListTarget, setDeleteListTarget] = useState<any>(null);

  const loadLists = useCallback(async () => {
    try {
      const res = await apiFetch<any[]>('/api/groceries/lists');
      setLists(res);
      if (res.length > 0 && (!activeListId || !res.some((l) => l.id === activeListId))) {
        setActiveListId(res[0].id);
      }
    } catch (e: any) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeListId, showToast]);

  useEffect(() => {
    loadLists();
  }, [loadLists]);

  const activeList = lists.find((l) => l.id === activeListId) || lists[0];
  const items = activeList?.items || [];
  const purchasedCount = items.filter((i: any) => i.purchased).length;
  const totalCount = items.length;
  const pct = totalCount > 0 ? Math.round((purchasedCount / totalCount) * 100) : 0;

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !activeList) return;
    try {
      await apiFetch('/api/groceries/items', {
        method: 'POST',
        body: JSON.stringify({
          list_id: activeList.id,
          name: itemName.trim(),
          quantity: itemQty || '1',
          category: itemCat,
          priority: itemPriority,
        }),
      });
      setItemName('');
      setItemQty('1');
      loadLists();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const togglePurchased = async (item: any) => {
    await apiFetch(`/api/groceries/items/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ purchased: !item.purchased }),
    });
    loadLists();
  };

  const deleteItem = async (itemId: string) => {
    await apiFetch(`/api/groceries/items/${itemId}`, { method: 'DELETE' });
    loadLists();
  };

  const createList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    const created = await apiFetch<any>('/api/groceries/lists', {
      method: 'POST',
      body: JSON.stringify({ name: newListName.trim(), is_reusable: 1 }),
    });
    setNewListName('');
    setNewListOpen(false);
    await loadLists();
    setActiveListId(created.id);
    showToast('Grocery list created');
  };

  const deleteList = async () => {
    if (!deleteListTarget) return;
    await apiFetch(`/api/groceries/lists/${deleteListTarget.id}`, { method: 'DELETE' });
    showToast('List deleted');
    loadLists();
  };

  return (
    <div className="space-y-6">
      {/* Attractive Sunlit Grocery Hero Banner + Floating Summary Cards */}
      <div className="relative rounded-[20px] overflow-hidden border border-[#E8EEE9] bg-white shadow-subtle">
        <div className="relative h-48 sm:h-52 w-full overflow-hidden">
          <SmartImage
            src="/assets/grocery/grocery-hero.jpg"
            alt="Fresh organic produce and sunlit kitchen market"
            eager
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#202923]/25 via-transparent to-transparent" />
          <div className="absolute inset-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="bg-white/90 backdrop-blur-md px-4 py-2.5 rounded-[14px] border border-[#E8EEE9] shadow-subtle self-start">
              <h2 className="text-xl sm:text-2xl font-bold text-[#202923]">Grocery Manager</h2>
              <p className="text-xs sm:text-sm text-[#77827B] mt-0.5">
                Organize weekly essentials and reusable shopping lists
              </p>
            </div>
            <div className="flex items-center gap-2.5 self-start">
              <button onClick={() => navigate('/assistant')} className="lp-btn-secondary bg-white/95 backdrop-blur-md border border-[#E8EEE9] shadow-subtle">
                <Sparkles className="w-4 h-4" /> AI Suggest List
              </button>
              <button onClick={() => setNewListOpen(true)} className="lp-btn-primary shadow-subtle">
                <Plus className="w-4 h-4" /> New List
              </button>
            </div>
          </div>
        </div>

        {/* Floating Summary Strip */}
        <div className="relative -mt-10 px-4 sm:px-6 pb-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="bg-white/95 backdrop-blur-sm border border-[#E8EEE9] rounded-[14px] p-4 shadow-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#77827B]">
                {activeList ? activeList.name : 'Weekly Progress'}
              </span>
              <span className="text-xs font-bold text-[#25866B]">{pct}%</span>
            </div>
            <div className="text-sm font-bold text-[#202923] mt-1">
              {purchasedCount} of {totalCount} items purchased
            </div>
            <div className="w-full h-2 bg-[#EFF8F2] rounded-full overflow-hidden mt-2.5">
              <div className="h-full bg-[#25866B] rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <div className="bg-white/95 backdrop-blur-sm border border-[#E8EEE9] rounded-[14px] p-4 shadow-subtle">
            <div className="text-xs font-medium text-[#77827B]">Active Lists</div>
            <div className="text-xl font-bold text-[#202923] mt-1">{lists.length}</div>
            <div className="text-xs text-[#77827B] mt-0.5">Reusable &amp; weekly templates</div>
          </div>

          <div className="bg-white/95 backdrop-blur-sm border border-[#E8EEE9] rounded-[14px] p-4 shadow-subtle">
            <div className="text-xs font-medium text-[#77827B]">Remaining Items</div>
            <div className="text-xl font-bold text-[#202923] mt-1">{Math.max(0, totalCount - purchasedCount)}</div>
            <div className="text-xs text-[#77827B] mt-0.5">
              {totalCount - purchasedCount === 0 && totalCount > 0 ? 'All essentials picked up' : 'Pending in current list'}
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="lp-card p-8 text-center text-sm text-[#77827B]">Loading grocery lists...</div>
      ) : lists.length === 0 ? (
        <div className="lp-card p-12 text-center">
          <ShoppingCart className="w-8 h-8 text-[#77827B]/50 mx-auto mb-2" />
          <p className="text-sm font-medium text-[#202923]">No grocery lists yet</p>
          <button onClick={() => setNewListOpen(true)} className="lp-btn-primary mt-4">Create Weekly List</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Lists Sidebar */}
          <div className="space-y-3">
            {lists.map((l) => {
              const lDone = l.items.filter((i: any) => i.purchased).length;
              return (
                <div
                  key={l.id}
                  onClick={() => setActiveListId(l.id)}
                  className={`lp-card p-4 cursor-pointer transition-all ${
                    activeList?.id === l.id ? 'border-[#25866B] bg-[#EFF8F2]/50' : 'hover:bg-[#F8FAF8]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-[#202923]">{l.name}</div>
                    <DemoBadge isDemo={l.is_demo} />
                  </div>
                  <div className="text-xs text-[#77827B] mt-1">
                    {lDone} of {l.items.length} items purchased
                  </div>
                </div>
              );
            })}

            {/* Fresh Produce Kraft Bag Visual */}
            <div className="hidden lg:block lp-card overflow-hidden bg-[#EFF8F2]/50">
              <div className="aspect-[4/5] w-full overflow-hidden">
                <SmartImage
                  src="/assets/grocery/grocery-bag.jpg"
                  alt="Fresh groceries and produce in a paper bag"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-3.5">
                <div className="text-xs font-semibold text-[#202923]">Fresh Weekly Essentials</div>
                <div className="text-[11px] text-[#77827B] mt-0.5">Track quantities &amp; check off items as you shop.</div>
              </div>
            </div>
          </div>

          {/* Active List */}
          {activeList && (
            <div className="lg:col-span-3 space-y-5">
              {/* Progress Card */}
              <div className="lp-card p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#202923]">{activeList.name}</h3>
                    <p className="text-xs text-[#77827B] mt-0.5">
                      {purchasedCount} of {totalCount} items purchased.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#25866B]">{pct}%</span>
                    <button
                      onClick={() => setDeleteListTarget(activeList)}
                      className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="w-full h-2.5 bg-[#EFF8F2] rounded-full overflow-hidden mt-3">
                  <div
                    className="h-full bg-[#25866B] rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Quick Add Item */}
              <form onSubmit={handleAddItem} className="lp-card p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Add item (e.g., Avocados)"
                  className="lp-input sm:col-span-2 py-2 text-xs"
                  required
                />
                <input
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  placeholder="Qty (e.g., 500g)"
                  className="lp-input py-2 text-xs"
                />
                <select value={itemCat} onChange={(e) => setItemCat(e.target.value)} className="lp-input py-2 text-xs">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <button type="submit" className="lp-btn-primary py-2 text-xs">
                  <Plus className="w-3.5 h-3.5" /> Add Item
                </button>
              </form>

              {/* Items List */}
              <div className="lp-card overflow-hidden">
                {items.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#77827B]">No items in this list yet.</div>
                ) : (
                  <div className="divide-y divide-[#E8EEE9]">
                    {items.map((it: any) => (
                      <div key={it.id} className="p-3 flex items-center justify-between gap-3 hover:bg-[#F8FAF8]">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            onClick={() => togglePurchased(it)}
                            className="text-[#77827B] hover:text-[#25866B] shrink-0"
                          >
                            {it.purchased ? (
                              <CheckCircle2 className="w-5 h-5 text-[#25866B]" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </button>
                          <SmartImage
                            src={getItemImage(it.name, it.category)}
                            alt={it.name}
                            className="w-9 h-9 rounded-[10px] object-cover border border-[#E8EEE9] bg-[#F8FAF8] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`text-sm font-medium ${it.purchased ? 'text-[#77827B]' : 'text-[#202923]'}`}>
                                {it.name}
                              </span>
                              {Boolean(it.purchased) && (
                                <span className="lp-badge bg-[#EFF8F2] text-[#25866B] text-[10px]">
                                  Purchased
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#77827B]">
                              Qty: {it.quantity} • {it.category}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteItem(it.id)}
                          className="p-1.5 rounded-lg text-[#77827B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <Modal open={newListOpen} onClose={() => setNewListOpen(false)} title="Create Grocery List">
        <form onSubmit={createList} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">List Name *</label>
            <input value={newListName} onChange={(e) => setNewListName(e.target.value)} placeholder="e.g., Weekend Party Supplies" className="lp-input" required />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setNewListOpen(false)} className="lp-btn-outline">Cancel</button>
            <button type="submit" className="lp-btn-primary">Create List</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteListTarget}
        onClose={() => setDeleteListTarget(null)}
        onConfirm={deleteList}
        title="Delete Grocery List"
        message={`Delete "${deleteListTarget?.name}" and all its items?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
