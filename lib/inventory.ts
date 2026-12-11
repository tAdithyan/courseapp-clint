// Shared helpers for the inventory module.

export const PRODUCT_UNITS = [
  "Nos",
  "Piece",
  "Kg",
  "Gram",
  "Litre",
  "ml",
  "Box",
  "Packet",
  "Dozen",
  "Meter",
  "Other",
];

export const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
  "Cheque",
  "Other",
];

export const PAYMENT_STATUSES = ["Paid", "Partial", "Unpaid"];

export const STOCK_TYPES = [
  "OPENING",
  "PURCHASE",
  "SALE",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "PURCHASE_REVERSAL",
  "SALE_REVERSAL",
];

export const formatCurrency = (value?: number | string | null) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const formatNumber = (value?: number | string | null) =>
  Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 3,
  });

export const formatDate = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const todayString = () => {
  const date = new Date();

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
};

export const monthLabel = (value: string) => {
  const [year, month] = value.split("-").map(Number);

  return new Date(year, (month || 1) - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
};

export const paymentStatusClass = (status?: string) => {
  if (status === "Paid") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (status === "Partial") return "bg-amber-50 text-amber-700 border-amber-200";

  return "bg-rose-50 text-rose-700 border-rose-200";
};

export const statusClass = (status?: string) =>
  status === "Active"
    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
    : "bg-slate-100 text-slate-600 border-slate-200";

export type ProductRow = {
  _id: string;
  name: string;
  sku: string;
  categoryId: string | null;
  categoryName?: string;
  description?: string;
  unit: string;
  purchaseRate: number;
  salesRate: number;
  openingStock: number;
  availableStock: number;
  minimumStock: number;
  gstPercentage: number;
  image?: string;
  status: string;
  isLowStock?: boolean;
  purchasedQuantity?: number;
  soldQuantity?: number;
  adjustmentQuantity?: number;
};

export type CategoryRow = {
  _id: string;
  name: string;
  description?: string;
  status: string;
  productCount?: number;
};

export type SupplierRow = {
  _id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  gstNumber?: string;
  notes?: string;
  status?: string;
};

export type CustomerRow = {
  _id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  gstNumber?: string;
  notes?: string;
  status?: string;
};

export type BillItem = {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  quantity: number;
  rate: number;
  discount: number;
  gstPercentage: number;
  gstAmount?: number;
  total?: number;
};

export type BillRow = {
  _id: string;
  invoiceNumber: string;
  supplierId?: string | null;
  supplierName?: string;
  customerId?: string | null;
  customerName?: string;
  purchaseDate?: string;
  salesDate?: string;
  items: BillItem[];
  subtotal: number;
  discountTotal: number;
  gstTotal: number;
  grandTotal: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  notes?: string;
  createdAt?: string;
};

export type Pagination = {
  totalRecords: number;
  currentPage: number;
  totalPages: number;
  pageLimit: number;
};

export const emptyPagination: Pagination = {
  totalRecords: 0,
  currentPage: 1,
  totalPages: 1,
  pageLimit: 10,
};

export const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || error?.message || fallback;
