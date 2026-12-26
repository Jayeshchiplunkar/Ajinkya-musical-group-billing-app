export type AppView = 'studio' | 'bills' | 'customers' | 'drive' | 'brand';

export type StudioMode = 'split' | 'edit' | 'preview';

export type BillLanguage = 'en' | 'mr';

export type LogoShape = 'circle' | 'rounded' | 'square';

export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque';

export type PaymentStatus = 'paid' | 'partial' | 'pending';

export type BillLineKind = 'item' | 'text';

export interface BillLineItem {
  id: string;
  kind: BillLineKind;
  title: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
}

export interface ExtraCharge {
  id: string;
  label: string;
  amount: number;
}

export interface GroupProfile {
  nameEn: string;
  nameMr: string;
  taglineEn: string;
  taglineMr: string;
  locationEn: string;
  locationMr: string;
  phonePrimary: string;
  phoneSecondary: string;
  whatsappNumber: string;
  address: string;
  upiId: string;
  registrationNo: string;
  signatoryName: string;
  /** Custom uploaded logo stored as a compressed data URL. Empty string uses the default Ajinkya SVG medallion. */
  logoDataUrl: string;
  logoShape: LogoShape;
  defaultTermsEn: string;
  defaultTermsMr: string;
  defaultBillLanguage: BillLanguage;
}

export interface BillRecord {
  id: string;
  billNumber: string;
  /** ISO string for exact date & time when bill was created */
  createdAt: string;
  /** ISO string for exact date & time when bill was last saved/updated */
  updatedAt: string;
  language: BillLanguage;
  // Customer details
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  // Event details
  eventType: string;
  eventDate: string; // YYYY-MM-DD
  reportingTime: string; // e.g., "06:00 PM"
  venue: string;
  duration: string; // e.g., "4 Hours"
  // Left Column: Setup details & custom text-only rows (no per-item amount required)
  items: BillLineItem[];
  // Right Column: Overall order amount, optional extra charges, discount, payment
  totalAmount: number;
  extraCharges: ExtraCharge[];
  discount: number;
  advancePaid: number;
  paymentMode: PaymentMode;
  // Custom text added directly inside the bill
  customNoteHeading: string;
  customNoteText: string;
  termsText: string;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  address: string;
  bills: BillRecord[];
  totalOrders: number;
  totalBilled: number;
  totalReceived: number;
  totalBalance: number;
  lastBillDate: string;
}

export interface BillTotals {
  itemsSubtotal: number;
  extrasTotal: number;
  grossTotal: number;
  discount: number;
  grandTotal: number;
  advancePaid: number;
  balanceDue: number;
  status: PaymentStatus;
}

export interface SetupPreset {
  id: string;
  nameEn: string;
  nameMr: string;
  eventType: string;
  duration: string;
  suggestedTotal: number;
  items: Array<Omit<BillLineItem, 'id'>>;
}
