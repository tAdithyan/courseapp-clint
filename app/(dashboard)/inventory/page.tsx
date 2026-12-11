"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Warehouse,
} from "lucide-react";

import api from "@/lib/axios";

import {
  errorMessage,
  formatCurrency,
  formatDate,
  formatNumber,
  monthLabel,
  paymentStatusClass,
} from "@/lib/inventory";

import { Badge, PageHeader } from "@/components/inventory/ui";

type Dashboard = {
  cards: {
    totalProducts: number;
    totalStockQuantity: number;
    totalPurchaseAmount: number;
    totalSalesAmount: number;
    lowStockProducts: number;
    totalStockValue: number;
    todayPurchases: number;
    todaySales: number;
    purchaseCount: number;
    saleCount: number;
  };
  monthly: { month: string; purchases: number; sales: number }[];
  topProducts: {
    _id: string;
    name: string;
    sku: string;
    quantity: number;
    amount: number;
  }[];
  recentPurchases: {
    _id: string;
    invoiceNumber: string;
    supplierName: string;
    purchaseDate: string;
    grandTotal: number;
    paymentStatus: string;
  }[];
  recentSales: {
    _id: string;
    invoiceNumber: string;
    customerName: string;
    salesDate: string;
    grandTotal: number;
    paymentStatus: string;
  }[];
  lowStockProducts: {
    _id: string;
    name: string;
    sku: string;
    unit: string;
    availableStock: number;
    minimumStock: number;
  }[];
};

export default function InventoryDashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/inventory/dashboard");

      setData(reply.data?.dashboard || null);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load the dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const cards = data?.cards;

  const summary = [
    {
      label: "Total products",
      value: formatNumber(cards?.totalProducts || 0),
      icon: Package,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: "Stock quantity",
      value: formatNumber(cards?.totalStockQuantity || 0),
      icon: Boxes,
      tone: "bg-violet-50 text-violet-600",
    },
    {
      label: "Stock value",
      value: formatCurrency(cards?.totalStockValue || 0),
      icon: Warehouse,
      tone: "bg-teal-50 text-teal-600",
    },
    {
      label: "Low stock products",
      value: formatNumber(cards?.lowStockProducts || 0),
      icon: AlertTriangle,
      tone: "bg-rose-50 text-rose-600",
    },
    {
      label: "Total purchase amount",
      value: formatCurrency(cards?.totalPurchaseAmount || 0),
      icon: ShoppingCart,
      tone: "bg-orange-50 text-orange-600",
    },
    {
      label: "Total sales amount",
      value: formatCurrency(cards?.totalSalesAmount || 0),
      icon: ShoppingBag,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Today's purchases",
      value: formatCurrency(cards?.todayPurchases || 0),
      icon: IndianRupee,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: "Today's sales",
      value: formatCurrency(cards?.todaySales || 0),
      icon: IndianRupee,
      tone: "bg-emerald-50 text-emerald-600",
    },
  ];

  const maxMonthly = Math.max(
    1,
    ...(data?.monthly || []).flatMap((month) => [month.purchases, month.sales])
  );

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <PageHeader
        title="Inventory Dashboard"
        subtitle="Stock, purchases and sales at a glance."
      >
        <Link
          href="/inventory/reports"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          Reports
          <ArrowRight size={14} />
        </Link>

        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          <RefreshCw size={14} />
          Refresh
        </button>

        <Link
          href="/sales"
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <ShoppingBag size={14} />
          New sale
        </Link>
      </PageHeader>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="flex items-start justify-between rounded-xl border border-gray-100 bg-white p-4"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-gray-500">
                  {card.label}
                </p>

                <p className="mt-1 truncate text-xl font-bold text-gray-900">
                  {loading ? "—" : card.value}
                </p>
              </div>

              <div className={`shrink-0 rounded-lg p-2.5 ${card.tone}`}>
                <Icon size={18} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* CHART */}
        <div className="rounded-xl border border-gray-100 bg-white p-4 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-800">
                Purchase vs Sales
              </h2>

              <p className="text-[11px] text-gray-400">Last 6 months</p>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-medium text-gray-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-teal-500" />
                Purchases
              </span>

              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                Sales
              </span>
            </div>
          </div>

          <div className="mt-5 flex h-52 items-end gap-3">
            {(data?.monthly || []).map((month) => (
              <div key={month.month} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div
                    title={`Purchases: ${formatCurrency(month.purchases)}`}
                    className="w-3 rounded-t bg-teal-500/80 transition hover:bg-teal-600"
                    style={{
                      height: `${Math.max((month.purchases / maxMonthly) * 100, 2)}%`,
                    }}
                  />

                  <div
                    title={`Sales: ${formatCurrency(month.sales)}`}
                    className="w-3 rounded-t bg-violet-500/80 transition hover:bg-violet-600"
                    style={{
                      height: `${Math.max((month.sales / maxMonthly) * 100, 2)}%`,
                    }}
                  />
                </div>

                <span className="text-[10px] font-medium text-gray-400">
                  {monthLabel(month.month)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* LOW STOCK */}
        <div className="rounded-xl border border-gray-100 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">Low stock</h2>

            <Link
              href="/stock?lowStock=true"
              className="text-[11px] font-semibold text-teal-700 hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="mt-3 space-y-2">
            {(data?.lowStockProducts || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-400">
                No low stock products.
              </p>
            ) : (
              data?.lowStockProducts.map((product) => (
                <div
                  key={product._id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-rose-50/60 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-800">
                      {product.name}
                    </p>

                    <p className="text-[10px] text-gray-400">{product.sku}</p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-bold text-rose-600">
                      {formatNumber(product.availableStock)} {product.unit}
                    </p>

                    <p className="text-[10px] text-gray-400">
                      Min {formatNumber(product.minimumStock)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* TOP PRODUCTS */}
        <div className="rounded-xl border border-gray-100 bg-white p-4">
          <h2 className="text-sm font-bold text-gray-800">Top selling products</h2>

          <div className="mt-3 space-y-2">
            {(data?.topProducts || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-400">
                No sales yet.
              </p>
            ) : (
              data?.topProducts.map((product, index) => (
                <div
                  key={product._id}
                  className="flex items-center gap-3 rounded-lg border border-gray-100 px-3 py-2"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-50 text-[11px] font-bold text-teal-700">
                    {index + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-gray-800">
                      {product.name}
                    </p>

                    <p className="text-[10px] text-gray-400">{product.sku}</p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-bold text-gray-800">
                      {formatNumber(product.quantity)}
                    </p>

                    <p className="text-[10px] text-gray-400">
                      {formatCurrency(product.amount)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* RECENT PURCHASES */}
        <div className="rounded-xl border border-gray-100 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">Recent purchases</h2>

            <Link
              href="/purchases"
              className="text-[11px] font-semibold text-teal-700 hover:underline"
            >
              All
            </Link>
          </div>

          <div className="mt-3 space-y-2">
            {(data?.recentPurchases || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-400">
                No purchases yet.
              </p>
            ) : (
              data?.recentPurchases.map((purchase) => (
                <Link
                  key={purchase._id}
                  href={`/purchases/${purchase._id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 px-3 py-2 hover:border-teal-200 hover:bg-teal-50/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-800">
                      {purchase.invoiceNumber}
                    </p>

                    <p className="truncate text-[10px] text-gray-400">
                      {purchase.supplierName} · {formatDate(purchase.purchaseDate)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-bold text-gray-800">
                      {formatCurrency(purchase.grandTotal)}
                    </p>

                    <Badge className={paymentStatusClass(purchase.paymentStatus)}>
                      {purchase.paymentStatus}
                    </Badge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* RECENT SALES */}
        <div className="rounded-xl border border-gray-100 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-800">Recent sales</h2>

            <Link
              href="/sales"
              className="text-[11px] font-semibold text-teal-700 hover:underline"
            >
              All
            </Link>
          </div>

          <div className="mt-3 space-y-2">
            {(data?.recentSales || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-400">
                No sales yet.
              </p>
            ) : (
              data?.recentSales.map((sale) => (
                <Link
                  key={sale._id}
                  href={`/sales/${sale._id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 px-3 py-2 hover:border-teal-200 hover:bg-teal-50/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-gray-800">
                      {sale.invoiceNumber}
                    </p>

                    <p className="truncate text-[10px] text-gray-400">
                      {sale.customerName} · {formatDate(sale.salesDate)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-bold text-gray-800">
                      {formatCurrency(sale.grandTotal)}
                    </p>

                    <Badge className={paymentStatusClass(sale.paymentStatus)}>
                      {sale.paymentStatus}
                    </Badge>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
