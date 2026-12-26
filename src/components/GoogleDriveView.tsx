import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CloudUpload,
  Download,
  ExternalLink,
  FileImage,
  FileJson,
  FolderOpen,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { BillRecord, GroupProfile } from '../types.ts';
import {
  APP_FOLDER_NAME,
  BACKUP_FILE_NAME,
  DriveAuthError,
  deleteDriveFile,
  downloadBackupFile,
  findBackupFileInFolder,
  findOrCreateAppFolder,
  formatDriveFileSize,
  listAppFolderFiles,
  uploadBillImageToDrive,
  uploadBillsBackup,
  type DriveFileItem,
} from '../services/googleDrive.ts';
import { generateBillPngBlob } from '../utils/canvasBill.ts';
import { formatDateTime } from '../utils/format.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';

interface GoogleDriveViewProps {
  user: User | null;
  token: string | null;
  isCheckingAuth: boolean;
  isLoggingIn: boolean;
  authNotice: string | null;
  bills: BillRecord[];
  currentBill: BillRecord;
  profile: GroupProfile;
  onSignIn: () => void;
  onSignOut: () => void;
  onAuthExpired: () => void;
  onRestoreBackup: (data: { profile?: GroupProfile; bills?: BillRecord[] }) => void;
}

type PendingAction =
  | { type: 'overwrite-backup'; existingFile: DriveFileItem }
  | { type: 'restore-backup'; file: DriveFileItem }
  | { type: 'delete-file'; file: DriveFileItem }
  | null;

export const GoogleDriveView: React.FC<GoogleDriveViewProps> = ({
  user,
  token,
  isCheckingAuth,
  isLoggingIn,
  authNotice,
  bills,
  currentBill,
  profile,
  onSignIn,
  onSignOut,
  onAuthExpired,
  onRestoreBackup,
}) => {
  const [folderId, setFolderId] = useState<string | null>(null);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const loadFolder = useCallback(
    async (query = '') => {
      if (!token) return;
      setIsLoading(true);
      setErrorMsg('');
      try {
        const fid = folderId ?? (await findOrCreateAppFolder(token));
        setFolderId(fid);
        const list = await listAppFolderFiles(token, fid, query);
        setFiles(list);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          onAuthExpired();
        } else {
          setErrorMsg((err as Error).message || 'Could not load Google Drive files.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [token, folderId, onAuthExpired],
  );

  useEffect(() => {
    if (token) {
      void loadFolder('');
    } else {
      setFolderId(null);
      setFiles([]);
    }
  }, [token, loadFolder]);

  const handleSaveBackupClick = async () => {
    if (!token) return;
    setErrorMsg('');
    setSuccessMsg('');
    setIsBusy(true);
    try {
      const fid = folderId ?? (await findOrCreateAppFolder(token));
      setFolderId(fid);
      const existing = await findBackupFileInFolder(token, fid);
      if (existing) {
        setPendingAction({ type: 'overwrite-backup', existingFile: existing });
        return;
      }
      await uploadBillsBackup(token, fid, { profile, bills });
      setSuccessMsg(`Saved ${bills.length} bill(s) to Google Drive.`);
      await loadFolder(searchQuery);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setErrorMsg((err as Error).message || 'Failed to save backup.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveCurrentBillPng = async () => {
    if (!token) return;
    setErrorMsg('');
    setSuccessMsg('');
    setIsBusy(true);
    try {
      const fid = folderId ?? (await findOrCreateAppFolder(token));
      setFolderId(fid);
      const pngBlob = await generateBillPngBlob(currentBill, profile);
      const fileName = `${currentBill.billNumber || 'ajinkya-bill'}.png`;
      await uploadBillImageToDrive(token, fid, fileName, pngBlob);
      setSuccessMsg(`Uploaded ${fileName} to Google Drive.`);
      await loadFolder(searchQuery);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setErrorMsg((err as Error).message || 'Failed to upload bill image.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!token || !pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setErrorMsg('');
    setSuccessMsg('');
    setIsBusy(true);

    try {
      if (action.type === 'overwrite-backup') {
        const fid = folderId ?? (await findOrCreateAppFolder(token));
        setFolderId(fid);
        await uploadBillsBackup(token, fid, { profile, bills }, action.existingFile.id);
        setSuccessMsg(`Updated ${BACKUP_FILE_NAME} with ${bills.length} bill(s).`);
        await loadFolder(searchQuery);
      } else if (action.type === 'restore-backup') {
        const data = await downloadBackupFile(token, action.file.id);
        onRestoreBackup({ profile: data.profile, bills: data.bills });
        setSuccessMsg(
          `Restored ${data.bills?.length ?? 0} bill(s) from ${action.file.name}.`,
        );
      } else if (action.type === 'delete-file') {
        await deleteDriveFile(token, action.file.id);
        setSuccessMsg(`Deleted ${action.file.name} from Google Drive.`);
        await loadFolder(searchQuery);
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired();
      } else {
        setErrorMsg((err as Error).message || 'Operation failed.');
      }
    } finally {
      setIsBusy(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-[#D5E1E5] rounded-xl p-10 text-center">
        <div className="w-7 h-7 mx-auto rounded-full border-2 border-[#003340] border-t-[#E5B82E] animate-spin" />
        <p className="text-sm text-[#536D76] mt-3">Checking Google Drive connection...</p>
      </div>
    );
  }

  // Signed-out connect screen (zero fake Drive data)
  if (!token || !user) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-[#D5E1E5] rounded-xl overflow-hidden">
        <div className="bg-[#003340] px-6 py-5 text-white">
          <h2 className="font-display text-lg font-bold text-[#F2CF5B]">
            Connect Google Drive
          </h2>
          <p className="text-xs text-[#CDE5EC] mt-1 leading-relaxed">
            Back up all your saved bills, group logo, and bill PNG images to your own Google Drive folder so you can access them on any iPhone, Android, or computer.
          </p>
        </div>
        <div className="gold-meander-pattern" />

        <div className="p-6 space-y-5 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#F0F8FA] text-[#003340] flex items-center justify-center">
            <FolderOpen className="w-6 h-6" />
          </div>

          <div className="space-y-1.5 text-sm text-[#334E57]">
            <p className="font-semibold text-[#003340]">
              What connecting Google Drive unlocks:
            </p>
            <p className="text-xs text-[#536D76] leading-relaxed">
              Save and restore your full bill history ({bills.length} local bills), save individual bill PNG images, and browse files inside your <strong>{APP_FOLDER_NAME}</strong> folder.
            </p>
          </div>

          <div className="pt-1 flex justify-center">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isLoggingIn}
              label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
            />
          </div>

          {authNotice && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {authNotice}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-5 pb-8">
      {/* Connected Account Strip */}
      <section className="bg-white border border-[#D5E1E5] rounded-xl overflow-hidden">
        <div className="bg-[#003340] px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display font-semibold text-base text-[#F2CF5B]">
              Google Drive Connected
            </p>
            <p className="text-xs text-[#CDE5EC] truncate mt-0.5">
              {user.displayName ? `${user.displayName} · ` : ''}
              {user.email} · Folder: {APP_FOLDER_NAME}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-white/25 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
        <div className="gold-meander-pattern" />

        <div className="p-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSaveBackupClick}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#003340] text-white text-sm font-semibold hover:bg-[#004354] disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            <CloudUpload className="w-4 h-4 text-[#E5B82E]" />
            <span>Save All Bills Backup ({bills.length})</span>
          </button>

          <button
            type="button"
            onClick={handleSaveCurrentBillPng}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4A017] bg-[#FDF9EC] text-[#6E4D08] text-sm font-semibold hover:bg-[#FBF2D4] disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            <FileImage className="w-4 h-4" />
            <span>Save {currentBill.billNumber} Image</span>
          </button>

          <button
            type="button"
            onClick={() => loadFolder(searchQuery)}
            disabled={isLoading || isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#CBD8DC] bg-white text-[#003340] text-sm font-medium hover:bg-[#F0F8FA] disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => loadFolder(searchQuery)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {successMsg && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {successMsg}
        </div>
      )}

      {/* Search & File List */}
      <section className="bg-white border border-[#D5E1E5] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#E3ECEF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-sm text-[#003340]">
            Files in &ldquo;{APP_FOLDER_NAME}&rdquo;
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadFolder(searchQuery);
            }}
            className="relative flex-1 max-w-xs"
          >
            <Search className="w-4 h-4 text-[#536D76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Drive files..."
              className="w-full rounded-lg border border-[#CBD8DC] bg-white pl-9 pr-3 py-2 text-xs text-[#0B242C] focus:outline-none focus:border-[#00586E] min-h-[38px]"
            />
          </form>
        </div>

        {isLoading ? (
          <div className="divide-y divide-[#E6EEF0]">
            {[1, 2, 3].map((n) => (
              <div key={n} className="p-4 flex items-center justify-between gap-3 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 w-48 bg-slate-200 rounded" />
                  <div className="h-3 w-32 bg-slate-100 rounded" />
                </div>
                <div className="h-8 w-20 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-sm font-semibold text-[#003340]">
              No files saved in Google Drive yet
            </p>
            <p className="text-xs text-[#536D76] mt-1">
              Click <strong>Save All Bills Backup</strong> or <strong>Save Image</strong> above to upload your first file.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E6EEF0]">
            {files.map((file) => {
              const isBackupJson =
                file.mimeType === 'application/json' || file.name.endsWith('.json');
              return (
                <div
                  key={file.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-[#F0F8FA] text-[#003340] shrink-0">
                      {isBackupJson ? (
                        <FileJson className="w-4 h-4" />
                      ) : (
                        <FileImage className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B242C] truncate">
                        {file.name}
                      </p>
                      <p className="text-xs text-[#536D76] font-mono tabular-nums mt-0.5">
                        {file.modifiedTime ? formatDateTime(file.modifiedTime) : '—'} ·{' '}
                        {formatDriveFileSize(file.size)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isBackupJson && (
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'restore-backup', file })}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#003340] text-white text-xs font-semibold hover:bg-[#004354] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#E5B82E]" />
                        Restore
                      </button>
                    )}
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD8DC] text-xs font-semibold text-[#003340] hover:bg-[#F0F8FA]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: 'delete-file', file })}
                      disabled={isBusy}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label={`Delete ${file.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Mandatory Confirmation Modal for Overwrite / Restore / Delete */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Google Drive action"
        >
          <div className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-5 shadow-xl">
            <h3 className="font-display font-bold text-base text-[#003340]">
              {pendingAction.type === 'overwrite-backup'
                ? 'Update Drive backup?'
                : pendingAction.type === 'restore-backup'
                ? 'Restore backup from Drive?'
                : 'Delete file from Drive?'}
            </h3>
            <p className="text-sm text-[#536D76] mt-2 leading-relaxed">
              {pendingAction.type === 'overwrite-backup'
                ? `This will overwrite "${pendingAction.existingFile.name}" in Google Drive with your current ${bills.length} bill(s) and group logo.`
                : pendingAction.type === 'restore-backup'
                ? `This will replace the bills and group profile on this device with the backup saved in "${pendingAction.file.name}".`
                : `Are you sure you want to permanently delete "${pendingAction.file.name}" from Google Drive? This action cannot be undone.`}
            </p>
            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD8DC] text-sm font-medium text-[#003340] hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-lg text-white text-sm font-semibold cursor-pointer ${
                  pendingAction.type === 'delete-file'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#003340] hover:bg-[#004354]'
                }`}
              >
                {pendingAction.type === 'overwrite-backup'
                  ? 'Overwrite Backup'
                  : pendingAction.type === 'restore-backup'
                  ? 'Restore Now'
                  : 'Delete File'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
