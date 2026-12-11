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

export default function PurchaseDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const { toasts, push, dismiss } = useToasts();

  const [purchase, setPurchase] = useState<BillRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadPurchase = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get(`/purchases/${id}`);

      setPurchase(reply.data?.purchase || null);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load this purchase."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadPurchase();
  }, [id, loadPurchase]);

  const confirmDelete = async () => {
    setDeleteLoading(true);

    try {
      await api.delete(`/purchases/${id}`);

      router.push("/purchases");
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the purchase."));
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-gray-500">
        <Spinner />
        Loading purchase...
      </div>
    );
  }

  if (error || !purchase) {
    return (
      <div className="space-y-4">
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error || "Purchase not found."}
        </p>

        <Link
          href="/purchases"
          className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700"
        >
          <ArrowLeft size={15} />
          Back to purchases
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title={`Purchase ${purchase.invoiceNumber}`}
        subtitle={`${purchase.supplierName} · ${formatDate(purchase.purchaseDate)}`}
      >
        <Link
          href="/purchases"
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
          Print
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

      <div id="invoice-print" className="space-y-4 rounded-xl border border-gray-100 bg-white p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 pb-4 sm:flex-row">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Purchase bill</h2>

            <p className="text-xs text-gray-500">
              {purchase.invoiceNumber}
            </p>
          </div>

          <div className="text-sm sm:text-right">
            <p className="font-semibold text-gray-800">
              {purchase.supplierName}
            </p>

            <p className="text-xs text-gray-500">
              Date: {formatDate(purchase.purchaseDate)}
            </p>

            <p className="text-xs text-gray-500">
              Method: {purchase.paymentMethod}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Product</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Rate</th>
                <th className="px-3 py-2 text-right">Discount</th>
                <th className="px-3 py-2 text-right">GST</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>

            <tbody>
              {purchase.items.map((item, index) => (
                <tr key={`${item.productId}-${index}`} className="border-t border-gray-100">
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

        <div className="flex flex-col gap-4 sm:flex-row sm:justify-between">
          <div className="text-xs text-gray-500">
            {purchase.notes && <p className="max-w-sm">Notes: {purchase.notes}</p>}
          </div>

          <div className="min-w-[240px] space-y-1 text-sm">
            <Row label="Subtotal" value={formatCurrency(purchase.subtotal)} />
            <Row label="Discount" value={`- ${formatCurrency(purchase.discountTotal)}`} />
            <Row label="GST" value={formatCurrency(purchase.gstTotal)} />
            <Row label="Grand total" value={formatCurrency(purchase.grandTotal)} strong />
            <Row label="Paid" value={formatCurrency(purchase.paidAmount)} />
            <Row label="Balance" value={formatCurrency(purchase.balanceAmount)} />

            <div className="flex justify-end pt-1">
              <Badge className={paymentStatusClass(purchase.paymentStatus)}>
                {purchase.paymentStatus}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <BillForm
        mode="purchase"
        open={formOpen}
        initial={purchase}
        onClose={() => setFormOpen(false)}
        onSaved={(message) => {
          push("success", message);
          setFormOpen(false);
          loadPurchase();
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        message={`Delete purchase ${purchase.invoiceNumber}? Its stock increase is removed.`}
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
