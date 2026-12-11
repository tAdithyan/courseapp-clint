
"use client";

import { useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  X,
  IndianRupee,
} from "lucide-react";

type Transaction = {
  id: number;
  title: string;
  category: string;
  type: "Income" | "Expense";
  amount: number;
  date: string;
  status: "Completed" | "Pending";
};

const initialTransactions: Transaction[] = [
  {
    id: 1,
    title: "Course Fee - Full Stack",
    category: "Student Payment",
    type: "Income",
    amount: 25000,
    date: "2026-11-15",
    status: "Completed",
  },
  {
    id: 2,
    title: "Employee Salary",
    category: "Salary",
    type: "Expense",
    amount: 15000,
    date: "2026-11-14",
    status: "Completed",
  },
  {
    id: 3,
    title: "Digital Marketing Course",
    category: "Student Payment",
    type: "Income",
    amount: 15000,
    date: "2026-11-12",
    status: "Completed",
  },
  {
    id: 4,
    title: "Office Rent",
    category: "Office Expense",
    type: "Expense",
    amount: 8000,
    date: "2026-11-10",
    status: "Pending",
  },
  {
    id: 5,
    title: "Graphic Design Course",
    category: "Student Payment",
    type: "Income",
    amount: 18000,
    date: "2026-11-08",
    status: "Completed",
  },
];

const emptyForm = {
  title: "",
  category: "Other",
  type: "Income" as "Income" | "Expense",
  amount: "",
  date: new Date().toISOString().slice(0, 10),
  status: "Completed" as "Completed" | "Pending",
};

export default function FinancePage() {
  const [transactions, setTransactions] =
    useState<Transaction[]>(initialTransactions);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const totals = useMemo(() => {
    const completed = transactions.filter(
      (item) => item.status === "Completed"
    );

    const income = completed
      .filter((item) => item.type === "Income")
      .reduce((sum, item) => sum + item.amount, 0);

    const expenses = completed
      .filter((item) => item.type === "Expense")
      .reduce((sum, item) => sum + item.amount, 0);

    return {
      income,
      expenses,
      balance: income - expenses,
      pending: transactions
        .filter((item) => item.status === "Pending")
        .reduce((sum, item) => sum + item.amount, 0),
    };
  }, [transactions]);

  const filteredTransactions = transactions.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || item.type === filter;

    return matchesSearch && matchesFilter;
  });

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!form.title.trim() || !form.amount || Number(form.amount) <= 0) {
      return;
    }

    const newTransaction: Transaction = {
      id: Date.now(),
      title: form.title.trim(),
      category: form.category,
      type: form.type,
      amount: Number(form.amount),
      date: form.date,
      status: form.status,
    };

    setTransactions((previous) => [newTransaction, ...previous]);
    setForm(emptyForm);
    setShowModal(false);
  };

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-6 text-gray-700">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Finance</h1>
          <p className="mt-1 text-sm text-gray-500">
            Track your company income, expenses and cash flow.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus size={18} />
          Add Transaction
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Total Income</p>
            <div className="rounded-lg bg-green-50 p-2 text-green-600">
              <TrendingUp size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {formatCurrency(totals.income)}
          </h2>
          <p className="mt-1 text-xs text-green-600">Completed income</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Total Expenses</p>
            <div className="rounded-lg bg-red-50 p-2 text-red-600">
              <TrendingDown size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {formatCurrency(totals.expenses)}
          </h2>
          <p className="mt-1 text-xs text-red-600">Completed expenses</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Net Balance</p>
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <Wallet size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {formatCurrency(totals.balance)}
          </h2>
          <p className="mt-1 text-xs text-gray-500">Income minus expenses</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Pending Amount</p>
            <div className="rounded-lg bg-orange-50 p-2 text-orange-600">
              <IndianRupee size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {formatCurrency(totals.pending)}
          </h2>
          <p className="mt-1 text-xs text-orange-600">Awaiting completion</p>
        </div>
      </div>

      {/* Income and Expense Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-3 text-green-600">
              <ArrowUpRight size={22} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Income Overview</h3>
              <p className="text-sm text-gray-500">Total received payments</p>
            </div>
          </div>
          <p className="mt-5 text-3xl font-bold text-green-600">
            {formatCurrency(totals.income)}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-50 p-3 text-red-600">
              <ArrowDownRight size={22} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Expense Overview</h3>
              <p className="text-sm text-gray-500">Total paid expenses</p>
            </div>
          </div>
          <p className="mt-5 text-3xl font-bold text-red-600">
            {formatCurrency(totals.expenses)}
          </p>
        </div>
      </div>

      {/* Transactions */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-gray-200 p-5 md:flex-row md:items-center">
          <div>
            <h3 className="font-semibold text-gray-900">Recent Transactions</h3>
            <p className="mt-1 text-sm text-gray-500">
              View and manage your financial transactions.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search transactions..."
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-teal-500 sm:w-56"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-teal-500"
            >
              <option value="All">All Transactions</option>
              <option value="Income">Income</option>
              <option value="Expense">Expenses</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Transaction</th>
                <th className="px-5 py-4 font-semibold">Category</th>
                <th className="px-5 py-4 font-semibold">Date</th>
                <th className="px-5 py-4 font-semibold">Type</th>
                <th className="px-5 py-4 font-semibold">Amount</th>
                <th className="px-5 py-4 font-semibold">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredTransactions.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4 font-medium text-gray-900">
                    {item.title}
                  </td>
                  <td className="px-5 py-4 text-gray-600">{item.category}</td>
                  <td className="px-5 py-4 text-gray-600">
                    {new Date(item.date + "T00:00:00").toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        item.type === "Income"
                          ? "bg-green-50 text-green-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {item.type}
                    </span>
                  </td>
                  <td
                    className={`px-5 py-4 font-semibold ${
                      item.type === "Income" ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {item.type === "Income" ? "+" : "-"}
                    {formatCurrency(item.amount)}
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        item.status === "Completed"
                          ? "bg-green-50 text-green-700"
                          : "bg-orange-50 text-orange-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}

              {filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-500">
                    No transactions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
          Showing {filteredTransactions.length} of {transactions.length} transactions
        </div>
      </div>

      {/* Add Transaction Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 text-gray-700 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Add Transaction
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter the transaction details below.
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Transaction Title
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="e.g. Course Fee"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-teal-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        type: e.target.value as "Income" | "Expense",
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800"
                  >
                    <option value="Income">Income</option>
                    <option value="Expense">Expense</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800"
                  >
                    <option>Student Payment</option>
                    <option>Course Provider Payment</option>
                    <option>Salary</option>
                    <option>Office Expense</option>
                    <option>Marketing</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Amount (₹)
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    placeholder="Enter amount"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Date
                  </label>
                  <input
                    required
                    type="date"
                    value={form.date}
                    onChange={(e) =>
                      setForm({ ...form, date: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as "Completed" | "Pending",
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800"
                >
                  <option value="Completed">Completed</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  Save Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
