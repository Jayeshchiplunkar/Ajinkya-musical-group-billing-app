import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  FilePlus2,
  FileText,
  History,
  Image as ImageIcon,
  Printer,
  Save,
  Share2,
  Users,
  WifiOff,
} from 'lucide-react';
import type { AppView, BillRecord, GroupProfile, StudioMode } from './types.ts';
import {
  DEFAULT_GROUP_PROFILE,
  createBlankBill,
  createSampleBills,
} from './data/defaults.ts';
import {
  buildCustomerSummaries,
  compressLogoFile,
  formatTimeOnly,
  generateId,
  getNextBillNumber,
} from './utils/format.ts';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import { GroupLogo } from './components/GroupLogo.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { BillEditor } from './components/BillEditor.tsx';
import { InvoiceSheet } from './components/InvoiceSheet.tsx';
import { ShareBillModal } from './components/ShareBillModal.tsx';
import { BillsHistoryView } from './components/BillsHistoryView.tsx';
import { CustomersView } from './components/CustomersView.tsx';
import { BrandSettingsView } from './components/BrandSettingsView.tsx';
import { GoogleDriveView } from './components/GoogleDriveView.tsx';
import {
  clearAccessToken,
  googleSignIn,
  googleSignOut,
  initAuth,
} from './services/googleAuth.ts';

const STORAGE_PROFILE_KEY = 'ajinkya_billing_profile_v1';
const STORAGE_BILLS_KEY = 'ajinkya_billing_bills_v1';
const STORAGE_SEEDED_KEY = 'ajinkya_billing_seeded_v1';

function loadInitialProfile(): GroupProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (!raw) return DEFAULT_GROUP_PROFILE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_GROUP_PROFILE, ...parsed };
  } catch {
    return DEFAULT_GROUP_PROFILE;
  }
}

function normalizeLoadedBill(b: BillRecord): BillRecord {
  if (typeof b.totalAmount === 'number' && Number.isFinite(b.totalAmount)) return b;
  const legacySum = (b.items || []).reduce((sum, item) => {
    if (item.kind === 'text') return sum;
    return sum + Math.max(0, item.quantity || 0) * Math.max(0, item.rate || 0);
  }, 0);
  return { ...b, totalAmount: legacySum };
}

function loadInitialBills(): BillRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_BILLS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(normalizeLoadedBill);
    }
    const alreadySeeded = localStorage.getItem(STORAGE_SEEDED_KEY);
    if (!alreadySeeded) {
      const samples = createSampleBills();
      localStorage.setItem(STORAGE_SEEDED_KEY, '1');
      localStorage.setItem(STORAGE_BILLS_KEY, JSON.stringify(samples));
      return samples;
    }
    return [];
  } catch {
    return [];
  }
}

export default function App() {
  const isOnline = useOnlineStatus();
  const quickLogoInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<GroupProfile>(loadInitialProfile);
  const [bills, setBills] = useState<BillRecord[]>(loadInitialBills);
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [studioMode, setStudioMode] = useState<StudioMode>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'split' : 'edit',
  );

  const [draftBill, setDraftBill] = useState<BillRecord>(() => {
    const initial = loadInitialBills();
    if (initial.length > 0) return initial[0];
    return createBlankBill(getNextBillNumber(initial), loadInitialProfile());
  });

  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedIso, setLastSavedIso] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [shareTargetBill, setShareTargetBill] = useState<BillRecord | null>(null);

  // Google Drive Auth State (access token stored strictly in memory)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setDriveUser(signedInUser);
        setDriveToken(accessToken);
        setIsCheckingAuth(false);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setDriveUser(result.user);
      setDriveToken(result.accessToken);
      showToast('Connected to Google Drive.');
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleSignOut();
    setDriveUser(null);
    setDriveToken(null);
    showToast('Disconnected from Google Drive.');
  };

  const handleDriveAuthExpired = () => {
    clearAccessToken();
    setDriveUser(null);
    setDriveToken(null);
    setAuthNotice('Your Google Drive session expired. Please sign in again.');
  };

  // Persist profile
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota issues safely
    }
  }, [profile]);

  // Persist bills
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BILLS_KEY, JSON.stringify(bills));
      localStorage.setItem(STORAGE_SEEDED_KEY, '1');
    } catch {
      // Ignore storage quota issues safely
    }
  }, [bills]);

  const customers = useMemo(() => buildCustomerSummaries(bills), [bills]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? '' : curr));
    }, 2400);
  };

  const handleSaveCurrentBill = (billOverride?: BillRecord) => {
    const target = billOverride ?? draftBill;
    const now = new Date().toISOString();
    const stamped: BillRecord = {
      ...target,
      createdAt: target.createdAt || now,
      updatedAt: now,
    };

    setDraftBill(stamped);
    setBills((prev) => {
      const exists = prev.some((b) => b.id === stamped.id);
      if (exists) {
        return prev.map((b) => (b.id === stamped.id ? stamped : b));
      }
      return [stamped, ...prev];
    });
    setIsDirty(false);
    setLastSavedIso(now);
    showToast(`Saved ${stamped.billNumber} · ${formatTimeOnly(now)}`);
    return stamped;
  };

  const handleDraftChange = (updated: BillRecord) => {
    setDraftBill(updated);
    setIsDirty(true);
  };

  const handleNewBill = (prefill?: { name?: string; phone?: string; address?: string }) => {
    const nextNo = getNextBillNumber(bills);
    const fresh = createBlankBill(nextNo, profile, prefill);
    setDraftBill(fresh);
    setIsDirty(true);
    setLastSavedIso(null);
    setActiveView('studio');
    if (window.innerWidth < 1024) setStudioMode('edit');
  };

  const handleEditBill = (bill: BillRecord) => {
    setDraftBill(bill);
    setIsDirty(false);
    setLastSavedIso(bill.updatedAt);
    setActiveView('studio');
    if (window.innerWidth < 1024) setStudioMode('preview');
  };

  const handleDuplicateBill = (bill: BillRecord) => {
    const now = new Date().toISOString();
    const clone: BillRecord = {
      ...bill,
      id: generateId('bill'),
      billNumber: getNextBillNumber(bills),
      createdAt: now,
      updatedAt: now,
      items: bill.items.map((item) => ({ ...item, id: generateId('li') })),
      extraCharges: bill.extraCharges.map((ex) => ({ ...ex, id: generateId('ex') })),
    };
    setDraftBill(clone);
    setBills((prev) => [clone, ...prev]);
    setIsDirty(false);
    setLastSavedIso(now);
    setActiveView('studio');
    showToast(`Duplicated as ${clone.billNumber}`);
  };

  const handleDeleteBill = (billId: string) => {
    setBills((prev) => {
      const remaining = prev.filter((b) => b.id !== billId);
      if (draftBill.id === billId) {
        if (remaining.length > 0) {
          setDraftBill(remaining[0]);
        } else {
          setDraftBill(createBlankBill(getNextBillNumber([]), profile));
        }
        setIsDirty(false);
      }
      return remaining;
    });
    showToast('Bill deleted.');
  };

  const handleQuickLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressLogoFile(file, 420);
      setProfile((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      showToast('Group logo updated on all bills.');
    } catch {
      showToast('Please select a valid PNG or JPG image.');
    }
    e.target.value = '';
  };

  const handleOpenShare = (bill?: BillRecord) => {
    if (bill) {
      setShareTargetBill(bill);
      return;
    }
    const saved = handleSaveCurrentBill();
    setShareTargetBill(saved);
  };

  const handlePrintNow = () => {
    handleSaveCurrentBill();
    window.setTimeout(() => window.print(), 100);
  };

  const handleImportBackup = (data: { profile?: GroupProfile; bills?: BillRecord[] }) => {
    if (data.profile) {
      setProfile({ ...DEFAULT_GROUP_PROFILE, ...data.profile });
    }
    if (data.bills) {
      setBills(data.bills);
      if (data.bills.length > 0) {
        setDraftBill(data.bills[0]);
        setIsDirty(false);
      }
    }
  };

  const navItems: Array<{ id: AppView; label: string; shortLabel: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'studio', label: 'Bill Studio', shortLabel: 'Bill', icon: FileText },
    { id: 'bills', label: 'Saved Bills', shortLabel: 'Bills', icon: History },
    { id: 'customers', label: 'Customers', shortLabel: 'Clients', icon: Users },
    { id: 'drive', label: 'Google Drive', shortLabel: 'Drive', icon: Cloud },
    { id: 'brand', label: 'Group & Logo', shortLabel: 'Logo', icon: ImageIcon },
  ];

  const pageTitles: Record<AppView, string> = {
    studio: 'Bill Studio',
    bills: 'Saved Bills',
    customers: 'Customer History',
    drive: 'Google Drive Sync',
    brand: 'Group & Logo Settings',
  };

  const printBill = shareTargetBill ?? draftBill;

  return (
    <div className="min-h-screen flex bg-[#F3F6F7] text-[#0B242C]">
      {/* Hidden Quick Logo Uploader */}
      <input
        ref={quickLogoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleQuickLogoUpload}
        className="hidden"
      />

      {/* Desktop Royal Peacock-Teal Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[248px] lg:shrink-0 flex-col bg-[#002E39] text-white sticky top-0 h-screen border-r border-[#004659]">
        <div className="p-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveView('brand')}
            className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B82E] cursor-pointer"
            title="Edit Group Logo & Details"
          >
            <GroupLogo
              logoDataUrl={profile.logoDataUrl}
              shape={profile.logoShape}
              size={48}
              alt={profile.nameEn}
            />
          </button>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-[#F2CF5B] truncate leading-tight">
              {profile.nameMr || profile.nameEn}
            </p>
            <p className="text-[11px] text-[#A9D1DC] truncate mt-0.5">
              {profile.locationMr || profile.locationEn}
            </p>
          </div>
        </div>

        <div className="gold-meander-pattern opacity-90" />

        <nav className="flex-1 p-3 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#004B5E] text-[#F2CF5B]'
                    : 'text-[#DCECEF] hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E5B82E]' : 'text-[#8EC1CE]'}`} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'bills' && (
                  <span className="font-mono text-[11px] text-[#A9D1DC] tabular-nums">
                    {bills.length}
                  </span>
                )}
                {item.id === 'customers' && (
                  <span className="font-mono text-[11px] text-[#A9D1DC] tabular-nums">
                    {customers.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <PWAInstallButton variant="sidebar" />
          <p className="text-[11px] text-[#8EB7C2] text-center leading-snug">
            Saved locally · Works offline
          </p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Header */}
        <header className="no-print sticky top-0 z-30 h-14 sm:h-16 bg-white border-b border-[#D5E1E5] px-4 sm:px-6 flex items-center justify-between gap-3 pt-[env(safe-area-inset-top)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden shrink-0">
              <GroupLogo
                logoDataUrl={profile.logoDataUrl}
                shape={profile.logoShape}
                size={34}
                alt={profile.nameEn}
              />
            </div>
            <h1 className="font-display text-base sm:text-lg font-bold text-[#003340] truncate whitespace-nowrap">
              {pageTitles[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeView === 'studio' && (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveCurrentBill()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8DC] bg-white text-[#003340] text-xs font-semibold hover:bg-[#F0F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isDirty ? 'Save Bill' : 'Saved'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenShare()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#003340] text-white text-xs font-semibold hover:bg-[#004354] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#E5B82E]" />
                  <span>Print & Share</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleNewBill()}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-[#D4A017] text-[#00232C] text-xs font-semibold hover:bg-[#E5B82E] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>New Bill</span>
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="no-print flex-1 p-3.5 sm:p-6 pb-24 lg:pb-8 max-w-[1600px] w-full mx-auto">
          {activeView === 'studio' && (
            <div className="space-y-4">
              {/* Studio Mode Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="inline-flex items-center p-1 rounded-lg bg-[#E4ECEF]">
                  {(['split', 'edit', 'preview'] as StudioMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setStudioMode(mode)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mode === 'split' ? 'hidden lg:inline-flex' : ''
                      } ${
                        studioMode === mode
                          ? 'bg-white text-[#003340] shadow-xs'
                          : 'text-[#4D6872] hover:text-[#003340]'
                      }`}
                    >
                      {mode === 'split' ? 'Split View' : mode === 'edit' ? 'Edit Bill' : 'Preview Bill'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs text-[#536D76]">
                  {lastSavedIso && !isDirty && (
                    <span className="hidden sm:inline font-mono tabular-nums text-emerald-700">
                      Saved {formatTimeOnly(lastSavedIso)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSaveCurrentBill()}
                    className="sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8DC] bg-white text-[#003340] text-xs font-semibold cursor-pointer min-h-[38px]"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintNow}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8DC] bg-white text-[#003340] text-xs font-semibold hover:bg-[#F0F8FA] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenShare()}
                    className="sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#003340] text-white text-xs font-semibold cursor-pointer min-h-[38px]"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#E5B82E]" />
                    <span>Share</span>
                  </button>
                </div>
              </div>

              {/* Editor + Live Preview Grid */}
              <div
                className={
                  studioMode === 'split'
                    ? 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start'
                    : 'block'
                }
              >
                {(studioMode === 'edit' || studioMode === 'split') && (
                  <div
                    className={`bg-white border border-[#D5E1E5] rounded-xl p-4 sm:p-5 ${
                      studioMode === 'split'
                        ? 'xl:col-span-5 xl:max-h-[calc(100vh-152px)] xl:overflow-y-auto'
                        : 'max-w-3xl mx-auto'
                    }`}
                  >
                    <BillEditor
                      bill={draftBill}
                      profile={profile}
                      customers={customers}
                      onChange={handleDraftChange}
                      onTriggerLogoUpload={() => quickLogoInputRef.current?.click()}
                    />
                  </div>
                )}

                {(studioMode === 'preview' || studioMode === 'split') && (
                  <div
                    className={
                      studioMode === 'split'
                        ? 'xl:col-span-7 xl:sticky xl:top-20'
                        : 'max-w-4xl mx-auto'
                    }
                  >
                    <InvoiceSheet
                      bill={draftBill}
                      profile={profile}
                      onLogoClick={() => quickLogoInputRef.current?.click()}
                    />

                    {/* Convenience print/share bar below preview */}
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={handlePrintNow}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#003340]/25 bg-white text-[#003340] text-sm font-semibold hover:bg-[#F0F8FA] cursor-pointer min-h-[44px]"
                      >
                        <Printer className="w-4 h-4" />
                        Print / Save PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenShare()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-[#166534] cursor-pointer min-h-[44px]"
                      >
                        <Share2 className="w-4 h-4" />
                        WhatsApp / Share Image
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeView === 'bills' && (
            <BillsHistoryView
              bills={bills}
              onEditBill={handleEditBill}
              onShareBill={(bill) => setShareTargetBill(bill)}
              onDuplicateBill={handleDuplicateBill}
              onDeleteBill={handleDeleteBill}
              onNewBill={() => handleNewBill()}
            />
          )}

          {activeView === 'customers' && (
            <CustomersView
              customers={customers}
              onEditBill={handleEditBill}
              onShareBill={(bill) => setShareTargetBill(bill)}
              onNewBillForCustomer={(cust) => handleNewBill(cust)}
            />
          )}

          {activeView === 'drive' && (
            <GoogleDriveView
              user={driveUser}
              token={driveToken}
              isCheckingAuth={isCheckingAuth}
              isLoggingIn={isLoggingIn}
              authNotice={authNotice}
              bills={bills}
              currentBill={draftBill}
              profile={profile}
              onSignIn={handleGoogleSignIn}
              onSignOut={handleGoogleSignOut}
              onAuthExpired={handleDriveAuthExpired}
              onRestoreBackup={handleImportBackup}
            />
          )}

          {activeView === 'brand' && (
            <BrandSettingsView
              profile={profile}
              bills={bills}
              onSaveProfile={setProfile}
              onImportBackup={handleImportBackup}
            />
          )}
        </main>

        {/* Dedicated Print-Only Invoice Root */}
        <div className="hidden print-only-root">
          <InvoiceSheet bill={printBill} profile={profile} />
        </div>
      </div>

      {/* Mobile Bottom Thumb Navigation (iPhone & Android) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#002E39] border-t border-[#D4A017]/35 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#F2CF5B]' : 'text-[#A9D1DC]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Print & Share Modal */}
      {shareTargetBill && (
        <ShareBillModal
          open={Boolean(shareTargetBill)}
          onClose={() => setShareTargetBill(null)}
          bill={shareTargetBill}
          profile={profile}
          driveToken={driveToken}
          onAuthExpired={handleDriveAuthExpired}
        />
      )}

      {/* Subtle Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#003340] border border-[#E5B82E] px-3 py-2 text-xs font-medium text-[#F2CF5B] shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline — Bills saved safely on device</span>
        </div>
      )}

      {/* Inline Toast Feedback */}
      {toast && (
        <div className="no-print fixed bottom-20 lg:bottom-5 right-4 z-50 flex items-center gap-2 rounded-lg bg-[#003340] text-white border border-[#D4A017]/60 px-3.5 py-2.5 text-xs font-medium shadow-lg">
          <Check className="w-3.5 h-3.5 text-[#E5B82E]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
