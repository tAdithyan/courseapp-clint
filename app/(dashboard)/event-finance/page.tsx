"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  Filter,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
  X,
  Check,
} from "lucide-react";

const EVENTS_KEY = "courseflow-events";
const FINANCE_KEY = "courseflow-event-finance";

const expenseCategories = [
  "Venue",
  "Food & Refreshments",
  "Travel",
  "Materials",
  "Equipment",
  "Marketing",
  "Staff",
  "Other",
];

const returnCategories = [
  "Registration Fees",
  "Sponsorship",
  "Ticket Sales",
  "Donations",
  "Other Income",
];

type EventItem = {
  id: string;
  title: string;
  date: string;
};

type FinanceType = "Expense" | "Return";

type FinanceRecord = {
  id: string;
  eventId: string;
  type: FinanceType;
  category: string;
  amount: number;
  date: string;
  paymentMethod: string;
  notes: string;
};

type FinanceForm = {
  eventId: string;
  type: FinanceType;
  category: string;
  amount: string | number;
  date: string;
  paymentMethod: string;
  notes: string;
};

type StatItem = {
  label: string;
  value: string;
  note: string;
  icon: typeof Wallet;
  style: string;
  valueStyle: string;
};

/**
 * Call this only after mount or from an event handler.
 * Do not call it in a state initializer or during render.
 */
const today = (): string => {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
};

const money = (amount: number): string =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);

const dateLabel = (date: string): string =>
  date
    ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const emptyForm = (): FinanceForm => ({
  eventId: "",
  type: "Expense",
  category: "Venue",
  amount: "",
  date: "",
  paymentMethod: "Cash",
  notes: "",
});

export default function EventFinancePage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [records, setRecords] = useState<FinanceRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [todayString, setTodayString] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FinanceForm>(emptyForm);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");

  // Initialize the current date only after the component mounts.
  useEffect(() => {
    const currentDate = today();

    setTodayString(currentDate);
    setForm((previous) => ({
      ...previous,
      date: previous.date || currentDate,
    }));
  }, []);

  // Load events and finance records from localStorage.
  useEffect(() => {
    try {
      const savedEvents = localStorage.getItem(EVENTS_KEY);
      const savedRecords = localStorage.getItem(FINANCE_KEY);

      if (savedEvents) {
        const parsed: unknown = JSON.parse(savedEvents);

        if (Array.isArray(parsed)) {
          setEvents(parsed as EventItem[]);
        }
      }

      if (savedRecords) {
        const parsed: unknown = JSON.parse(savedRecords);

        if (Array.isArray(parsed)) {
          setRecords(parsed as FinanceRecord[]);
        }
      }
    } catch (error) {
      console.error("Unable to load event finance data:", error);
    }

    setLoaded(true);
  }, []);

  // Persist finance records after the initial localStorage load.
  useEffect(() => {
    if (loaded) {
      localStorage.setItem(FINANCE_KEY, JSON.stringify(records));
    }
  }, [records, loaded]);

  const eventName = (id: string): string =>
    events.find((event) => event.id === id)?.title || "Event unavailable";

  const expenses = records
    .filter((record) => record.type === "Expense")
    .reduce((sum, record) => sum + Number(record.amount || 0), 0);

  const returns = records
    .filter((record) => record.type === "Return")
    .reduce((sum, record) => sum + Number(record.amount || 0), 0);

  const net = returns - expenses;
  const roi = expenses ? (net / expenses) * 100 : 0;

  // Uses the date state initialized in useEffect; no current-time read in render.
  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...records]
      .filter((record) => {
        const matchesText =
          !query ||
          record.category.toLowerCase().includes(query) ||
          (record.notes || "").toLowerCase().includes(query) ||
          (events.find((event) => event.id === record.eventId)?.title || "")
            .toLowerCase()
            .includes(query);

        const matchesEvent =
          eventFilter === "all" || record.eventId === eventFilter;

        const matchesType =
          typeFilter === "all" || record.type === typeFilter;

        let matchesDate = true;

        if (dateFilter === "month") {
          matchesDate =
            !!todayString &&
            record.date.startsWith(todayString.slice(0, 7));
        }

        if (dateFilter === "year") {
          matchesDate =
            !!todayString &&
            record.date.startsWith(todayString.slice(0, 4));
        }

        return (
          matchesText && matchesEvent && matchesType && matchesDate
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    records,
    search,
    eventFilter,
    typeFilter,
    dateFilter,
    events,
    todayString,
  ]);

  const eventSummaries = useMemo(() => {
    return events
      .map((event) => {
        const list = records.filter(
          (record) => record.eventId === event.id
        );

        const spent = list
          .filter((record) => record.type === "Expense")
          .reduce((sum, record) => sum + Number(record.amount || 0), 0);

        const received = list
          .filter((record) => record.type === "Return")
          .reduce((sum, record) => sum + Number(record.amount || 0), 0);

        return {
          ...event,
          spent,
          received,
          net: received - spent,
          count: list.length,
        };
      })
      .filter((event) => event.count > 0);
  }, [events, records]);

  function openAdd() {
    setEditingId(null);

    setForm({
      ...emptyForm(),
      eventId: events[0]?.id || "",
      date: todayString || today(),
    });

    setModalOpen(true);
  }

  function openEdit(record: FinanceRecord) {
    setEditingId(record.id);

    setForm({
      eventId: record.eventId,
      type: record.type,
      category: record.category,
      amount: record.amount,
      date: record.date,
      paymentMethod: record.paymentMethod,
      notes: record.notes || "",
    });

    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
  }

  function update<K extends keyof FinanceForm>(
    key: K,
    value: FinanceForm[K]
  ) {
    setForm((old) => ({
      ...old,
      [key]: value,
    }));
  }

  function changeType(type: FinanceType) {
    setForm((old) => ({
      ...old,
      type,
      category:
        type === "Expense" ? "Venue" : "Registration Fees",
    }));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (
      !form.eventId ||
      !form.category ||
      !form.date ||
      Number(form.amount) <= 0
    ) {
      return;
    }

    const transaction: FinanceRecord = {
      id: editingId || crypto.randomUUID(),
      eventId: form.eventId,
      type: form.type,
      category: form.category,
      amount: Number(form.amount),
      date: form.date,
      paymentMethod: form.paymentMethod,
      notes: form.notes,
    };

    if (editingId) {
      setRecords((old) =>
        old.map((record) =>
          record.id === editingId ? transaction : record
        )
      );
    } else {
      setRecords((old) => [transaction, ...old]);
    }

    closeModal();
  }

  function remove(id: string) {
    if (!window.confirm("Delete this financial record?")) {
      return;
    }

    setRecords((old) => old.filter((record) => record.id !== id));
    closeModal();
  }

  const stats: StatItem[] = [
    {
      label: "Total Expenses",
      value: money(expenses),
      note: "Money spent on events",
      icon: ArrowDownRight,
      style: "bg-rose-50 text-rose-600",
      valueStyle: "text-slate-800",
    },
    {
      label: "Total Returns",
      value: money(returns),
      note: "Income collected from events",
      icon: ArrowUpRight,
      style: "bg-emerald-50 text-emerald-600",
      valueStyle: "text-slate-800",
    },
    {
      label: "Net Result",
      value: money(net),
      note: net >= 0 ? "Overall surplus" : "Overall deficit",
      icon: Wallet,
      style: "bg-teal-50 text-teal-700",
      valueStyle:
        net >= 0 ? "text-emerald-700" : "text-rose-600",
    },
    {
      label: "Return on Investment",
      value: `${roi.toFixed(1)}%`,
      note: "Net result ÷ total expenses",
      icon: TrendingUp,
      style: "bg-violet-50 text-violet-600",
      valueStyle: "text-slate-800",
    },
  ];

  return (
    <main className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-7">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#0F766E]">
              <CircleDollarSign size={17} />
              Event Management
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
              Event Finance
            </h1>

            <p className="mt-1.5 text-sm text-slate-500">
              Track event expenses, income, and financial performance.
            </p>
          </div>

          <button
            type="button"
            onClick={openAdd}
            disabled={!events.length}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={17} />
            Add Transaction
          </button>
        </header>

        {!events.length && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Add an event in the Events Calendar first. Your event names
            will appear here when you create a financial record.
          </div>
        )}

        {/* Statistics */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-[#E8EDF2] bg-white p-5 shadow-[0_3px_15px_rgba(15,23,42,0.025)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-500">
                      {item.label}
                    </p>

                    <p
                      className={`mt-2 truncate text-2xl font-bold tracking-tight ${item.valueStyle}`}
                    >
                      {item.value}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {item.note}
                    </p>
                  </div>

                  <div className={`rounded-xl p-3 ${item.style}`}>
                    <Icon size={20} />
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Event-wise performance */}
        <section className="rounded-2xl border border-[#E8EDF2] bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.025)] sm:p-6">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-slate-800">
              Event-wise Performance
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Compare spending and returns for each event.
            </p>
          </div>

          {!eventSummaries.length ? (
            <div className="rounded-xl border border-dashed border-[#DCE3EA] bg-[#FAFBFC] px-4 py-10 text-center">
              <CalendarDays
                className="mx-auto mb-2 text-slate-300"
                size={25}
              />

              <p className="text-sm font-semibold text-slate-700">
                No event financial data yet
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Add an expense or return to see event performance here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {eventSummaries.map((event) => {
                const max = Math.max(event.spent, event.received, 1);

                const bars = [
                  {
                    label: "Expenses",
                    value: event.spent,
                    color: "bg-rose-400",
                  },
                  {
                    label: "Returns",
                    value: event.received,
                    color: "bg-emerald-400",
                  },
                ];

                return (
                  <article
                    key={event.id}
                    className="rounded-xl border border-[#E8EDF2] p-4"
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-slate-800">
                          {event.title}
                        </h3>

                        <p className="mt-1 text-xs text-slate-400">
                          {dateLabel(event.date)} · {event.count} record
                          {event.count === 1 ? "" : "s"}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          event.net >= 0
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {event.net >= 0 ? "+" : ""}
                        {money(event.net)}
                      </span>
                    </div>

                    {bars.map((bar) => (
                      <div
                        key={bar.label}
                        className="mb-3 last:mb-0"
                      >
                        <div className="mb-1.5 flex justify-between text-xs">
                          <span className="font-medium text-slate-500">
                            {bar.label}
                          </span>

                          <span className="font-semibold text-slate-700">
                            {money(bar.value)}
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${bar.color}`}
                            style={{
                              width: `${(bar.value / max) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Transactions */}
        <section className="overflow-hidden rounded-2xl border border-[#E8EDF2] bg-white shadow-[0_4px_20px_rgba(15,23,42,0.025)]">
          <div className="flex flex-col justify-between gap-4 border-b border-[#EDF0F4] p-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Transactions
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                All recorded event expenses and returns.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search event or category..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 border-b border-[#EDF0F4] bg-[#FCFDFE] p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <Filter size={14} />
              FILTER
            </span>

            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-600 outline-none focus:border-[#0F766E]"
            >
              <option value="all">All events</option>

              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-600 outline-none focus:border-[#0F766E]"
            >
              <option value="all">All types</option>
              <option value="Expense">Expenses</option>
              <option value="Return">Returns</option>
            </select>

            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-600 outline-none focus:border-[#0F766E]"
            >
              <option value="all">All dates</option>
              <option value="month">This month</option>
              <option value="year">This year</option>
            </select>

            {(eventFilter !== "all" ||
              typeFilter !== "all" ||
              dateFilter !== "all" ||
              search) && (
              <button
                type="button"
                onClick={() => {
                  setEventFilter("all");
                  setTypeFilter("all");
                  setDateFilter("all");
                  setSearch("");
                }}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {/* Transaction list */}
          {!filteredRecords.length ? (
            <div className="px-5 py-14 text-center">
              <Wallet
                className="mx-auto mb-3 text-slate-300"
                size={28}
              />

              <p className="text-sm font-semibold text-slate-700">
                No transactions found
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Add your first event expense or return to get started.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[850px] text-left">
                  <thead className="bg-[#FAFBFC]">
                    <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-6 py-3">Event / Date</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F0F2F5]">
                    {filteredRecords.map((record) => (
                      <tr
                        key={record.id}
                        className="transition hover:bg-[#FCFDFE]"
                      >
                        <td className="px-6 py-4">
                          <p className="max-w-[240px] truncate text-sm font-semibold text-slate-700">
                            {eventName(record.eventId)}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {dateLabel(record.date)}
                          </p>
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-600">
                          {record.category}

                          {record.notes && (
                            <p className="mt-1 max-w-[180px] truncate text-xs text-slate-400">
                              {record.notes}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              record.type === "Expense"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {record.type}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-500">
                          {record.paymentMethod}
                        </td>

                        <td
                          className={`px-4 py-4 text-right text-sm font-bold ${
                            record.type === "Expense"
                              ? "text-rose-600"
                              : "text-emerald-600"
                          }`}
                        >
                          {record.type === "Expense" ? "−" : "+"}
                          {money(record.amount)}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(record)}
                              title="Edit transaction"
                              className="rounded-lg p-2 text-slate-400 hover:bg-teal-50 hover:text-[#0F766E]"
                            >
                              <Pencil size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() => remove(record.id)}
                              title="Delete transaction"
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="space-y-3 p-4 md:hidden">
                {filteredRecords.map((record) => (
                  <article
                    key={record.id}
                    className="rounded-xl border border-[#E8EDF2] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {eventName(record.eventId)}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {dateLabel(record.date)} · {record.category}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 text-sm font-bold ${
                          record.type === "Expense"
                            ? "text-rose-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {record.type === "Expense" ? "−" : "+"}
                        {money(record.amount)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          record.type === "Expense"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {record.type}
                      </span>

                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(record)}
                          aria-label="Edit transaction"
                          className="rounded-lg p-2 text-slate-400 hover:bg-teal-50 hover:text-[#0F766E]"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => remove(record.id)}
                          aria-label="Delete transaction"
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          <div className="border-t border-[#EDF0F4] bg-[#FCFDFE] px-5 py-3 text-xs text-slate-400">
            Showing {filteredRecords.length} of {records.length} transactions
          </div>
        </section>
      </div>

      {/* Add / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[3px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="my-auto w-full max-w-[620px] overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_20px_70px_rgba(15,23,42,0.18)]">
            <div className="flex items-start justify-between border-b border-[#EDF0F4] px-5 py-4 sm:px-6">
              <div>
                <div className="mb-2 inline-flex rounded-lg bg-teal-50 p-2 text-[#0F766E]">
                  <Wallet size={18} />
                </div>

                <h2 className="text-lg font-bold text-slate-800">
                  {editingId ? "Edit Transaction" : "Add Event Transaction"}
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Record money spent or received for an event.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submit}>
              <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Transaction Type
                    </label>

                    <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                      {(["Expense", "Return"] as FinanceType[]).map(
                        (type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => changeType(type)}
                            className={`rounded-lg px-2 py-2.5 text-xs font-semibold transition ${
                              form.type === type
                                ? `bg-white shadow-sm ${
                                    type === "Expense"
                                      ? "text-rose-600"
                                      : "text-emerald-600"
                                  }`
                                : "text-slate-500"
                            }`}
                          >
                            {type === "Expense"
                              ? "Expense"
                              : "Return / Income"}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Event <span className="text-rose-500">*</span>
                    </label>

                    <select
                      required
                      value={form.eventId}
                      onChange={(e) => update("eventId", e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-3 text-sm text-slate-700 outline-none focus:border-[#0F766E]"
                    >
                      <option value="">Select event</option>

                      {events.map((event) => (
                        <option key={event.id} value={event.id}>
                          {event.title} · {dateLabel(event.date)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Category
                    </label>

                    <select
                      value={form.category}
                      onChange={(e) => update("category", e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-3 text-sm text-slate-700 outline-none focus:border-[#0F766E]"
                    >
                      {(form.type === "Expense"
                        ? expenseCategories
                        : returnCategories
                      ).map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Amount (₹) <span className="text-rose-500">*</span>
                    </label>

                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={form.amount}
                      onChange={(e) => update("amount", e.target.value)}
                      placeholder="Enter amount"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Transaction Date
                    </label>

                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => update("date", e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-3 text-sm text-slate-700 outline-none focus:border-[#0F766E]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Payment Method
                    </label>

                    <select
                      value={form.paymentMethod}
                      onChange={(e) =>
                        update("paymentMethod", e.target.value)
                      }
                      className="w-full rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-3 text-sm text-slate-700 outline-none focus:border-[#0F766E]"
                    >
                      {[
                        "Cash",
                        "UPI",
                        "Bank Transfer",
                        "Card",
                        "Cheque",
                        "Other",
                      ].map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Notes
                  </label>

                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => update("notes", e.target.value)}
                    placeholder="Add vendor, payer, or transaction details..."
                    className="w-full resize-none rounded-xl border border-[#E2E8F0] bg-[#FAFBFC] px-3 py-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#EDF0F4] bg-[#FCFDFE] px-5 py-3 sm:flex-row sm:items-center sm:px-6">
                <div>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => remove(editingId)}
                      className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#115E59]"
                  >
                    <Check size={15} />
                    {editingId ? "Save Changes" : "Add Transaction"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
