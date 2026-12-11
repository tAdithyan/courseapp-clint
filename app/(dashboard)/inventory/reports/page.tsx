"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  IndianRupee,
  Printer,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";

import api from "@/lib/axios";

import {
  errorMessage,
  formatCurrency,
  formatDate,
  formatNumber,
} from "@/lib/inventory";
import type { CategoryRow } from "@/lib/inventory";

type ReportProduct = {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  categoryName?: string;
  openingStock: number;
  availableStock: number;
  minimumStock: number;
  stockValue: number;
  purchasedQuantity: number;
  purchasedAmount: number;
  soldQuantity: number;
  soldAmount: number;
  isLowStock?: boolean;
};

type ReportDate = {
  date: string;
  purchaseCount: number;
  purchaseAmount: number;
  saleCount: number;
  saleAmount: number;
};

type Report = {
  totals: {
    purchases: { count: number; amount: number; paid: number; balance: number };
    sales: { count: number; amount: number; paid: number; balance: number };
  };
  productWise: ReportProduct[];
  dateWise: ReportDate[];
};

export default function InventoryReportsPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/inventory/reports", {
        params: { from, to, search, categoryId },
      });

      setReport(reply.data || null);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load the report."));
    } finally {
      setLoading(false);
    }
  }, [from, to, search, categoryId]);

  useEffect(() => {
    const timer = setTimeout(loadReport, 400);

    return () => clearTimeout(timer);
  }, [loadReport]);

  useEffect(() => {
    api
      .get("/categories", { params: { limit: 200 } })
      .then((reply) => setCategories(reply.data?.categories || []))
      .catch(() => setCategories([]));
  }, []);

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory Reports</h1>

          <p className="mt-1 text-sm text-gray-500">
            Product-wise stock and date-wise purchase and sales totals.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/inventory"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <ArrowLeft size={14} />
            Dashboard
          </Link>

          <button
            type="button"
            onClick={loadReport}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            <RefreshCw size={14} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Printer size={14} />
            Print
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              From date
            </span>

            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              To date
            </span>

            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              Product search
            </span>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or code"
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              Category
            </span>

            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
            >
              <option value="">All categories</option>

              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Purchase bills",
            value: formatNumber(report?.totals?.purchases?.count || 0),
            icon: ShoppingCart,
            tone: "bg-blue-50 text-blue-600",
          },
          {
            label: "Purchase amount",
            value: formatCurrency(report?.totals?.purchases?.amount || 0),
            icon: IndianRupee,
            tone: "bg-violet-50 text-violet-600",
          },
          {
            label: "Sales bills",
            value: formatNumber(report?.totals?.sales?.count || 0),
            icon: ShoppingBag,
            tone: "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Sales amount",
            value: formatCurrency(report?.totals?.sales?.amount || 0),
            icon: IndianRupee,
            tone: "bg-orange-50 text-orange-600",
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
                  {loading ? "—" : card.value}
                </p>
              </div>

              <div className={`rounded-lg p-2.5 ${card.tone}`}>
                <Icon size={18} />
              </div>
            </div>
          );
        })}
      </div>

      {/* PRODUCT WISE */}
      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="border-b border-gray-100 px-4 py-3">
          <h2 className="text-sm font-bold text-gray-800">Product-wise stock</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-sm">
            <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Opening</th>
                <th className="px-4 py-3 text-right">Purchased</th>
                <th className="px-4 py-3 text-right">Sold</th>
                <th className="px-4 py-3 text-right">Available</th>
                <th className="px-4 py-3 text-right">Stock value</th>
                <th className="px-4 py-3">Alert</th>
              </tr>
            </thead>

            <tbody>
              {loading || !report || report.productWise.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
                    {loading ? "Loading report..." : "No products found."}
                  </td>
                </tr>
              ) : (
                report.productWise.map((row) => (
                  <tr
                    key={row.productId}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-semibold text-gray-800">{row.name}</p>

                      <p className="text-[11px] text-gray-400">{row.sku}</p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                      {row.categoryName || "—"}
                    </td>

                    <td className="px-4 py-3 text-right text-gray-600">
                      {formatNumber(row.openingStock)}
                    </td>

                    <td className="px-4 py-3 text-right text-emerald-700">
                      {formatNumber(row.purchasedQuantity)}
                    </td>

                    <td className="px-4 py-3 text-right text-rose-600">
                      {formatNumber(row.soldQuantity)}
                    </td>

                    <td className="px-4 py-3 text-right font-semibold text-gray-800">
                      {formatNumber(row.availableStock)} {row.unit}
                    </td>

                    <td className="px-4 py-3 text-right text-gray-700">
                      {formatCurrency(row.stockValue)}
                    </td>

                    <td className="px-4 py-3">
                      {row.isLowStock ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          <AlertTriangle size={11} />
                          Low
                        </span>
                      ) : (
                        <span className="text-[11px] text-gray-400">OK</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DATE WISE */}
      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="border-b border-gray-100 px-4 py-3">
          <h2 className="text-sm font-bold text-gray-800">Date-wise totals</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-gray-50 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Purchase bills</th>
                <th className="px-4 py-3 text-right">Purchase amount</th>
                <th className="px-4 py-3 text-right">Sales bills</th>
                <th className="px-4 py-3 text-right">Sales amount</th>
              </tr>
            </thead>

            <tbody>
              {loading || !report || report.dateWise.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-gray-400">
                    {loading ? "Loading report..." : "No transactions in this range."}
                  </td>
                </tr>
              ) : (
                report.dateWise.map((row) => (
                  <tr
                    key={row.date}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                      {formatDate(row.date)}
                    </td>

                    <td className="px-4 py-3 text-right text-gray-600">
                      {row.purchaseCount}
                    </td>

                    <td className="px-4 py-3 text-right font-medium text-gray-800">
                      {formatCurrency(row.purchaseAmount)}
                    </td>

                    <td className="px-4 py-3 text-right text-gray-600">
                      {row.saleCount}
                    </td>

                    <td className="px-4 py-3 text-right font-medium text-gray-800">
                      {formatCurrency(row.saleAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {report && (
        <div className="flex flex-wrap gap-4 rounded-xl border border-gray-100 bg-white p-4 text-xs text-gray-600">
          <span>
            Purchase paid: <strong>{formatCurrency(report.totals.purchases.paid)}</strong>
          </span>

          <span>
            Purchase balance: <strong>{formatCurrency(report.totals.purchases.balance)}</strong>
          </span>

          <span>
            Sales received: <strong>{formatCurrency(report.totals.sales.paid)}</strong>
          </span>

          <span>
            Sales balance: <strong>{formatCurrency(report.totals.sales.balance)}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
