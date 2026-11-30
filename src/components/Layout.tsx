import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sparkles,
  CheckSquare,
  Receipt,
  Repeat,
  RefreshCw,
  FileText,
  CalendarCheck,
  Plane,
  ShoppingCart,
  Bell,
  Settings,
  ShieldCheck,
  Search,
  Plus,
  Menu,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
  { to: '/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/bills', label: 'Bills & Payments', icon: Receipt },
  { to: '/subscriptions', label: 'Subscriptions', icon: Repeat },
  { to: '/renewals', label: 'Renewals', icon: RefreshCw },
  { to: '/documents', label: 'Forms & Documents', icon: FileText },
  { to: '/bookings', label: 'Bookings', icon: CalendarCheck },
  { to: '/travel', label: 'Travel Planner', icon: Plane },
  { to: '/groceries', label: 'Grocery Manager', icon: ShoppingCart },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/assistant': 'AI Assistant',
  '/tasks': 'My Tasks',
  '/bills': 'Bills & Payments',
  '/subscriptions': 'Subscriptions',
  '/renewals': 'Renewals Manager',
  '/documents': 'Forms & Documents',
  '/bookings': 'Bookings Manager',
  '/travel': 'Travel Planner',
  '/groceries': 'Grocery Manager',
  '/approvals': 'Approval Center',
  '/notifications': 'Notifications',
  '/settings': 'Settings & Profile',
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, aiMode, unreadCount, pendingApprovalsCount } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const pageTitle = PAGE_TITLES[location.pathname] || 'LifePilot AI';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }
      try {
        const res = await apiFetch<any[]>(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const initials = (user?.name || 'A')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#E8EEE9]">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-[#E8EEE9]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-[11px] bg-[#25866B] flex items-center justify-center shadow-subtle">
            <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L15.5 8.5L22 12L15.5 15.5L12 22L8.5 15.5L2 12L8.5 8.5L12 2Z" />
            </svg>
          </div>
          <div>
            <div className="font-bold text-[15px] tracking-tight text-[#202923] leading-none">LifePilot AI</div>
            <div className="text-[11px] text-[#77827B] mt-1">Less life admin. More life.</div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#77827B] hover:bg-[#F1F7F2]"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#EFF8F2] text-[#25866B]'
                    : 'text-[#77827B] hover:text-[#202923] hover:bg-[#F8FAF8]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#25866B]' : 'text-[#77827B]'}`} />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Section */}
      <div className="px-3 py-3 border-t border-[#E8EEE9] space-y-1">
        <NavLink
          to="/approvals"
          className={({ isActive }) =>
            `flex items-center justify-between px-3 py-2 rounded-[12px] text-sm font-medium transition-all ${
              isActive ? 'bg-[#EFF8F2] text-[#25866B]' : 'text-[#77827B] hover:text-[#202923] hover:bg-[#F8FAF8]'
            }`
          }
        >
          <span className="flex items-center gap-3">
            <ShieldCheck className="w-[18px] h-[18px]" />
            Approvals
          </span>
          {pendingApprovalsCount > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#FEF3C7] text-[#B45309]">
              {pendingApprovalsCount}
            </span>
          )}
        </NavLink>

        <NavLink
          to="/notifications"
          className={({ isActive }) =>
            `flex items-center justify-between px-3 py-2 rounded-[12px] text-sm font-medium transition-all ${
              isActive ? 'bg-[#EFF8F2] text-[#25866B]' : 'text-[#77827B] hover:text-[#202923] hover:bg-[#F8FAF8]'
            }`
          }
        >
          <span className="flex items-center gap-3">
            <Bell className="w-[18px] h-[18px]" />
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-[#DFF3E9] text-[#25866B]">
              {unreadCount}
            </span>
          )}
        </NavLink>

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-[12px] text-sm font-medium transition-all ${
              isActive ? 'bg-[#EFF8F2] text-[#25866B]' : 'text-[#77827B] hover:text-[#202923] hover:bg-[#F8FAF8]'
            }`
          }
        >
          <Settings className="w-[18px] h-[18px]" />
          Settings
        </NavLink>

        {/* User Profile */}
        <div
          onClick={() => navigate('/settings')}
          className="mt-2 flex items-center gap-3 px-3 py-2.5 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9] cursor-pointer hover:bg-[#F1F7F2] transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-[#DFF3E9] text-[#25866B] font-semibold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#202923] truncate">{user?.name || 'Aarav'}</div>
            <div className="text-[11px] text-[#77827B] truncate">
              {aiMode === 'demo' ? 'Demo AI Mode' : 'Live AI Connected'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAF8] text-[#202923]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#202923]/25" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#F8FAF8]/90 backdrop-blur-md border-b border-[#E8EEE9] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-[10px] bg-white border border-[#E8EEE9] text-[#202923]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-lg font-semibold text-[#202923] truncate">{pageTitle}</h1>
          </div>

          {/* Search */}
          <div ref={searchRef} className="relative hidden md:block flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#77827B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              placeholder="Search tasks, bills, renewals, trips..."
              className="w-full bg-white border border-[#E8EEE9] rounded-[12px] pl-9 pr-4 py-2 text-sm text-[#202923] placeholder:text-[#77827B]/70 focus:outline-none focus:ring-2 focus:ring-[#25866B]/20 focus:border-[#25866B]"
            />
            {searchOpen && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-[#E8EEE9] rounded-[14px] shadow-card overflow-hidden z-40">
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#77827B]">No matching records found.</div>
                ) : (
                  <div className="divide-y divide-[#E8EEE9]">
                    {searchResults.map((r, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          navigate(r.link);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#F1F7F2] flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#202923] truncate">{r.title}</div>
                          <div className="text-xs text-[#77827B] truncate">{r.subtitle}</div>
                        </div>
                        <span className="lp-badge bg-[#EFF8F2] text-[#25866B] shrink-0">{r.type}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <button
                onClick={() => setQuickAddOpen((v) => !v)}
                className="lp-btn-primary py-2 px-3.5"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Quick Add</span>
              </button>
              {quickAddOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-[#E8EEE9] rounded-[14px] shadow-card py-1.5 z-40">
                  {[
                    { label: 'Ask AI Assistant', to: '/assistant' },
                    { label: 'New Task', to: '/tasks?new=1' },
                    { label: 'New Bill', to: '/bills?new=1' },
                    { label: 'New Subscription', to: '/subscriptions?new=1' },
                    { label: 'New Renewal', to: '/renewals?new=1' },
                    { label: 'New Booking', to: '/bookings?new=1' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      onClick={() => {
                        setQuickAddOpen(false);
                        navigate(item.to);
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-[#202923] hover:bg-[#F1F7F2] transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => navigate('/notifications')}
              className="relative p-2.5 rounded-[12px] bg-white border border-[#E8EEE9] text-[#77827B] hover:text-[#202923] hover:bg-[#F1F7F2] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#25866B]" />
              )}
            </button>

            <button
              onClick={() => navigate('/settings')}
              className="w-9 h-9 rounded-full bg-[#DFF3E9] text-[#25866B] font-semibold text-xs flex items-center justify-center border border-[#BCE3CE]"
              title={user?.name || 'Profile'}
            >
              {initials}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E8EEE9] flex items-center justify-around py-2 px-1">
        {[
          { to: '/', label: 'Overview', icon: LayoutDashboard },
          { to: '/assistant', label: 'Assistant', icon: Sparkles },
          { to: '/tasks', label: 'Tasks', icon: CheckSquare },
          { to: '/bills', label: 'Bills', icon: Receipt },
          { to: '/groceries', label: 'Groceries', icon: ShoppingCart },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-[10px] text-[11px] font-medium ${
                  isActive ? 'text-[#25866B]' : 'text-[#77827B]'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
