import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FolderTree,
  Home,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Package,
  Plus,
  QrCode,
  Search,
  Settings,
  Tag as TagIcon,
  Users,
  X,
} from 'lucide-react';
import { logOut } from '../lib/firebase';
import {
  ROLE_LABELS,
  type Asset,
  type Booking,
  type Kit,
  type UserProfile,
  type WorkspaceMember,
  type WorkspaceSummary,
} from '../shared/types';
import { BrandMark, type NavSection } from './ui';

interface AppShellProps {
  user: UserProfile;
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: number;
  currentMember: WorkspaceMember;
  activeSection: NavSection;
  breadcrumb: string[];
  assets?: Asset[];
  kits?: Kit[];
  bookings?: Booking[];
  onNavigate: (section: NavSection) => void;
  onSelectAsset?: (id: number) => void;
  onSelectKit?: (id: number) => void;
  onSelectBooking?: (id: number) => void;
  onSelectWorkspace: (wid: number) => void;
  onOpenNewWorkspace: () => void;
  topAction?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  user,
  workspaces,
  activeWorkspaceId,
  currentMember,
  activeSection,
  breadcrumb,
  assets = [],
  kits = [],
  bookings = [],
  onNavigate,
  onSelectAsset,
  onSelectKit,
  onSelectBooking,
  onSelectWorkspace,
  onOpenNewWorkspace,
  topAction,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('shelf_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const wsMenuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('shelf_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!wsDropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wsMenuRef.current && !wsMenuRef.current.contains(e.target as Node)) {
        setWsDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWsDropdownOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [wsDropdownOpen]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (searchOpen) {
      setSearchQuery('');
      setTimeout(() => searchInputRef.current?.focus(), 30);
    }
  }, [searchOpen]);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];

  const navGroups: Array<{
    title: string;
    items: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      title: 'Utama',
      items: [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'assets', label: 'Assets', icon: Package },
        { id: 'kits', label: 'Kits', icon: Layers },
        { id: 'bookings', label: 'Bookings', icon: CalendarDays },
        { id: 'audits', label: 'Audits', icon: ClipboardCheck },
      ],
    },
    {
      title: 'Operasional',
      items: [
        { id: 'scanner', label: 'QR Scanner', icon: QrCode },
        { id: 'reminders', label: 'Reminders', icon: Bell },
        { id: 'issues', label: 'Issues', icon: AlertTriangle },
        { id: 'reports', label: 'Reports', icon: BarChart3 },
      ],
    },
    {
      title: 'Data Induk & Tim',
      items: [
        { id: 'categories', label: 'Categories', icon: FolderTree },
        { id: 'tags', label: 'Tags', icon: TagIcon },
        { id: 'locations', label: 'Locations', icon: MapPin },
        { id: 'team', label: 'Team', icon: Users },
        { id: 'settings', label: 'Workspace settings', icon: Settings },
      ],
    },
  ];

  const isNavActive = (id: NavSection) => {
    if (activeSection === id) return true;
    if (id === 'assets' && activeSection === 'asset_detail') return true;
    if (id === 'kits' && activeSection === 'kit_detail') return true;
    if (id === 'bookings' && activeSection === 'booking_detail') return true;
    if (id === 'audits' && activeSection === 'audit_detail') return true;
    return false;
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const allNav = navGroups.flatMap((g) => g.items);
    const navMatches = q
      ? allNav.filter((n) => n.label.toLowerCase().includes(q))
      : allNav.slice(0, 5);

    const assetMatches = q
      ? assets
          .filter(
            (a) =>
              a.name.toLowerCase().includes(q) ||
              a.assetTag.toLowerCase().includes(q) ||
              (a.serialNumber ?? '').toLowerCase().includes(q),
          )
          .slice(0, 5)
      : assets.slice(0, 3);

    const kitMatches = q
      ? kits
          .filter((k) => k.name.toLowerCase().includes(q) || k.kitTag.toLowerCase().includes(q))
          .slice(0, 3)
      : [];

    const bookingMatches = q
      ? bookings.filter((b) => b.title.toLowerCase().includes(q)).slice(0, 3)
      : [];

    return { navMatches, assetMatches, kitMatches, bookingMatches };
  }, [searchQuery, assets, kits, bookings]);

  const renderSidebar = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900 border-r border-white/10 text-slate-200">
        {/* Brand + Workspace Switcher */}
        <div className={`border-b border-white/10 ${isCompact ? 'px-2.5 py-3.5' : 'px-4 py-3.5'}`}>
          <div className={`flex items-center ${isCompact ? 'justify-center' : 'justify-between'}`}>
            <button
              type="button"
              onClick={() => {
                onNavigate('home');
                if (isMobileDrawer) setMobileOpen(false);
              }}
              className="flex items-center gap-2.5 text-left"
              title="Shelf Home"
            >
              <BrandMark tone="onDark" showLabel={!isCompact} />
            </button>

            {isMobileDrawer ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            ) : (
              !isCompact && (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                  title="Ciutkan sidebar"
                  aria-label="Ciutkan sidebar"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {isCompact && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="mt-2.5 flex w-full items-center justify-center rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              title="Lebarkan sidebar"
              aria-label="Lebarkan sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          {!isCompact && (
            <div className="relative mt-3" ref={wsMenuRef}>
              <button
                type="button"
                onClick={() => setWsDropdownOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[13px] font-medium text-white hover:bg-white/10 hover:border-white/20 transition-colors"
              >
                <span className="truncate">{activeWs?.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

              {wsDropdownOpen && (
                <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-xl border border-slate-200 bg-white py-1.5 shadow-2xl ring-1 ring-slate-900/10">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        setWsDropdownOpen(false);
                        if (isMobileDrawer) setMobileOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 ${
                        ws.id === activeWorkspaceId ? 'font-semibold text-[#EF6820]' : 'text-slate-700'
                      }`}
                    >
                      <span className="truncate">{ws.name}</span>
                      <span className="text-[11px] text-slate-400 ml-2 shrink-0">{ROLE_LABELS[ws.role]}</span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setWsDropdownOpen(false);
                      if (isMobileDrawer) setMobileOpen(false);
                      onOpenNewWorkspace();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[#EF6820] hover:bg-orange-50/70"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Buat Workspace Baru</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto py-4 space-y-5 ${isCompact ? 'px-2' : 'px-3'}`}>
          {navGroups.map((group) => (
            <div key={group.title}>
              {!isCompact && (
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={isCompact ? item.label : undefined}
                      onClick={() => {
                        onNavigate(item.id);
                        if (isMobileDrawer) setMobileOpen(false);
                      }}
                      className={`flex w-full items-center rounded-xl text-[13px] transition-all whitespace-nowrap ${
                        isCompact ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
                      } ${
                        active
                          ? 'bg-gradient-to-b from-brand-500 to-brand-600 font-semibold text-white shadow-brand'
                          : 'font-normal text-slate-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`}
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User & Role Footer */}
        <div className={`border-t border-white/10 ${isCompact ? 'p-2.5' : 'p-3.5'}`}>
          <div className={`flex items-center ${isCompact ? 'justify-center' : 'justify-between gap-2'}`}>
            {!isCompact && (
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-xs font-semibold text-white ring-2 ring-white/15">
                  {currentMember.displayName
                    .split(' ')
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-white">
                    {currentMember.displayName}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {ROLE_LABELS[currentMember.role]} · {user.email}
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => logOut()}
              title="Keluar akun"
              aria-label="Keluar akun"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const currentTitle = breadcrumb[breadcrumb.length - 1] ?? 'Shelf';

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block lg:shrink-0 lg:sticky lg:top-0 lg:h-screen transition-[width] duration-200 ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-64'
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 -ml-1 text-slate-600 hover:bg-slate-100 active:bg-slate-200"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile: concise title; Desktop: full breadcrumb */}
            <div className="sm:hidden truncate text-sm font-semibold text-slate-900">
              {currentTitle}
            </div>
            <div className="hidden sm:flex min-w-0 items-center gap-2 text-[13px]">
              {breadcrumb.map((part, idx) => (
                <React.Fragment key={`${part}-${idx}`}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
                  <span
                    className={`truncate max-w-[200px] ${
                      idx === breadcrumb.length - 1
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-500'
                    }`}
                  >
                    {part}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Quick Search / Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-500 shadow-card hover:bg-white hover:border-slate-300 hover:text-slate-800 transition-all"
              title="Cari cepat (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cari cepat...</span>
              <kbd className="hidden lg:inline-block rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-card hover:border-brand-200 hover:text-brand-700 transition-all whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5 text-brand-600" />
              <span>Pindai QR</span>
            </button>
            {topAction}
          </div>
        </header>

        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-7 lg:px-8 lg:pb-10 max-w-[1320px] w-full mx-auto">
          <div key={activeSection} className="animate-page-in">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-slate-200/80 bg-white/90 backdrop-blur-xl shadow-[0_-4px_24px_rgb(15_23_42/0.06)] pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-15 px-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`mx-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
              isNavActive('home') ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assets')}
            className={`mx-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
              isNavActive('assets') ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Package className="h-5 w-5" />
            <span className="text-[10px] font-medium">Assets</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="flex flex-col items-center justify-center -mt-3"
            aria-label="Pindai QR"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full shadow-lg shadow-brand/40 ring-4 ring-white transition-all active:scale-95 ${
                isNavActive('scanner')
                  ? 'bg-slate-900 text-white'
                  : 'bg-gradient-to-b from-brand-500 to-brand-600 text-white'
              }`}
            >
              <QrCode className="h-5 w-5" />
            </div>
            <span
              className={`mt-0.5 text-[10px] font-medium ${
                isNavActive('scanner') ? 'text-slate-900' : 'text-brand-600'
              }`}
            >
              Pindai
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className={`mx-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
              isNavActive('bookings') ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="h-5 w-5" />
            <span className="text-[10px] font-medium">Bookings</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={`mx-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
              mobileOpen ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[10px] font-medium">Menu</span>
          </button>
        </div>
      </nav>

      {/* Command Palette / Quick Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-sm p-4 pt-16 sm:pt-24"
          onClick={() => setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="animate-modal-in w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari aset, kode QR, kit, booking, atau halaman..."
                className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
              {searchResults.assetMatches.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Aset
                  </div>
                  {searchResults.assetMatches.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        onSelectAsset?.(a.id);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Package className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-900">{a.name}</span>
                      </div>
                      <span className="font-mono text-xs text-slate-400 shrink-0">{a.assetTag}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.kitMatches.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Kits
                  </div>
                  {searchResults.kitMatches.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        onSelectKit?.(k.id);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Layers className="h-4 w-4 text-[#EF6820] shrink-0" />
                        <span className="truncate font-medium text-slate-900">{k.name}</span>
                      </div>
                      <span className="font-mono text-xs text-slate-400 shrink-0">{k.kitTag}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.bookingMatches.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Bookings
                  </div>
                  {searchResults.bookingMatches.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        onSelectBooking?.(b.id);
                        setSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CalendarDays className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-900">{b.title}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.navMatches.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Halaman
                  </div>
                  {searchResults.navMatches.map((n) => {
                    const Icon = n.icon;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onNavigate(n.id);
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Icon className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>{n.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {searchResults.navMatches.length === 0 &&
                searchResults.assetMatches.length === 0 &&
                searchResults.kitMatches.length === 0 &&
                searchResults.bookingMatches.length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Tidak ada hasil untuk "{searchQuery}".
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
