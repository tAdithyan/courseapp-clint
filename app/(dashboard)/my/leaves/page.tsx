"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  CalendarOff,
  Loader2,
  Plus,
  RefreshCw,
  X,
  Ban,
} from "lucide-react";

import api from "@/lib/axios";
import {
  getEmployeeSession,
  formatDate,
  todayString,
  LEAVE_TYPES,
  type EmployeeSession,
} from "@/lib/employeeSession";

type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

type Leave = {
  _id: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  rejectionReason?: string;
  remarks?: string;
  createdAt?: string;
};

type BalanceRow = {
  leaveType: string;
  name: string;
  entitled: number;
  used: number;
  pending: number;
  remaining: number;
};

const statusStyle: Record<LeaveStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

const countDays = (from: string, to: string) => {
  if (!from || !to) return 0;

  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;

  return Math.floor((end - start) / 86400000) + 1;
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

export default function MyLeavesPage() {
  const router = useRouter();

  const [employee, setEmployee] = useState<EmployeeSession | null>(null);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [balance, setBalance] = useState<BalanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [applyOpen, setApplyOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [applyError, setApplyError] = useState("");

  const [form, setForm] = useState({
    leaveType: "",
    fromDate: todayString(),
    toDate: todayString(),
    reason: "",
  });

  const [actionId, setActionId] = useState("");
  const [actionError, setActionError] = useState("");

  const loadLeaves = useCallback(async (employeeId: string) => {
    setLoading(true);
    setPageError("");

    try {
      const reply = await api.get(`/leaves/employee/${employeeId}`, {
        params: { year: new Date().getFullYear(), _t: Date.now() },
      });

      setLeaves(reply.data?.leaves || []);
      setBalance(reply.data?.balance || []);
    } catch (error) {
      setPageError(errorMessage(error, "Unable to load your leaves."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const session = getEmployeeSession();

    if (!session) {
      router.replace("/login");
      return;
    }

    setEmployee(session);
    loadLeaves(session._id);
  }, [loadLeaves, router]);

  const days = countDays(form.fromDate, form.toDate);

  const selectedBalance = balance.find(
    (item) => item.leaveType === form.leaveType
  );

  const overLimit =
    Boolean(selectedBalance) &&
    Number(selectedBalance?.entitled || 0) > 0 &&
    days > Number(selectedBalance?.remaining || 0);

  const applyLeave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!employee) return;

    setApplyError("");

    if (!form.leaveType) {
      setApplyError("Select a leave type.");
      return;
    }

    if (!form.fromDate || !form.toDate) {
      setApplyError("Select the from and to dates.");
      return;
    }

    if (form.toDate < form.fromDate) {
      setApplyError("The to date cannot be before the from date.");
      return;
    }

    if (overLimit) {
      setApplyError("You do not have enough leave days left.");
      return;
    }

    setSaving(true);

    try {
      await api.post("/leaves", {
        employeeId: employee._id,
        leaveType: form.leaveType,
        fromDate: form.fromDate,
        toDate: form.toDate,
        reason: form.reason,
      });

      setForm({
        leaveType: "",
        fromDate: todayString(),
        toDate: todayString(),
        reason: "",
      });

      setApplyOpen(false);

      await loadLeaves(employee._id);
    } catch (error) {
      setApplyError(errorMessage(error, "Unable to apply for leave."));
    } finally {
      setSaving(false);
    }
  };

  const cancelLeave = async (leave: Leave) => {
    if (!employee) return;

    setActionId(leave._id);
    setActionError("");

    try {
      const reply = await api.patch(`/leaves/${leave._id}/cancel`, {});

      setLeaves((prev) =>
        prev.map((item) =>
          item._id === leave._id
            ? { ...item, ...(reply.data?.leave || {}), status: "CANCELLED" }
            : item
        )
      );

      await loadLeaves(employee._id);
    } catch (error) {
      setActionError(errorMessage(error, "Unable to cancel this leave."));
    } finally {
      setActionId("");
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Leaves</h1>

          <p className="mt-1 text-sm text-gray-500">
            Apply for leave and track your requests.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => employee && loadLeaves(employee._id)}
            className="rounded-lg border border-gray-200 bg-white p-2.5 text-gray-600 hover:bg-gray-50"
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>

          <button
            onClick={() => {
              setApplyError("");
              setApplyOpen(true);
            }}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus size={17} />
            Apply Leave
          </button>
        </div>
      </div>

      {pageError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {pageError}
        </p>
      )}

      {actionError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {actionError}
        </p>
      )}

      {/* Balance */}
      <section className="rounded-xl border border-gray-100 bg-white p-4">
        <h2 className="text-sm font-bold text-gray-900">
          My leave balance
        </h2>

        {loading ? (
          <p className="mt-3 flex items-center gap-2 text-xs text-teal-700">
            <Loader2 size={13} className="animate-spin" />
            Loading balance...
          </p>
        ) : balance.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500">
            No leave policy is set for you yet.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {balance.map((item) => (
              <div
                key={item.leaveType}
                className="rounded-lg border border-gray-100 px-3 py-2.5"
              >
                <p className="text-[11px] font-semibold text-gray-500">
                  {item.name || item.leaveType}
                </p>

                <p className="mt-1 text-lg font-bold text-gray-900">
                  {item.remaining}
                  <span className="ml-1 text-[10px] font-medium text-gray-400">
                    left of {item.entitled}
                  </span>
                </p>

                <p className="mt-0.5 text-[10px] text-gray-400">
                  Used {item.used}
                  {item.pending > 0 ? ` · ${item.pending} pending` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My leaves */}
      <section className="rounded-xl border border-gray-100 bg-white">
        <div className="border-b border-gray-100 px-4 py-3">
          <h2 className="text-sm font-bold text-gray-900">
            My leave requests
          </h2>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 p-4 text-xs text-teal-700">
            <Loader2 size={13} className="animate-spin" />
            Loading leaves...
          </p>
        ) : leaves.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">
            You have no leave requests yet.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {leaves.map((leave) => (
              <li key={leave._id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900">
                      <CalendarOff size={14} className="text-gray-400" />
                      {leave.leaveType}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          statusStyle[leave.status]
                        }`}
                      >
                        {leave.status}
                      </span>
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {formatDate(leave.fromDate)} to{" "}
                      {formatDate(leave.toDate)} · {leave.days} day
                      {leave.days === 1 ? "" : "s"}
                    </p>

                    {leave.reason && (
                      <p className="mt-1 text-xs text-gray-500">
                        {leave.reason}
                      </p>
                    )}

                    {leave.rejectionReason && (
                      <p className="mt-1 text-xs text-red-600">
                        Reason: {leave.rejectionReason}
                      </p>
                    )}
                  </div>

                  {(leave.status === "PENDING" ||
                    leave.status === "APPROVED") && (
                    <button
                      onClick={() => cancelLeave(leave)}
                      disabled={actionId === leave._id}
                      className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
                    >
                      {actionId === leave._id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Ban size={13} />
                      )}
                      Cancel
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Apply modal */}
      {applyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3"
          onMouseDown={(e) =>
            e.target === e.currentTarget && !saving && setApplyOpen(false)
          }
        >
          <div className="w-full max-w-md rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h2 className="font-bold text-gray-900">Apply for Leave</h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  {employee?.name} · {employee?.employeeCode}
                </p>
              </div>

              <button
                onClick={() => setApplyOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={applyLeave} className="space-y-3 p-5">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  Leave type
                </label>

                <select
                  required
                  value={form.leaveType}
                  onChange={(e) =>
                    setForm({ ...form, leaveType: e.target.value })
                  }
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                >
                  <option value="">Select leave type</option>
                  {LEAVE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    From
                  </label>

                  <input
                    required
                    type="date"
                    value={form.fromDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        fromDate: e.target.value,
                        toDate:
                          form.toDate < e.target.value
                            ? e.target.value
                            : form.toDate,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    To
                  </label>

                  <input
                    required
                    type="date"
                    min={form.fromDate}
                    value={form.toDate}
                    onChange={(e) =>
                      setForm({ ...form, toDate: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {form.leaveType && (
                <p
                  className={`rounded-lg px-3 py-2 text-xs ${
                    overLimit
                      ? "bg-red-50 text-red-600"
                      : "bg-teal-50 text-teal-700"
                  }`}
                >
                  {days} day{days === 1 ? "" : "s"} selected ·{" "}
                  {selectedBalance
                    ? `${selectedBalance.remaining} days left for ${selectedBalance.name || selectedBalance.leaveType}`
                    : "No policy limit set for this type"}
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">
                  Reason
                </label>

                <textarea
                  rows={3}
                  value={form.reason}
                  onChange={(e) =>
                    setForm({ ...form, reason: e.target.value })
                  }
                  placeholder="Write the reason..."
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                />
              </div>

              {applyError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                  {applyError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || overLimit || days === 0}
                  className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
