import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ChevronDown,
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
  Settings,
  Tag as TagIcon,
  Users,
  X,
} from 'lucide-react';
import { logOut } from '../lib/firebase';
import {
  ROLE_LABELS,
  type UserProfile,
  type WorkspaceMember,
  type WorkspaceSummary,
} from '../shared/types';
import type { NavSection } from './ui';

interface AppShellProps {
  user: UserProfile;
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: number;
  currentMember: WorkspaceMember;
  activeSection: NavSection;
  breadcrumb: string[];
  onNavigate: (section: NavSection) => void;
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
  onNavigate,
  onSelectWorkspace,
  onOpenNewWorkspace,
  topAction,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const wsMenuRef = useRef<HTMLDivElement | null>(null);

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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#FAFAFA] border-r border-slate-200/80">
      {/* Brand + Workspace Switcher */}
      <div className="border-b border-slate-200/70 px-4 py-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#EF6820] text-white">
              <Boxes className="h-3.5 w-3.5" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-slate-900">Shelf</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-md p-1 text-slate-400 hover:text-slate-700"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mt-3" ref={wsMenuRef}>
          <button
            type="button"
            onClick={() => setWsDropdownOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-md border border-slate-200/90 bg-white px-2.5 py-1.5 text-left text-[13px] font-medium text-slate-900 hover:border-slate-300 transition-colors"
          >
            <span className="truncate">{activeWs?.name}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>

          {wsDropdownOpen && (
            <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-lg border border-slate-200 bg-white py-1 shadow-md">
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    onSelectWorkspace(ws.id);
                    setWsDropdownOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 ${
                    ws.id === activeWorkspaceId ? 'font-medium text-[#EF6820]' : 'text-slate-700'
                  }`}
                >
                  <span className="truncate">{ws.name}</span>
                  <span className="text-[11px] text-slate-400">{ROLE_LABELS[ws.role]}</span>
                </button>
              ))}
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                onClick={() => {
                  setWsDropdownOpen(false);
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
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400">{group.title}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-200/60 font-medium text-slate-900'
                        : 'font-normal text-slate-600 hover:bg-slate-200/40 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#EF6820]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User & Role Footer */}
      <div className="border-t border-slate-200/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-slate-900">
              {currentMember.displayName}
            </div>
            <div className="truncate text-[11px] text-slate-500">
              {ROLE_LABELS[currentMember.role]} · {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={() => logOut()}
            title="Keluar akun"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              {breadcrumb.map((part, idx) => (
                <React.Fragment key={`${part}-${idx}`}>
                  {idx > 0 && <span className="text-slate-300">/</span>}
                  <span
                    className={`truncate ${
                      idx === breadcrumb.length - 1
                        ? 'font-medium text-slate-900'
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
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5 text-[#EF6820]" />
              <span className="hidden sm:inline">Pindai QR</span>
            </button>
            {topAction}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
