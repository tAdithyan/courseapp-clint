"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  Users,
  CheckCircle,
  XCircle,
  Search,
  MoreHorizontal,
} from "lucide-react";

const attendanceRecords = [
  {
    id: "EMP001",
    name: "Employee One",
    role: "Course Coordinator",
    checkIn: "09:00 AM",
    checkOut: "05:30 PM",
    status: "Present",
  },
  {
    id: "EMP002",
    name: "Employee Two",
    role: "Administrator",
    checkIn: "09:15 AM",
    checkOut: "05:30 PM",
    status: "Present",
  },
  {
    id: "EMP003",
    name: "Employee Three",
    role: "Accountant",
    checkIn: "--",
    checkOut: "--",
    status: "Absent",
  },
];

// Use the browser's local calendar date. This function is called only
// inside useEffect, so the current time is never read during prerendering.
function getLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function AttendancePage() {
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => {
    setSelectedDate(getLocalDateString(new Date()));
  }, []);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return attendanceRecords;

    return attendanceRecords.filter((record) =>
      `${record.name} ${record.id}`.toLowerCase().includes(query)
    );
  }, [search]);

  const presentCount = attendanceRecords.filter(
    (record) => record.status === "Present"
  ).length;

  const absentCount = attendanceRecords.filter(
    (record) => record.status === "Absent"
  ).length;

  const attendanceRate =
    attendanceRecords.length > 0
      ? ((presentCount / attendanceRecords.length) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Attendance Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Track employee attendance and working hours.
          </p>
        </div>

        <button
          type="button"
          disabled={!selectedDate}
          className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Mark Attendance
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-white p-5">
          <Users className="mb-3 text-blue-600" size={22} />
          <p className="text-sm text-gray-500">Total Employees</p>
          <h2 className="mt-1 text-2xl font-bold">
            {attendanceRecords.length}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <CheckCircle className="mb-3 text-green-600" size={22} />
          <p className="text-sm text-gray-500">Present Today</p>
          <h2 className="mt-1 text-2xl font-bold">{presentCount}</h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <XCircle className="mb-3 text-red-500" size={22} />
          <p className="text-sm text-gray-500">Absent Today</p>
          <h2 className="mt-1 text-2xl font-bold">{absentCount}</h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <Clock className="mb-3 text-purple-600" size={22} />
          <p className="text-sm text-gray-500">Attendance Rate</p>
          <h2 className="mt-1 text-2xl font-bold">{attendanceRate}%</h2>
        </div>
      </div>

      <div className="rounded-xl border bg-white">
        <div className="flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-gray-900">
              Daily Attendance
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Employee attendance records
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
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {filteredRecords.map((record) => (
                <tr key={record.id} className="hover:bg-gray-50">
                  <td className="px-5 py-4 font-medium text-gray-900">
                    {record.name}
                    <p className="mt-1 text-xs text-gray-400">
                      {record.id}
                    </p>
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {record.role}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {record.checkIn}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {record.checkOut}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        record.status === "Present"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {record.status}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      aria-label={`Actions for ${record.name}`}
                      className="rounded-lg p-2 hover:bg-gray-100"
                    >
                      <MoreHorizontal size={18} />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredRecords.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-gray-500"
                  >
                    No attendance records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t px-5 py-3 text-xs text-gray-500">
          Selected date: {selectedDate || "Loading date..."}
        </div>
      </div>
    </div>
  );
}
