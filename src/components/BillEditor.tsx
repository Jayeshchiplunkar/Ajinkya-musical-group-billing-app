import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Plus,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  BillLanguage,
  BillLineItem,
  BillRecord,
  CustomerSummary,
  ExtraCharge,
  GroupProfile,
  PaymentMode,
} from '../types.ts';
import {
  QUICK_ENGLISH_NOTES,
  QUICK_MARATHI_NOTES,
  QUICK_SETUP_ITEMS,
  SETUP_PRESETS,
} from '../data/defaults.ts';
import { computeBillTotals, formatINR, generateId } from '../utils/format.ts';

interface BillEditorProps {
  bill: BillRecord;
  profile: GroupProfile;
  customers: CustomerSummary[];
  onChange: (updated: BillRecord) => void;
  onTriggerLogoUpload: () => void;
}

const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Cash', 'Bank Transfer', 'Cheque'];

function parseCleanDigits(raw: string): number {
  const cleaned = raw.replace(/\D/g, '').replace(/^0+/, '');
  return cleaned ? parseInt(cleaned, 10) : 0;
}

function displayAmount(val: number): string {
  return val > 0 ? String(val) : '';
}

export const BillEditor: React.FC<BillEditorProps> = ({
  bill,
  profile,
  customers,
  onChange,
  onTriggerLogoUpload,
}) => {
  const [showPresetMenu, setShowPresetMenu] = useState(false);
  const [showMoreEvent, setShowMoreEvent] = useState(false);
  const [showExtras, setShowExtras] = useState(
    () => bill.extraCharges.length > 0 || bill.discount > 0,
  );
  const [showTerms, setShowTerms] = useState(false);

  const totals = computeBillTotals(bill);
  const isMr = bill.language === 'mr';

  const updateField = <K extends keyof BillRecord>(key: K, value: BillRecord[K]) => {
    onChange({
      ...bill,
      [key]: value,
    });
  };

  const handleLanguageChange = (lang: BillLanguage) => {
    const switchingToMr = lang === 'mr';
    const currentIsDefaultTerms =
      bill.termsText === profile.defaultTermsEn ||
      bill.termsText === profile.defaultTermsMr ||
      !bill.termsText.trim();
    onChange({
      ...bill,
      language: lang,
      customNoteHeading:
        bill.customNoteHeading === 'Note' || bill.customNoteHeading === 'विशेष नोंद'
          ? switchingToMr
            ? 'विशेष नोंद'
            : 'Note'
          : bill.customNoteHeading,
      termsText: currentIsDefaultTerms
        ? switchingToMr
          ? profile.defaultTermsMr
          : profile.defaultTermsEn
        : bill.termsText,
    });
  };

  const applyPreset = (presetId: string) => {
    const preset = SETUP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      ...bill,
      eventType: preset.eventType,
      duration: preset.duration,
      totalAmount: totals.itemsSubtotal > 0 ? totals.itemsSubtotal : preset.suggestedTotal,
      items: preset.items.map((item) => ({ ...item, id: generateId('li'), rate: 0 })),
    });
    setShowPresetMenu(false);
  };

  const addSetupItem = (template?: Omit<BillLineItem, 'id'>) => {
    const newItem: BillLineItem = template
      ? { ...template, id: generateId('li'), rate: 0 }
      : {
          id: generateId('li'),
          kind: 'item',
          title: '',
          description: '',
          quantity: 1,
          unit: '',
          rate: 0,
        };
    updateField('items', [...bill.items, newItem]);
  };

  const addCustomTextRow = () => {
    const newText: BillLineItem = {
      id: generateId('tx'),
      kind: 'text',
      title: isMr ? 'विशेष सूचना' : 'Custom Note',
      description: '',
      quantity: 0,
      unit: '',
      rate: 0,
    };
    updateField('items', [...bill.items, newText]);
  };

  const updateItem = (id: string, patch: Partial<BillLineItem>) => {
    updateField(
      'items',
      bill.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const removeItem = (id: string) => {
    updateField(
      'items',
      bill.items.filter((item) => item.id !== id),
    );
  };

  const addExtraCharge = () => {
    const next: ExtraCharge = {
      id: generateId('ex'),
      label: isMr ? 'प्रवास / डिझेल खर्च' : 'Transport / Fuel',
      amount: 0,
    };
    updateField('extraCharges', [...bill.extraCharges, next]);
    setShowExtras(true);
  };

  const updateExtraCharge = (id: string, patch: Partial<ExtraCharge>) => {
    updateField(
      'extraCharges',
      bill.extraCharges.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  };

  const removeExtraCharge = (id: string) => {
    updateField(
      'extraCharges',
      bill.extraCharges.filter((c) => c.id !== id),
    );
  };

  const appendQuickNote = (note: string) => {
    const trimmed = bill.customNoteText.trim();
    updateField('customNoteText', trimmed ? `${trimmed}\n${note}` : note);
  };

  const fillCustomer = (name: string) => {
    const match = customers.find(
      (c) => c.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );
    if (match) {
      onChange({
        ...bill,
        customerName: match.name,
        customerPhone: match.phone || bill.customerPhone,
        customerAddress: match.address || bill.customerAddress,
      });
    } else {
      updateField('customerName', name);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#CBD8DC] bg-white px-3 py-2 text-sm text-[#0B242C] placeholder:text-slate-400 focus:outline-none focus:border-[#00586E] focus:ring-2 focus:ring-[#00586E]/15 min-h-[44px]';
  const labelCls = 'block text-xs font-semibold text-[#334E57] mb-1';

  return (
    <div className="space-y-6 pb-4">
      {/* Top Quick Controls: Language, Logo, Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#DCE6E9]">
        <div
          className="inline-flex items-center p-1 rounded-lg bg-[#E4ECEF]"
          role="group"
          aria-label="Bill language"
        >
          <button
            type="button"
            onClick={() => handleLanguageChange('en')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              bill.language === 'en'
                ? 'bg-white text-[#003340] shadow-xs'
                : 'text-[#4D6872] hover:text-[#003340]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => handleLanguageChange('mr')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              bill.language === 'mr'
                ? 'bg-white text-[#003340] shadow-xs'
                : 'text-[#4D6872] hover:text-[#003340]'
            }`}
          >
            मराठी
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerLogoUpload}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4A017]/60 bg-[#FDF9EC] text-[#6E4D08] text-xs font-semibold hover:bg-[#FBF2D4] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{profile.logoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPresetMenu((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD8DC] bg-white text-[#003340] text-xs font-semibold hover:bg-[#F0F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Presets</span>
            </button>

            {showPresetMenu && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-lg bg-white border border-slate-200 shadow-lg z-20 py-1.5">
                {SETUP_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#F0F8FA] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#003340]">
                      {isMr ? preset.nameMr : preset.nameEn}
                    </p>
                    <p className="text-[11px] text-[#536D76] mt-0.5 tabular-nums">
                      {preset.items.length} items · {formatINR(preset.suggestedTotal)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Step 1: Total Order Amount FIRST for fast quoting */}
      <section className="space-y-3.5">
        <h3 className="font-display text-sm font-bold text-[#003340]">
          1. Client & Event
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="customer-name" className={labelCls}>
              Customer Name
            </label>
            <input
              id="customer-name"
              type="text"
              list="existing-customers-list"
              value={bill.customerName}
              onChange={(e) => fillCustomer(e.target.value)}
              className={inputCls}
              placeholder="e.g. Rohan Patil"
            />
            <datalist id="existing-customers-list">
              {customers.map((c) => (
                <option key={c.key} value={c.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="customer-phone" className={labelCls}>
              Mobile / WhatsApp
            </label>
            <input
              id="customer-phone"
              type="tel"
              value={bill.customerPhone}
              onChange={(e) => updateField('customerPhone', e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
              placeholder="98200 12345"
            />
          </div>

          <div>
            <label htmlFor="event-date" className={labelCls}>
              Event Date
            </label>
            <input
              id="event-date"
              type="date"
              value={bill.eventDate}
              onChange={(e) => updateField('eventDate', e.target.value)}
              className={`${inputCls} font-mono text-xs`}
            />
          </div>

          <div>
            <label htmlFor="event-venue" className={labelCls}>
              Venue / Route
            </label>
            <input
              id="event-venue"
              type="text"
              value={bill.venue}
              onChange={(e) => updateField('venue', e.target.value)}
              className={inputCls}
              placeholder="Hall or procession route"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowMoreEvent((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#00586E] hover:text-[#003340] cursor-pointer"
        >
          {showMoreEvent ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showMoreEvent ? 'Hide extra event details' : 'More details (Bill No., Time, Area, Duration)'}</span>
        </button>

        {showMoreEvent && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor="bill-number" className={labelCls}>
                Bill Number
              </label>
              <input
                id="bill-number"
                type="text"
                value={bill.billNumber}
                onChange={(e) => updateField('billNumber', e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="reporting-time" className={labelCls}>
                Start Time
              </label>
              <input
                id="reporting-time"
                type="text"
                value={bill.reportingTime}
                onChange={(e) => updateField('reportingTime', e.target.value)}
                className={inputCls}
                placeholder="06:00 PM"
              />
            </div>
            <div>
              <label htmlFor="event-type" className={labelCls}>
                Event Type
              </label>
              <input
                id="event-type"
                type="text"
                value={bill.eventType}
                onChange={(e) => updateField('eventType', e.target.value)}
                className={inputCls}
                placeholder="Wedding Baraat"
              />
            </div>
            <div>
              <label htmlFor="event-duration" className={labelCls}>
                Duration
              </label>
              <input
                id="event-duration"
                type="text"
                value={bill.duration}
                onChange={(e) => updateField('duration', e.target.value)}
                className={inputCls}
                placeholder="4 Hours"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="customer-address" className={labelCls}>
                Customer Area / Address
              </label>
              <input
                id="customer-address"
                type="text"
                value={bill.customerAddress}
                onChange={(e) => updateField('customerAddress', e.target.value)}
                className={inputCls}
                placeholder="e.g. Byculla East, Mumbai"
              />
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Setup List (NO per-item prices — clean & super fast!) */}
      <section className="space-y-3 pt-5 border-t border-[#DCE6E9]">
        <div>
          <h3 className="font-display text-sm font-bold text-[#003340]">
            2. Setup List (Left Side of Bill)
          </h3>
          <p className="text-xs text-[#536D76] mt-0.5">
            Just add what setup you are bringing — no need to enter price per item.
          </p>
        </div>

        <div className="space-y-2.5">
          {bill.items.map((item, idx) => (
            <div
              key={item.id}
              className={`rounded-lg border p-3 ${
                item.kind === 'text'
                  ? 'bg-[#FDF9EC] border-[#E5B82E]/70'
                  : 'bg-[#F8FBFC] border-[#D5E1E5]'
              }`}
            >
              <div className="flex items-center gap-2">
                {item.kind === 'item' ? (
                  <span className="font-mono text-xs font-semibold text-[#8F640A] w-5 shrink-0 tabular-nums">
                    {idx + 1}.
                  </span>
                ) : (
                  <Type className="w-3.5 h-3.5 text-[#8F640A] shrink-0" />
                )}

                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateItem(item.id, { title: e.target.value })}
                  className={`${inputCls} flex-1 min-h-[40px] py-1.5`}
                  placeholder={
                    item.kind === 'text'
                      ? 'Note heading (e.g. Entry Cue)'
                      : 'Setup item (e.g. Electric Banjo)'
                  }
                />

                {item.kind === 'item' && (
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={item.quantity > 0 ? String(item.quantity) : ''}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                      updateItem(item.id, { quantity: digits ? parseInt(digits, 10) : 0 });
                    }}
                    onBlur={() => {
                      if (!item.quantity || item.quantity < 1) {
                        updateItem(item.id, { quantity: 1 });
                      }
                    }}
                    placeholder="1"
                    aria-label="Quantity"
                    title="Quantity"
                    className="w-14 rounded-lg border border-[#CBD8DC] bg-white px-2 py-1.5 text-sm text-center font-mono text-[#0B242C] min-h-[40px] focus:outline-none focus:border-[#00586E] tabular-nums"
                  />
                )}

                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                  aria-label="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <input
                type="text"
                value={item.description}
                onChange={(e) => updateItem(item.id, { description: e.target.value })}
                className="mt-2 w-full rounded-md border border-transparent bg-white/80 px-2.5 py-1.5 text-xs text-[#334E57] placeholder:text-slate-400 focus:outline-none focus:border-[#00586E] focus:bg-white"
                placeholder={
                  item.kind === 'text'
                    ? 'Write custom text to appear inside the bill...'
                    : 'Optional short detail...'
                }
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => addSetupItem()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#003340] text-white text-xs font-semibold hover:bg-[#004354] cursor-pointer min-h-[42px]"
          >
            <Plus className="w-4 h-4 text-[#E5B82E]" />
            <span>Add Setup</span>
          </button>
          <button
            type="button"
            onClick={addCustomTextRow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D4A017] bg-[#FDF9EC] text-[#6E4D08] text-xs font-semibold hover:bg-[#FBF2D4] cursor-pointer min-h-[42px]"
          >
            <Type className="w-4 h-4" />
            <span>Add Text</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {QUICK_SETUP_ITEMS.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => addSetupItem(tpl)}
              className="px-2.5 py-1.5 rounded-md border border-[#CBD8DC] bg-white text-[11px] font-medium text-[#003340] hover:bg-[#F0F8FA] cursor-pointer"
            >
              + {tpl.title}
            </button>
          ))}
        </div>
      </section>

      {/* Step 3: Total Order Amount (Right Side of Bill) */}
      <section className="space-y-3.5 pt-5 border-t border-[#DCE6E9]">
        <h3 className="font-display text-sm font-bold text-[#003340]">
          3. Total Amount (Right Side of Bill)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="total-order-amount" className={labelCls}>
              Total Order Amount (₹)
            </label>
            <input
              id="total-order-amount"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={displayAmount(totals.itemsSubtotal)}
              onChange={(e) => updateField('totalAmount', parseCleanDigits(e.target.value))}
              className={`${inputCls} font-mono text-base font-semibold text-[#003340] tabular-nums`}
              placeholder="e.g. 25000"
            />
          </div>

          <div>
            <label htmlFor="advance-paid" className={labelCls}>
              Advance Paid (₹)
            </label>
            <input
              id="advance-paid"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={displayAmount(bill.advancePaid)}
              onChange={(e) => updateField('advancePaid', parseCleanDigits(e.target.value))}
              className={`${inputCls} font-mono text-base font-semibold text-emerald-700 tabular-nums`}
              placeholder="e.g. 10000"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#003340] text-white">
          <div>
            <p className="text-[11px] text-[#A9D1DC]">Balance Due</p>
            <p
              className={`font-mono text-xl font-semibold tabular-nums ${
                totals.balanceDue === 0 ? 'text-[#86EFAC]' : 'text-[#FDE047]'
              }`}
            >
              {formatINR(totals.balanceDue)}
            </p>
          </div>
          <select
            id="payment-mode"
            value={bill.paymentMode}
            onChange={(e) => updateField('paymentMode', e.target.value as PaymentMode)}
            aria-label="Payment mode"
            className="rounded-lg border border-white/25 bg-[#004659] px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#E5B82E] min-h-[38px]"
          >
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m} className="text-slate-900 bg-white">
                {m}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowExtras((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#00586E] hover:text-[#003340] cursor-pointer"
        >
          {showExtras ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showExtras ? 'Hide Extra Charges / Discount' : 'Add Extra Charge or Discount (Optional)'}</span>
        </button>

        {showExtras && (
          <div className="space-y-2.5 pt-1">
            {bill.extraCharges.map((charge) => (
              <div key={charge.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={charge.label}
                  onChange={(e) => updateExtraCharge(charge.id, { label: e.target.value })}
                  className={`${inputCls} flex-1 min-h-[40px]`}
                  placeholder="Transport / Diesel"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={displayAmount(charge.amount)}
                  onChange={(e) =>
                    updateExtraCharge(charge.id, { amount: parseCleanDigits(e.target.value) })
                  }
                  className={`${inputCls} w-28 font-mono tabular-nums min-h-[40px]`}
                  placeholder="₹"
                />
                <button
                  type="button"
                  onClick={() => removeExtraCharge(charge.id)}
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  aria-label="Remove charge"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <div className="flex flex-wrap items-end justify-between gap-3">
              <button
                type="button"
                onClick={addExtraCharge}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#003340] border border-[#CBD8DC] rounded-lg px-3 py-2 bg-white hover:bg-[#F0F8FA] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Extra Charge
              </button>

              <div className="w-36">
                <label htmlFor="discount" className={labelCls}>
                  Discount (₹)
                </label>
                <input
                  id="discount"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={displayAmount(bill.discount)}
                  onChange={(e) => updateField('discount', parseCleanDigits(e.target.value))}
                  className={`${inputCls} font-mono tabular-nums min-h-[40px]`}
                  placeholder="0"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Step 4: Simple Custom Note */}
      <section className="space-y-2.5 pt-5 border-t border-[#DCE6E9]">
        <h3 className="font-display text-sm font-bold text-[#003340]">
          4. Note / Custom Text (Optional)
        </h3>

        <textarea
          id="note-body"
          rows={2}
          value={bill.customNoteText}
          onChange={(e) => updateField('customNoteText', e.target.value)}
          className={`${inputCls} resize-y`}
          placeholder="Add any custom message or instruction for the client..."
        />

        <div className="flex flex-wrap gap-1.5">
          {(isMr ? QUICK_MARATHI_NOTES : QUICK_ENGLISH_NOTES).map((note) => (
            <button
              key={note}
              type="button"
              onClick={() => appendQuickNote(note)}
              className="text-left px-2.5 py-1 rounded-md border border-[#CBD8DC] bg-white text-[11px] text-[#334E57] hover:bg-[#F0F8FA] cursor-pointer"
            >
              + {note.length > 34 ? `${note.slice(0, 34)}...` : note}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowTerms((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#00586E] hover:text-[#003340] pt-1 cursor-pointer"
        >
          {showTerms ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showTerms ? 'Hide Terms & Conditions' : 'Edit Terms & Conditions'}</span>
        </button>

        {showTerms && (
          <div className="space-y-2.5 pt-1">
            <input
              type="text"
              value={bill.customNoteHeading}
              onChange={(e) => updateField('customNoteHeading', e.target.value)}
              className={`${inputCls} min-h-[40px]`}
              placeholder="Note Heading (e.g. Booking Instructions)"
            />
            <textarea
              rows={3}
              value={bill.termsText}
              onChange={(e) => updateField('termsText', e.target.value)}
              className={`${inputCls} text-xs resize-y`}
            />
          </div>
        )}
      </section>
    </div>
  );
};
