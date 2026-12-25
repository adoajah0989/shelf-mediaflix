import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Plus } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { AssetDetailView } from './components/AssetDetailView';
import { AssetsView } from './components/AssetsView';
import { AuditsView } from './components/AuditsView';
import { SignInScreen, WorkspaceOnboarding } from './components/AuthOnboarding';
import { BookingsView } from './components/BookingsView';
import { HomeView } from './components/HomeView';
import { KitsView } from './components/KitsView';
import {
  IssuesView,
  MasterDataView,
  RemindersView,
  ReportsView,
  TeamView,
  WorkspaceSettingsView,
} from './components/OperationsViews';
import { QrScannerView } from './components/QrScannerView';
import { Modal, type NavSection } from './components/ui';
import { auth, authFetch } from './lib/firebase';
import {
  canPerform,
  type UserProfile,
  type WorkspaceBootstrap,
  type WorkspaceSummary,
} from './shared/types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<number | null>(null);
  const [bootstrap, setBootstrap] = useState<WorkspaceBootstrap | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [apiError, setApiError] = useState('');

  // Navigation & detail IDs
  const [section, setSection] = useState<NavSection>('home');
  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(null);
  const [selectedKitId, setSelectedKitId] = useState<number | null>(null);
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(null);

  // Quick-open modal signals
  const [openAssetCreate, setOpenAssetCreate] = useState(false);
  const [openBookingCreate, setOpenBookingCreate] = useState(false);

  // Create additional workspace modal
  const [newWsOpen, setNewWsOpen] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');
  const [newWsSample, setNewWsSample] = useState(true);
  const [creatingWs, setCreatingWs] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setWorkspaces([]);
        setActiveWorkspaceId(null);
        setBootstrap(null);
      }
    });
    return () => unsub();
  }, []);

  const readJsonSafe = async (res: Response) => {
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return res.json();
    }
    return {};
  };

  const loadMe = useCallback(async () => {
    if (!fbUser) return;
    setLoadingData(true);
    setApiError('');
    try {
      const res = await authFetch('/api/me');
      const json = await readJsonSafe(res);
      if (!res.ok) {
        setApiError(json.error || 'Gagal memuat akun.');
        return;
      }
      setProfile(json.user);
      setWorkspaces(json.workspaces);
      if (json.workspaces.length > 0) {
        const stored = Number(localStorage.getItem('shelf_active_workspace_id') || '0');
        const valid = json.workspaces.find((w: WorkspaceSummary) => w.id === stored);
        setActiveWorkspaceId(valid ? valid.id : json.workspaces[0].id);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setLoadingData(false);
    }
  }, [fbUser]);

  useEffect(() => {
    if (authReady && fbUser) {
      loadMe();
    }
  }, [authReady, fbUser, loadMe]);

  const loadWorkspaceData = useCallback(async (wid: number) => {
    setLoadingData(true);
    setApiError('');
    try {
      const res = await authFetch(`/api/workspaces/${wid}/bootstrap`);
      const json = await readJsonSafe(res);
      if (!res.ok) {
        setApiError(json.error || 'Gagal memuat data workspace.');
        return;
      }
      setBootstrap(json);
      localStorage.setItem('shelf_active_workspace_id', String(wid));
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Gagal memuat workspace.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (fbUser && activeWorkspaceId) {
      loadWorkspaceData(activeWorkspaceId);
    }
  }, [fbUser, activeWorkspaceId, loadWorkspaceData]);

  const refreshActiveWorkspace = useCallback(async () => {
    if (activeWorkspaceId) {
      await loadWorkspaceData(activeWorkspaceId);
    }
  }, [activeWorkspaceId, loadWorkspaceData]);

  const navigate = (next: NavSection) => {
    setSection(next);
    if (next !== 'asset_detail') setSelectedAssetId(null);
    if (next !== 'kit_detail') setSelectedKitId(null);
    if (next !== 'booking_detail') setSelectedBookingId(null);
    if (next !== 'audit_detail') setSelectedAuditId(null);
  };

  const openAssetDetail = (id: number) => {
    setSelectedAssetId(id);
    setSection('asset_detail');
  };

  const openKitDetail = (id: number) => {
    setSelectedKitId(id);
    setSection('kit_detail');
  };

  const openBookingDetail = (id: number) => {
    setSelectedBookingId(id);
    setSection('booking_detail');
  };

  const openAuditDetail = (id: number) => {
    setSelectedAuditId(id);
    setSection('audit_detail');
  };

  const handleCreateExtraWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingWs(true);
    try {
      const res = await authFetch('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({
          name: newWsName,
          description: newWsDesc,
          withSampleData: newWsSample,
        }),
      });
      const json = await res.json();
      if (res.ok && json.workspace) {
        setWorkspaces((prev) => [...prev, json.workspace]);
        setActiveWorkspaceId(json.workspace.id);
        setNewWsOpen(false);
        setNewWsName('');
        setNewWsDesc('');
        setSection('home');
      }
    } finally {
      setCreatingWs(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Memuat Shelf...</div>
      </div>
    );
  }

  if (!fbUser) {
    return <SignInScreen />;
  }

  if (!profile && loadingData) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500">Menyiapkan akun Anda...</div>
      </div>
    );
  }

  if (profile && workspaces.length === 0) {
    return (
      <WorkspaceOnboarding
        user={profile}
        onCreated={(ws) => {
          setWorkspaces([ws]);
          setActiveWorkspaceId(ws.id);
          setSection('home');
        }}
      />
    );
  }

  if (!bootstrap || !profile || !activeWorkspaceId) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3 px-6 text-center">
        {apiError ? (
          <>
            <p className="text-sm font-medium text-red-600">{apiError}</p>
            <button
              type="button"
              onClick={() => (profile && activeWorkspaceId ? loadWorkspaceData(activeWorkspaceId) : loadMe())}
              className="rounded-md bg-[#EF6820] px-4 py-2 text-xs font-medium text-white hover:bg-[#D95814]"
            >
              Coba Lagi
            </button>
          </>
        ) : (
          <p className="text-sm text-slate-500">Memuat data workspace...</p>
        )}
      </div>
    );
  }

  const getBreadcrumb = (): string[] => {
    const wsName = bootstrap.workspace.name;
    switch (section) {
      case 'home':
        return [wsName, 'Home'];
      case 'assets':
        return [wsName, 'Assets'];
      case 'asset_detail': {
        const asset = bootstrap.assets.find((a) => a.id === selectedAssetId);
        return [wsName, 'Assets', asset?.name ?? 'Detail Aset'];
      }
      case 'kits':
      case 'kit_detail': {
        const kit = bootstrap.kits.find((k) => k.id === selectedKitId);
        return kit ? [wsName, 'Kits', kit.name] : [wsName, 'Kits'];
      }
      case 'bookings':
      case 'booking_detail': {
        const b = bootstrap.bookings.find((x) => x.id === selectedBookingId);
        return b ? [wsName, 'Bookings', b.title] : [wsName, 'Bookings'];
      }
      case 'audits':
      case 'audit_detail': {
        const a = bootstrap.audits.find((x) => x.id === selectedAuditId);
        return a ? [wsName, 'Audits', a.title] : [wsName, 'Audits'];
      }
      case 'reminders':
        return [wsName, 'Reminders'];
      case 'issues':
        return [wsName, 'Issues'];
      case 'reports':
        return [wsName, 'Reports'];
      case 'categories':
        return [wsName, 'Categories'];
      case 'tags':
        return [wsName, 'Tags'];
      case 'locations':
        return [wsName, 'Locations'];
      case 'team':
        return [wsName, 'Team'];
      case 'settings':
        return [wsName, 'Workspace settings'];
      case 'scanner':
        return [wsName, 'QR Scanner'];
    }
  };

  const canCreateAsset = canPerform(
    bootstrap.currentMember.role,
    'create_asset',
    bootstrap.workspace.allowManagerAssetEdit,
  );

  const topAction = canCreateAsset ? (
    <button
      type="button"
      onClick={() => {
        setSection('assets');
        setOpenAssetCreate(true);
      }}
      className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF6820] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white shadow-xs hover:bg-[#D95814] active:scale-[0.99] transition-all whitespace-nowrap"
    >
      <Plus className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Tambah Aset</span>
      <span className="sm:hidden">Aset</span>
    </button>
  ) : undefined;

  return (
    <AppShell
      user={profile}
      workspaces={workspaces}
      activeWorkspaceId={activeWorkspaceId}
      currentMember={bootstrap.currentMember}
      activeSection={section}
      breadcrumb={getBreadcrumb()}
      assets={bootstrap.assets}
      kits={bootstrap.kits}
      bookings={bootstrap.bookings}
      onNavigate={navigate}
      onSelectAsset={openAssetDetail}
      onSelectKit={openKitDetail}
      onSelectBooking={openBookingDetail}
      onSelectWorkspace={(wid) => {
        setActiveWorkspaceId(wid);
        navigate('home');
      }}
      onOpenNewWorkspace={() => setNewWsOpen(true)}
      topAction={topAction}
    >
      {apiError && (
        <div className="mb-4 border-y border-red-200 bg-red-50/70 px-4 py-2.5 text-sm text-red-700">
          {apiError}
        </div>
      )}

      {section === 'home' && (
        <HomeView
          data={bootstrap}
          onNavigate={navigate}
          onSelectAsset={openAssetDetail}
          onSelectBooking={openBookingDetail}
          onOpenNewAsset={() => {
            setSection('assets');
            setOpenAssetCreate(true);
          }}
          onOpenNewBooking={() => {
            setSection('bookings');
            setOpenBookingCreate(true);
          }}
        />
      )}

      {section === 'assets' && (
        <AssetsView
          data={bootstrap}
          onSelectAsset={openAssetDetail}
          onRefresh={refreshActiveWorkspace}
          openCreateSignal={openAssetCreate}
          onConsumeCreateSignal={() => setOpenAssetCreate(false)}
        />
      )}

      {section === 'asset_detail' && selectedAssetId && (
        <AssetDetailView
          assetId={selectedAssetId}
          data={bootstrap}
          onBack={() => navigate('assets')}
          onRefresh={refreshActiveWorkspace}
          onSelectBooking={openBookingDetail}
        />
      )}

      {(section === 'kits' || section === 'kit_detail') && (
        <KitsView
          data={bootstrap}
          selectedKitId={selectedKitId}
          onSelectKit={(id) => {
            setSelectedKitId(id);
            setSection(id ? 'kit_detail' : 'kits');
          }}
          onSelectAsset={openAssetDetail}
          onRefresh={refreshActiveWorkspace}
        />
      )}

      {(section === 'bookings' || section === 'booking_detail') && (
        <BookingsView
          data={bootstrap}
          selectedBookingId={selectedBookingId}
          onSelectBooking={(id) => {
            setSelectedBookingId(id);
            setSection(id ? 'booking_detail' : 'bookings');
          }}
          onRefresh={refreshActiveWorkspace}
          openCreateSignal={openBookingCreate}
          onConsumeCreateSignal={() => setOpenBookingCreate(false)}
        />
      )}

      {(section === 'audits' || section === 'audit_detail') && (
        <AuditsView
          data={bootstrap}
          selectedAuditId={selectedAuditId}
          onSelectAudit={(id) => {
            setSelectedAuditId(id);
            setSection(id ? 'audit_detail' : 'audits');
          }}
          onRefresh={refreshActiveWorkspace}
        />
      )}

      {section === 'reminders' && (
        <RemindersView data={bootstrap} onRefresh={refreshActiveWorkspace} />
      )}

      {section === 'issues' && (
        <IssuesView
          data={bootstrap}
          onRefresh={refreshActiveWorkspace}
          onSelectAsset={openAssetDetail}
        />
      )}

      {section === 'reports' && <ReportsView data={bootstrap} />}

      {(section === 'categories' || section === 'tags' || section === 'locations') && (
        <MasterDataView mode={section} data={bootstrap} onRefresh={refreshActiveWorkspace} />
      )}

      {section === 'team' && <TeamView data={bootstrap} onRefresh={refreshActiveWorkspace} />}

      {section === 'settings' && (
        <WorkspaceSettingsView data={bootstrap} onRefresh={refreshActiveWorkspace} />
      )}

      {section === 'scanner' && (
        <QrScannerView
          data={bootstrap}
          onOpenAsset={openAssetDetail}
          onOpenKit={openKitDetail}
          onRefresh={refreshActiveWorkspace}
        />
      )}

      {/* Create Extra Workspace Modal */}
      <Modal
        open={newWsOpen}
        onClose={() => setNewWsOpen(false)}
        title="Buat Workspace Baru"
        subtitle="Setiap workspace memiliki inventaris, anggota, dan riwayat yang terpisah."
      >
        <form onSubmit={handleCreateExtraWorkspace} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Nama Workspace *</label>
            <input
              type="text"
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="Contoh: Divisi Event Surabaya"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Deskripsi</label>
            <textarea
              rows={2}
              value={newWsDesc}
              onChange={(e) => setNewWsDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={newWsSample}
              onChange={(e) => setNewWsSample(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#EF6820]"
            />
            <span>Sertakan contoh data peralatan awal</span>
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewWsOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creatingWs}
              className="rounded-lg bg-[#EF6820] px-4 py-2 text-sm font-semibold text-white"
            >
              {creatingWs ? 'Membuat...' : 'Buat Workspace'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
