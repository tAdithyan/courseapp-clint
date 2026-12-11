"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Eye,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";

import api from "@/lib/axios";

import {
  emptyPagination,
  errorMessage,
  formatCurrency,
  formatDate,
  paymentStatusClass,
} from "@/lib/inventory";
import type { BillRow, Pagination } from "@/lib/inventory";

import BillForm from "@/components/inventory/BillForm";

import {
  Badge,
  ConfirmDialog,
  EmptyRow,
  PageHeader,
  PaginationBar,
  SearchBox,
  SelectInput,
  StatCard,
  TextInput,
  ToastStack,
  tableCellClass,
  tableHeadClass,
  useToasts,
} from "@/components/inventory/ui";

export default function PurchasesPage() {
  const { toasts, push, dismiss } = useToasts();

  const [purchases, setPurchases] = useState<BillRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);
  const [summary, setSummary] = useState({
    grandTotal: 0,
    paidAmount: 0,
    balanceAmount: 0,
  });

  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BillRow | null>(null);

  const [deleting, setDeleting] = useState<BillRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadPurchases = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/purchases", {
        params: {
          search,
          paymentStatus: paymentFilter,
          from,
          to,
          page,
          limit: 10,
        },
      });

      setPurchases(reply.data?.purchases || []);
      setPagination(reply.data?.pagination || emptyPagination);
      setSummary(
        reply.data?.summary || { grandTotal: 0, paidAmount: 0, balanceAmount: 0 }
      );
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load purchases."));
    } finally {
      setLoading(false);
    }
  }, [search, paymentFilter, from, to, page]);

  useEffect(() => {
    const timer = setTimeout(loadPurchases, 300);

    return () => clearTimeout(timer);
  }, [loadPurchases]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = async (purchase: BillRow) => {
    try {
      const reply = await api.get(`/purchases/${purchase._id}`);

      setEditing(reply.data?.purchase || purchase);
      setFormOpen(true);
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to load the purchase."));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteLoading(true);

    try {
      const reply = await api.delete(`/purchases/${deleting._id}`);

      push("success", reply.data?.message || "Purchase deleted");
      setDeleting(null);
      loadPurchases();
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the purchase."));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title="Purchases"
        subtitle="Record bills from suppliers. Each purchase increases stock."
      >
        <button
          type="button"
          onClick={loadPurchases}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          <RefreshCw size={14} />
          Refresh
        </button>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus size={15} />
          New purchase
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Purchase amount"
          value={formatCurrency(summary.grandTotal)}
          icon={Receipt}
          tone="blue"
        />

        <StatCard
          label="Paid"
          value={formatCurrency(summary.paidAmount)}
          icon={Wallet}
          tone="emerald"
        />

        <StatCard
          label="Balance"
          value={formatCurrency(summary.balanceAmount)}
          icon={Wallet}
          tone="rose"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchBox
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search invoice or supplier"
            className="sm:max-w-xs"
          />

          <SelectInput
            value={paymentFilter}
            onChange={(event) => {
              setPaymentFilter(event.target.value);
              setPage(1);
            }}
            className="sm:w-36"
          >
            <option value="">All payments</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Unpaid">Unpaid</option>
          </SelectInput>

          <TextInput
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="sm:w-40"
            title="From date"
          />

          <TextInput
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="sm:w-40"
            title="To date"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Grand total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading || purchases.length === 0 ? (
                <EmptyRow
                  colSpan={8}
                  loading={loading}
                  message="No purchases yet."
                />
              ) : (
                purchases.map((purchase) => (
                  <tr
                    key={purchase._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className={`${tableCellClass} font-semibold text-gray-800`}>
                      {purchase.invoiceNumber}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {purchase.supplierName || "—"}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {formatDate(purchase.purchaseDate)}
                    </td>

                    <td className={`${tableCellClass} text-right font-semibold`}>
                      {formatCurrency(purchase.grandTotal)}
                    </td>

                    <td className={`${tableCellClass} text-right text-emerald-700`}>
                      {formatCurrency(purchase.paidAmount)}
                    </td>

                    <td className={`${tableCellClass} text-right text-rose-600`}>
                      {formatCurrency(purchase.balanceAmount)}
                    </td>

                    <td className={tableCellClass}>
                      <Badge
                        className={paymentStatusClass(purchase.paymentStatus)}
                      >
                        {purchase.paymentStatus}
                      </Badge>
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/purchases/${purchase._id}`}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                          title="View"
                        >
                          <Eye size={15} />
                        </Link>

                        <button
                          type="button"
                          onClick={() => openEdit(purchase)}
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(purchase)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar pagination={pagination} onPage={setPage} />
      </div>

      <BillForm
        mode="purchase"
        open={formOpen}
        initial={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(message) => {
          push("success", message);
          setFormOpen(false);
          loadPurchases();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        message={`Delete purchase ${deleting?.invoiceNumber || ""}? Its stock increase is removed.`}
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
