import type { BillRecord, GroupProfile } from '../types.ts';

export const APP_FOLDER_NAME = 'Ajinkya Musical Group Bills';
export const BACKUP_FILE_NAME = 'ajinkya-bills-backup.json';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(url: string, token: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  return res;
}

export async function findOrCreateAppFolder(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${APP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`,
    token,
  );
  if (!searchRes.ok) {
    throw new Error('Could not check your Google Drive folder.');
  }
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: APP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createRes.ok) {
    throw new Error('Could not create the Ajinkya bills folder in Google Drive.');
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listAppFolderFiles(
  token: string,
  folderId: string,
  searchQuery = '',
): Promise<DriveFileItem[]> {
  let query = `'${folderId}' in parents and trashed=false`;
  const trimmed = searchQuery.trim().replace(/'/g, "\\'");
  if (trimmed) {
    query += ` and name contains '${trimmed}'`;
  }
  const url =
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}` +
    `&orderBy=modifiedTime desc&pageSize=50` +
    `&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)`;

  const res = await driveFetch(url, token);
  if (!res.ok) {
    throw new Error('Could not load files from Google Drive.');
  }
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function findBackupFileInFolder(
  token: string,
  folderId: string,
): Promise<DriveFileItem | null> {
  const q = encodeURIComponent(
    `'${folderId}' in parents and name='${BACKUP_FILE_NAME}' and trashed=false`,
  );
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&pageSize=1`,
    token,
  );
  if (!res.ok) {
    throw new Error('Could not search for existing backup file.');
  }
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function uploadBillsBackup(
  token: string,
  folderId: string,
  payload: { profile: GroupProfile; bills: BillRecord[] },
  existingFileId?: string,
): Promise<DriveFileItem> {
  const bodyObj = {
    app: 'Ajinkya Musical Group Billing',
    syncedAt: new Date().toISOString(),
    profile: payload.profile,
    bills: payload.bills,
  };
  const jsonBlob = new Blob([JSON.stringify(bodyObj, null, 2)], {
    type: 'application/json',
  });

  const metadata = existingFileId
    ? { name: BACKUP_FILE_NAME }
    : { name: BACKUP_FILE_NAME, parents: [folderId], mimeType: 'application/json' };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', jsonBlob);

  const endpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink';

  const res = await driveFetch(endpoint, token, {
    method: existingFileId ? 'PATCH' : 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error('Failed to save backup to Google Drive.');
  }
  return (await res.json()) as DriveFileItem;
}

export async function downloadBackupFile(
  token: string,
  fileId: string,
): Promise<{ profile?: GroupProfile; bills?: BillRecord[]; syncedAt?: string }> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    token,
  );
  if (!res.ok) {
    throw new Error('Could not download backup file from Google Drive.');
  }
  const parsed = await res.json();
  if (!parsed || (!Array.isArray(parsed.bills) && !parsed.profile)) {
    throw new Error('The selected Drive file is not a valid Ajinkya backup.');
  }
  return parsed as { profile?: GroupProfile; bills?: BillRecord[]; syncedAt?: string };
}

export async function uploadBillImageToDrive(
  token: string,
  folderId: string,
  fileName: string,
  pngBlob: Blob,
): Promise<DriveFileItem> {
  const safeName = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  const metadata = {
    name: safeName,
    parents: [folderId],
    mimeType: 'image/png',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', pngBlob);

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    token,
    {
      method: 'POST',
      body: form,
    },
  );
  if (!res.ok) {
    throw new Error('Could not upload bill image to Google Drive.');
  }
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}`,
    token,
    { method: 'DELETE' },
  );
  if (!res.ok && res.status !== 204) {
    throw new Error('Could not delete file from Google Drive.');
  }
}

export function formatDriveFileSize(bytesStr?: string): string {
  if (!bytesStr) return '—';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
