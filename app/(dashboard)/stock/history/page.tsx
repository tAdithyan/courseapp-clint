"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";

import api from "@/lib/axios";

import {
  STOCK_TYPES,
  emptyPagination,
  errorMessage,
  formatDate,
  formatNumber,
} from "@/lib/inventory";
import type { Pagination } from "@/lib/inventory";

type Transaction = {
  _id: string;
  productName: string;
  sku: string;
  type: string;
  quantity: number;
  balanceAfter: number;
  referenceNumber?: string;
  date: string;
  note?: string;
};

const typeClass = (type: string) => {
  if (["PURCHASE", "ADJUSTMENT_IN", "OPENING", "SALE_REVERSAL"].includes(type)) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }

  if (["SALE", "ADJUSTMENT_OUT", "PURCHASE_REVERSAL"].includes(type)) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }

  return "bg-slate-100 text-slate-600 border-slate-200";
};

export default function StockHistoryPage() {
  const [rows, setRows] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);

  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/stock/history", {
        params: { search, type, from, to, page, limit: 20 },
      });

      setRows(reply.data?.transactions || []);
      setPagination(reply.data?.pagination || emptyPagination);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load stock history."));
    } finally {
      setLoading(false);
    }
  }, [search, type, from, to, page]);

  useEffect(() => {
    const timer = setTimeout(loadHistory, 300);

    return () => clearTimeout(timer);
  }, [loadHistory]);

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stock History</h1>

          <p className="mt-1 text-sm text-gray-500">
            Every stock movement, in date order.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/stock"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <ArrowLeft size={14} />
            Back to stock
          </Link>

          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search product or code"
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 sm:max-w-xs"
          />

          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 sm:w-48"
          >
            <option value="">All movements</option>

            {STOCK_TYPES.map((item) => (
              <option key={item} value={item}>
                {item.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 sm:w-40"
            title="From date"
          />

          <input
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 sm:w-40"
            title="To date"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Movement</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Note</th>
              </tr>
            </thead>

            <tbody>
              {loading || rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-gray-400">
                    {loading ? "Loading history..." : "No stock movements found."}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {formatDate(row.date)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium text-gray-800">
                        {row.productName || "—"}
                      </p>

                      <p className="text-[11px] text-gray-400">{row.sku}</p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${typeClass(row.type)}`}
                      >
                        {row.type.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${
                        row.quantity >= 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {row.quantity >= 0 ? "+" : ""}
                      {formatNumber(row.quantity)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-700">
                      {formatNumber(row.balanceAfter)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {row.referenceNumber || "—"}
                    </td>

                    <td className="max-w-[240px] truncate px-4 py-3 text-gray-500">
                      {row.note || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 sm:flex-row">
          <p className="text-xs text-gray-500">
            {pagination.totalRecords} movements
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Prev
            </button>

            <span className="text-xs font-medium text-gray-600">
              {page} / {Math.max(pagination.totalPages, 1)}
            </span>

            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
