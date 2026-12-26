import type { BillRecord, BillTotals, CustomerSummary, PaymentStatus } from '../types.ts';

export function computeBillTotals(bill: BillRecord): BillTotals {
  const hasExplicitTotal = typeof bill.totalAmount === 'number' && Number.isFinite(bill.totalAmount);
  const legacyItemsSubtotal = bill.items.reduce((sum, item) => {
    if (item.kind === 'text') return sum;
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const rate = Number.isFinite(item.rate) ? Math.max(0, item.rate) : 0;
    return sum + qty * rate;
  }, 0);

  const itemsSubtotal = hasExplicitTotal ? Math.max(0, bill.totalAmount) : legacyItemsSubtotal;

  const extrasTotal = bill.extraCharges.reduce((sum, ch) => {
    const amt = Number.isFinite(ch.amount) ? Math.max(0, ch.amount) : 0;
    return sum + amt;
  }, 0);

  const grossTotal = itemsSubtotal + extrasTotal;
  const discount = Number.isFinite(bill.discount) ? Math.min(grossTotal, Math.max(0, bill.discount)) : 0;
  const grandTotal = Math.max(0, grossTotal - discount);
  const advancePaid = Number.isFinite(bill.advancePaid) ? Math.max(0, bill.advancePaid) : 0;
  const balanceDue = Math.max(0, grandTotal - advancePaid);

  let status: PaymentStatus = 'pending';
  if (grandTotal > 0 && balanceDue === 0) {
    status = 'paid';
  } else if (advancePaid > 0 && balanceDue > 0) {
    status = 'partial';
  } else if (grandTotal === 0 && advancePaid > 0) {
    status = 'paid';
  }

  return {
    itemsSubtotal,
    extrasTotal,
    grossTotal,
    discount,
    grandTotal,
    advancePaid,
    balanceDue,
    status,
  };
}

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const datePart = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const date = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeOnly(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function sanitizePhoneForWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getNextBillNumber(bills: BillRecord[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const bill of bills) {
    const match = bill.billNumber.match(/(\d+)\s*$/);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (seq > maxSeq && seq < 100000) maxSeq = seq;
    }
  }
  const next = String(maxSeq + 1).padStart(3, '0');
  return `AMG-${year}-${next}`;
}

export function buildCustomerSummaries(bills: BillRecord[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const bill of bills) {
    const normalizedPhone = bill.customerPhone.replace(/\D/g, '');
    const normalizedName = bill.customerName.trim().toLowerCase();
    if (!normalizedName && !normalizedPhone) continue;

    const key = normalizedPhone.length >= 8 ? `p:${normalizedPhone}` : `n:${normalizedName}`;
    const totals = computeBillTotals(bill);

    let summary = map.get(key);
    if (!summary) {
      summary = {
        key,
        name: bill.customerName.trim() || 'Unnamed Customer',
        phone: bill.customerPhone.trim(),
        address: bill.customerAddress.trim(),
        bills: [],
        totalOrders: 0,
        totalBilled: 0,
        totalReceived: 0,
        totalBalance: 0,
        lastBillDate: bill.createdAt,
      };
      map.set(key, summary);
    }

    if (!summary.phone && bill.customerPhone.trim()) summary.phone = bill.customerPhone.trim();
    if (!summary.address && bill.customerAddress.trim()) summary.address = bill.customerAddress.trim();
    if (new Date(bill.createdAt).getTime() > new Date(summary.lastBillDate).getTime()) {
      summary.lastBillDate = bill.createdAt;
      if (bill.customerName.trim()) summary.name = bill.customerName.trim();
    }

    summary.bills.push(bill);
    summary.totalOrders += 1;
    summary.totalBilled += totals.grandTotal;
    summary.totalReceived += Math.min(totals.advancePaid, totals.grandTotal);
    summary.totalBalance += totals.balanceDue;
  }

  return Array.from(map.values())
    .map((c) => ({
      ...c,
      bills: [...c.bills].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    }))
    .sort((a, b) => new Date(b.lastBillDate).getTime() - new Date(a.lastBillDate).getTime());
}

export function getStatusLabel(status: PaymentStatus, lang: 'en' | 'mr'): string {
  if (lang === 'mr') {
    if (status === 'paid') return 'पूर्ण जमा';
    if (status === 'partial') return 'अ‍ॅडव्हान्स जमा';
    return 'बाकी रक्कम';
  }
  if (status === 'paid') return 'Paid in Full';
  if (status === 'partial') return 'Advance Paid';
  return 'Balance Pending';
}

export function getStatusTextClass(status: PaymentStatus): string {
  if (status === 'paid') return 'text-emerald-700';
  if (status === 'partial') return 'text-amber-700';
  return 'text-red-700';
}

export function formatBillShareText(
  bill: BillRecord,
  groupName: string,
  groupLocation: string,
  groupPhone: string,
  upiId: string,
): string {
  const totals = computeBillTotals(bill);
  const mr = bill.language === 'mr';

  const lines: string[] = [];
  lines.push(`*${groupName}*`);
  if (groupLocation) lines.push(groupLocation);
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push(mr ? `बिल क्र.: ${bill.billNumber}` : `Bill No.: ${bill.billNumber}`);
  lines.push(mr ? `दिनांक व वेळ: ${formatDateTime(bill.createdAt)}` : `Date & Time: ${formatDateTime(bill.createdAt)}`);
  lines.push('');
  lines.push(mr ? `*ग्राहक:* ${bill.customerName || '-'}` : `*Client:* ${bill.customerName || '-'}`);
  if (bill.customerPhone) lines.push(mr ? `मोबाईल: ${bill.customerPhone}` : `Phone: ${bill.customerPhone}`);
  if (bill.eventType) lines.push(mr ? `कार्यक्रम: ${bill.eventType}` : `Event: ${bill.eventType}`);
  if (bill.eventDate) lines.push(mr ? `कार्यक्रम तारीख: ${formatShortDate(bill.eventDate)}${bill.reportingTime ? ` (${bill.reportingTime})` : ''}` : `Event Date: ${formatShortDate(bill.eventDate)}${bill.reportingTime ? ` (${bill.reportingTime})` : ''}`);
  if (bill.venue) lines.push(mr ? `ठिकाण: ${bill.venue}` : `Venue: ${bill.venue}`);
  if (bill.duration) lines.push(mr ? `कालावधी: ${bill.duration}` : `Duration: ${bill.duration}`);
  lines.push('');
  lines.push(mr ? '*सेटअप तपशील:*' : '*Setup Details:*');

  let itemIdx = 1;
  for (const item of bill.items) {
    if (item.kind === 'text') {
      if (item.title || item.description) {
        lines.push(`• ${[item.title, item.description].filter(Boolean).join(' — ')}`);
      }
    } else {
      const qtyPart = item.quantity > 1 ? ` (${item.quantity}${item.unit ? ` ${item.unit}` : ''})` : item.unit ? ` (${item.quantity} ${item.unit})` : '';
      lines.push(`${itemIdx}. ${item.title}${qtyPart}`);
      if (item.description) lines.push(`   ${item.description}`);
      itemIdx += 1;
    }
  }

  lines.push('');
  lines.push(mr ? '*ऑर्डर रक्कम:*' : '*Order Amount:*');
  if (totals.extrasTotal > 0 || totals.discount > 0) {
    lines.push(`${mr ? 'ऑर्डर रक्कम' : 'Package Amount'}: ${formatINR(totals.itemsSubtotal)}`);
  }
  for (const extra of bill.extraCharges) {
    if (extra.label && extra.amount > 0) {
      lines.push(`${extra.label}: ${formatINR(extra.amount)}`);
    }
  }
  if (totals.discount > 0) {
    lines.push(`${mr ? 'सूट (Discount)' : 'Discount'}: -${formatINR(totals.discount)}`);
  }
  lines.push(`*${mr ? 'एकूण रक्कम' : 'Total Amount'}: ${formatINR(totals.grandTotal)}*`);
  lines.push(`${mr ? 'अ‍ॅडव्हान्स जमा' : 'Advance Paid'}: ${formatINR(totals.advancePaid)} (${bill.paymentMode})`);
  lines.push(`*${mr ? 'बाकी रक्कम' : 'Balance Due'}: ${formatINR(totals.balanceDue)}*`);
  lines.push(`${mr ? 'स्थिती' : 'Status'}: ${getStatusLabel(totals.status, bill.language)}`);

  if (bill.customNoteText.trim()) {
    lines.push('');
    lines.push(`*${bill.customNoteHeading.trim() || (mr ? 'विशेष सूचना' : 'Note')}:*`);
    lines.push(bill.customNoteText.trim());
  }

  if (upiId && totals.balanceDue > 0) {
    lines.push('');
    lines.push(`UPI: ${upiId}`);
  }

  if (groupPhone) {
    lines.push('');
    lines.push(mr ? `संपर्क: ${groupPhone}` : `Contact: ${groupPhone}`);
  }

  lines.push('');
  lines.push(mr ? 'धन्यवाद!' : 'Thank you for booking with us!');
  return lines.join('\n');
}

export async function compressLogoFile(file: File, maxSize = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png', 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
