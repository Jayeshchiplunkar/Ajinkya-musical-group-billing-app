import React from 'react';
import type { BillRecord, GroupProfile } from '../types.ts';
import {
  computeBillTotals,
  formatDateTime,
  formatINR,
  formatShortDate,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/format.ts';
import { GroupLogo } from './GroupLogo.tsx';

interface InvoiceSheetProps {
  bill: BillRecord;
  profile: GroupProfile;
  onLogoClick?: () => void;
}

export const InvoiceSheet: React.FC<InvoiceSheetProps> = ({ bill, profile, onLogoClick }) => {
  const totals = computeBillTotals(bill);
  const mr = bill.language === 'mr';

  const groupName = mr ? profile.nameMr || profile.nameEn : profile.nameEn || profile.nameMr;
  const tagline = mr ? profile.taglineMr || profile.taglineEn : profile.taglineEn || profile.taglineMr;
  const location = mr ? profile.locationMr || profile.locationEn : profile.locationEn || profile.locationMr;
  const phones = [profile.phonePrimary, profile.phoneSecondary].filter(Boolean).join(' · ');

  let setupCounter = 0;

  return (
    <article
      className="print-invoice-sheet w-full bg-white border border-[#003340]/25 rounded-lg overflow-hidden text-[#0B242C]"
      aria-label={`Bill preview ${bill.billNumber}`}
    >
      {/* Royal Peacock-Teal Letterhead */}
      <header className="bg-gradient-to-r from-[#002B36] via-[#004659] to-[#003340] px-5 py-5 sm:px-7 sm:py-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {onLogoClick ? (
              <button
                type="button"
                onClick={onLogoClick}
                title="Click to upload or change group logo"
                className="group relative shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B82E] cursor-pointer"
              >
                <GroupLogo
                  logoDataUrl={profile.logoDataUrl}
                  shape={profile.logoShape}
                  size={74}
                  alt={groupName}
                />
                <span className="no-print absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[10px] font-semibold text-[#F2CF5B] leading-tight text-center px-1">
                  Change Logo
                </span>
              </button>
            ) : (
              <GroupLogo
                logoDataUrl={profile.logoDataUrl}
                shape={profile.logoShape}
                size={74}
                alt={groupName}
              />
            )}

            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F2CF5B] leading-tight break-words">
                {groupName}
              </h2>
              <p className="text-xs sm:text-[13px] text-[#E0F1F5] mt-1 leading-snug">
                {tagline}
              </p>
              <p className="text-[11px] sm:text-xs text-[#A9D1DC] mt-1.5 leading-snug">
                {[location, phones].filter(Boolean).join(' · ')}
              </p>
              {profile.registrationNo && (
                <p className="text-[11px] font-mono text-[#A9D1DC] mt-0.5 tabular-nums">
                  Reg: {profile.registrationNo}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right shrink-0 pt-3 sm:pt-0 border-t border-white/15 sm:border-t-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#F2CF5B]">
              {mr ? 'ऑर्डर बिल / बुकिंग पावती' : 'Event Order Bill'}
            </p>
            <p className="font-mono text-lg sm:text-xl font-semibold text-white mt-0.5 tabular-nums">
              {bill.billNumber || 'AMG-DRAFT'}
            </p>
            <p className="font-mono text-[11px] text-[#CDE5EC] mt-1 tabular-nums">
              {formatDateTime(bill.createdAt)}
            </p>
          </div>
        </div>
      </header>

      {/* Gold Greek-Key Meander Rule */}
      <div className="gold-meander-pattern" />

      {/* Client & Event Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-5 py-4 sm:px-7 bg-[#F4F8F9] border-b border-[#D5E1E5]">
        <div>
          <p className="text-[11px] font-semibold text-[#4D6872]">
            {mr ? 'ग्राहक तपशील' : 'Client Details'}
          </p>
          <p className="font-display text-base font-bold text-[#002D38] mt-1">
            {bill.customerName || (mr ? 'ग्राहकाचे नाव प्रविष्ट करा' : 'Customer name')}
          </p>
          <p className="text-xs text-[#334E57] mt-0.5 leading-relaxed">
            {[bill.customerPhone, bill.customerAddress].filter(Boolean).join(' · ') || '—'}
          </p>
        </div>

        <div className="sm:border-l sm:border-[#D5E1E5] sm:pl-5">
          <p className="text-[11px] font-semibold text-[#4D6872]">
            {mr ? 'कार्यक्रम तपशील' : 'Event Details'}
          </p>
          <p className="text-sm font-semibold text-[#002D38] mt-1">
            {[bill.eventType, bill.duration].filter(Boolean).join(' · ') || '—'}
          </p>
          <p className="text-xs text-[#334E57] mt-0.5 tabular-nums">
            {formatShortDate(bill.eventDate)}
            {bill.reportingTime ? ` · ${bill.reportingTime}` : ''}
          </p>
          {bill.venue && (
            <p className="text-xs text-[#334E57] mt-0.5 leading-snug">{bill.venue}</p>
          )}
        </div>
      </section>

      {/* CORE 2-COLUMN SPLIT: LEFT = SETUP DETAILS | RIGHT = TOTAL ORDER AMOUNT */}
      <section className="grid grid-cols-1 md:grid-cols-12">
        {/* LEFT COLUMN (7/12): What setup is being installed */}
        <div className="md:col-span-7 px-5 py-5 sm:px-7 border-b md:border-b-0 md:border-r border-[#D5E1E5]">
          <div className="pb-2.5 border-b-2 border-[#D4A017] flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#003340]">
              {mr ? 'सेटअप तपशील (कामाची यादी)' : 'Setup & Equipment Details'}
            </h3>
            <span className="text-[11px] text-[#536D76] tabular-nums">
              {bill.items.filter((i) => i.kind === 'item').length}{' '}
              {mr ? 'आयटम्स' : 'items'}
            </span>
          </div>

          <div className="divide-y divide-[#E6EEF0]">
            {bill.items.length === 0 ? (
              <p className="py-8 text-sm text-slate-400 text-center">
                {mr ? 'सेटअप आयटम्स येथे दिसतील.' : 'Add setup items or custom text lines in the editor.'}
              </p>
            ) : (
              bill.items.map((item) => {
                if (item.kind === 'text') {
                  return (
                    <div key={item.id} className="py-3 bg-[#FDF9EC]/70 -mx-2 px-2">
                      {item.title && (
                        <p className="text-xs font-semibold text-[#6E4D08]">{item.title}</p>
                      )}
                      {item.description && (
                        <p className="text-xs text-[#334E57] mt-0.5 whitespace-pre-line leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>
                  );
                }

                setupCounter += 1;
                const qtyLabel =
                  item.quantity > 1
                    ? `${item.quantity}${item.unit ? ` ${item.unit}` : ''}`
                    : '';

                return (
                  <div key={item.id} className="py-3 flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#8F640A] pt-0.5 w-6 shrink-0 tabular-nums">
                      {String(setupCounter).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0B242C] leading-snug">
                          {item.title || (mr ? 'सेटअप आयटम' : 'Setup item')}
                        </p>
                        {qtyLabel && (
                          <span className="text-xs font-medium text-[#00586E] shrink-0 tabular-nums">
                            {qtyLabel}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-xs text-[#4D6872] mt-0.5 whitespace-pre-line leading-relaxed">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Custom Freeform Note / Text Block inside the bill */}
          {bill.customNoteText.trim() && (
            <div className="mt-5 p-3.5 rounded-md bg-[#FDF9EC] border border-[#E5B82E]/60">
              <p className="text-xs font-bold text-[#6E4D08]">
                {bill.customNoteHeading.trim() || (mr ? 'विशेष सूचना' : 'Note')}
              </p>
              <p className="text-xs text-[#2B3E45] mt-1 whitespace-pre-line leading-relaxed">
                {bill.customNoteText}
              </p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (5/12): Total Order Amount & Payment Summary */}
        <div className="md:col-span-5 px-5 py-5 sm:px-6 bg-[#FAFDFD] flex flex-col justify-between">
          <div>
            <div className="pb-2.5 border-b-2 border-[#D4A017]">
              <h3 className="font-display text-sm font-bold text-[#003340]">
                {mr ? 'ऑर्डर रक्कम तपशील' : 'Order Amount Summary'}
              </h3>
            </div>

            {/* Optional breakdown shown only when extra charges or discount are added */}
            {(totals.extrasTotal > 0 || totals.discount > 0) && (
              <div className="mt-3 space-y-2 pb-3 border-b border-[#DCE6E9]">
                <div className="flex items-center justify-between gap-2 text-xs text-[#334E57]">
                  <span>{mr ? 'ऑर्डर रक्कम' : 'Package Amount'}</span>
                  <span className="font-mono font-medium text-[#0B242C] tabular-nums">
                    {formatINR(totals.itemsSubtotal)}
                  </span>
                </div>

                {bill.extraCharges.map((extra) =>
                  extra.label || extra.amount > 0 ? (
                    <div
                      key={extra.id}
                      className="flex items-center justify-between gap-2 text-xs text-[#334E57]"
                    >
                      <span className="truncate">{extra.label || (mr ? 'अतिरिक्त खर्च' : 'Extra charge')}</span>
                      <span className="font-mono font-medium text-[#0B242C] tabular-nums shrink-0">
                        {formatINR(extra.amount)}
                      </span>
                    </div>
                  ) : null,
                )}

                {totals.discount > 0 && (
                  <div className="flex items-center justify-between gap-2 text-xs text-emerald-700">
                    <span>{mr ? 'सूट (Discount)' : 'Discount'}</span>
                    <span className="font-mono font-medium tabular-nums">
                      -{formatINR(totals.discount)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Highlighted Grand Total */}
            <div className="mt-4 rounded-md bg-[#003340] px-4 py-3.5 text-white flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#F2CF5B]">
                {mr ? 'एकूण रक्कम' : 'Total Amount'}
              </span>
              <span className="font-mono text-xl sm:text-2xl font-semibold text-white tabular-nums">
                {formatINR(totals.grandTotal)}
              </span>
            </div>

            {/* Advance & Balance */}
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#334E57]">{mr ? 'अ‍ॅडव्हान्स जमा' : 'Advance Paid'}</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatINR(totals.advancePaid)}
                </span>
              </div>

              <div className="pt-2.5 border-t border-[#CBD8DC] flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#002D38]">
                  {mr ? 'बाकी रक्कम' : 'Balance Due'}
                </span>
                <span
                  className={`font-mono text-lg font-semibold tabular-nums ${
                    totals.balanceDue === 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {formatINR(totals.balanceDue)}
                </span>
              </div>
            </div>

            {/* Payment metadata as clean unboxed rows */}
            <div className="mt-4 pt-3 border-t border-[#E1EAED] space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#536D76]">{mr ? 'पेमेंट स्थिती' : 'Status'}</span>
                <span className={`font-semibold ${getStatusTextClass(totals.status)}`}>
                  {getStatusLabel(totals.status, bill.language)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#536D76]">{mr ? 'पेमेंट पद्धत' : 'Payment Mode'}</span>
                <span className="font-medium text-[#0B242C]">{bill.paymentMode}</span>
              </div>
              {profile.upiId && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[#536D76]">UPI ID</span>
                  <span className="font-mono text-[11px] font-medium text-[#00586E] truncate max-w-[170px]">
                    {profile.upiId}
                  </span>
                </div>
              )}
            </div>
          </div>

          <p className="mt-5 text-[11px] text-[#536D76] leading-relaxed">
            {mr ? 'अंतिम अद्यतन' : 'Saved'}: <span className="font-mono tabular-nums">{formatDateTime(bill.updatedAt)}</span>
          </p>
        </div>
      </section>

      {/* Footer: Terms & Authorized Signatory */}
      <footer className="px-5 py-4 sm:px-7 border-t border-[#D5E1E5] bg-white grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
        <div className="sm:col-span-8">
          {bill.termsText.trim() && (
            <>
              <p className="text-[11px] font-bold text-[#003340] mb-1">
                {mr ? 'अटी व शर्ती' : 'Terms & Conditions'}
              </p>
              <p className="text-[11px] text-[#4D6872] whitespace-pre-line leading-relaxed">
                {bill.termsText}
              </p>
            </>
          )}
        </div>
        <div className="sm:col-span-4 sm:text-right pt-3 sm:pt-0">
          <div className="inline-block border-t border-[#003340]/40 pt-1.5 min-w-[150px]">
            <p className="text-xs font-semibold text-[#003340]">
              {mr ? 'अधिकृत स्वाक्षरी' : 'Authorized Signatory'}
            </p>
            <p className="text-[11px] text-[#6E4D08] mt-0.5">
              {profile.signatoryName || groupName}
            </p>
          </div>
        </div>
      </footer>
    </article>
  );
};
