"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Clock,
  IndianRupee,
  MapPin,
  Repeat,
  UserCheck,
  Users,
} from "lucide-react";

import api from "@/lib/axios";

import { errorMessage, formatCurrency, formatDate, formatNumber } from "@/lib/inventory";

type EventCategory = "Meeting" | "Workshop" | "Holiday" | "Exam" | "Other";

type EventItem = {
  id: number;
  title: string;
  date: string;
  time: string;
  category: EventCategory;
  description: string;
  location: string;
};

type WorkshopItem = {
  _id: string;
  title: string;
  date: string;
  location?: string;
  totalStudents: number;
  attendedCount: number;
  repeatCount: number;
  totalFees: number;
};

type WorkshopSummary = {
  cards: {
    workshops: number;
    students: number;
    attended: number;
    repeat: number;
    totalFees: number;
    thisMonthFees: number;
  };
  monthly: { month: string; fees: number; workshops: number }[];
  recent: WorkshopItem[];
};

const emptySummary: WorkshopSummary = {
  cards: {
    workshops: 0,
    students: 0,
    attended: 0,
    repeat: 0,
    totalFees: 0,
    thisMonthFees: 0,
  },
  monthly: [],
  recent: [],
};

const monthLabel = (month: string) => {
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthNumber = Number(month.split("-")[1]);

  return monthNames[monthNumber - 1] || month;
};

const STORAGE_KEY = "courseflow-events";

const initialEvents: EventItem[] = [
  {
    id: 1,
    title: "Staff Meeting",
    date: "2026-11-17",
    time: "10:00",
    category: "Meeting",
    description: "Monthly staff meeting to discuss course progress.",
    location: "Main Office",
  },
  {
    id: 2,
    title: "Web Development Workshop",
    date: "2026-11-19",
    time: "09:30",
    category: "Workshop",
    description: "Practical workshop covering modern web development.",
    location: "Computer Lab",
  },
  {
    id: 3,
    title: "Student Assessment",
    date: "2026-11-21",
    time: "11:00",
    category: "Exam",
    description: "Monthly student assessment.",
    location: "Examination Hall",
  },
  {
    id: 4,
    title: "Provider Discussion",
    date: "2026-11-24",
    time: "14:00",
    category: "Meeting",
    description: "Discussion with course providers.",
    location: "Conference Room",
  },
];

const categoryColors: Record<EventCategory, string> = {
  Meeting: "bg-blue-100 text-blue-700",
  Workshop: "bg-purple-100 text-purple-700",
  Holiday: "bg-orange-100 text-orange-700",
  Exam: "bg-red-100 text-red-700",
  Other: "bg-gray-100 text-gray-700",
};

const formatTime = (time: string) => {
  if (!time) return "";

  const [rawHours, rawMinutes] = time.split(":");
  const hours = Number(rawHours);
  const minutes = Number(rawMinutes);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return time;
  }

  const displayHours = hours % 12 || 12;
  const period = hours >= 12 ? "PM" : "AM";

  return `${displayHours}:${String(minutes).padStart(2, "0")} ${period}`;
};

export default function DashboardPage() {
  const [events, setEvents] = useState<EventItem[]>(initialEvents);

  const [summary, setSummary] = useState<WorkshopSummary>(emptySummary);
  const [workshopLoading, setWorkshopLoading] = useState(true);
  const [workshopError, setWorkshopError] = useState("");
  const [todayString, setTodayString] = useState("");

  useEffect(() => {
    const now = new Date();

    const formattedToday = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

    setTodayString(formattedToday);
  }, []);

  useEffect(() => {
    try {
      const savedEvents = localStorage.getItem(STORAGE_KEY);

      if (savedEvents) {
        setEvents(JSON.parse(savedEvents));
      }
    } catch (error) {
      console.error("Unable to load dashboard events:", error);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadSummary = async () => {
      setWorkshopLoading(true);
      setWorkshopError("");

      try {
        const reply = await api.get("/workshops/summary");

        if (active) setSummary(reply.data?.summary || emptySummary);
      } catch (requestError) {
        if (active) {
          setWorkshopError(
            errorMessage(requestError, "Unable to load workshop summary.")
          );
        }
      } finally {
        if (active) setWorkshopLoading(false);
      }
    };

    loadSummary();

    return () => {
      active = false;
    };
  }, []);

  const upcomingEvents = todayString
    ? events
    .filter((event) => event.date >= todayString)
    .sort((a, b) => {
      const dateComparison = a.date.localeCompare(b.date);

      if (dateComparison !== 0) return dateComparison;

      return a.time.localeCompare(b.time);
    })
    .slice(0, 5)
    : [];

  const maxMonthFees = useMemo(
    () => Math.max(...summary.monthly.map((month) => month.fees), 1),
    [summary.monthly]
  );

  const cards = [
    {
      label: "Workshops",
      value: formatNumber(summary.cards.workshops),
      icon: CalendarDays,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: "Students",
      value: formatNumber(summary.cards.students),
      icon: Users,
      tone: "bg-violet-50 text-violet-600",
    },
    {
      label: "Attended",
      value: formatNumber(summary.cards.attended),
      icon: UserCheck,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Repeat customers",
      value: formatNumber(summary.cards.repeat),
      icon: Repeat,
      tone: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      {/* Welcome */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome back, Admin! 👋
          </h1>

          {/* <p className="mt-1 text-sm text-gray-500">
            Your CourseERP dashboard is ready.
          </p> */}
        </div>

        <Link
          href="/workshops"
          className="inline-flex items-center gap-2 self-start rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 sm:self-auto"
        >
          <CalendarDays size={15} />
          Manage workshops
        </Link>
      </div>

      {workshopError && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {workshopError}
        </p>
      )}

      {/* Workshop cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.label}
              className="rounded-xl border border-gray-100 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  {card.label}
                </p>

                <span className={`rounded-lg p-2 ${card.tone}`}>
                  <Icon size={16} />
                </span>
              </div>

              <p className="mt-2 text-2xl font-bold text-gray-900">
                {workshopLoading ? "—" : card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Fees + recent workshops */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-gray-100 bg-white p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Fees collected
              </h2>

              <p className="mt-1 text-xs text-gray-500">Last 6 months</p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
              <IndianRupee size={13} />
              {formatCurrency(summary.cards.thisMonthFees)} this month
            </span>
          </div>

          <div className="mt-6 flex h-40 items-end gap-2 sm:gap-3">
            {summary.monthly.length === 0 || workshopLoading ? (
              <p className="w-full text-center text-xs text-gray-400">
                No data yet.
              </p>
            ) : (
              summary.monthly.map((month) => (
                <div
                  key={month.month}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <span className="text-[10px] font-semibold text-gray-500">
                    {month.fees > 0 ? formatCurrency(month.fees) : ""}
                  </span>

                  <div
                    className="w-full rounded-t-md bg-teal-500/80"
                    style={{
                      height: `${Math.max(
                        (month.fees / maxMonthFees) * 100,
                        month.fees > 0 ? 6 : 2
                      )}%`,
                    }}
                    title={`${month.month}: ${formatCurrency(month.fees)}`}
                  />

                  <span className="text-[10px] text-gray-400">
                    {monthLabel(month.month)}
                  </span>
                </div>
              ))
            )}
          </div>

          <p className="mt-4 border-t border-gray-50 pt-3 text-xs text-gray-500">
            Total fees collected:{" "}
            <span className="font-semibold text-gray-800">
              {formatCurrency(summary.cards.totalFees)}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">
              Recent workshops
            </h2>

            <Link
              href="/workshops"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
            >
              View all
              <ArrowRight size={13} />
            </Link>
          </div>

          {workshopLoading ? (
            <p className="py-10 text-center text-xs text-gray-400">Loading…</p>
          ) : summary.recent.length === 0 ? (
            <div className="py-10 text-center">
              <CalendarCheck size={30} className="mx-auto text-gray-300" />

              <p className="mt-2 text-sm font-semibold text-gray-700">
                No workshops yet
              </p>

              <p className="mt-1 text-xs text-gray-500">
                Add a workshop to see its fees here.
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-gray-50">
              {summary.recent.map((workshop) => (
                <li
                  key={workshop._id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-800">
                      {workshop.title}
                    </p>

                    <p className="text-[11px] text-gray-400">
                      {formatDate(workshop.date)} ·{" "}
                      {formatNumber(workshop.totalStudents)} students ·{" "}
                      {formatNumber(workshop.attendedCount)} attended
                    </p>
                  </div>

                  <p className="shrink-0 text-sm font-bold text-gray-900">
                    {formatCurrency(workshop.totalFees)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Upcoming Events */}
      <div className="rounded-xl border border-gray-100 bg-white p-5 sm:p-6">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-teal-50 p-2 text-teal-600">
                <CalendarDays size={20} />
              </div>

              <h2 className="text-lg font-bold text-gray-900">
                Upcoming Events
              </h2>
            </div>

            <p className="mt-2 text-sm text-gray-500">
              Keep track of your upcoming meetings, workshops and activities.
            </p>
          </div>

          <Link
            href="/events"
            className="inline-flex items-center gap-2 self-start rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-700 sm:self-auto"
          >
            View Calendar
            <ArrowRight size={16} />
          </Link>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 py-12 text-center">
            <CalendarCheck size={38} className="mx-auto text-gray-300" />

            <h3 className="mt-3 text-sm font-semibold text-gray-700">
              No upcoming events
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Create an event in your calendar to see it here.
            </p>

            <Link
              href="/events"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700"
            >
              <CalendarDays size={16} />
              Open Events Calendar
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {upcomingEvents.map((event) => (
              <Link
                href="/events"
                key={event.id}
                className="rounded-xl border border-gray-100 p-4 transition hover:border-teal-300 hover:bg-teal-50/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-gray-900">
                      {event.title}
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      {formatDate(event.date)}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${categoryColors[event.category]}`}
                  >
                    {event.category}
                  </span>
                </div>

                {event.description && (
                  <p className="mt-3 line-clamp-2 text-sm text-gray-600">
                    {event.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-100 pt-3">
                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <Clock size={14} />
                    {formatTime(event.time)}
                  </div>

                  {event.location && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                      <MapPin size={14} />
                      {event.location}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
