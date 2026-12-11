"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Printer, Trash2 } from "lucide-react";

import api from "@/lib/axios";

import {
  errorMessage,
  formatCurrency,
  formatDate,
  formatNumber,
  paymentStatusClass,
} from "@/lib/inventory";
import type { BillRow } from "@/lib/inventory";

import BillForm from "@/components/inventory/BillForm";

import {
  Badge,
  ConfirmDialog,
  PageHeader,
  Spinner,
  ToastStack,
  useToasts,
} from "@/components/inventory/ui";

type CompanyInfo = {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  logo?: string;
  gstNumber?: string;
};

export default function SaleDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const { toasts, push, dismiss } = useToasts();

  const [sale, setSale] = useState<BillRow | null>(null);
  const [company, setCompany] = useState<CompanyInfo>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    try {
      const raw =
        localStorage.getItem("courseflow-company") ||
        sessionStorage.getItem("courseflow-company");

      if (raw) setCompany(JSON.parse(raw));
    } catch {
      setCompany({});
    }
  }, []);

  const loadSale = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get(`/sales/${id}`);

      setSale(reply.data?.sale || null);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load this sale."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadSale();
  }, [id, loadSale]);

  const confirmDelete = async () => {
    setDeleteLoading(true);

    try {
      await api.delete(`/sales/${id}`);

      router.push("/sales");
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the sale."));
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-gray-500">
        <Spinner />
        Loading sale...
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error || "Sale not found."}
        </p>

        <Link
          href="/sales"
          className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700"
        >
          <ArrowLeft size={15} />
          Back to sales
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title={`Invoice ${sale.invoiceNumber}`}
        subtitle={`${sale.customerName} · ${formatDate(sale.salesDate)}`}
      >
        <Link
          href="/sales"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          <ArrowLeft size={14} />
          Back
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          <Printer size={14} />
          Print invoice
        </button>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Pencil size={14} />
          Edit
        </button>

        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
        >
          <Trash2 size={14} />
          Delete
        </button>
      </PageHeader>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }

          #invoice-print,
          #invoice-print * {
            visibility: visible;
          }

          #invoice-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: 0;
            padding: 0;
          }
        }
      `}</style>

      <div
        id="invoice-print"
        className="rounded-xl border border-gray-100 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-gray-100 pb-4 sm:flex-row">
          <div className="flex items-start gap-3">
            {company.logo ? (
              <img
                src={company.logo}
                alt={company.name || "Company logo"}
                className="h-12 w-12 rounded-lg border border-gray-100 object-contain"
              />
            ) : null}

            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {company.name || "Your company"}
              </h2>

              {company.address && (
                <p className="max-w-xs text-xs text-gray-500">{company.address}</p>
              )}

              <p className="text-xs text-gray-500">
                {[company.phone, company.email].filter(Boolean).join(" · ")}
              </p>

              {company.gstNumber && (
                <p className="text-xs text-gray-500">
                  GST: {company.gstNumber}
                </p>
              )}
            </div>
          </div>

          <div className="text-sm sm:text-right">
            <p className="text-base font-bold uppercase tracking-wide text-teal-700">
              Sales invoice
            </p>

            <p className="mt-1 font-semibold text-gray-800">
              {sale.invoiceNumber}
            </p>

            <p className="text-xs text-gray-500">
              Date: {formatDate(sale.salesDate)}
            </p>

            <p className="text-xs text-gray-500">
              Payment: {sale.paymentMethod}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-gray-50 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
            Bill to
          </p>

          <p className="font-semibold text-gray-800">{sale.customerName}</p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">Product</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Rate</th>
                <th className="px-3 py-2 text-right">Discount</th>
                <th className="px-3 py-2 text-right">GST</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>

            <tbody>
              {sale.items.map((item, index) => (
                <tr key={`${item.productId}-${index}`} className="border-t border-gray-100">
                  <td className="px-3 py-2 text-gray-500">{index + 1}</td>

                  <td className="px-3 py-2">
                    <p className="font-medium text-gray-800">
                      {item.productName}
                    </p>

                    <p className="text-[11px] text-gray-400">{item.sku}</p>
                  </td>

                  <td className="px-3 py-2 text-right">
                    {formatNumber(item.quantity)} {item.unit}
                  </td>

                  <td className="px-3 py-2 text-right">
                    {formatCurrency(item.rate)}
                  </td>

                  <td className="px-3 py-2 text-right">
                    {formatCurrency(item.discount)}
                  </td>

                  <td className="px-3 py-2 text-right">
                    {formatNumber(item.gstPercentage)}% ({formatCurrency(item.gstAmount)})
                  </td>

                  <td className="px-3 py-2 text-right font-semibold">
                    {formatCurrency(item.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:justify-between">
          <div className="text-xs text-gray-500">
            {sale.notes && <p className="max-w-sm">Notes: {sale.notes}</p>}

            <p className="mt-4 font-semibold text-gray-600">
              Thank you for your business.
            </p>
          </div>

          <div className="min-w-[240px] space-y-1 text-sm">
            <Row label="Subtotal" value={formatCurrency(sale.subtotal)} />
            <Row label="Discount" value={`- ${formatCurrency(sale.discountTotal)}`} />
            <Row label="GST" value={formatCurrency(sale.gstTotal)} />
            <Row label="Grand total" value={formatCurrency(sale.grandTotal)} strong />
            <Row label="Paid" value={formatCurrency(sale.paidAmount)} />
            <Row label="Balance" value={formatCurrency(sale.balanceAmount)} />

            <div className="flex justify-end pt-1">
              <Badge className={paymentStatusClass(sale.paymentStatus)}>
                {sale.paymentStatus}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <BillForm
        mode="sale"
        open={formOpen}
        initial={sale}
        onClose={() => setFormOpen(false)}
        onSaved={(message) => {
          push("success", message);
          setFormOpen(false);
          loadSale();
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        message={`Delete sale ${sale.invoiceNumber}? Its stock reduction is removed.`}
        loading={deleteLoading}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-6">
      <span className={strong ? "font-bold text-gray-800" : "text-gray-500"}>
        {label}
      </span>

      <span className={strong ? "font-bold text-gray-900" : "font-medium text-gray-700"}>
        {value}
      </span>
    </div>
  );
}
