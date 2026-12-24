"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import api from "@/lib/axios";
import {
  CalendarDays,
  Clock,
  Users,
  CheckCircle,
  XCircle,
  Search,
  QrCode,
  X,
  Download,
  Printer,
  RefreshCw,
  Loader2,
  Pencil,
} from "lucide-react";

type AttendanceStatus = "Present" | "Absent" | "Late" | "Leave";

interface EmployeeItem {
  _id: string;
  employeeCode: string;
  name: string;
  role?: string;
  designation?: string;
  department?: string;
  status?: string;
}

interface AttendanceRecord {
  _id?: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: AttendanceStatus;
  remarks?: string;
}

interface DailyEmployeeRow {
  employee: EmployeeItem;
  attendance: AttendanceRecord | null;
}

export default function AttendancePage() {
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [rows, setRows] = useState<DailyEmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // QR modal
  const [qrOpen, setQrOpen] = useState(false);
  const [companySlug, setCompanySlug] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [qrStatus, setQrStatus] = useState<"Present" | "Late">("Present");
  const [includeDate, setIncludeDate] = useState(true);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  // Mark / Edit attendance modal
  const [markingRow, setMarkingRow] = useState<DailyEmployeeRow | null>(null);
  const [markForm, setMarkForm] = useState({
    status: "Present" as AttendanceStatus,
    checkIn: "",
    checkOut: "",
    remarks: "",
  });
  const [savingMark, setSavingMark] = useState(false);

  useEffect(() => {
    try {
      const raw =
        localStorage.getItem("courseflow-company") ||
        sessionStorage.getItem("courseflow-company");
      if (raw) {
        const parsed = JSON.parse(raw) as { slug?: string; name?: string };
        if (parsed.slug) setCompanySlug(parsed.slug);
        if (parsed.name) setCompanyName(parsed.name);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadDailyAttendance = useCallback(async () => {
    if (!selectedDate) return;
    try {
      setLoading(true);
      setError("");

      const empRes = await api.get<EmployeeItem[] | { employees?: EmployeeItem[] }>(
        "/employees"
      );
      const employees = Array.isArray(empRes.data)
        ? empRes.data
        : empRes.data?.employees || [];

      const activeEmployees = employees.filter(
        (emp) => !emp.status || emp.status === "Active"
      );

      const results = await Promise.all(
        activeEmployees.map(async (emp) => {
          try {
            const attRes = await api.get<{ attendance?: AttendanceRecord[] }>(
              `/employees/${emp._id}/attendance`,
              { params: { from: selectedDate, to: selectedDate } }
            );
            const record = attRes.data?.attendance?.[0] || null;
            return { employee: emp, attendance: record };
          } catch {
            return { employee: emp, attendance: null };
          }
        })
      );

      setRows(results);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to load daily attendance.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void loadDailyAttendance();
  }, [loadDailyAttendance]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(({ employee }) =>
      `${employee.name} ${employee.employeeCode} ${employee.role || ""} ${
        employee.designation || ""
      }`
        .toLowerCase()
        .includes(q)
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const total = rows.length;
    const present = rows.filter(
      (r) => r.attendance?.status === "Present"
    ).length;
    const late = rows.filter((r) => r.attendance?.status === "Late").length;
    const absent = rows.filter(
      (r) => !r.attendance || r.attendance.status === "Absent"
    ).length;
    const rate =
      total > 0 ? `${Math.round(((present + late) / total) * 100)}%` : "0%";
    return { total, present, late, absent, rate };
  }, [rows]);

  const qrPayload = useMemo(() => {
    const data: Record<string, string> = { status: qrStatus };
    if (companySlug.trim()) data.companySlug = companySlug.trim();
    if (includeDate && selectedDate) data.date = selectedDate;
    return JSON.stringify(data);
  }, [companySlug, includeDate, selectedDate, qrStatus]);

  function handleDownloadQr() {
    const canvas = qrWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-qr-${selectedDate || "daily"}.png`;
    link.click();
  }

  function openMarkModal(row: DailyEmployeeRow) {
    setMarkingRow(row);
    setMarkForm({
      status: row.attendance?.status || "Present",
      checkIn: row.attendance?.checkIn || "",
      checkOut: row.attendance?.checkOut || "",
      remarks: row.attendance?.remarks || "",
    });
  }

  async function handleSaveMark(e: React.FormEvent) {
    e.preventDefault();
    if (!markingRow) return;
    try {
      setSavingMark(true);
      setError("");
      await api.post(`/employees/${markingRow.employee._id}/attendance`, {
        date: selectedDate,
        status: markForm.status,
        checkIn: markForm.status === "Absent" ? "" : markForm.checkIn,
        checkOut: markForm.status === "Absent" ? "" : markForm.checkOut,
        remarks: markForm.remarks,
      });
      setMarkingRow(null);
      await loadDailyAttendance();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to save attendance.";
      setError(msg);
    } finally {
      setSavingMark(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Attendance Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Daily employee attendance, QR check-ins, and working hours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDailyAttendance()}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <QrCode size={17} />
            Attendance QR Code
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-5">
          <Users className="mb-3 text-blue-600" size={22} />
          <p className="text-sm text-gray-500">Total Employees</p>
          <h2 className="mt-1 text-2xl font-bold">{stats.total}</h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <CheckCircle className="mb-3 text-green-600" size={22} />
          <p className="text-sm text-gray-500">Present ({selectedDate})</p>
          <h2 className="mt-1 text-2xl font-bold">
            {stats.present + stats.late}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <XCircle className="mb-3 text-red-500" size={22} />
          <p className="text-sm text-gray-500">Not Marked / Absent</p>
          <h2 className="mt-1 text-2xl font-bold">{stats.absent}</h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <Clock className="mb-3 text-purple-600" size={22} />
          <p className="text-sm text-gray-500">Attendance Rate</p>
          <h2 className="mt-1 text-2xl font-bold">{stats.rate}</h2>
        </div>
      </div>

      <div className="rounded-xl border bg-white">
        <div className="flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-gray-900">Daily Attendance</h2>
            <p className="mt-1 text-sm text-gray-500">
              Showing employee attendance for {selectedDate}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex items-center gap-2 rounded-lg border px-3">
              <CalendarDays size={17} className="text-gray-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="py-2 text-sm outline-none"
              />
            </div>

            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employees..."
                className="w-full rounded-lg border py-2 pl-10 pr-4 text-sm outline-none focus:border-blue-500 sm:w-56"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="px-5 py-3 font-medium">Employee</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Check In</th>
                <th className="px-5 py-3 font-medium">Check Out</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      Loading daily attendance...
                    </span>
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-gray-500">
                    No employees found for this date.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const status = row.attendance?.status;
                  const pillCls =
                    status === "Present"
                      ? "bg-green-100 text-green-700"
                      : status === "Late"
                        ? "bg-amber-100 text-amber-700"
                        : status === "Leave"
                          ? "bg-blue-100 text-blue-700"
                          : status === "Absent"
                            ? "bg-red-100 text-red-700"
                            : "bg-gray-100 text-gray-600";

                  return (
                    <tr key={row.employee._id} className="hover:bg-gray-50">
                      <td className="px-5 py-4 font-medium text-gray-900">
                        {row.employee.name}
                        <p className="mt-0.5 text-xs text-gray-400">
                          {row.employee.employeeCode}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {row.employee.designation || row.employee.role || "—"}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {row.attendance?.checkIn || "—"}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {row.attendance?.checkOut || "—"}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${pillCls}`}
                        >
                          {status || "Not Marked"}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openMarkModal(row)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                        >
                          <Pencil size={13} />
                          {row.attendance ? "Edit" : "Mark"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t px-5 py-3 text-xs text-gray-500">
          Selected date: {selectedDate}
        </div>
      </div>

      {/* Mark / Edit Employee Attendance Modal */}
      {markingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {markingRow.employee.name}
                </h2>
                <p className="text-xs text-gray-500">
                  {markingRow.employee.employeeCode} · {selectedDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMarkingRow(null)}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMark} className="space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Status
                </label>
                <select
                  value={markForm.status}
                  onChange={(e) =>
                    setMarkForm({
                      ...markForm,
                      status: e.target.value as AttendanceStatus,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent</option>
                  <option value="Leave">Leave</option>
                </select>
              </div>

              {markForm.status !== "Absent" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">
                      Check In (HH:mm)
                    </label>
                    <input
                      type="time"
                      value={markForm.checkIn}
                      onChange={(e) =>
                        setMarkForm({ ...markForm, checkIn: e.target.value })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-600">
                      Check Out (HH:mm)
                    </label>
                    <input
                      type="time"
                      value={markForm.checkOut}
                      onChange={(e) =>
                        setMarkForm({ ...markForm, checkOut: e.target.value })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Remarks
                </label>
                <input
                  value={markForm.remarks}
                  onChange={(e) =>
                    setMarkForm({ ...markForm, remarks: e.target.value })
                  }
                  placeholder="Optional note"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setMarkingRow(null)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMark}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingMark && <Loader2 size={14} className="animate-spin" />}
                  Save Attendance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance QR Code Modal */}
      {qrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Attendance QR Code
                </h2>
                <p className="text-xs text-gray-500">
                  Employees can scan this in the EROCS app to mark attendance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div
                ref={qrWrapRef}
                className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-gray-50 p-6"
              >
                <div className="rounded-xl bg-white p-3 shadow-sm">
                  <QRCodeCanvas value={qrPayload} size={200} includeMargin />
                </div>
                {companyName && (
                  <p className="mt-3 text-sm font-semibold text-gray-900">
                    {companyName}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-gray-500">
                  {includeDate && selectedDate
                    ? `Date: ${selectedDate}`
                    : "Uses today's date on scan"}{" "}
                  · {qrStatus}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Company Slug
                  </label>
                  <input
                    value={companySlug}
                    onChange={(e) => setCompanySlug(e.target.value)}
                    placeholder="your-company"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Status
                  </label>
                  <select
                    value={qrStatus}
                    onChange={(e) =>
                      setQrStatus(e.target.value as "Present" | "Late")
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={includeDate}
                  onChange={(e) => setIncludeDate(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                />
                Lock QR code to selected date ({selectedDate || "today"})
              </label>

              <div className="flex gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  <Download size={16} />
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <Printer size={16} />
                  Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
