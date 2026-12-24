"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { QRCodeCanvas } from "qrcode.react";
import api from "@/lib/axios";
import { CalendarDays, Clock, Users, CheckCircle, XCircle, Search, QrCode, X, Download, Printer, RefreshCw, Loader2, Pencil } from "lucide-react";

type AttendanceStatus = "Present" | "Absent" | "Late" | "Leave";

interface EmployeeItem {
  _id: string; employeeCode: string; name: string;
  role?: string; designation?: string; department?: string; status?: string;
}
interface AttendanceRecord {
  _id?: string; date: string; checkIn?: string; checkOut?: string;
  status: AttendanceStatus; remarks?: string;
}
interface DailyEmployeeRow { employee: EmployeeItem; attendance: AttendanceRecord | null; }

// Teal palette, matching the employee app
const field = "w-full rounded-xl border border-[#1A7A6E]/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1A7A6E] focus:ring-4 focus:ring-[#1A7A6E]/10";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A7A6E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F4F47] disabled:opacity-60";
const secondary = "inline-flex items-center justify-center gap-2 rounded-xl border border-[#1A7A6E]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F4F47] transition hover:bg-[#E8F5F2]";
const label = "mb-1.5 block text-xs font-semibold text-slate-600";

const pills: Record<string, string> = {
  Present: "bg-emerald-50 text-emerald-700",
  Late: "bg-amber-50 text-amber-700",
  Leave: "bg-sky-50 text-sky-700",
  Absent: "bg-red-50 text-red-700",
};

function errorMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || e?.message || fallback;
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#062B26]/60 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-[#0F4F47] px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-white">{title}</h2>
            <p className="mt-0.5 text-xs text-[#9FE3CF]">{subtitle}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-white hover:bg-white/10">
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default function AttendancePage() {
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [rows, setRows] = useState<DailyEmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [qrOpen, setQrOpen] = useState(false);
  const [companySlug, setCompanySlug] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [qrStatus, setQrStatus] = useState<"Present" | "Late">("Present");
  const [includeDate, setIncludeDate] = useState(true);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  const [markingRow, setMarkingRow] = useState<DailyEmployeeRow | null>(null);
  const [markForm, setMarkForm] = useState({ status: "Present" as AttendanceStatus, checkIn: "", checkOut: "", remarks: "" });
  const [savingMark, setSavingMark] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("courseflow-company") || sessionStorage.getItem("courseflow-company");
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
      const empRes = await api.get<EmployeeItem[] | { employees?: EmployeeItem[] }>("/employees");
      const employees = Array.isArray(empRes.data) ? empRes.data : empRes.data?.employees || [];
      const active = employees.filter((emp) => !emp.status || emp.status === "Active");
      const results = await Promise.all(
        active.map(async (emp) => {
          try {
            const res = await api.get<{ attendance?: AttendanceRecord[] }>(`/employees/${emp._id}/attendance`, {
              params: { from: selectedDate, to: selectedDate },
            });
            return { employee: emp, attendance: res.data?.attendance?.[0] || null };
          } catch {
            return { employee: emp, attendance: null };
          }
        })
      );
      setRows(results);
    } catch (err) {
      setError(errorMessage(err, "Unable to load daily attendance."));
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
      `${employee.name} ${employee.employeeCode} ${employee.role || ""} ${employee.designation || ""}`.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const stats = useMemo(() => {
    const total = rows.length;
    const present = rows.filter((r) => r.attendance?.status === "Present").length;
    const late = rows.filter((r) => r.attendance?.status === "Late").length;
    const absent = rows.filter((r) => !r.attendance || r.attendance.status === "Absent").length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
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
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `attendance-qr-${selectedDate || "daily"}.png`;
    link.click();
  }

  function openMarkModal(row: DailyEmployeeRow) {
    setMarkingRow(row);
    const a = row.attendance;
    setMarkForm({ status: a?.status || "Present", checkIn: a?.checkIn || "", checkOut: a?.checkOut || "", remarks: a?.remarks || "" });
  }

  async function handleSaveMark(e: React.FormEvent) {
    e.preventDefault();
    if (!markingRow) return;
    try {
      setSavingMark(true);
      setError("");
      const absent = markForm.status === "Absent";
      await api.post(`/employees/${markingRow.employee._id}/attendance`, {
        date: selectedDate,
        status: markForm.status,
        checkIn: absent ? "" : markForm.checkIn,
        checkOut: absent ? "" : markForm.checkOut,
        remarks: markForm.remarks,
      });
      setMarkingRow(null);
      await loadDailyAttendance();
    } catch (err) {
      setError(errorMessage(err, "Unable to save attendance."));
    } finally {
      setSavingMark(false);
    }
  }

  const cards = [
    { title: "Total employees", value: stats.total, icon: Users, tone: "bg-[#E8F5F2] text-[#1A7A6E]" },
    { title: "Present (incl. late)", value: stats.present + stats.late, icon: CheckCircle, tone: "bg-emerald-50 text-emerald-600" },
    { title: "Late", value: stats.late, icon: Clock, tone: "bg-amber-50 text-amber-600" },
    { title: "Absent / not marked", value: stats.absent, icon: XCircle, tone: "bg-red-50 text-red-500" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-6 rounded-3xl bg-gradient-to-br from-[#0F4F47] to-[#1A7A6E] p-6 text-white md:flex-row md:items-center md:p-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Attendance management</h1>
          <p className="mt-1 text-sm text-[#9FE3CF]">Daily attendance, QR check-ins and working hours.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" onClick={() => setQrOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0F4F47] hover:bg-[#E8F5F2]">
              <QrCode size={17} /> Attendance QR code
            </button>
            <button type="button" onClick={() => void loadDailyAttendance()} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20">
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>

        <div className="w-full rounded-2xl bg-white/10 p-5 md:w-72">
          <p className="text-xs text-[#9FE3CF]">Attendance rate on {selectedDate}</p>
          <p className="mt-1 text-4xl font-bold tabular-nums">{stats.rate}%</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-[#9FE3CF] transition-all duration-700" style={{ width: `${stats.rate}%` }} />
          </div>
        </div>
      </header>

      {error && <div role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(({ title, value, icon: Icon, tone }) => (
          <div key={title} className="rounded-2xl bg-white p-5 shadow-sm">
            <span className={`inline-flex rounded-xl p-2.5 ${tone}`}><Icon size={20} /></span>
            <p className="mt-4 text-3xl font-bold tabular-nums text-slate-900">{value}</p>
            <p className="text-sm text-slate-500">{title}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
          <h2 className="text-lg font-bold text-slate-900">Daily attendance</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <CalendarDays size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#1A7A6E]" />
              <input type="date" aria-label="Attendance date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className={`${field} !pl-10`} />
            </div>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1A7A6E]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employees" className={`${field} !pl-10 sm:!w-64`} />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-[#F0F4F3] text-xs font-semibold text-[#0F4F47]">
              <tr>
                {["Employee", "Role", "Check in", "Check out", "Status", ""].map((h) => (
                  <th key={h} className="px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading || filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center text-slate-500">
                    {loading ? (
                      <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin text-[#1A7A6E]" /> Loading daily attendance…</span>
                    ) : "No employees found for this date."}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const { employee, attendance } = row;
                  return (
                    <tr key={employee._id} className="transition hover:bg-[#F0F4F3]/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8F5F2] font-bold text-[#1A7A6E]">{employee.name?.charAt(0).toUpperCase()}</span>
                          <div>
                            <p className="font-semibold text-slate-900">{employee.name}</p>
                            <p className="text-xs text-slate-400">{employee.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{employee.designation || employee.role || "—"}</td>
                      <td className="px-5 py-4 tabular-nums text-slate-700">{attendance?.checkIn || "—"}</td>
                      <td className="px-5 py-4 tabular-nums text-slate-700">{attendance?.checkOut || "—"}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${pills[attendance?.status ?? ""] ?? "bg-slate-100 text-slate-600"}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {attendance?.status || "Not marked"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button type="button" onClick={() => openMarkModal(row)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F5F2] px-3 py-1.5 text-xs font-semibold text-[#0F4F47] hover:bg-[#1A7A6E] hover:text-white">
                          <Pencil size={13} /> {attendance ? "Edit" : "Mark"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {markingRow && (
        <Modal title={markingRow.employee.name} subtitle={`${markingRow.employee.employeeCode} · ${selectedDate}`} onClose={() => setMarkingRow(null)}>
          <form onSubmit={handleSaveMark} className="space-y-4">
            <div>
              <label className={label}>Status</label>
              <select value={markForm.status} onChange={(e) => setMarkForm({ ...markForm, status: e.target.value as AttendanceStatus })} className={field}>
                {["Present", "Late", "Absent", "Leave"].map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            {markForm.status !== "Absent" && (
              <div className="grid grid-cols-2 gap-3">
                {(["checkIn", "checkOut"] as const).map((key) => (
                  <div key={key}>
                    <label className={label}>{key === "checkIn" ? "Check in" : "Check out"}</label>
                    <input type="time" value={markForm[key]} onChange={(e) => setMarkForm({ ...markForm, [key]: e.target.value })} className={field} />
                  </div>
                ))}
              </div>
            )}
            <div>
              <label className={label}>Remarks</label>
              <input value={markForm.remarks} onChange={(e) => setMarkForm({ ...markForm, remarks: e.target.value })} placeholder="Optional note" className={field} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMarkingRow(null)} className={secondary}>Cancel</button>
              <button type="submit" disabled={savingMark} className={primary}>
                {savingMark && <Loader2 size={14} className="animate-spin" />} Save attendance
              </button>
            </div>
          </form>
        </Modal>
      )}

      {qrOpen && (
        <Modal title="Attendance QR code" subtitle="Employees scan this in the EROCS app." onClose={() => setQrOpen(false)}>
          <div className="space-y-4">
            <div ref={qrWrapRef} className="flex flex-col items-center rounded-2xl bg-[#F0F4F3] p-6">
              <div className="rounded-2xl bg-white p-3 shadow-sm">
                <QRCodeCanvas value={qrPayload} size={200} includeMargin />
              </div>
              {companyName && <p className="mt-3 text-sm font-bold text-[#0F4F47]">{companyName}</p>}
              <p className="mt-0.5 text-xs text-slate-500">
                {includeDate && selectedDate ? `Date: ${selectedDate}` : "Uses today's date on scan"} · {qrStatus}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label}>Company slug</label>
                <input value={companySlug} onChange={(e) => setCompanySlug(e.target.value)} placeholder="your-company" className={field} />
              </div>
              <div>
                <label className={label}>Status</label>
                <select value={qrStatus} onChange={(e) => setQrStatus(e.target.value as "Present" | "Late")} className={field}>
                  <option>Present</option>
                  <option>Late</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={includeDate} onChange={(e) => setIncludeDate(e.target.checked)} className="h-4 w-4 accent-[#1A7A6E]" />
              Lock QR code to selected date ({selectedDate || "today"})
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={handleDownloadQr} className={secondary}><Download size={16} /> Download PNG</button>
              <button type="button" onClick={() => window.print()} className={primary}><Printer size={16} /> Print</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}