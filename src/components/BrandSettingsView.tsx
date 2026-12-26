import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  RotateCcw,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { BillRecord, GroupProfile, LogoShape } from '../types.ts';
import { compressLogoFile } from '../utils/format.ts';
import { GroupLogo } from './GroupLogo.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface BrandSettingsViewProps {
  profile: GroupProfile;
  bills: BillRecord[];
  onSaveProfile: (next: GroupProfile) => void;
  onImportBackup: (data: { profile?: GroupProfile; bills?: BillRecord[] }) => void;
}

export const BrandSettingsView: React.FC<BrandSettingsViewProps> = ({
  profile,
  bills,
  onSaveProfile,
  onImportBackup,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const update = <K extends keyof GroupProfile>(key: K, value: GroupProfile[K]) => {
    onSaveProfile({ ...profile, [key]: value });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const dataUrl = await compressLogoFile(file, 420);
      update('logoDataUrl', dataUrl);
      setStatusMsg('Group logo updated and saved on this device.');
      window.setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Could not load image.');
    }
    e.target.value = '';
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'Ajinkya Musical Group Billing',
      exportedAt: new Date().toISOString(),
      profile,
      bills,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ajinkya-bills-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg('Backup file downloaded.');
    window.setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || (!Array.isArray(parsed.bills) && !parsed.profile)) {
        throw new Error('Invalid backup file format.');
      }
      onImportBackup({
        profile: parsed.profile,
        bills: Array.isArray(parsed.bills) ? parsed.bills : undefined,
      });
      setStatusMsg('Backup restored successfully.');
      window.setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Could not restore backup file.');
    }
    e.target.value = '';
  };

  const inputCls =
    'w-full rounded-lg border border-[#CBD8DC] bg-white px-3 py-2.5 text-sm text-[#0B242C] focus:outline-none focus:border-[#00586E] focus:ring-2 focus:ring-[#00586E]/15 min-h-[42px]';
  const labelCls = 'block text-xs font-semibold text-[#334E57] mb-1';

  return (
    <div className="max-w-4xl space-y-6 pb-8">
      {(statusMsg || errorMsg) && (
        <div
          className={`px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 ${
            errorMsg
              ? 'bg-red-50 text-red-700 border border-red-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          {!errorMsg && <Check className="w-4 h-4" />}
          <span>{errorMsg || statusMsg}</span>
        </div>
      )}

      {/* Group Logo Upload Section */}
      <section className="bg-white border border-[#D5E1E5] rounded-xl overflow-hidden">
        <div className="bg-[#003340] px-5 py-4 text-white">
          <h3 className="font-display font-semibold text-base text-[#F2CF5B]">
            Group Logo (अजिंक्य म्युझिकल ग्रुप)
          </h3>
          <p className="text-xs text-[#CDE5EC] mt-0.5">
            Upload your exact PNG/JPG logo file. It will appear on every bill, PDF printout, and shared WhatsApp image.
          </p>
        </div>
        <div className="gold-meander-pattern" />

        <div className="p-5 flex flex-col sm:flex-row sm:items-center gap-6">
          <GroupLogo
            logoDataUrl={profile.logoDataUrl}
            shape={profile.logoShape}
            size={112}
            alt={profile.nameEn}
          />

          <div className="space-y-3 flex-1">
            <div className="flex flex-wrap gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#003340] text-white text-sm font-semibold hover:bg-[#004354] cursor-pointer min-h-[44px]"
              >
                <Upload className="w-4 h-4 text-[#E5B82E]" />
                <span>{profile.logoDataUrl ? 'Replace Logo Image' : 'Upload Your Logo Image'}</span>
              </button>

              {profile.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => update('logoDataUrl', '')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#CBD8DC] text-sm font-medium text-[#334E57] hover:bg-slate-50 cursor-pointer min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4" />
                  Use Default Emblem
                </button>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-[#334E57] mb-1.5">Logo Frame Shape</p>
              <div className="inline-flex items-center p-1 rounded-lg bg-[#E4ECEF]">
                {(['circle', 'rounded', 'square'] as LogoShape[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => update('logoShape', s)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      profile.logoShape === s
                        ? 'bg-white text-[#003340] shadow-xs'
                        : 'text-[#4D6872] hover:text-[#003340]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Group Business Profile */}
      <section className="bg-white border border-[#D5E1E5] rounded-xl p-5 space-y-4">
        <h3 className="font-display font-bold text-base text-[#003340]">
          Group Details on Bill Letterhead
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="grp-name-en" className={labelCls}>
              Group Name (English)
            </label>
            <input
              id="grp-name-en"
              type="text"
              value={profile.nameEn}
              onChange={(e) => update('nameEn', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="grp-name-mr" className={labelCls}>
              Group Name (मराठी)
            </label>
            <input
              id="grp-name-mr"
              type="text"
              value={profile.nameMr}
              onChange={(e) => update('nameMr', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="grp-tag-en" className={labelCls}>
              Tagline (English)
            </label>
            <input
              id="grp-tag-en"
              type="text"
              value={profile.taglineEn}
              onChange={(e) => update('taglineEn', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="grp-tag-mr" className={labelCls}>
              Tagline (मराठी)
            </label>
            <input
              id="grp-tag-mr"
              type="text"
              value={profile.taglineMr}
              onChange={(e) => update('taglineMr', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="grp-loc-en" className={labelCls}>
              Location (English)
            </label>
            <input
              id="grp-loc-en"
              type="text"
              value={profile.locationEn}
              onChange={(e) => update('locationEn', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="grp-loc-mr" className={labelCls}>
              Location (मराठी)
            </label>
            <input
              id="grp-loc-mr"
              type="text"
              value={profile.locationMr}
              onChange={(e) => update('locationMr', e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="grp-phone-1" className={labelCls}>
              Primary Phone Number
            </label>
            <input
              id="grp-phone-1"
              type="tel"
              value={profile.phonePrimary}
              onChange={(e) => update('phonePrimary', e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="grp-phone-2" className={labelCls}>
              Secondary Phone Number
            </label>
            <input
              id="grp-phone-2"
              type="tel"
              value={profile.phoneSecondary}
              onChange={(e) => update('phoneSecondary', e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="grp-upi" className={labelCls}>
              UPI ID (Printed on Bill)
            </label>
            <input
              id="grp-upi"
              type="text"
              value={profile.upiId}
              onChange={(e) => update('upiId', e.target.value)}
              className={`${inputCls} font-mono`}
              placeholder="yourname@upi"
            />
          </div>
          <div>
            <label htmlFor="grp-signatory" className={labelCls}>
              Authorized Signatory Name
            </label>
            <input
              id="grp-signatory"
              type="text"
              value={profile.signatoryName}
              onChange={(e) => update('signatoryName', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="grp-terms-en" className={labelCls}>
              Default Terms & Conditions (English)
            </label>
            <textarea
              id="grp-terms-en"
              rows={3}
              value={profile.defaultTermsEn}
              onChange={(e) => update('defaultTermsEn', e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="grp-terms-mr" className={labelCls}>
              Default Terms & Conditions (मराठी)
            </label>
            <textarea
              id="grp-terms-mr"
              rows={3}
              value={profile.defaultTermsMr}
              onChange={(e) => update('defaultTermsMr', e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* Install on iPhone & Android */}
      <section className="bg-white border border-[#D5E1E5] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-lg bg-[#F0F8FA] text-[#003340] shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-base text-[#003340]">
              Use Like a Mobile App (iPhone & Android)
            </h3>
            <p className="text-xs text-[#536D76] mt-0.5 leading-relaxed max-w-xl">
              Add Ajinkya Musical Group Billing to your phone&apos;s home screen so it opens full-screen, works offline at event venues, and saves every bill with date and time.
            </p>
          </div>
        </div>
        <PWAInstallButton variant="card" />
      </section>

      {/* Backup & Restore */}
      <section className="bg-white border border-[#D5E1E5] rounded-xl p-5 space-y-3">
        <div>
          <h3 className="font-display font-bold text-base text-[#003340]">
            Backup & Restore Bills ({bills.length} saved)
          </h3>
          <p className="text-xs text-[#536D76] mt-0.5 leading-relaxed">
            Bills and your uploaded logo are saved privately on this phone or computer. Download a JSON backup anytime to transfer records to another device.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#003340]/25 bg-[#F0F8FA] text-[#003340] text-sm font-semibold hover:bg-[#E0F1F5] cursor-pointer min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            Export Backup (JSON)
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD8DC] bg-white text-[#003340] text-sm font-semibold hover:bg-slate-50 cursor-pointer min-h-[44px]"
          >
            <Upload className="w-4 h-4" />
            Restore Backup
          </button>
        </div>
      </section>
    </div>
  );
};
