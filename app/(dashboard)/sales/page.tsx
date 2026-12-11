"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Eye,
  IndianRupee,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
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

export default function SalesPage() {
  const { toasts, push, dismiss } = useToasts();

  const [sales, setSales] = useState<BillRow[]>([]);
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

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/sales", {
        params: {
          search,
          paymentStatus: paymentFilter,
          from,
          to,
          page,
          limit: 10,
        },
      });

      setSales(reply.data?.sales || []);
      setPagination(reply.data?.pagination || emptyPagination);
      setSummary(
        reply.data?.summary || { grandTotal: 0, paidAmount: 0, balanceAmount: 0 }
      );
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load sales."));
    } finally {
      setLoading(false);
    }
  }, [search, paymentFilter, from, to, page]);

  useEffect(() => {
    const timer = setTimeout(loadSales, 300);

    return () => clearTimeout(timer);
  }, [loadSales]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = async (sale: BillRow) => {
    try {
      const reply = await api.get(`/sales/${sale._id}`);

      setEditing(reply.data?.sale || sale);
      setFormOpen(true);
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to load the sale."));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteLoading(true);

    try {
      const reply = await api.delete(`/sales/${deleting._id}`);

      push("success", reply.data?.message || "Sale deleted");
      setDeleting(null);
      loadSales();
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the sale."));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title="Sales"
        subtitle="Record customer bills. Each sale reduces stock."
      >
        <button
          type="button"
          onClick={loadSales}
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
          New sale
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Sales amount"
          value={formatCurrency(summary.grandTotal)}
          icon={ShoppingBag}
          tone="violet"
        />

        <StatCard
          label="Received"
          value={formatCurrency(summary.paidAmount)}
          icon={IndianRupee}
          tone="emerald"
        />

        <StatCard
          label="Balance"
          value={formatCurrency(summary.balanceAmount)}
          icon={IndianRupee}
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
            placeholder="Search invoice or customer"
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
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Grand total</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading || sales.length === 0 ? (
                <EmptyRow
                  colSpan={8}
                  loading={loading}
                  message="No sales yet."
                />
              ) : (
                sales.map((sale) => (
                  <tr
                    key={sale._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className={`${tableCellClass} font-semibold text-gray-800`}>
                      {sale.invoiceNumber}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {sale.customerName || "—"}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {formatDate(sale.salesDate)}
                    </td>

                    <td className={`${tableCellClass} text-right font-semibold`}>
                      {formatCurrency(sale.grandTotal)}
                    </td>

                    <td className={`${tableCellClass} text-right text-emerald-700`}>
                      {formatCurrency(sale.paidAmount)}
                    </td>

                    <td className={`${tableCellClass} text-right text-rose-600`}>
                      {formatCurrency(sale.balanceAmount)}
                    </td>

                    <td className={tableCellClass}>
                      <Badge className={paymentStatusClass(sale.paymentStatus)}>
                        {sale.paymentStatus}
                      </Badge>
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/sales/${sale._id}`}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                          title="View and print"
                        >
                          <Eye size={15} />
                        </Link>

                        <button
                          type="button"
                          onClick={() => openEdit(sale)}
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(sale)}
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
        mode="sale"
        open={formOpen}
        initial={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(message) => {
          push("success", message);
          setFormOpen(false);
          loadSales();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        message={`Delete sale ${deleting?.invoiceNumber || ""}? Its stock reduction is removed.`}
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
