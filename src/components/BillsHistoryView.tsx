import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  Plus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import type { BillRecord, PaymentStatus } from '../types.ts';
import {
  computeBillTotals,
  formatDateTime,
  formatINR,
  formatShortDate,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/format.ts';

interface BillsHistoryViewProps {
  bills: BillRecord[];
  onEditBill: (bill: BillRecord) => void;
  onShareBill: (bill: BillRecord) => void;
  onDuplicateBill: (bill: BillRecord) => void;
  onDeleteBill: (billId: string) => void;
  onNewBill: () => void;
}

type StatusFilter = 'all' | PaymentStatus;
type DateFilter = 'all' | 'month' | '30days' | 'upcoming';

export const BillsHistoryView: React.FC<BillsHistoryViewProps> = ({
  bills,
  onEditBill,
  onShareBill,
  onDuplicateBill,
  onDeleteBill,
  onNewBill,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const enriched = useMemo(
    () =>
      [...bills]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((bill) => ({ bill, totals: computeBillTotals(bill) })),
    [bills],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const todayIso = now.toISOString().slice(0, 10);

    return enriched.filter(({ bill, totals }) => {
      if (statusFilter !== 'all' && totals.status !== statusFilter) return false;

      if (dateFilter === 'month') {
        const d = new Date(bill.createdAt);
        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
      } else if (dateFilter === '30days') {
        if (new Date(bill.createdAt).getTime() < thirtyDaysAgo.getTime()) return false;
      } else if (dateFilter === 'upcoming') {
        if (!bill.eventDate || bill.eventDate < todayIso) return false;
      }

      if (!q) return true;
      const haystack = [
        bill.billNumber,
        bill.customerName,
        bill.customerPhone,
        bill.customerAddress,
        bill.eventType,
        bill.venue,
        bill.customNoteText,
        ...bill.items.map((i) => `${i.title} ${i.description}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [enriched, query, statusFilter, dateFilter]);

  const summary = useMemo(() => {
    let billed = 0;
    let received = 0;
    let pending = 0;
    for (const { totals } of filtered) {
      billed += totals.grandTotal;
      received += Math.min(totals.advancePaid, totals.grandTotal);
      pending += totals.balanceDue;
    }
    return { count: filtered.length, billed, received, pending };
  }, [filtered]);

  const statusTabs: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: 'All Bills' },
    { id: 'pending', label: 'Pending' },
    { id: 'partial', label: 'Advance Paid' },
    { id: 'paid', label: 'Paid' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#D5E1E5] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E3ECEF] overflow-hidden">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#536D76]">Saved Bills</p>
          <p className="font-mono text-2xl font-semibold text-[#003340] mt-1 tabular-nums">
            {summary.count}
          </p>
        </div>
        <div className="p-4 sm:p-5 border-l border-[#E3ECEF] lg:border-l-0">
          <p className="text-xs font-medium text-[#536D76]">Total Business</p>
          <p className="font-mono text-2xl font-semibold text-[#003340] mt-1 tabular-nums">
            {formatINR(summary.billed)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#536D76]">Received</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 mt-1 tabular-nums">
            {formatINR(summary.received)}
          </p>
        </div>
        <div className="p-4 sm:p-5 border-l border-[#E3ECEF] lg:border-l-0">
          <p className="text-xs font-medium text-[#536D76]">Pending Balance</p>
          <p className="font-mono text-2xl font-semibold text-red-700 mt-1 tabular-nums">
            {formatINR(summary.pending)}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#536D76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, phone, bill no., venue, setup..."
            className="w-full rounded-lg border border-[#CBD8DC] bg-white pl-9 pr-3.5 py-2.5 text-sm text-[#0B242C] placeholder:text-slate-400 focus:outline-none focus:border-[#00586E] focus:ring-2 focus:ring-[#00586E]/15 min-h-[44px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#E4ECEF] overflow-x-auto max-w-full">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#003340] shadow-xs'
                    : 'text-[#4D6872] hover:text-[#003340]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateFilter)}
            aria-label="Filter by date"
            className="rounded-lg border border-[#CBD8DC] bg-white px-3 py-2 text-xs font-semibold text-[#003340] focus:outline-none focus:border-[#00586E] min-h-[38px]"
          >
            <option value="all">All Time</option>
            <option value="month">This Month</option>
            <option value="30days">Last 30 Days</option>
            <option value="upcoming">Upcoming Events</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D5E1E5] rounded-xl p-10 text-center">
          <p className="font-display text-base font-semibold text-[#003340]">
            {bills.length === 0 ? 'No bills saved yet' : 'No matching bills found'}
          </p>
          <p className="text-sm text-[#536D76] mt-1">
            {bills.length === 0
              ? 'Create your first banjo party bill and it will be saved here with date and time.'
              : 'Try searching a different customer name, phone number, or bill number.'}
          </p>
          {bills.length === 0 && (
            <button
              type="button"
              onClick={onNewBill}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#003340] text-white text-sm font-semibold hover:bg-[#004354] cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E5B82E]" />
              Create First Bill
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#D5E1E5] rounded-xl overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F8F9] border-b border-[#D5E1E5] text-[11px] font-semibold text-[#4D6872]">
                  <th className="py-3 px-4">Bill & Saved Date/Time</th>
                  <th className="py-3 px-4">Customer & Event</th>
                  <th className="py-3 px-4">Setup</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EEF0] text-sm">
                {filtered.map(({ bill, totals }) => (
                  <tr
                    key={bill.id}
                    className="hover:bg-[#F7FAFB] transition-colors"
                  >
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditBill(bill)}
                        className="font-mono text-xs font-semibold text-[#003340] hover:text-[#00586E] hover:underline cursor-pointer tabular-nums"
                      >
                        {bill.billNumber}
                      </button>
                      <p className="font-mono text-[11px] text-[#536D76] mt-0.5 tabular-nums">
                        {formatDateTime(bill.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top min-w-[200px]">
                      <p className="font-semibold text-[#0B242C]">
                        {bill.customerName || 'Unnamed Customer'}
                      </p>
                      <p className="text-xs text-[#536D76] mt-0.5">
                        {[bill.customerPhone, bill.eventType, formatShortDate(bill.eventDate)]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#4D6872] whitespace-nowrap tabular-nums">
                      {bill.items.filter((i) => i.kind === 'item').length} items
                      {bill.language === 'mr' ? ' · मराठी' : ' · EN'}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-sm font-medium text-[#003340] whitespace-nowrap tabular-nums">
                      {formatINR(totals.grandTotal)}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums">
                      <span className={totals.balanceDue === 0 ? 'text-emerald-700' : 'text-red-700'}>
                        {formatINR(totals.balanceDue)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      <span className={`text-xs font-semibold ${getStatusTextClass(totals.status)}`}>
                        {getStatusLabel(totals.status, 'en')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditBill(bill)}
                          className="p-2 rounded-lg text-[#003340] hover:bg-[#E0F1F5] transition-colors cursor-pointer"
                          title="Open & Edit"
                          aria-label="Open & Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareBill(bill)}
                          className="p-2 rounded-lg text-[#15803D] hover:bg-emerald-50 transition-colors cursor-pointer"
                          title="Print & Share"
                          aria-label="Print & Share"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateBill(bill)}
                          className="p-2 rounded-lg text-[#536D76] hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Duplicate Bill"
                          aria-label="Duplicate Bill"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(bill.id)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete Bill"
                          aria-label="Delete Bill"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="md:hidden divide-y divide-[#E6EEF0]">
            {filtered.map(({ bill, totals }) => (
              <div key={bill.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-base text-[#003340] truncate">
                      {bill.customerName || 'Unnamed Customer'}
                    </p>
                    <p className="font-mono text-[11px] text-[#536D76] mt-0.5 tabular-nums">
                      {bill.billNumber} · {formatDateTime(bill.createdAt)}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold shrink-0 ${getStatusTextClass(totals.status)}`}>
                    {getStatusLabel(totals.status, 'en')}
                  </span>
                </div>

                <p className="text-xs text-[#4D6872]">
                  {[bill.customerPhone, bill.eventType, formatShortDate(bill.eventDate)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <div>
                    <span className="text-[#536D76]">Total </span>
                    <span className="font-mono font-semibold text-[#003340] tabular-nums">
                      {formatINR(totals.grandTotal)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#536D76]">Balance </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        totals.balanceDue === 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatINR(totals.balanceDue)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#EDF3F5]">
                  <button
                    type="button"
                    onClick={() => onEditBill(bill)}
                    className="flex-1 py-2.5 rounded-lg bg-[#003340] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#E5B82E]" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareBill(bill)}
                    className="flex-1 py-2.5 rounded-lg bg-[#15803D] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Print / Share
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateBill(bill)}
                    className="p-2.5 rounded-lg border border-[#CBD8DC] text-[#003340] cursor-pointer"
                    aria-label="Duplicate"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(bill.id)}
                    className="p-2.5 rounded-lg border border-red-200 text-red-600 cursor-pointer"
                    aria-label="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (No window.confirm) */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete bill"
        >
          <div className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-5 shadow-xl">
            <h3 className="font-display font-bold text-base text-[#003340]">
              Delete this bill?
            </h3>
            <p className="text-sm text-[#536D76] mt-1.5">
              This bill will be permanently removed from your saved history on this device.
            </p>
            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD8DC] text-sm font-medium text-[#003340] hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteBill(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer"
              >
                Delete Bill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
