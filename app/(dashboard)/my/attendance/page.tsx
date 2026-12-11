"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { ClipboardCheck, Loader2, RefreshCw } from "lucide-react";

import api from "@/lib/axios";
import {
  getEmployeeSession,
  formatDate,
  type EmployeeSession,
} from "@/lib/employeeSession";

type AttendanceStatus = "Present" | "Absent" | "Late" | "Leave";

type AttendanceRow = {
  _id: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: AttendanceStatus;
  remarks: string;
};

type Summary = {
  total: number;
  present: number;
  absent: number;
  late: number;
  leave: number;
};

const statusStyle: Record<AttendanceStatus, string> = {
  Present: "bg-emerald-50 text-emerald-700",
  Absent: "bg-red-50 text-red-700",
  Late: "bg-amber-50 text-amber-700",
  Leave: "bg-blue-50 text-blue-700",
};

const currentMonth = () => {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const monthRange = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();

  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
};

export default function MyAttendancePage() {
  const router = useRouter();

  const [employee, setEmployee] = useState<EmployeeSession | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
  });
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const loadAttendance = useCallback(
    async (employeeId: string, monthValue: string) => {
      setLoading(true);
      setPageError("");

      try {
        const { from, to } = monthRange(monthValue);

        const reply = await api.get(`/employees/${employeeId}/attendance`, {
          params: { from, to, _t: Date.now() },
        });

        setRows(reply.data?.attendance || []);
        setSummary(
          reply.data?.summary || {
            total: 0,
            present: 0,
            absent: 0,
            late: 0,
            leave: 0,
          }
        );
      } catch (error: any) {
        setPageError(
          error?.response?.data?.message ||
            "Unable to load your attendance."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const session = getEmployeeSession();

    if (!session) {
      router.replace("/login");
      return;
    }

    setEmployee(session);
    loadAttendance(session._id, month);
  }, [loadAttendance, month, router]);

  const stats = [
    { label: "Present", value: summary.present },
    { label: "Absent", value: summary.absent },
    { label: "Late", value: summary.late },
    { label: "Leave", value: summary.leave },
  ];

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Attendance</h1>

          <p className="mt-1 text-sm text-gray-500">
            {employee
              ? `${employee.name} · ${employee.employeeCode}`
              : "Loading..."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value || currentMonth())}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700"
          />

          <button
            onClick={() => employee && loadAttendance(employee._id, month)}
            className="rounded-lg border border-gray-200 bg-white p-2.5 text-gray-600 hover:bg-gray-50"
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>
        </div>
      </div>

      {pageError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {pageError}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-gray-100 bg-white p-4"
          >
            <p className="text-[11px] font-medium text-gray-500">
              {stat.label}
            </p>

            <p className="mt-1 text-2xl font-bold text-gray-900">
              {loading ? "—" : stat.value}
            </p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white">
        <div className="border-b border-gray-100 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <ClipboardCheck size={15} className="text-gray-400" />
            Attendance records
          </h2>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 p-4 text-xs text-teal-700">
            <Loader2 size={13} className="animate-spin" />
            Loading attendance...
          </p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-gray-500">
            No attendance records in this month.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Check In</th>
                  <th className="px-4 py-2.5 font-semibold">Check Out</th>
                  <th className="px-4 py-2.5 font-semibold">Remarks</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {rows.map((row) => (
                  <tr key={row._id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {formatDate(row.date)}
                    </td>

                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          statusStyle[row.status]
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>

                    <td className="px-4 py-2.5 text-gray-600">
                      {row.checkIn || "—"}
                    </td>

                    <td className="px-4 py-2.5 text-gray-600">
                      {row.checkOut || "—"}
                    </td>

                    <td className="px-4 py-2.5 text-gray-500">
                      {row.remarks || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
