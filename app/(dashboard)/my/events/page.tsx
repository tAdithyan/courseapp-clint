"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

import {
  CalendarDays,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";

import api from "@/lib/axios";
import {
  getEmployeeSession,
  getCompanyName,
  formatDate,
  todayString,
} from "@/lib/employeeSession";

const categories = [
  "Meeting",
  "Workshop",
  "Holiday",
  "Exam",
  "Other",
] as const;

type EventCategory = (typeof categories)[number];

type EventRow = {
  _id?: string;
  id?: string;
  title?: string;
  date?: string;
  time?: string;
  category?: string;
  location?: string;
  description?: string;
};

type CategoryStyles = Record<EventCategory, string>;

const categoryCellStyles: CategoryStyles = {
  Meeting: "bg-[#EFF6FF]",
  Workshop: "bg-[#F5F3FF]",
  Holiday: "bg-[#FFF7ED]",
  Exam: "bg-[#FFF1F2]",
  Other: "bg-[#F8FAFC]",
};

const categoryDotStyles: CategoryStyles = {
  Meeting: "bg-[#60A5FA]",
  Workshop: "bg-[#A78BFA]",
  Holiday: "bg-[#FB923C]",
  Exam: "bg-[#FB7185]",
  Other: "bg-[#94A3B8]",
};

const categoryBadgeStyles: CategoryStyles = {
  Meeting: "bg-blue-50 text-blue-700 border-blue-100",
  Workshop: "bg-violet-50 text-violet-700 border-violet-100",
  Holiday: "bg-orange-50 text-orange-700 border-orange-100",
  Exam: "bg-rose-50 text-rose-700 border-rose-100",
  Other: "bg-slate-100 text-slate-600 border-slate-200",
};

const getCategory = (value?: string): EventCategory =>
  categories.includes((value || "") as EventCategory)
    ? ((value || "Other") as EventCategory)
    : "Other";

const getLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const normalizeDate = (date?: string): string =>
  date ? String(date).slice(0, 10) : "";

const formatMonth = (date: Date): string =>
  date.toLocaleDateString("en-US", { month: "long", year: "numeric" });

const formatTime = (time: string): string => {
  if (!time) return "Time not set";

  const [hours, minutes] = time.split(":");

  const date = new Date();

  date.setHours(Number(hours), Number(minutes));

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const createCalendarDays = (date: Date): (Date | null)[] => {
  const year = date.getFullYear();
  const month = date.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startingDay = (firstDay.getDay() + 6) % 7;

  const days: (Date | null)[] = [];

  for (let i = 0; i < startingDay; i++) days.push(null);

  for (let day = 1; day <= lastDay.getDate(); day++) {
    days.push(new Date(year, month, day));
  }

  while (days.length % 7 !== 0) days.push(null);

  return days;
};

export default function MyEventsPage() {
  const router = useRouter();

  const [events, setEvents] = useState<EventRow[]>([]);
  const [companyName, setCompanyName] = useState("");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const today = todayString();

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const reply = await api.get("/events", {
        params: { _t: Date.now() },
      });

      setEvents(reply.data?.events || []);
    } catch (error: any) {
      setPageError(
        error?.response?.data?.message || "Unable to load events."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getEmployeeSession()) {
      router.replace("/login");
      return;
    }

    setCompanyName(getCompanyName());

    loadEvents();
  }, [loadEvents, router]);

  const calendarDays = useMemo(
    () => createCalendarDays(currentDate),
    [currentDate]
  );

  const normalized = useMemo(
    () =>
      events.map((event) => ({
        ...event,
        date: normalizeDate(event.date),
      })),
    [events]
  );

  const eventsForDate = (dateString: string) =>
    normalized.filter((event) => event.date === dateString);

  const monthEvents = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    return normalized.filter((event) => {
      if (!event.date) return false;

      const [eventYear, eventMonth] = event.date.split("-").map(Number);

      return eventYear === year && eventMonth - 1 === month;
    });
  }, [normalized, currentDate]);

  const upcomingCount = normalized.filter(
    (event) => event.date >= today
  ).length;

  const openDayEvents = openDate ? eventsForDate(openDate) : [];

  const changeMonth = (direction: number) => {
    setCurrentDate(
      new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() + direction,
        1
      )
    );
  };

  const summary = [
    {
      label: "Total events",
      value: normalized.length,
      icon: CalendarDays,
      style: "bg-blue-50 text-blue-600",
    },
    {
      label: "Upcoming events",
      value: upcomingCount,
      icon: CalendarCheck,
      style: "bg-violet-50 text-violet-600",
    },
    {
      label: "This month",
      value: monthEvents.length,
      icon: CalendarDays,
      style: "bg-orange-50 text-orange-600",
    },
  ];

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Company events
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Events from {companyName || "your company"} on the calendar.
            They are added by your company admin.
          </p>
        </div>

        <button
          onClick={loadEvents}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          title="Refresh"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {pageError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {pageError}
        </p>
      )}

      {/* SUMMARY */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-gray-100 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-500">
                    {item.label}
                  </p>

                  <p className="mt-1 text-2xl font-bold text-gray-900">
                    {loading ? "—" : item.value}
                  </p>
                </div>

                <div className={`rounded-lg p-2.5 ${item.style}`}>
                  <Icon size={19} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* CALENDAR */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white">
        {/* CALENDAR HEADER */}
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {formatMonth(currentDate)}
            </h2>

            <p className="mt-1 text-xs text-gray-400">
              Select a day with events to view the details.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentDate(new Date())}
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:border-teal-500 hover:bg-teal-50 hover:text-teal-700"
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Next month"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* LEGEND */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-gray-100 px-4 py-3 sm:px-5">
          {categories.map((category) => (
            <div key={category} className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${categoryDotStyles[category]}`}
              />

              <span className="text-xs font-medium text-gray-500">
                {category}
              </span>
            </div>
          ))}
        </div>

        {/* GRID */}
        <div className="overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-7 gap-1.5 border-b border-gray-100 px-2 pt-3 sm:gap-2 sm:px-3">
              {[
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
              ].map((day) => (
                <div
                  key={day}
                  className="py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-gray-400"
                >
                  <span className="hidden sm:inline">{day}</span>
                  <span className="sm:hidden">{day.slice(0, 3)}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 content-start items-start gap-1.5 bg-[#F8FAFC] p-2 sm:gap-2 sm:p-3">
              {loading
                ? Array.from({ length: 35 }).map((_, index) => (
                    <div
                      key={index}
                      className="aspect-square w-full animate-pulse rounded-xl border border-gray-100 bg-white"
                    />
                  ))
                : calendarDays.map((date, index) => {
                    if (!date) {
                      return (
                        <div
                          key={`empty-${index}`}
                          className="aspect-square min-h-0 w-full rounded-xl border border-transparent bg-[#F8FAFC]"
                        />
                      );
                    }

                    const dateString = getLocalDateString(date);
                    const dayEvents = eventsForDate(dateString);

                    const isToday = dateString === today;
                    const isPast = dateString < today;

                    const firstCategory = getCategory(dayEvents[0]?.category);

                    const cellBackground =
                      dayEvents.length > 0
                        ? categoryCellStyles[firstCategory]
                        : "bg-white";

                    return (
                      <button
                        type="button"
                        key={dateString}
                        onClick={() =>
                          dayEvents.length > 0 && setOpenDate(dateString)
                        }
                        className={`group relative aspect-square min-h-0 w-full overflow-hidden rounded-xl border border-gray-100 p-1.5 text-left transition sm:p-2.5 ${cellBackground} ${
                          isPast ? "opacity-75" : ""
                        } ${
                          dayEvents.length > 0
                            ? "cursor-pointer hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-sm"
                            : "cursor-default"
                        } ${isToday ? "ring-2 ring-inset ring-teal-600" : ""}`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-1 pr-6 sm:mb-2 sm:pr-7">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold sm:h-7 sm:w-7 sm:text-xs ${
                              isToday
                                ? "bg-teal-600 text-white"
                                : "text-gray-600"
                            }`}
                          >
                            {date.getDate()}
                          </span>

                          {isToday && (
                            <span className="truncate text-[8px] font-bold uppercase tracking-wide text-teal-700 sm:text-[9px]">
                              Today
                            </span>
                          )}
                        </div>

                        {dayEvents.length > 0 && (
                          <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 shadow-sm transition group-hover:border-teal-600 group-hover:text-teal-700 sm:right-2 sm:top-2">
                            <Eye size={13} />
                          </span>
                        )}

                        <div className="space-y-1 overflow-hidden">
                          {dayEvents.slice(0, 1).map((event, eventIndex) => (
                            <p
                              key={event._id || event.id || eventIndex}
                              title={event.title}
                              className="truncate px-0.5 text-[10px] font-bold leading-tight text-gray-800 sm:text-xs"
                            >
                              {event.title || "Event"}
                            </p>
                          ))}

                          {dayEvents.length > 1 && (
                            <p className="truncate px-0.5 text-[8px] font-semibold text-gray-500 sm:text-[10px]">
                              +{dayEvents.length - 1} more
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-gray-50/60 px-4 py-3 sm:px-5">
          <p className="text-xs text-gray-400">
            Showing {monthEvents.length} events this month
          </p>

          <p className="text-xs font-medium text-gray-500">
            {formatMonth(currentDate)}
          </p>
        </div>
      </div>

      {/* DAY DETAILS MODAL */}
      {openDate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[3px]"
          onMouseDown={(e: MouseEvent<HTMLDivElement>) => {
            if (e.target === e.currentTarget) setOpenDate(null);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-md overflow-hidden rounded-2xl border border-white/60 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {formatDate(openDate)}
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  {openDayEvents.length} company event
                  {openDayEvents.length === 1 ? "" : "s"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpenDate(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[60vh] space-y-2 overflow-y-auto p-4">
              {openDayEvents.map((event, index) => {
                const category = getCategory(event.category);

                return (
                  <div
                    key={event._id || event.id || index}
                    className="rounded-xl border border-gray-100 p-3"
                  >
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${categoryBadgeStyles[category]}`}
                    >
                      {category}
                    </span>

                    <h3 className="mt-1.5 text-sm font-semibold text-gray-900">
                      {event.title || "Event"}
                    </h3>

                    <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                      <Clock size={13} className="text-gray-400" />
                      {formatTime(event.time || "")}
                    </p>

                    {event.location && (
                      <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                        <MapPin size={13} className="text-gray-400" />
                        {event.location}
                      </p>
                    )}

                    {event.description && (
                      <p className="mt-2 text-xs text-gray-500">
                        {event.description}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end border-t border-gray-100 bg-gray-50/60 px-5 py-3">
              <button
                type="button"
                onClick={() => setOpenDate(null)}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOADING NOTE */}
      {loading && (
        <p className="flex items-center gap-2 text-xs text-teal-700">
          <Loader2 size={13} className="animate-spin" />
          Loading company events...
        </p>
      )}
    </div>
  );
}
