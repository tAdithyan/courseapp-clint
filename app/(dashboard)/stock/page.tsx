"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  History,
  IndianRupee,
  PackagePlus,
  RefreshCw,
} from "lucide-react";

import api from "@/lib/axios";

import {
  emptyPagination,
  errorMessage,
  formatCurrency,
  formatNumber,
  todayString,
} from "@/lib/inventory";
import type { CategoryRow, Pagination } from "@/lib/inventory";

type StockRow = {
  _id: string;
  name: string;
  sku: string;
  unit: string;
  categoryName?: string;
  openingStock: number;
  purchasedQuantity: number;
  soldQuantity: number;
  adjustmentQuantity: number;
  availableStock: number;
  minimumStock: number;
  purchaseRate: number;
  isLowStock?: boolean;
};

export default function StockPage() {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    totalStockQuantity: 0,
    totalStockValue: 0,
    lowStockCount: 0,
  });

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [selected, setSelected] = useState<StockRow | null>(null);
  const [adjustType, setAdjustType] = useState("INCREASE");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [adjustDate, setAdjustDate] = useState(todayString());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const loadStock = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/stock", {
        params: {
          search,
          categoryId: categoryFilter,
          lowStock: lowStockOnly ? "true" : "",
          page,
          limit: 10,
        },
      });

      setRows(reply.data?.products || []);
      setPagination(reply.data?.pagination || emptyPagination);

      if (reply.data?.summary) setSummary(reply.data.summary);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load stock."));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, lowStockOnly, page]);

  useEffect(() => {
    const timer = setTimeout(loadStock, 300);

    return () => clearTimeout(timer);
  }, [loadStock]);

  useEffect(() => {
    api
      .get("/categories", { params: { limit: 200 } })
      .then((reply) => setCategories(reply.data?.categories || []))
      .catch(() => setCategories([]));
  }, []);

  const openAdjust = (row: StockRow) => {
    setSelected(row);
    setAdjustType("INCREASE");
    setQuantity("1");
    setReason("");
    setAdjustDate(todayString());
    setFormError("");
    setAdjustOpen(true);
  };

  const saveAdjustment = async () => {
    setFormError("");

    const amount = Number(quantity);

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Quantity must be more than zero.");
      return;
    }

    setSaving(true);

    try {
      const reply = await api.post("/stock/adjustment", {
        productId: selected?._id,
        type: adjustType,
        quantity: amount,
        reason,
        date: adjustDate,
      });

      setNotice(reply.data?.message || "Stock adjusted");
      setAdjustOpen(false);
      loadStock();
    } catch (requestError) {
      setFormError(errorMessage(requestError, "Unable to adjust stock."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Stock Management</h1>

          <p className="mt-1 text-sm text-gray-500">
            Available stock = opening + purchased − sold ± adjustments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/stock/history"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <History size={14} />
            Stock history
          </Link>

          <button
            type="button"
            onClick={loadStock}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {notice && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total products",
            value: formatNumber(summary.totalProducts),
            icon: Boxes,
            tone: "bg-blue-50 text-blue-600",
          },
          {
            label: "Stock quantity",
            value: formatNumber(summary.totalStockQuantity),
            icon: PackagePlus,
            tone: "bg-violet-50 text-violet-600",
          },
          {
            label: "Stock value",
            value: formatCurrency(summary.totalStockValue),
            icon: IndianRupee,
            tone: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Low stock products",
            value: formatNumber(summary.lowStockCount),
            icon: AlertTriangle,
            tone: "bg-rose-50 text-rose-600",
          },
        ].map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="flex items-start justify-between rounded-xl border border-gray-100 bg-white p-4"
            >
              <div>
                <p className="text-xs font-medium text-gray-500">{card.label}</p>

                <p className="mt-1 text-xl font-bold text-gray-900">
                  {card.value}
                </p>
              </div>

              <div className={`rounded-lg p-2.5 ${card.tone}`}>
                <Icon size={18} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name or code"
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 sm:max-w-xs"
          />

          <select
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 sm:w-44"
          >
            <option value="">All categories</option>

            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-xs font-medium text-gray-600">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(event) => {
                setLowStockOnly(event.target.checked);
                setPage(1);
              }}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Low stock only
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-sm">
            <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3 text-right">Opening</th>
                <th className="px-4 py-3 text-right">Purchased</th>
                <th className="px-4 py-3 text-right">Sold</th>
                <th className="px-4 py-3 text-right">Adjustments</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3 text-right">Min stock</th>
                <th className="px-4 py-3 text-right">Value</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>

            <tbody>
              {loading || rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-400">
                    {loading ? "Loading stock..." : "No stock records found."}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-semibold text-gray-800">{row.name}</p>

                      <p className="text-[11px] text-gray-400">
                        {row.sku} · {row.categoryName || "No category"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600">
                      {formatNumber(row.openingStock)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-emerald-700">
                      +{formatNumber(row.purchasedQuantity)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-rose-600">
                      -{formatNumber(row.soldQuantity)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-600">
                      {row.adjustmentQuantity > 0 ? "+" : ""}
                      {formatNumber(row.adjustmentQuantity)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <span
                        className={`font-semibold ${
                          row.isLowStock ? "text-rose-600" : "text-gray-900"
                        }`}
                      >
                        {formatNumber(row.availableStock)} {row.unit}
                      </span>

                      {row.isLowStock && (
                        <p className="text-[10px] font-semibold text-rose-500">
                          Low stock
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-500">
                      {formatNumber(row.minimumStock)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-700">
                      {formatCurrency(row.availableStock * row.purchaseRate)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openAdjust(row)}
                        className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-[11px] font-semibold text-gray-600 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-700"
                      >
                        Adjust
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-gray-100 px-4 py-3 sm:flex-row">
          <p className="text-xs text-gray-500">
            Showing {rows.length} of {pagination.totalRecords} products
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

      {/* ADJUSTMENT MODAL */}
      {adjustOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAdjustOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="text-base font-bold text-gray-900">
                Stock adjustment
              </h2>

              <p className="mt-0.5 text-xs text-gray-400">
                {selected?.name} · In stock: {formatNumber(selected?.availableStock)} {selected?.unit}
              </p>
            </div>

            <div className="space-y-3 px-5 py-4">
              {formError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </p>
              )}

              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  Adjustment
                </span>

                <select
                  value={adjustType}
                  onChange={(event) => setAdjustType(event.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                >
                  <option value="INCREASE">Increase stock</option>
                  <option value="DECREASE">Decrease stock</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                    Quantity
                  </span>

                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                    Date
                  </span>

                  <input
                    type="date"
                    value={adjustDate}
                    onChange={(event) => setAdjustDate(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  Reason
                </span>

                <textarea
                  rows={2}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="e.g. Damaged goods, stock count correction"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={saveAdjustment}
                disabled={saving}
                className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save adjustment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
