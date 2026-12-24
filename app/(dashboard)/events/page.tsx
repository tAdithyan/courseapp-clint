"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, MouseEvent } from "react";
import api from "@/lib/axios";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Clock,
  MapPin,
  Pencil,
  Eye,
  Trash2,
  CalendarCheck,
  Loader2,
  RefreshCw,
  UserRound,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

const categories = [
  "Meeting",
  "Workshop",
  "Holiday",
  "Exam",
  "Other",
] as const;

type EventCategory = (typeof categories)[number];

interface EventAgent {
  _id: string;
  name: string;
  employeeCode?: string;
  role?: string;
  designation?: string;
}

interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  category: EventCategory;
  location: string;
  description: string;
  assignedTo: string;
  assignedAgentName: string;
}

interface EventFormData {
  id: string;
  title: string;
  date: string;
  time: string;
  category: EventCategory;
  location: string;
  description: string;
  assignedTo: string;
}

interface ApiEvent {
  _id?: string;
  id?: string;
  title?: string;
  date?: string;
  time?: string;
  category?: EventCategory;
  location?: string;
  description?: string;
  assignedTo?: string | EventAgent | null;
}

interface EventsResponse {
  success?: boolean;
  events?: ApiEvent[];
  event?: ApiEvent;
  message?: string;
}

interface ApiError {
  response?: {
    data?: {
      message?: string;
      error?: string;
    };
  };
  message?: string;
}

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

const emptyEvent: EventFormData = {
  id: "",
  title: "",
  date: "",
  time: "",
  category: "Meeting",
  location: "",
  description: "",
  assignedTo: "",
};

// ==========================================
// DATE HELPERS
// ==========================================

function getLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeDate(date?: string): string {
  if (!date) return "";
  return String(date).slice(0, 10);
}

function formatDate(dateString: string): string {
  if (!dateString) return "";

  const [year, month, day] = normalizeDate(dateString)
    .split("-")
    .map(Number);

  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMonth(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

// Format an HH:mm value without reading the current date/time.
function formatTime(time: string): string {
  if (!time) return "Time not set";

  const [hoursString, minutesString] = time.split(":");
  const hours = Number(hoursString);
  const minutes = Number(minutesString);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return "Time not set";
  }

  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;

  return `${displayHours}:${String(minutes).padStart(2, "0")} ${period}`;
}

function createCalendarDays(date: Date): (Date | null)[] {
  const year = date.getFullYear();
  const month = date.getMonth();

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startingDay = (firstDay.getDay() + 6) % 7;

  const days: (Date | null)[] = [];

  for (let i = 0; i < startingDay; i++) {
    days.push(null);
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    days.push(new Date(year, month, day));
  }

  while (days.length % 7 !== 0) {
    days.push(null);
  }

  return days;
}

function createEmptyEvent(date: string): EventFormData {
  return {
    ...emptyEvent,
    date,
  };
}

// ==========================================
// API HELPERS
// ==========================================

function normalizeEvent(event: ApiEvent): EventItem {
  const assignedObj =
    event.assignedTo && typeof event.assignedTo === "object"
      ? event.assignedTo
      : null;

  return {
    id: event._id || event.id || "",
    title: event.title || "",
    date: normalizeDate(event.date),
    time: event.time || "",
    category: event.category || "Other",
    location: event.location || "",
    description: event.description || "",
    assignedTo: assignedObj?._id || (typeof event.assignedTo === "string" ? event.assignedTo : ""),
    assignedAgentName: assignedObj
      ? `${assignedObj.name}${assignedObj.employeeCode ? ` (${assignedObj.employeeCode})` : ""}`
      : "",
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  const apiError = error as ApiError;

  return (
    apiError?.response?.data?.message ||
    apiError?.response?.data?.error ||
    apiError?.message ||
    fallback
  );
}

// ==========================================
// COMPONENT
// ==========================================

export default function EventsPage() {
  // Current date is initialized after mount to avoid reading the clock
  // during Next.js prerendering.
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  const [today, setToday] = useState("");

  const [events, setEvents] = useState<EventItem[]>([]);
  const [agents, setAgents] = useState<EventAgent[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [pageError, setPageError] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isReadOnly, setIsReadOnly] = useState(false);

  const [formData, setFormData] =
    useState<EventFormData>(emptyEvent);

  const [selectionDate, setSelectionDate] = useState<string | null>(null);

  // Initialize current date only in the browser after the component mounts.
  useEffect(() => {
    const now = new Date();

    setCurrentDate(now);
    setToday(getLocalDateString(now));
  }, []);

  // ==========================================
  // FETCH EVENTS
  // ==========================================

  const fetchEvents = useCallback(async (): Promise<void> => {
    try {
      setPageError("");

      const response = await api.get<EventsResponse>("/events");

      const fetchedEvents = response.data.events || [];

      setEvents(fetchedEvents.map(normalizeEvent));
    } catch (error: unknown) {
      console.error("Unable to fetch events:", error);

      setPageError(
        getErrorMessage(
          error,
          "Unable to load events. Please try again."
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEvents();
    api
      .get<EventAgent[] | { employees?: EventAgent[] }>("/employees")
      .then((res) => {
        const list = Array.isArray(res.data)
          ? res.data
          : res.data?.employees || [];
        setAgents(list);
      })
      .catch(() => {
        setAgents([]);
      });
  }, [fetchEvents]);

  // ==========================================
  // CALENDAR DATA
  // ==========================================

  const calendarDays = useMemo(
    () => (currentDate ? createCalendarDays(currentDate) : []),
    [currentDate]
  );

  const monthEvents = useMemo(() => {
    if (!currentDate) return [];

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    return events.filter((event) => {
      if (!event.date) return false;

      const [eventYear, eventMonth] = event.date
        .split("-")
        .map(Number);

      return eventYear === year && eventMonth - 1 === month;
    });
  }, [events, currentDate]);

  const upcomingEvents = useMemo(() => {
    if (!today) return [];

    return events
      .filter((event) => event.date && event.date >= today)
      .sort((a, b) => {
        const dateComparison = a.date.localeCompare(b.date);

        if (dateComparison !== 0) return dateComparison;

        return a.time.localeCompare(b.time);
      });
  }, [events, today]);

  function getEventsForDate(dateString: string): EventItem[] {
    return events.filter((event) => event.date === dateString);
  }

  // ==========================================
  // OPEN ADD / EDIT / VIEW MODALS
  // ==========================================

  function openAddForm(date: string): void {
    if (!today || date < today) return;

    setSelectionDate(null);
    setEditingId(null);
    setIsReadOnly(false);
    setFormData(createEmptyEvent(date));
    setIsModalOpen(true);
  }

  function openViewForm(event: EventItem): void {
    setSelectionDate(null);
    setEditingId(null);
    setIsReadOnly(true);
    setFormData({ ...event });
    setIsModalOpen(true);
  }

  function openEditForm(event: EventItem): void {
    if (!today || event.date < today) {
      openViewForm(event);
      return;
    }

    setSelectionDate(null);
    setEditingId(event.id);
    setIsReadOnly(false);
    setFormData({ ...event });
    setIsModalOpen(true);
  }

  function handleDateAction(dateString: string): void {
    if (!today) return;

    const existingEvents = getEventsForDate(dateString);

    if (dateString < today) {
      if (existingEvents.length === 1) {
        openViewForm(existingEvents[0]);
      } else if (existingEvents.length > 1) {
        setSelectionDate(dateString);
      }

      return;
    }

    if (existingEvents.length === 0) {
      openAddForm(dateString);
      return;
    }

    if (existingEvents.length === 1) {
      openEditForm(existingEvents[0]);
      return;
    }

    setSelectionDate(dateString);
  }

  function closeModal(): void {
    if (isSaving || isDeleting) return;

    setIsModalOpen(false);
    setEditingId(null);
    setIsReadOnly(false);
    setFormData(emptyEvent);
  }

  function closeSelection(): void {
    setSelectionDate(null);
  }

  // ==========================================
  // CREATE / UPDATE EVENT
  // ==========================================

  async function handleSubmit(
    e: FormEvent<HTMLFormElement>
  ): Promise<void> {
    e.preventDefault();

    if (isReadOnly || isSaving || isDeleting) return;

    const title = formData.title.trim();
    const eventDate = normalizeDate(formData.date);

    if (!title || !eventDate) {
      alert("Please enter an event title and date.");
      return;
    }

    if (!today || eventDate < today) {
      alert("You cannot create or edit events in the past.");
      return;
    }

    const payload = {
      title,
      date: eventDate,
      time: formData.time || "",
      category: formData.category,
      location: formData.location.trim(),
      description: formData.description.trim(),
      assignedTo: formData.assignedTo || null,
    };

    try {
      setIsSaving(true);
      setPageError("");

      if (editingId) {
        const response = await api.put<EventsResponse>(
          `/events/${editingId}`,
          payload
        );

        if (!response.data.event) {
          throw new Error("Updated event was not returned by the server.");
        }

        const updatedEvent = normalizeEvent(response.data.event);

        setEvents((previous) =>
          previous.map((event) =>
            event.id === editingId ? updatedEvent : event
          )
        );
      } else {
        const response = await api.post<EventsResponse>(
          "/events",
          payload
        );

        if (!response.data.event) {
          throw new Error("Created event was not returned by the server.");
        }

        const newEvent = normalizeEvent(response.data.event);

        setEvents((previous) => [...previous, newEvent]);
      }

      setIsModalOpen(false);
      setEditingId(null);
      setIsReadOnly(false);
      setFormData(emptyEvent);
    } catch (error: unknown) {
      console.error("Event save error:", error);

      alert(
        getErrorMessage(
          error,
          editingId
            ? "Unable to update event."
            : "Unable to create event."
        )
      );
    } finally {
      setIsSaving(false);
    }
  }

  // ==========================================
  // DELETE EVENT
  // ==========================================

  async function handleDelete(id: string): Promise<void> {
    const event = events.find((item) => item.id === id);

    if (
      !event ||
      !today ||
      event.date < today ||
      isReadOnly ||
      isDeleting ||
      isSaving
    ) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this event?"
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);

      await api.delete(`/events/${id}`);

      setEvents((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setIsModalOpen(false);
      setEditingId(null);
      setIsReadOnly(false);
      setFormData(emptyEvent);
    } catch (error: unknown) {
      console.error("Delete event error:", error);

      alert(
        getErrorMessage(error, "Unable to delete event.")
      );
    } finally {
      setIsDeleting(false);
    }
  }

  // ==========================================
  // CALENDAR CONTROLS
  // ==========================================

  function changeMonth(direction: number): void {
    if (!currentDate) return;

    setCurrentDate(
      new Date(
        currentDate.getFullYear(),
        currentDate.getMonth() + direction,
        1
      )
    );
  }

  function goToToday(): void {
    const now = new Date();

    setToday(getLocalDateString(now));
    setCurrentDate(now);
  }

  function updateField<K extends keyof EventFormData>(
    field: K,
    value: EventFormData[K]
  ): void {
    if (isReadOnly) return;

    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // ==========================================
  // PAGE UI
  // ==========================================

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-7">

        {/* PAGE HEADER */}
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#0F766E]">
              <CalendarDays size={16} />
              Schedule Management
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
              Events Calendar
            </h1>

            <p className="mt-1.5 text-sm text-slate-500">
              Manage meetings, workshops, exams and important dates.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openAddForm(today)}
            disabled={!today}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#115E59] hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Add Event
          </button>
        </div>

        {/* API ERROR */}
        {pageError && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 sm:flex-row sm:items-center">
            <p className="text-sm text-rose-700">{pageError}</p>

            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                void fetchEvents();
              }}
              className="inline-flex shrink-0 items-center gap-2 text-xs font-semibold text-rose-700 hover:text-rose-900"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              label: "Total Events",
              value: events.length,
              icon: CalendarDays,
              style: "bg-blue-50 text-blue-600",
            },
            {
              label: "Upcoming Events",
              value: upcomingEvents.length,
              icon: CalendarCheck,
              style: "bg-violet-50 text-violet-600",
            },
            {
              label: "This Month",
              value: monthEvents.length,
              icon: CalendarDays,
              style: "bg-orange-50 text-orange-600",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-[#E8EDF2] bg-white p-5 shadow-[0_3px_15px_rgba(15,23,42,0.025)]"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      {item.label}
                    </p>

                    <h3 className="mt-2 text-2xl font-bold text-slate-800">
                      {item.value}
                    </h3>
                  </div>

                  <div className={`rounded-xl p-3 ${item.style}`}>
                    <Icon size={21} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* CALENDAR */}
        <div className="overflow-hidden rounded-2xl border border-[#E8EDF2] bg-white shadow-[0_4px_20px_rgba(15,23,42,0.035)]">

          {/* CALENDAR HEADER */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#EDF0F4] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                {currentDate
                  ? formatMonth(currentDate)
                  : "Loading calendar..."}
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Past events are view-only. Select an event to view its details.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goToToday}
                disabled={!currentDate}
                className="rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-[#0F766E] hover:bg-teal-50 hover:text-[#0F766E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => changeMonth(-1)}
                disabled={!currentDate}
                aria-label="Previous month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                onClick={() => changeMonth(1)}
                disabled={!currentDate}
                aria-label="Next month"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* CATEGORY LEGEND */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-[#EDF0F4] px-5 py-4 sm:px-6">
            {categories.map((category) => (
              <div key={category} className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${categoryDotStyles[category]}`}
                />
                <span className="text-xs font-medium text-slate-500">
                  {category}
                </span>
              </div>
            ))}
          </div>

          {/* CALENDAR GRID */}
          <div className="overflow-x-auto">
            <div className="min-w-[700px]">

              {/* WEEKDAY HEADER */}
              <div className="grid grid-cols-7 gap-1.5 border-b border-[#EDF0F4] bg-white px-2 pt-3 sm:gap-2 sm:px-3">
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
                    className="py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                  >
                    <span className="hidden sm:inline">{day}</span>
                    <span className="sm:hidden">{day.slice(0, 3)}</span>
                  </div>
                ))}
              </div>

              {/* DATE CELLS */}
              <div className="grid grid-cols-7 content-start items-start gap-1.5 bg-[#F8FAFC] p-2 sm:gap-2 sm:p-3">
                {!currentDate
                  ? Array.from({ length: 35 }).map((_, index) => (
                      <div
                        key={index}
                        className="aspect-square w-full animate-pulse rounded-xl border border-[#E8EDF2] bg-white sm:rounded-2xl"
                      />
                    ))
                  : isLoading
                  ? Array.from({ length: 35 }).map((_, index) => (
                      <div
                        key={index}
                        className="aspect-square w-full animate-pulse rounded-xl border border-[#E8EDF2] bg-white sm:rounded-2xl"
                      />
                    ))
                  : calendarDays.map((date, index) => {
                      if (!date) {
                        return (
                          <div
                            key={`empty-${index}`}
                            className="aspect-square min-h-0 w-full rounded-xl border border-transparent bg-[#F8FAFC] sm:rounded-2xl"
                          />
                        );
                      }

                      const dateString = getLocalDateString(date);
                      const dayEvents = getEventsForDate(dateString);

                      const isToday = dateString === today;
                      const isPast = !!today && dateString < today;

                      const firstCategory = dayEvents[0]?.category;

                      const cellBackground = firstCategory
                        ? categoryCellStyles[firstCategory] ||
                          categoryCellStyles.Other
                        : "bg-white";

                      return (
                        <div
                          key={dateString}
                          className={`group relative aspect-square min-h-0 w-full overflow-hidden rounded-xl border border-[#E8EDF2] p-1.5 transition-all duration-200 sm:rounded-2xl sm:p-2.5 ${cellBackground} ${
                            isPast
                              ? "opacity-75"
                              : "hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-[0_4px_12px_rgba(15,23,42,0.05)]"
                          } ${
                            isToday
                              ? "ring-2 ring-inset ring-[#0F766E]"
                              : ""
                          }`}
                        >
                          {/* DATE NUMBER */}
                          <div className="mb-1 flex items-center justify-between gap-1 pr-6 sm:mb-2 sm:pr-7">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold sm:h-7 sm:w-7 sm:text-xs ${
                                isToday
                                  ? "bg-[#0F766E] text-white shadow-sm"
                                  : "text-slate-600"
                              }`}
                            >
                              {date.getDate()}
                            </span>

                            {isToday && (
                              <span className="truncate text-[8px] font-bold uppercase tracking-wide text-[#0F766E] sm:text-[9px]">
                                Today
                              </span>
                            )}
                          </div>

                          {/* VIEW / EDIT / ADD BUTTON */}
                          {(dayEvents.length > 0 || !isPast) && (
                            <button
                              type="button"
                              onClick={() => handleDateAction(dateString)}
                              title={
                                isPast
                                  ? "View event"
                                  : dayEvents.length > 0
                                  ? "Edit event"
                                  : "Add event"
                              }
                              aria-label={
                                isPast
                                  ? `View event on ${dateString}`
                                  : dayEvents.length > 0
                                  ? `Edit event on ${dateString}`
                                  : `Add event on ${dateString}`
                              }
                              className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-slate-500 opacity-100 shadow-sm transition-all duration-200 hover:border-[#0F766E] hover:bg-teal-50 hover:text-[#0F766E] sm:right-2 sm:top-2 sm:h-7 sm:w-7 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                            >
                              {isPast ? (
                                <Eye size={13} />
                              ) : (
                                <Pencil size={12} />
                              )}
                            </button>
                          )}

                          {/* EVENT DETAILS */}
                          <div className="space-y-1 overflow-hidden">
                            {dayEvents.slice(0, 1).map((event) => (
                              <div
                                key={event.id}
                                className="min-w-0 space-y-1 px-0.5 py-0.5"
                              >
                                <p
                                  title={event.title}
                                  className="truncate text-[10px] font-bold leading-tight text-slate-800 sm:text-xs"
                                >
                                  {event.title}
                                </p>
                              </div>
                            ))}

                            {dayEvents.length > 1 && (
                              <p className="truncate px-0.5 text-[8px] font-semibold text-slate-500 sm:text-[10px]">
                                +{dayEvents.length - 1} more events
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
              </div>
            </div>
          </div>

          {/* CALENDAR FOOTER */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF0F4] bg-[#FCFDFE] px-5 py-3.5 sm:px-6">
            <p className="text-xs text-slate-400">
              Showing {monthEvents.length} events this month
            </p>

            <p className="text-xs font-medium text-slate-500">
              {currentDate
                ? formatMonth(currentDate)
                : "Loading calendar..."}
            </p>
          </div>
        </div>
      </div>

      {/* MULTIPLE EVENT SELECTION MODAL */}
      {selectionDate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[3px]"
          onMouseDown={(e: MouseEvent<HTMLDivElement>) => {
            if (e.target === e.currentTarget) closeSelection();
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_20px_70px_rgba(15,23,42,0.18)]">
            <div className="flex items-start justify-between border-b border-[#EDF0F4] px-5 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  Select an Event
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  Multiple events are scheduled for{" "}
                  {formatDate(selectionDate)}.
                </p>
              </div>

              <button
                type="button"
                onClick={closeSelection}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100"
                aria-label="Close selection"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[350px] space-y-2 overflow-y-auto p-5">
              {getEventsForDate(selectionDate).map((event) => (
                <button
                  type="button"
                  key={event.id}
                  onClick={() =>
                    selectionDate < today
                      ? openViewForm(event)
                      : openEditForm(event)
                  }
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E8EDF2] bg-white p-3 text-left transition hover:border-[#0F766E] hover:bg-teal-50/40"
                >
                  <div className="min-w-0">
                    <span
                      className={`mb-1 inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        categoryBadgeStyles[event.category]
                      }`}
                    >
                      {event.category}
                    </span>

                    <p className="truncate text-sm font-semibold text-slate-700">
                      {event.title}
                    </p>

                    {event.time && (
                      <p className="mt-1 text-xs text-slate-400">
                        {formatTime(event.time)}
                      </p>
                    )}
                  </div>

                  {selectionDate < today ? (
                    <Eye size={16} className="shrink-0 text-slate-400" />
                  ) : (
                    <Pencil size={16} className="shrink-0 text-slate-400" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex justify-end border-t border-[#EDF0F4] bg-[#FCFDFE] px-5 py-4">
              <button
                type="button"
                onClick={closeSelection}
                className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT / VIEW EVENT MODAL */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-[3px]"
          onMouseDown={(e: MouseEvent<HTMLDivElement>) => {
            if (e.target === e.currentTarget && !isSaving && !isDeleting) {
              closeModal();
            }
          }}
        >
          <div className="my-auto w-full max-w-[640px] overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_20px_70px_rgba(15,23,42,0.18)]">

            {/* MODAL HEADER */}
            <div className="flex items-start justify-between border-b border-[#EDF0F4] px-6 py-5">
              <div>
                <div className={`mb-2 inline-flex rounded-lg p-2 ${
                  isReadOnly
                    ? "bg-blue-50 text-blue-600"
                    : "bg-teal-50 text-[#0F766E]"
                }`}>
                  {isReadOnly ? (
                    <Eye size={19} />
                  ) : (
                    <CalendarDays size={19} />
                  )}
                </div>

                <h2 className="text-lg font-bold text-slate-800">
                  {isReadOnly
                    ? "View Event"
                    : editingId
                    ? "Edit Event"
                    : "Create New Event"}
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  {isReadOnly
                    ? "Viewing details of a past event. Editing is disabled."
                    : editingId
                    ? "Update your event details below."
                    : "Add an event to your calendar."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving || isDeleting}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            {/* EVENT FORM */}
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 px-5 py-4 sm:px-6 sm:py-5">

                {/* TITLE */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-600">
                    Event Title <span className="text-rose-500">*</span>
                  </label>

                  <input
                    type="text"
                    required
                    readOnly={isReadOnly}
                    maxLength={150}
                    value={formData.title}
                    onChange={(e) =>
                      updateField("title", e.target.value)
                    }
                    placeholder="Enter event title"
                    className={`w-full rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 ${
                      isReadOnly
                        ? "cursor-default bg-slate-100"
                        : "bg-[#FAFBFC] focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
                    }`}
                  />
                </div>

                {/* DATE AND TIME */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Date <span className="text-rose-500">*</span>
                    </label>

                    <input
                      type="date"
                      required
                      disabled={isReadOnly}
                      min={today || undefined}
                      value={formData.date}
                      onChange={(e) =>
                        updateField("date", e.target.value)
                      }
                      className={`w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-slate-700 outline-none transition ${
                        isReadOnly
                          ? "cursor-default bg-slate-100"
                          : "bg-[#FAFBFC] focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
                      }`}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Time
                    </label>

                    <input
                      type="time"
                      disabled={isReadOnly}
                      value={formData.time}
                      onChange={(e) =>
                        updateField("time", e.target.value)
                      }
                      className={`w-full rounded-xl border border-[#E2E8F0] px-3 py-2.5 text-sm text-slate-700 outline-none transition ${
                        isReadOnly
                          ? "cursor-default bg-slate-100"
                          : "bg-[#FAFBFC] focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
                      }`}
                    />
                  </div>
                </div>

                {/* CATEGORY AND LOCATION */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Event Category
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      {categories.map((category) => {
                        const selected =
                          formData.category === category;

                        return (
                          <button
                            key={category}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() =>
                              updateField("category", category)
                            }
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                              selected
                                ? "border-[#0F766E] bg-teal-50 text-[#0F766E] ring-1 ring-[#0F766E]/10"
                                : "border-[#E8EDF2] bg-white text-slate-500 hover:bg-slate-50"
                            } ${
                              isReadOnly
                                ? "cursor-default opacity-80"
                                : ""
                            }`}
                          >
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${categoryDotStyles[category]}`}
                            />
                            {category}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                      Address / Location
                    </label>

                    <div className="relative">
                      <MapPin
                        size={16}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />

                      <input
                        type="text"
                        readOnly={isReadOnly}
                        value={formData.location}
                        onChange={(e) =>
                          updateField("location", e.target.value)
                        }
                        placeholder="Enter event address or location"
                        className={`w-full rounded-xl border border-[#E2E8F0] py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 ${
                          isReadOnly
                            ? "cursor-default bg-slate-100"
                            : "bg-[#FAFBFC] focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* ASSIGN TO AGENT */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-600">
                    Assign to Agent
                  </label>

                  <div className="relative">
                    <UserRound
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <select
                      disabled={isReadOnly}
                      value={formData.assignedTo}
                      onChange={(e) =>
                        updateField("assignedTo", e.target.value)
                      }
                      className={`w-full rounded-xl border border-[#E2E8F0] py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none transition ${
                        isReadOnly
                          ? "cursor-default bg-slate-100"
                          : "bg-[#FAFBFC] focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
                      }`}
                    >
                      <option value="">Unassigned (All)</option>
                      {agents.map((agent) => (
                        <option key={agent._id} value={agent._id}>
                          {agent.name}
                          {agent.employeeCode ? ` (${agent.employeeCode})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* DESCRIPTION */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-600">
                    Description
                  </label>

                  <textarea
                    rows={3}
                    readOnly={isReadOnly}
                    value={formData.description}
                    onChange={(e) =>
                      updateField("description", e.target.value)
                    }
                    placeholder="Add event details..."
                    className={`w-full resize-none rounded-xl border border-[#E2E8F0] px-4 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 ${
                      isReadOnly
                        ? "cursor-default bg-slate-100"
                        : "bg-[#FAFBFC] focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/10"
                    }`}
                  />
                </div>

                {/* EVENT PREVIEW */}
                <div
                  className={`rounded-xl border border-[#E8EDF2] p-3.5 ${
                    categoryCellStyles[formData.category]
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Event Preview
                    </p>

                    {isReadOnly && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-1 text-[9px] font-bold text-blue-700">
                        <Eye size={11} />
                        VIEW ONLY
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-slate-700">
                    {formData.title || "Your event title"}
                  </p>

                  <div className="mt-2 space-y-1.5 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <CalendarDays size={13} />
                      {formData.date
                        ? formatDate(formData.date)
                        : "Select a date"}
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock size={13} />
                      {formatTime(formData.time)}
                    </div>

                    <div className="flex items-center gap-2">
                      <MapPin size={13} />
                      {formData.location || "Address not added"}
                    </div>

                    <div className="flex items-center gap-2">
                      <UserRound size={13} />
                      {agents.find((a) => a._id === formData.assignedTo)?.name ||
                        "Unassigned"}
                    </div>
                  </div>

                  {formData.description && (
                    <div className="mt-3 border-t border-slate-200/70 pt-3">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Description
                      </p>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-600">
                        {formData.description}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* MODAL FOOTER */}
              <div className="flex flex-col-reverse justify-between gap-3 border-t border-[#EDF0F4] bg-[#FCFDFE] px-6 py-4 sm:flex-row sm:items-center">
                <div>
                  {editingId && !isReadOnly && (
                    <button
                      type="button"
                      disabled={isDeleting || isSaving}
                      onClick={() => handleDelete(editingId)}
                      className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold text-rose-500 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}

                      {isDeleting ? "Deleting..." : "Delete Event"}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isSaving || isDeleting}
                    onClick={closeModal}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {isReadOnly ? "Close" : "Cancel"}
                  </button>

                  {!isReadOnly && (
                    <button
                      type="submit"
                      disabled={isSaving || isDeleting || !today}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#115E59] hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSaving ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CalendarCheck size={15} />
                      )}

                      {isSaving
                        ? "Saving..."
                        : editingId
                        ? "Save Changes"
                        : "Create Event"}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
