import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Share2,
} from 'lucide-react';
import type { BillRecord, CustomerSummary } from '../types.ts';
import {
  computeBillTotals,
  formatDateTime,
  formatINR,
  formatShortDate,
  getStatusLabel,
  getStatusTextClass,
} from '../utils/format.ts';

interface CustomersViewProps {
  customers: CustomerSummary[];
  onEditBill: (bill: BillRecord) => void;
  onShareBill: (bill: BillRecord) => void;
  onNewBillForCustomer: (customer: { name: string; phone: string; address: string }) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  onEditBill,
  onShareBill,
  onNewBillForCustomer,
}) => {
  const [query, setQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(
    customers[0]?.key ?? null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const hay = [
        c.name,
        c.phone,
        c.address,
        ...c.bills.map((b) => `${b.billNumber} ${b.eventType} ${b.venue}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [customers, query]);

  const activeCustomer =
    filtered.find((c) => c.key === selectedKey) ?? filtered[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Live Search */}
      <div className="relative max-w-lg">
        <Search className="w-4 h-4 text-[#536D76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer history by name, phone, area, or bill no..."
          className="w-full rounded-lg border border-[#CBD8DC] bg-white pl-9 pr-3.5 py-2.5 text-sm text-[#0B242C] placeholder:text-slate-400 focus:outline-none focus:border-[#00586E] focus:ring-2 focus:ring-[#00586E]/15 min-h-[44px]"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#D5E1E5] rounded-xl p-10 text-center">
          <p className="font-display text-base font-semibold text-[#003340]">
            No customer history found
          </p>
          <p className="text-sm text-[#536D76] mt-1">
            Save bills with a customer name or phone number to automatically track their booking history here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Customer List */}
          <div className="lg:col-span-5 bg-white border border-[#D5E1E5] rounded-xl overflow-hidden divide-y divide-[#E6EEF0]">
            {filtered.map((customer) => {
              const isActive = activeCustomer?.key === customer.key;
              return (
                <button
                  key={customer.key}
                  type="button"
                  onClick={() => setSelectedKey(customer.key)}
                  className={`w-full text-left px-4 py-3.5 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    isActive ? 'bg-[#EAF4F7]' : 'hover:bg-[#F7FAFB]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-semibold text-sm text-[#003340] truncate">
                      {customer.name}
                    </p>
                    <p className="text-xs text-[#536D76] mt-0.5 truncate tabular-nums">
                      {[customer.phone, `${customer.totalOrders} ${customer.totalOrders === 1 ? 'bill' : 'bills'}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-2">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#003340] tabular-nums">
                        {formatINR(customer.totalBilled)}
                      </p>
                      <p
                        className={`font-mono text-[11px] font-medium tabular-nums ${
                          customer.totalBalance === 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {customer.totalBalance === 0 ? 'Settled' : `Due ${formatINR(customer.totalBalance)}`}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7C97A0]" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Customer History Panel */}
          {activeCustomer && (
            <div className="lg:col-span-7 bg-white border border-[#D5E1E5] rounded-xl overflow-hidden">
              <div className="bg-[#003340] px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold text-[#F2CF5B] truncate">
                    {activeCustomer.name}
                  </h3>
                  <p className="text-xs text-[#CDE5EC] mt-0.5">
                    {[activeCustomer.phone, activeCustomer.address].filter(Boolean).join(' · ') || 'No phone/address recorded'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNewBillForCustomer({
                      name: activeCustomer.name,
                      phone: activeCustomer.phone,
                      address: activeCustomer.address,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4A017] text-[#00232C] text-xs font-semibold hover:bg-[#E5B82E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Bill for Customer
                </button>
              </div>
              <div className="gold-meander-pattern" />

              {/* Customer Lifetime Totals */}
              <div className="grid grid-cols-3 divide-x divide-[#E3ECEF] bg-[#F4F8F9] border-b border-[#D5E1E5]">
                <div className="p-3.5">
                  <p className="text-[11px] text-[#536D76]">Total Orders</p>
                  <p className="font-mono text-base font-semibold text-[#003340] mt-0.5 tabular-nums">
                    {activeCustomer.totalOrders}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] text-[#536D76]">Total Paid</p>
                  <p className="font-mono text-base font-semibold text-emerald-700 mt-0.5 tabular-nums">
                    {formatINR(activeCustomer.totalReceived)}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] text-[#536D76]">Balance Due</p>
                  <p
                    className={`font-mono text-base font-semibold mt-0.5 tabular-nums ${
                      activeCustomer.totalBalance === 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatINR(activeCustomer.totalBalance)}
                  </p>
                </div>
              </div>

              {/* Chronological Bills */}
              <div className="divide-y divide-[#E6EEF0]">
                {activeCustomer.bills.map((bill) => {
                  const totals = computeBillTotals(bill);
                  return (
                    <div key={bill.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono font-semibold text-[#003340] tabular-nums">
                            {bill.billNumber}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="font-mono text-[#536D76] tabular-nums">
                            {formatDateTime(bill.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#0B242C] mt-1">
                          {bill.eventType || 'Event Booking'}
                        </p>
                        <p className="text-xs text-[#536D76] mt-0.5">
                          {[formatShortDate(bill.eventDate), bill.venue].filter(Boolean).join(' · ')}
                        </p>
                      </div>

                      <div className="flex sm:flex-col sm:items-end justify-between gap-2 shrink-0">
                        <div className="sm:text-right">
                          <p className="font-mono text-sm font-semibold text-[#003340] tabular-nums">
                            {formatINR(totals.grandTotal)}
                          </p>
                          <p className={`text-[11px] font-semibold ${getStatusTextClass(totals.status)}`}>
                            {getStatusLabel(totals.status, 'en')}
                            {totals.balanceDue > 0 ? ` · Due ${formatINR(totals.balanceDue)}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditBill(bill)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD8DC] text-xs font-semibold text-[#003340] hover:bg-[#F0F8FA] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onShareBill(bill)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#15803D] text-white text-xs font-semibold hover:bg-[#166534] cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            Share
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
