import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CloudUpload,
  Copy,
  Download,
  MessageCircle,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import type { BillRecord, GroupProfile } from '../types.ts';
import { formatBillShareText, sanitizePhoneForWhatsApp } from '../utils/format.ts';
import { generateBillPngBlob } from '../utils/canvasBill.ts';
import {
  DriveAuthError,
  findOrCreateAppFolder,
  uploadBillImageToDrive,
} from '../services/googleDrive.ts';

interface ShareBillModalProps {
  open: boolean;
  onClose: () => void;
  bill: BillRecord;
  profile: GroupProfile;
  driveToken?: string | null;
  onAuthExpired?: () => void;
}

export const ShareBillModal: React.FC<ShareBillModalProps> = ({
  open,
  onClose,
  bill,
  profile,
  driveToken,
  onAuthExpired,
}) => {
  const mr = bill.language === 'mr';
  const groupName = mr ? profile.nameMr || profile.nameEn : profile.nameEn || profile.nameMr;
  const groupLocation = mr ? profile.locationMr || profile.locationEn : profile.locationEn || profile.locationMr;

  const defaultText = useMemo(
    () =>
      formatBillShareText(
        bill,
        groupName,
        groupLocation,
        profile.phonePrimary,
        profile.upiId,
      ),
    [bill, groupName, groupLocation, profile.phonePrimary, profile.upiId],
  );

  const [messageText, setMessageText] = useState(defaultText);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (open) {
      setMessageText(defaultText);
      setCopied(false);
      setFeedback('');
    }
  }, [open, defaultText]);

  if (!open) return null;

  const waPhone = sanitizePhoneForWhatsApp(bill.customerPhone);
  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(messageText)}`
    : `https://wa.me/?text=${encodeURIComponent(messageText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setFeedback('Bill text copied.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback('Select the text and copy manually.');
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    setFeedback('');
    try {
      const blob = await generateBillPngBlob(bill, profile);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${bill.billNumber || 'ajinkya-bill'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback('Bill image downloaded.');
    } catch {
      setFeedback('Could not export image. Please try Print / Save PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    setExporting(true);
    setFeedback('');
    try {
      const blob = await generateBillPngBlob(bill, profile);
      const file = new File([blob], `${bill.billNumber || 'ajinkya-bill'}.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${groupName} — ${bill.billNumber}`,
          text: messageText,
          files: [file],
        });
      } else if (navigator.share) {
        await navigator.share({
          title: `${groupName} — ${bill.billNumber}`,
          text: messageText,
        });
      } else {
        setFeedback('Use WhatsApp link or Download Image on this browser.');
      }
    } catch (err) {
      // User canceling share sheet is expected
      if ((err as Error)?.name !== 'AbortError') {
        setFeedback('Use WhatsApp or Download Image below.');
      }
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    onClose();
    window.setTimeout(() => window.print(), 120);
  };

  const handleSaveToDrive = async () => {
    if (!driveToken) return;
    setExporting(true);
    setFeedback('');
    try {
      const folderId = await findOrCreateAppFolder(driveToken);
      const blob = await generateBillPngBlob(bill, profile);
      const name = `${bill.billNumber || 'ajinkya-bill'}.png`;
      await uploadBillImageToDrive(driveToken, folderId, name, blob);
      setFeedback(`Saved ${name} to Google Drive.`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        onAuthExpired?.();
        setFeedback('Google Drive session expired. Please sign in again.');
      } else {
        setFeedback('Could not upload to Google Drive. Please try again.');
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Print and share bill"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xl max-h-[92vh] flex flex-col">
        <div className="bg-[#003340] px-5 py-4 flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display font-semibold text-base text-white">
              Print & Share Bill
            </h3>
            <p className="text-xs text-[#A9D1DC] font-mono tabular-nums mt-0.5">
              {bill.billNumber} {bill.customerName ? `· ${bill.customerName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="gold-meander-pattern shrink-0" />

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Primary Action Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-lg bg-[#003340] text-white text-sm font-semibold hover:bg-[#004354] transition-colors cursor-pointer min-h-[44px]"
            >
              <Printer className="w-4 h-4 text-[#E5B82E]" />
              <span>Print / PDF</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-lg bg-[#15803D] text-white text-sm font-semibold hover:bg-[#166534] transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={exporting}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-lg border border-[#003340]/25 bg-[#F0F8FA] text-[#003340] text-sm font-semibold hover:bg-[#E0F1F5] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? 'Preparing...' : 'Save Image'}</span>
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              disabled={exporting}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-lg border border-[#D4A017]/60 bg-[#FDF9EC] text-[#6E4D08] text-sm font-semibold hover:bg-[#FBF2D4] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Image</span>
            </button>
          </div>

          {driveToken && (
            <button
              type="button"
              onClick={handleSaveToDrive}
              disabled={exporting}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-[#003340]/25 bg-white text-[#003340] text-sm font-semibold hover:bg-[#F0F8FA] transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
            >
              <CloudUpload className="w-4 h-4 text-[#00586E]" />
              <span>Save Bill Image to Google Drive</span>
            </button>
          )}

          {/* Editable Message Summary */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="share-message-text"
                className="text-xs font-semibold text-[#003340]"
              >
                Bill Message Text (Editable)
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00586E] hover:text-[#003340] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Text'}</span>
              </button>
            </div>
            <textarea
              id="share-message-text"
              rows={8}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-mono text-[#0B242C] leading-relaxed focus:outline-none focus:border-[#00586E] focus:ring-2 focus:ring-[#00586E]/15"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              On iPhone & Android, <strong>Share Image</strong> attaches the full designed bill PNG directly to WhatsApp.
            </p>
          </div>

          {feedback && (
            <p className="text-xs font-medium text-[#00586E]">{feedback}</p>
          )}
        </div>
      </div>
    </div>
  );
};
