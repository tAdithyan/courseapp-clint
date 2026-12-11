
"use client";

import { useMemo, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Target,
  Plus,
  X,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
} from "lucide-react";

type CourseProfit = {
  id: number;
  name: string;
  students: number;
  revenue: number;
  providerCost: number;
  otherCost: number;
};

const initialCourses: CourseProfit[] = [
  {
    id: 1,
    name: "Full Stack Web Development",
    students: 12,
    revenue: 300000,
    providerCost: 150000,
    otherCost: 25000,
  },
  {
    id: 2,
    name: "Digital Marketing",
    students: 8,
    revenue: 120000,
    providerCost: 60000,
    otherCost: 10000,
  },
  {
    id: 3,
    name: "Graphic Design",
    students: 10,
    revenue: 180000,
    providerCost: 90000,
    otherCost: 15000,
  },
];

const emptyForm = {
  name: "",
  students: "",
  revenue: "",
  providerCost: "",
  otherCost: "",
};

export default function ProfitabilityPage() {
  const [courses, setCourses] = useState<CourseProfit[]>(initialCourses);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const totals = useMemo(() => {
    const revenue = courses.reduce((sum, c) => sum + c.revenue, 0);
    const providerCost = courses.reduce(
      (sum, c) => sum + c.providerCost,
      0
    );
    const otherCost = courses.reduce((sum, c) => sum + c.otherCost, 0);
    const profit = revenue - providerCost - otherCost;
    const roi =
      providerCost + otherCost > 0
        ? (profit / (providerCost + otherCost)) * 100
        : 0;
    const students = courses.reduce((sum, c) => sum + c.students, 0);

    return { revenue, providerCost, otherCost, profit, roi, students };
  }, [courses]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const getProfit = (course: CourseProfit) =>
    course.revenue - course.providerCost - course.otherCost;

  const filteredCourses = courses.filter((course) =>
    course.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!form.name.trim()) return;

    const values = {
      students: Number(form.students),
      revenue: Number(form.revenue),
      providerCost: Number(form.providerCost),
      otherCost: Number(form.otherCost),
    };

    if (
      Object.values(values).some(
        (value) => !Number.isFinite(value) || value < 0
      )
    ) {
      return;
    }

    setCourses((previous) => [
      ...previous,
      {
        id: Date.now(),
        name: form.name.trim(),
        ...values,
      },
    ]);

    setForm(emptyForm);
    setShowModal(false);
  };

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-6 text-gray-700">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Profitability & ROI
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Analyze course revenue, costs, profit and return on investment.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus size={18} />
          Add Course Data
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Total Revenue</p>
            <div className="rounded-lg bg-green-50 p-2 text-green-600">
              <TrendingUp size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {formatCurrency(totals.revenue)}
          </h2>
          <p className="mt-1 text-xs text-gray-500">Revenue from all courses</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Total Costs</p>
            <div className="rounded-lg bg-red-50 p-2 text-red-600">
              <TrendingDown size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {formatCurrency(totals.providerCost + totals.otherCost)}
          </h2>
          <p className="mt-1 text-xs text-gray-500">Provider and other costs</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Net Profit</p>
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
              <IndianRupee size={20} />
            </div>
          </div>
          <h2
            className={`mt-4 text-2xl font-bold ${
              totals.profit >= 0 ? "text-green-600" : "text-red-600"
            }`}
          >
            {formatCurrency(totals.profit)}
          </h2>
          <p className="mt-1 text-xs text-gray-500">Revenue minus total costs</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Overall ROI</p>
            <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
              <Target size={20} />
            </div>
          </div>
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            {totals.roi.toFixed(1)}%
          </h2>
          <p className="mt-1 text-xs text-gray-500">Return on total investment</p>
        </div>
      </div>

      {/* Cost Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-3 text-green-600">
              <ArrowUpRight size={21} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Course Revenue</p>
              <h3 className="text-xl font-bold text-gray-900">
                {formatCurrency(totals.revenue)}
              </h3>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-50 p-3 text-orange-600">
              <ArrowDownRight size={21} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Provider Payments</p>
              <h3 className="text-xl font-bold text-gray-900">
                {formatCurrency(totals.providerCost)}
              </h3>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-50 p-3 text-purple-600">
              <Percent size={21} />
            </div>
            <div>
              <p className="text-sm text-gray-500">Other Expenses</p>
              <h3 className="text-xl font-bold text-gray-900">
                {formatCurrency(totals.otherCost)}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Course Profitability Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-semibold text-gray-900">
              Course-wise Profitability
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              Compare revenue, costs and profit for each course.
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses..."
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-teal-500 sm:w-60"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Course</th>
                <th className="px-5 py-4 font-semibold">Students</th>
                <th className="px-5 py-4 font-semibold">Revenue</th>
                <th className="px-5 py-4 font-semibold">Provider Cost</th>
                <th className="px-5 py-4 font-semibold">Other Cost</th>
                <th className="px-5 py-4 font-semibold">Net Profit</th>
                <th className="px-5 py-4 font-semibold">ROI</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredCourses.map((course) => {
                const profit = getProfit(course);
                const cost = course.providerCost + course.otherCost;
                const roi = cost > 0 ? (profit / cost) * 100 : 0;

                return (
                  <tr key={course.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4 font-medium text-gray-900">
                      {course.name}
                    </td>
                    <td className="px-5 py-4 text-gray-600">
                      {course.students}
                    </td>
                    <td className="px-5 py-4 font-medium text-gray-800">
                      {formatCurrency(course.revenue)}
                    </td>
                    <td className="px-5 py-4 text-gray-600">
                      {formatCurrency(course.providerCost)}
                    </td>
                    <td className="px-5 py-4 text-gray-600">
                      {formatCurrency(course.otherCost)}
                    </td>
                    <td
                      className={`px-5 py-4 font-semibold ${
                        profit >= 0 ? "text-green-600" : "text-red-600"
                      }`}
                    >
                      {formatCurrency(profit)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          roi >= 0
                            ? "bg-green-50 text-green-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {roi.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                );
              })}

              {filteredCourses.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-gray-500">
                    No courses found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
          {filteredCourses.length} of {courses.length} courses
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="font-semibold text-gray-900">Business Summary</h3>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Your company currently has {totals.students} students across{" "}
          {courses.length} courses. Total revenue is{" "}
          <strong className="text-gray-900">
            {formatCurrency(totals.revenue)}
          </strong>
          , with total costs of{" "}
          <strong className="text-gray-900">
            {formatCurrency(totals.providerCost + totals.otherCost)}
          </strong>
          . Your calculated net profit is{" "}
          <strong className={totals.profit >= 0 ? "text-green-600" : "text-red-600"}>
            {formatCurrency(totals.profit)}
          </strong>
          .
        </p>
      </div>

      {/* Add Course Data Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 text-gray-700 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Add Course Data
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter course revenue and expenses.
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
                  Course Name
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  placeholder="Enter course name"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Number of Students
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  value={form.students}
                  onChange={(e) =>
                    setForm({ ...form, students: e.target.value })
                  }
                  placeholder="Enter student count"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-teal-500"
                />
              </div>

              {[
                { key: "revenue", label: "Total Revenue" },
                { key: "providerCost", label: "Provider Cost" },
                { key: "otherCost", label: "Other Expenses" },
              ].map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    {field.label} (₹)
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form[field.key as keyof typeof form]}
                    onChange={(e) =>
                      setForm({ ...form, [field.key]: e.target.value })
                    }
                    placeholder="Enter amount"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none focus:border-teal-500"
                  />
                </div>
              ))}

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
                  Save Course Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
