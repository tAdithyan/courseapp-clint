
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  CalendarOff,
  Plus,
  Search,
  RefreshCw,
  X,
  Loader2,
  Check,
  Ban,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock3,
  XCircle,
  Settings2,
  CalendarDays,
} from "lucide-react";

import api from "@/lib/axios";

type LeaveStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

type Leave = {
  _id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  department?: string;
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

type LeavePolicy = {
  _id: string;
  name: string;
  leaveType: string;
  daysPerYear: number;
  maxDaysPerApplication: number;
  carryForward: boolean;
  paidLeave: boolean;
  requiresApproval: boolean;
  description: string;
  isActive: boolean;
};

type Employee = {
  _id: string;
  name: string;
  employeeCode: string;
  department?: string;
};

type BalanceRow = {
  leaveType: string;
  name: string;
  entitled: number;
  used: number;
  pending: number;
  remaining: number;
};

type Pagination = {
  totalRecords: number;
  currentPage: number;
  totalPages: number;
  pageLimit: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

const today = () => {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatDate = (date: string) => {
  if (!date) return "—";

  const parsed = new Date(`${date}T12:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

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

  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    end < start
  ) {
    return 0;
  }

  return Math.floor((end - start) / 86400000) + 1;
};

const LEAVE_TYPES = [
  "CASUAL",
  "SICK",
  "EARNED",
  "ANNUAL",
  "MATERNITY",
  "PATERNITY",
  "UNPAID",
  "COMPENSATORY",
  "OTHER",
];

const emptyApplyForm = {
  employeeId: "",
  leaveType: "",
  fromDate: today(),
  toDate: today(),
  reason: "",
};

const emptyPolicyForm = {
  name: "",
  leaveType: "",
  daysPerYear: "12",
  maxDaysPerApplication: "0",
  carryForward: false,
  paidLeave: true,
  requiresApproval: true,
  description: "",
  isActive: true,
};

const emptyPagination: Pagination = {
  totalRecords: 0,
  currentPage: 1,
  totalPages: 0,
  pageLimit: 10,
  hasNextPage: false,
  hasPrevPage: false,
};

export default function LeavesPage() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [policies, setPolicies] = useState<LeavePolicy[]>([]);

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  // Filters
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [search, setSearch] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageLimit, setPageLimit] = useState(10);
  const [pagination, setPagination] =
    useState<Pagination>(emptyPagination);

  // Leave balance
  const [balance, setBalance] = useState<BalanceRow[]>([]);
  const [balanceLoading, setBalanceLoading] = useState(false);

  // Apply / Edit leave
  const [applyOpen, setApplyOpen] = useState(false);
  const [editing, setEditing] = useState<Leave | null>(null);
  const [applyForm, setApplyForm] = useState(emptyApplyForm);
  const [applyError, setApplyError] = useState("");
  const [saving, setSaving] = useState(false);
  const [applyBalance, setApplyBalance] = useState<BalanceRow[]>([]);

  // Leave actions
  const [actionId, setActionId] = useState("");

  // Reject
  const [rejectTarget, setRejectTarget] = useState<Leave | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  // Policies
  const [policyOpen, setPolicyOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] =
    useState<LeavePolicy | null>(null);
  const [policyForm, setPolicyForm] = useState(emptyPolicyForm);
  const [policyError, setPolicyError] = useState("");
  const [policySaving, setPolicySaving] = useState(false);

  // Fetch leaves with server-side pagination
  const fetchLeaves = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: pageLimit,
      };

      if (employeeFilter) params.employeeId = employeeFilter;
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.leaveType = typeFilter;

      const response = await api.get("/leaves", { params });

      const fetchedLeaves: Leave[] =
        response.data?.leaves || [];

      const paginationData: Pagination =
        response.data?.pagination || {
          ...emptyPagination,
          pageLimit,
        };

      setLeaves(fetchedLeaves);
      setPagination(paginationData);

      // Handle stale page if records were deleted or filtered.
      if (
        paginationData.totalPages > 0 &&
        currentPage > paginationData.totalPages
      ) {
        setCurrentPage(paginationData.totalPages);
      }
    } catch (error) {
      setPageError(
        errorMessage(error, "Unable to load leaves.")
      );
    } finally {
      setLoading(false);
    }
  }, [
    employeeFilter,
    statusFilter,
    typeFilter,
    currentPage,
    pageLimit,
  ]);

  // Fetch policies
  const fetchPolicies = useCallback(async () => {
    try {
      const response = await api.get("/leaves/policies");

      setPolicies(response.data?.policies || []);
    } catch {
      setPolicies([]);
    }
  }, []);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  // Initial data
  useEffect(() => {
    api
      .get("/employees")
      .then((response) => {
        setEmployees(response.data?.employees || []);
      })
      .catch(() => setEmployees([]));

    fetchPolicies();
  }, [fetchPolicies]);

  // Employee leave balance
  useEffect(() => {
    if (!employeeFilter) {
      setBalance([]);
      return;
    }

    let cancelled = false;

    setBalanceLoading(true);

    api
      .get(`/leaves/balance/${employeeFilter}`, {
        params: {
          year: new Date().getFullYear(),
        },
      })
      .then((response) => {
        if (!cancelled) {
          setBalance(response.data?.balances || []);
        }
      })
      .catch(() => {
        if (!cancelled) setBalance([]);
      })
      .finally(() => {
        if (!cancelled) setBalanceLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employeeFilter]);

  // Selected employee balance in apply form
  useEffect(() => {
    if (!applyOpen || !applyForm.employeeId) {
      setApplyBalance([]);
      return;
    }

    let cancelled = false;

    const year =
      Number(applyForm.fromDate.slice(0, 4)) ||
      new Date().getFullYear();

    api
      .get(`/leaves/balance/${applyForm.employeeId}`, {
        params: { year },
      })
      .then((response) => {
        if (!cancelled) {
          setApplyBalance(response.data?.balances || []);
        }
      })
      .catch(() => {
        if (!cancelled) setApplyBalance([]);
      });

    return () => {
      cancelled = true;
    };
  }, [
    applyOpen,
    applyForm.employeeId,
    applyForm.fromDate,
  ]);

  // Employee label
  const employeeLabel = (id: string) => {
    const employee = employees.find(
      (item) => item._id === id
    );

    return employee
      ? `${employee.name} (${employee.employeeCode})`
      : "Employee";
  };

  // Available leave types
  const leaveTypes = useMemo(() => {
    const types = new Set<string>();

    const add = (value: string) =>
      types.add(String(value || "").trim().toUpperCase());

    policies.forEach((item) => add(item.leaveType));
    leaves.forEach((item) => add(item.leaveType));

    return Array.from(types);
  }, [policies, leaves]);

  // Client-side search on currently loaded page
  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return leaves;

    return leaves.filter((leave) =>
      [
        leave.employeeName,
        leave.employeeCode,
        leave.leaveType,
        leave.reason,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [leaves, search]);

  // Statistics
  const stats = [
    {
      label: "Total Requests",
      value: pagination.totalRecords,
      icon: CalendarDays,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Pending (Page)",
      value: leaves.filter(
        (item) => item.status === "PENDING"
      ).length,
      icon: Clock3,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Approved (Page)",
      value: leaves.filter(
        (item) => item.status === "APPROVED"
      ).length,
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Rejected (Page)",
      value: leaves.filter(
        (item) => item.status === "REJECTED"
      ).length,
      icon: XCircle,
      color: "bg-red-50 text-red-600",
    },
  ];

  // Open apply modal
  const openApply = () => {
    setEditing(null);

    setApplyForm({
      ...emptyApplyForm,
      employeeId: employeeFilter || "",
      leaveType:
        policies.find((item) => item.isActive)?.leaveType ||
        "CASUAL",
    });

    setApplyError("");
    setApplyOpen(true);
  };

  // Open edit modal
  const openEdit = (leave: Leave) => {
    setEditing(leave);

    setApplyForm({
      employeeId: leave.employeeId,
      leaveType: leave.leaveType,
      fromDate: leave.fromDate,
      toDate: leave.toDate,
      reason: leave.reason || "",
    });

    setApplyError("");
    setApplyOpen(true);
  };

  // Submit leave
  const submitLeave = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!applyForm.employeeId) {
      setApplyError("Please select an employee.");
      return;
    }

    if (!applyForm.leaveType) {
      setApplyError("Please select a leave type.");
      return;
    }

    if (!applyForm.reason.trim()) {
      setApplyError("Please enter a leave reason.");
      return;
    }

    if (applyForm.toDate < applyForm.fromDate) {
      setApplyError(
        "End date cannot be before the start date."
      );
      return;
    }

    setSaving(true);
    setApplyError("");

    try {
      if (editing) {
        await api.put(`/leaves/${editing._id}`, {
          leaveType: applyForm.leaveType,
          fromDate: applyForm.fromDate,
          toDate: applyForm.toDate,
          reason: applyForm.reason,
        });
      } else {
        await api.post("/leaves", applyForm);
      }

      setApplyOpen(false);
      setEditing(null);

      setCurrentPage(1);

      if (currentPage === 1) {
        await fetchLeaves();
      }
    } catch (error) {
      setApplyError(
        errorMessage(error, "Unable to save leave.")
      );
    } finally {
      setSaving(false);
    }
  };

  // Approve leave
  const approve = async (leave: Leave) => {
    setActionId(leave._id);

    try {
      await api.patch(
        `/leaves/${leave._id}/approve`
      );

      await fetchLeaves();
    } catch (error) {
      setPageError(
        errorMessage(error, "Unable to approve leave.")
      );
    } finally {
      setActionId("");
    }
  };

  // Cancel leave
  const cancel = async (leave: Leave) => {
    if (
      !window.confirm(
        `Cancel the ${leave.leaveType} leave of ${
          leave.employeeName || "this employee"
        }?`
      )
    ) {
      return;
    }

    setActionId(leave._id);

    try {
      await api.patch(
        `/leaves/${leave._id}/cancel`
      );

      await fetchLeaves();
    } catch (error) {
      setPageError(
        errorMessage(error, "Unable to cancel leave.")
      );
    } finally {
      setActionId("");
    }
  };

  // Reject leave
  const submitReject = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!rejectTarget) return;

    setRejecting(true);

    try {
      await api.patch(
        `/leaves/${rejectTarget._id}/reject`,
        {
          reason: rejectReason,
        }
      );

      setRejectTarget(null);
      setRejectReason("");

      await fetchLeaves();
    } catch (error) {
      setPageError(
        errorMessage(error, "Unable to reject leave.")
      );
    } finally {
      setRejecting(false);
    }
  };

  // Open policy modal
  const openPolicy = (policy: LeavePolicy | null) => {
    setEditingPolicy(policy);

    setPolicyForm(
      policy
        ? {
            name: policy.name,
            leaveType: policy.leaveType,
            daysPerYear: String(
              policy.daysPerYear ?? 0
            ),
            maxDaysPerApplication: String(
              policy.maxDaysPerApplication ?? 0
            ),
            carryForward: policy.carryForward,
            paidLeave: policy.paidLeave,
            requiresApproval: policy.requiresApproval,
            description: policy.description || "",
            isActive: policy.isActive,
          }
        : emptyPolicyForm
    );

    setPolicyError("");
    setPolicyOpen(true);
  };

  // Submit policy
  const submitPolicy = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!policyForm.name.trim()) {
      setPolicyError("Please enter a policy name.");
      return;
    }

    if (!policyForm.leaveType) {
      setPolicyError("Please select a leave type.");
      return;
    }

    setPolicySaving(true);
    setPolicyError("");

    const payload = {
      ...policyForm,
      daysPerYear: Number(
        policyForm.daysPerYear || 0
      ),
      maxDaysPerApplication: Number(
        policyForm.maxDaysPerApplication || 0
      ),
    };

    try {
      if (editingPolicy) {
        await api.put(
          `/leaves/policies/${editingPolicy._id}`,
          payload
        );
      } else {
        await api.post(
          "/leaves/policies",
          payload
        );
      }

      setPolicyOpen(false);
      setEditingPolicy(null);

      await fetchPolicies();
      await fetchLeaves();
    } catch (error) {
      setPolicyError(
        errorMessage(error, "Unable to save policy.")
      );
    } finally {
      setPolicySaving(false);
    }
  };

  // Pagination navigation
  const goToPage = (page: number) => {
    const target = Math.max(
      1,
      Math.min(pagination.totalPages, page)
    );

    if (target !== currentPage) {
      setCurrentPage(target);
    }
  };

  // Leave day preview
  const previewDays = countDays(
    applyForm.fromDate,
    applyForm.toDate
  );

  const applyBalanceRow = applyBalance.find(
    (row) =>
      String(row.leaveType).toUpperCase() ===
      applyForm.leaveType.toUpperCase()
  );

  const applyRemaining = applyBalanceRow?.remaining;

  const overLimit =
    typeof applyRemaining === "number" &&
    (applyBalanceRow?.entitled || 0) > 0 &&
    previewDays > applyRemaining;

  return (
    <div className="space-y-5 pb-6 text-gray-700">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Leaves
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Apply, approve and track employee leaves.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchLeaves}
            disabled={loading}
            className="rounded-lg border border-gray-200 bg-white p-2.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />
          </button>

          <button
            onClick={openApply}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus size={17} />
            Apply for Leave
          </button>
        </div>
      </div>

      {/* Error */}
      {pageError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {pageError}

          <button onClick={() => setPageError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div
                className={`rounded-lg p-2.5 ${item.color}`}
              >
                <Icon size={19} />
              </div>

              <div className="min-w-0">
                <p className="truncate text-xs text-gray-500">
                  {item.label}
                </p>

                <p className="mt-1 text-lg font-bold text-gray-900">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Leave Balance */}
      {employeeFilter && (
        <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">
            Leave Balance · {employeeLabel(employeeFilter)}
          </h2>

          {balanceLoading ? (
            <p className="mt-3 flex items-center gap-2 text-xs text-teal-700">
              <Loader2
                size={13}
                className="animate-spin"
              />
              Loading balance...
            </p>
          ) : balance.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">
              No leave policy is set for this company yet.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {balance.map((row) => (
                <div
                  key={row.leaveType}
                  className="rounded-lg border border-gray-100 p-3"
                >
                  <p className="truncate text-xs font-semibold text-gray-700">
                    {row.name}
                  </p>

                  <p className="mt-1 text-lg font-bold text-gray-900">
                    {row.remaining}

                    <span className="text-xs font-medium text-gray-400">
                      {" "}
                      / {row.entitled}
                    </span>
                  </p>

                  <p className="mt-0.5 text-[11px] text-gray-500">
                    Used {row.used} · Pending {row.pending}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Leave Requests */}
      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">
              Leave Requests
            </h2>

            <p className="mt-0.5 text-xs text-gray-500">
              {pagination.totalRecords} requests
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">

            {/* Search */}
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <Search
                size={15}
                className="text-gray-400"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-32 bg-transparent text-sm outline-none sm:w-44"
              />
            </div>

            {/* Employee */}
            <select
              value={employeeFilter}
              onChange={(e) => {
                setEmployeeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All employees</option>

              {employees.map((employee) => (
                <option
                  key={employee._id}
                  value={employee._id}
                >
                  {employee.name}
                </option>
              ))}
            </select>

            {/* Leave Type */}
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All types</option>

              {leaveTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
            >
              <option value="">All status</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-5 py-3">Employee</th>
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center"
                  >
                    <Loader2 className="mx-auto animate-spin text-teal-600" />

                    <p className="mt-2 text-sm text-gray-500">
                      Loading leaves...
                    </p>
                  </td>
                </tr>
              ) : filteredLeaves.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-sm text-gray-500"
                  >
                    No leave requests found.
                  </td>
                </tr>
              ) : (
                filteredLeaves.map((leave) => {
                  const busy = actionId === leave._id;

                  return (
                    <tr
                      key={leave._id}
                      className="hover:bg-gray-50/80"
                    >
                      {/* Employee */}
                      <td className="px-5 py-3">
                        <p className="text-sm font-semibold text-gray-900">
                          {leave.employeeName ||
                            employeeLabel(leave.employeeId)}
                        </p>

                        <p className="mt-0.5 text-xs text-gray-500">
                          {leave.employeeCode}

                          {leave.department
                            ? ` · ${leave.department}`
                            : ""}
                        </p>
                      </td>

                      {/* Type */}
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-gray-800">
                          {leave.leaveType}
                        </p>

                        {leave.reason && (
                          <p className="mt-0.5 max-w-[220px] truncate text-xs text-gray-500">
                            {leave.reason}
                          </p>
                        )}
                      </td>

                      {/* Dates */}
                      <td className="px-4 py-3 text-sm text-gray-700">
                        {formatDate(leave.fromDate)}

                        <span className="text-gray-400">
                          {" "}→{" "}
                        </span>

                        {formatDate(leave.toDate)}
                      </td>

                      {/* Days */}
                      <td className="px-4 py-3 text-sm font-semibold text-gray-800">
                        {leave.days}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            statusStyle[leave.status]
                          }`}
                        >
                          {leave.status}
                        </span>

                        {leave.status === "REJECTED" &&
                          leave.rejectionReason && (
                            <p className="mt-1 max-w-[180px] text-[11px] text-gray-500">
                              {leave.rejectionReason}
                            </p>
                          )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">

                          {leave.status === "PENDING" && (
                            <>
                              <button
                                onClick={() => approve(leave)}
                                disabled={busy}
                                title="Approve"
                                className="rounded-lg bg-emerald-50 p-2 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                              >
                                {busy ? (
                                  <Loader2
                                    size={15}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Check size={15} />
                                )}
                              </button>

                              <button
                                onClick={() => {
                                  setRejectTarget(leave);
                                  setRejectReason("");
                                }}
                                title="Reject"
                                className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                              >
                                <Ban size={15} />
                              </button>

                              <button
                                onClick={() => openEdit(leave)}
                                title="Edit"
                                className="rounded-lg bg-gray-50 p-2 text-gray-600 hover:bg-gray-100"
                              >
                                <Pencil size={15} />
                              </button>
                            </>
                          )}

                          {(leave.status === "PENDING" ||
                            leave.status === "APPROVED") && (
                            <button
                              onClick={() => cancel(leave)}
                              disabled={busy}
                              title="Cancel leave"
                              className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                            >
                              {busy ? (
                                <Loader2
                                  size={15}
                                  className="animate-spin"
                                />
                              ) : (
                                <Trash2 size={15} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-4">

          {/* Records */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
            <span>
              Showing{" "}
              <span className="font-semibold text-gray-800">
                {pagination.totalRecords === 0
                  ? 0
                  : (currentPage - 1) * pageLimit + 1}
              </span>

              {" "}to{" "}

              <span className="font-semibold text-gray-800">
                {Math.min(
                  currentPage * pageLimit,
                  pagination.totalRecords
                )}
              </span>

              {" "}of{" "}

              <span className="font-semibold text-gray-800">
                {pagination.totalRecords}
              </span>

              {" "}requests
            </span>

            {/* Page Size */}
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>

              <select
                value={pageLimit}
                onChange={(e) => {
                  setPageLimit(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs outline-none focus:border-teal-500"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-1.5">

            <button
              type="button"
              onClick={() => goToPage(1)}
              disabled={
                !pagination.hasPrevPage || loading
              }
              title="First page"
              className="rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              First
            </button>

            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={
                !pagination.hasPrevPage || loading
              }
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="min-w-[75px] text-center text-xs font-semibold text-gray-700">
              {pagination.totalPages === 0
                ? "0 / 0"
                : `${currentPage} / ${pagination.totalPages}`}
            </span>

            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={
                !pagination.hasNextPage || loading
              }
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>

            <button
              type="button"
              onClick={() => goToPage(pagination.totalPages)}
              disabled={
                !pagination.hasNextPage || loading
              }
              title="Last page"
              className="rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Last
            </button>

          </div>
        </div>
      </section>

      {/* Leave Policies */}
      <section className="rounded-xl border border-gray-100 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4">
          <div>
            <h2 className="flex items-center gap-2 font-semibold text-gray-900">
              <Settings2
                size={16}
                className="text-gray-400"
              />
              Leave Policies
            </h2>

            <p className="mt-0.5 text-xs text-gray-500">
              Days allowed for each leave type in a year.
            </p>
          </div>

          <button
            onClick={() => openPolicy(null)}
            className="flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100"
          >
            <Plus size={14} />
            Add Policy
          </button>
        </div>

        {policies.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">
            No leave policy yet. Add one to track leave balance.
          </p>
        ) : (
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {policies.map((policy) => (
              <div
                key={policy._id}
                className="rounded-xl border border-gray-100 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {policy.name}
                    </p>

                    <p className="mt-0.5 text-xs text-gray-500">
                      {policy.leaveType}
                    </p>
                  </div>

                  <button
                    onClick={() => openPolicy(policy)}
                    title="Edit policy"
                    className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                  >
                    <Pencil size={14} />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-md bg-teal-50 px-2 py-1 font-semibold text-teal-700">
                    {policy.daysPerYear} days / year
                  </span>

                  <span
                    className={`rounded-md px-2 py-1 font-semibold ${
                      policy.paidLeave
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {policy.paidLeave ? "Paid" : "Unpaid"}
                  </span>

                  {policy.maxDaysPerApplication > 0 && (
                    <span className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-blue-700">
                      Max {policy.maxDaysPerApplication} / request
                    </span>
                  )}

                  {!policy.isActive && (
                    <span className="rounded-md bg-gray-100 px-2 py-1 font-semibold text-gray-600">
                      Inactive
                    </span>
                  )}
                </div>

                {policy.description && (
                  <p className="mt-2 text-xs text-gray-500">
                    {policy.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Apply / Edit Leave Modal */}
      {applyOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3"
          onMouseDown={(e) =>
            e.target === e.currentTarget &&
            setApplyOpen(false)
          }
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-2xl">

            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h2 className="font-bold text-gray-900">
                  {editing
                    ? "Edit Leave"
                    : "Apply for Leave"}
                </h2>

                <p className="mt-0.5 text-xs text-gray-500">
                  {editing
                    ? "Only a pending leave can be changed."
                    : "The request goes to the admin for approval."}
                </p>
              </div>

              <button
                onClick={() => setApplyOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitLeave}>
              <div className="space-y-3 p-5">

                {/* Employee */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Employee
                  </label>

                  <select
                    required
                    disabled={Boolean(editing)}
                    value={applyForm.employeeId}
                    onChange={(e) =>
                      setApplyForm({
                        ...applyForm,
                        employeeId: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm disabled:bg-gray-50"
                  >
                    <option value="">Select employee</option>

                    {employees.map((employee) => (
                      <option
                        key={employee._id}
                        value={employee._id}
                      >
                        {employee.name} ({employee.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Leave Type */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Leave Type
                  </label>

                  <select
                    required
                    value={applyForm.leaveType}
                    onChange={(e) =>
                      setApplyForm({
                        ...applyForm,
                        leaveType: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  >
                    <option value="">Select type</option>

                    {applyForm.leaveType &&
                      !LEAVE_TYPES.includes(
                        applyForm.leaveType
                      ) && (
                        <option value={applyForm.leaveType}>
                          {applyForm.leaveType}
                        </option>
                      )}

                    {LEAVE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                      From
                    </label>

                    <input
                      required
                      type="date"
                      value={applyForm.fromDate}
                      onChange={(e) =>
                        setApplyForm({
                          ...applyForm,
                          fromDate: e.target.value,
                          toDate:
                            applyForm.toDate < e.target.value
                              ? e.target.value
                              : applyForm.toDate,
                        })
                      }
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                      To
                    </label>

                    <input
                      required
                      type="date"
                      min={applyForm.fromDate}
                      value={applyForm.toDate}
                      onChange={(e) =>
                        setApplyForm({
                          ...applyForm,
                          toDate: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                {/* Balance Preview */}
                <div className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-medium text-teal-700">
                  <p>Total days: {previewDays}</p>

                  {applyBalanceRow &&
                    applyBalanceRow.entitled > 0 && (
                      <p className="mt-1 text-teal-600">
                        {applyForm.leaveType} left in{" "}
                        {applyForm.fromDate.slice(0, 4)}:{" "}
                        {applyRemaining} of{" "}
                        {applyBalanceRow.entitled} day(s)
                      </p>
                    )}
                </div>

                {overLimit && (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                    This employee has only {applyRemaining}{" "}
                    day(s) left for {applyForm.leaveType}.
                    Reduce the dates or choose another leave
                    type.
                  </p>
                )}

                {/* Reason */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Reason
                  </label>

                  <textarea
                    required
                    rows={3}
                    value={applyForm.reason}
                    onChange={(e) =>
                      setApplyForm({
                        ...applyForm,
                        reason: e.target.value,
                      })
                    }
                    placeholder="Why do you need this leave?"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                  />
                </div>

                {applyError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                    {applyError}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  disabled={
                    saving ||
                    previewDays < 1 ||
                    overLimit
                  }
                  className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving && (
                    <Loader2
                      size={15}
                      className="animate-spin"
                    />
                  )}

                  {editing
                    ? "Update Leave"
                    : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Leave Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3"
          onMouseDown={(e) =>
            e.target === e.currentTarget &&
            setRejectTarget(null)
          }
        >
          <div className="w-full max-w-md rounded-xl bg-white shadow-2xl">

            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-bold text-gray-900">
                Reject Leave
              </h2>

              <button
                onClick={() => setRejectTarget(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={submitReject}
              className="space-y-3 p-5"
            >
              <p className="text-sm text-gray-600">
                {rejectTarget.employeeName || "Employee"} ·{" "}
                {rejectTarget.leaveType} ·{" "}
                {rejectTarget.days} day(s)
              </p>

              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) =>
                  setRejectReason(e.target.value)
                }
                placeholder="Reason for rejection (optional)"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm"
                >
                  Close
                </button>

                <button
                  disabled={rejecting}
                  className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {rejecting && (
                    <Loader2
                      size={15}
                      className="animate-spin"
                    />
                  )}
                  Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Policy Modal */}
      {policyOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3"
          onMouseDown={(e) =>
            e.target === e.currentTarget &&
            setPolicyOpen(false)
          }
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-2xl">

            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="font-bold text-gray-900">
                {editingPolicy
                  ? "Edit Leave Policy"
                  : "Add Leave Policy"}
              </h2>

              <button
                onClick={() => setPolicyOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={submitPolicy}
              className="space-y-3 p-5"
            >

              {/* Name */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                  Policy Name *
                </label>

                <input
                  required
                  value={policyForm.name}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      name: e.target.value,
                    })
                  }
                  placeholder="Sick Leave"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                />
              </div>

              {/* Type and allocation */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Leave Type *
                  </label>

                  <select
                    required
                    value={policyForm.leaveType}
                    onChange={(e) =>
                      setPolicyForm({
                        ...policyForm,
                        leaveType: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  >
                    <option value="">Select type</option>

                    {policyForm.leaveType &&
                      !LEAVE_TYPES.includes(
                        policyForm.leaveType
                      ) && (
                        <option value={policyForm.leaveType}>
                          {policyForm.leaveType}
                        </option>
                      )}

                    {LEAVE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Days Per Year
                  </label>

                  <input
                    type="number"
                    min="0"
                    value={policyForm.daysPerYear}
                    onChange={(e) =>
                      setPolicyForm({
                        ...policyForm,
                        daysPerYear: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Maximum application */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                  Max Days Per Request (0 = no limit)
                </label>

                <input
                  type="number"
                  min="0"
                  value={policyForm.maxDaysPerApplication}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      maxDaysPerApplication: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm"
                />
              </div>

              {/* Policy settings */}
              <div className="flex flex-wrap gap-4 pt-1">
                {[
                  {
                    key: "paidLeave",
                    label: "Paid leave",
                  },
                  {
                    key: "carryForward",
                    label: "Carry forward",
                  },
                  {
                    key: "requiresApproval",
                    label: "Needs approval",
                  },
                  {
                    key: "isActive",
                    label: "Active",
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 text-sm text-gray-700"
                  >
                    <input
                      type="checkbox"
                      checked={
                        policyForm[
                          item.key as keyof typeof policyForm
                        ] as boolean
                      }
                      onChange={(e) =>
                        setPolicyForm({
                          ...policyForm,
                          [item.key]: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-gray-300 text-teal-600"
                    />

                    {item.label}
                  </label>
                ))}
              </div>

              {/* Description */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                  Description
                </label>

                <textarea
                  rows={2}
                  value={policyForm.description}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                />
              </div>

              {policyError && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                  {policyError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPolicyOpen(false)}
                  className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  disabled={policySaving}
                  className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {policySaving && (
                    <Loader2
                      size={15}
                      className="animate-spin"
                    />
                  )}

                  {editingPolicy
                    ? "Update Policy"
                    : "Save Policy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!loading &&
        leaves.length === 0 &&
        policies.length === 0 && (
          <p className="flex items-center gap-2 text-xs text-gray-400">
            <CalendarOff size={14} />
            Start by adding a leave policy, then apply for leave.
          </p>
        )}
    </div>
  );
}
