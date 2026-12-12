"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  CalendarOff,
  CalendarDays,
  ClipboardCheck,
  UserRound,
  Loader2,
  MapPin,
  Plus,
  ArrowRight,
} from "lucide-react";

import api from "@/lib/axios";
import {
  getEmployeeSession,
  formatDate,
  todayString,
  type EmployeeSession,
} from "@/lib/employeeSession";

type AttendanceRow = {
  _id: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: "Present" | "Absent" | "Late" | "Leave";
};

type BalanceRow = {
  leaveType: string;
  name: string;
  entitled: number;
  used: number;
  pending: number;
  remaining: number;
};

type EventRow = {
  _id?: string;
  id?: string;
  title?: string;
  date?: string;
  time?: string;
  category?: string;
  location?: string;
};

type MonthRange = {
  from: string;
  to: string;
  label: string;
};

const monthRange = (date: Date): MonthRange => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const lastDay = new Date(year, date.getMonth() + 1, 0).getDate();

  return {
    from: `${year}-${month}-01`,
    to: `${year}-${month}-${String(lastDay).padStart(2, "0")}`,
    label: date.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    }),
  };
};

export default function EmployeeDashboardPage() {
  const router = useRouter();

  const [employee, setEmployee] = useState<EmployeeSession | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [balance, setBalance] = useState<BalanceRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [range, setRange] = useState<MonthRange | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const loadData = useCallback(async () => {
    const session = getEmployeeSession();

    if (!session) {
      router.replace("/login");
      setLoading(false);
      return;
    }

    setEmployee(session);
    setLoading(true);
    setPageError("");

    // Read the current date only when the effect invokes this function,
    // never during the component's prerender.
    const now = new Date();
    const currentRange = monthRange(now);
    const currentYear = now.getFullYear();
    const currentDay = todayString();

    setRange(currentRange);

    try {
      const [attendanceReply, balanceReply, eventsReply] =
        await Promise.all([
          api.get(`/employees/${session._id}/attendance`, {
            params: {
              from: currentRange.from,
              to: currentRange.to,
              _t: Date.now(),
            },
          }),
          api.get(`/leaves/balance/${session._id}`, {
            params: { year: currentYear, _t: Date.now() },
          }),
          api.get("/events", { params: { _t: Date.now() } }),
        ]);

      setAttendance(attendanceReply.data?.attendance || []);
      setBalance(balanceReply.data?.balances || []);

      const list: EventRow[] = eventsReply.data?.events || [];

      setEvents(
        list
          .filter((item) => (item.date || "").slice(0, 10) >= currentDay)
          .sort((a, b) => String(a.date).localeCompare(String(b.date)))
          .slice(0, 4)
      );
    } catch (error: any) {
      setPageError(
        error?.response?.data?.message || "Unable to load your dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const count = (status: AttendanceRow["status"]) =>
    attendance.filter((item) => item.status === status).length;

  const totalRemaining = balance.reduce(
    (sum, item) => sum + Number(item.remaining || 0),
    0
  );

  const stats = [
    {
      label: "Present this month",
      value: count("Present"),
      icon: ClipboardCheck,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Absent this month",
      value: count("Absent"),
      icon: CalendarOff,
      color: "bg-red-50 text-red-600",
    },
    {
      label: "Late this month",
      value: count("Late"),
      icon: CalendarDays,
      color: "bg-amber-50 text-amber-600",
    },
    {
      label: "Leave days left",
      value: totalRemaining,
      icon: CalendarDays,
      color: "bg-blue-50 text-blue-600",
    },
  ];

  const quickLinks = [
    {
      label: "Apply for leave",
      description: "Send a new leave request",
      href: "/my/leaves",
      icon: Plus,
    },
    {
      label: "My attendance",
      description: "See your check-in and check-out",
      href: "/my/attendance",
      icon: ClipboardCheck,
    },
    {
      label: "My profile",
      description: "View your employee details",
      href: "/my/profile",
      icon: UserRound,
    },
    {
      label: "Events",
      description: "See the company events",
      href: "/my/events",
      icon: CalendarDays,
    },
  ];

  if (!employee) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-gray-500">
        <Loader2 size={15} className="animate-spin" />
        Loading...
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      {/* Header */}
      <div className="rounded-xl border border-gray-100 bg-gradient-to-r from-teal-600 to-teal-500 p-5 text-white shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
          Employee workspace
        </p>

        <h1 className="mt-1 text-2xl font-bold">
          Hello, {employee.name}
        </h1>

        <p className="mt-1 text-sm text-teal-50">
          {[employee.designation || employee.role, employee.department]
            .filter(Boolean)
            .join(" · ") || "Employee"}
        </p>

        <p className="mt-3 text-xs text-teal-100">
          Code: {employee.employeeCode}
          {employee.phone ? ` · Phone: ${employee.phone}` : ""}
        </p>
      </div>

      {pageError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {pageError}
        </p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-gray-100 bg-white p-4"
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.color}`}
              >
                <Icon size={18} />
              </div>

              <p className="mt-3 text-2xl font-bold text-gray-900">
                {loading ? "—" : stat.value}
              </p>

              <p className="mt-0.5 text-[11px] text-gray-500">
                {stat.label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Leave balance */}
        <section className="rounded-xl border border-gray-100 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">
              Leave balance
            </h2>

            <Link
              href="/my/leaves"
              className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Apply
              <ArrowRight size={13} />
            </Link>
          </div>

          <p className="mt-1 text-xs text-gray-500">
            {range?.label || "Current month"} · This year
          </p>

          {loading ? (
            <p className="mt-4 flex items-center gap-2 text-xs text-teal-700">
              <Loader2 size={13} className="animate-spin" />
              Loading balance...
            </p>
          ) : balance.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">
              No leave policy is set for you yet.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2">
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

                  {item.pending > 0 && (
                    <p className="mt-0.5 text-[10px] text-amber-600">
                      {item.pending} pending
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming events */}
        <section className="rounded-xl border border-gray-100 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">
              Upcoming events
            </h2>

            <Link
              href="/my/events"
              className="flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              All events
              <ArrowRight size={13} />
            </Link>
          </div>

          {loading ? (
            <p className="mt-4 flex items-center gap-2 text-xs text-teal-700">
              <Loader2 size={13} className="animate-spin" />
              Loading events...
            </p>
          ) : events.length === 0 ? (
            <p className="mt-4 text-sm text-gray-500">
              No upcoming events.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-gray-100">
              {events.map((event, index) => (
                <li
                  key={event._id || event.id || index}
                  className="py-2.5"
                >
                  <p className="text-sm font-semibold text-gray-900">
                    {event.title || "Event"}
                  </p>

                  <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                    <CalendarDays size={13} className="text-gray-400" />
                    {formatDate(String(event.date || "").slice(0, 10))}

                    {event.location && (
                      <>
                        <MapPin size={13} className="text-gray-400" />
                        {event.location}
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quick links */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickLinks.map((link) => {
          const Icon = link.icon;

          return (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-4 transition hover:border-teal-200 hover:bg-teal-50/40"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <Icon size={18} />
              </div>

              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {link.label}
                </p>

                <p className="mt-0.5 text-[11px] text-gray-500">
                  {link.description}
                </p>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
