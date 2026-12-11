"use client";

import { useEffect, useMemo, useState } from "react";

import {
  CalendarCheck,
  CheckCircle2,
  Clock3,
  Loader2,
  Search,
  X,
  XCircle,
} from "lucide-react";

import api from "@/lib/axios";

/* =========================================================
   TYPES
========================================================= */

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE";

interface AttendanceCourse {
  _id: string;
  title: string;
  students?: string[];
}

interface AttendanceStudent {
  _id: string;
  name: string;
  studentCode?: string;
  enrolledCourses?: string[];
}

interface AttendanceRecord {
  studentId: string | { _id: string };
  status: AttendanceStatus;
}

interface AttendanceModalProps {
  course: AttendanceCourse;
  onClose: () => void;
}

/* =========================================================
   CONSTANTS / HELPERS
========================================================= */

const STATUS_OPTIONS: {
  value: AttendanceStatus;
  label: string;
  icon: React.ReactNode;
  active: string;
}[] = [
  {
    value: "PRESENT",
    label: "Present",
    icon: <CheckCircle2 size={14} />,
    active: "border-emerald-500 bg-emerald-500 text-white",
  },
  {
    value: "LATE",
    label: "Late",
    icon: <Clock3 size={14} />,
    active: "border-amber-500 bg-amber-500 text-white",
  },
  {
    value: "ABSENT",
    label: "Absent",
    icon: <XCircle size={14} />,
    active: "border-red-500 bg-red-500 text-white",
  },
];

function todayISO() {
  return new Date().toISOString().split("T")[0];
}

function getMessage(error: unknown, fallback: string) {
  const err = error as {
    response?: { data?: { message?: string } };
    message?: string;
  };

  return err?.response?.data?.message || err?.message || fallback;
}

/* =========================================================
   COMPONENT
========================================================= */

export default function AttendanceModal({
  course,
  onClose,
}: AttendanceModalProps) {
  const [students, setStudents] = useState<AttendanceStudent[]>([]);
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({});
  const [date, setDate] = useState(todayISO());
  const [search, setSearch] = useState("");

  const [loadingStudents, setLoadingStudents] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  /* -------------------------------------------------------
     LOAD ENROLLED STUDENTS
     (course.students only holds ids, so we load /students
      and keep the ones enrolled in this course)
  ------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadStudents() {
      try {
        setLoadingStudents(true);
        setError("");

        const response = await api.get<
          AttendanceStudent[] | { students?: AttendanceStudent[] }
        >("/students");

        const all = Array.isArray(response.data)
          ? response.data
          : response.data.students || [];

        const ids = new Set((course.students || []).map(String));

        const enrolled = all
          .filter(
            (student) =>
              ids.has(String(student._id)) ||
              (student.enrolledCourses || []).includes(course._id)
          )
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        if (!cancelled) {
          setStudents(enrolled);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(getMessage(err, "Unable to load students."));
        }
      } finally {
        if (!cancelled) {
          setLoadingStudents(false);
        }
      }
    }

    loadStudents();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course._id]);

  /* -------------------------------------------------------
     LOAD ATTENDANCE ALREADY SAVED FOR THE SELECTED DATE
  ------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;

    async function loadRecords() {
      setRecords({});
      setSaved(false);
      setLoadingRecords(true);

      try {
        const response = await api.get(`/attendance/courses/${course._id}`, {
          params: { date },
        });

        const data = response.data;

        const list: AttendanceRecord[] = Array.isArray(data)
          ? data
          : data?.records || data?.attendance || [];

        const map: Record<string, AttendanceStatus> = {};

        list.forEach((record) => {
          const id =
            typeof record.studentId === "object"
              ? record.studentId?._id
              : record.studentId;

          if (id && record.status) {
            map[String(id)] = record.status;
          }
        });

        if (!cancelled) {
          setRecords(map);
        }
      } catch {
        // No attendance saved for this date yet - start with a blank sheet.
      } finally {
        if (!cancelled) {
          setLoadingRecords(false);
        }
      }
    }

    loadRecords();

    return () => {
      cancelled = true;
    };
  }, [course._id, date]);

  /* -------------------------------------------------------
     DERIVED
  ------------------------------------------------------- */

  const visibleStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return students;

    return students.filter(
      (student) =>
        student.name?.toLowerCase().includes(query) ||
        student.studentCode?.toLowerCase().includes(query)
    );
  }, [students, search]);

  const counts = useMemo(() => {
    const values = students.map((student) => records[student._id]);

    return {
      present: values.filter((value) => value === "PRESENT").length,
      late: values.filter((value) => value === "LATE").length,
      absent: values.filter((value) => value === "ABSENT").length,
      unmarked: values.filter((value) => !value).length,
    };
  }, [students, records]);

  /* -------------------------------------------------------
     ACTIONS
  ------------------------------------------------------- */

  function setStatus(studentId: string, status: AttendanceStatus) {
    setSaved(false);

    setRecords((previous) => {
      // Clicking the active status again clears it.
      if (previous[studentId] === status) {
        const next = { ...previous };
        delete next[studentId];
        return next;
      }

      return { ...previous, [studentId]: status };
    });
  }

  function markAllPresent() {
    setSaved(false);

    const next: Record<string, AttendanceStatus> = {};

    visibleStudents.forEach((student) => {
      next[student._id] = "PRESENT";
    });

    setRecords((previous) => ({ ...previous, ...next }));
  }

  function clearAll() {
    setSaved(false);
    setRecords({});
  }

  async function handleSave() {
    const marked = students
      .filter((student) => records[student._id])
      .map((student) => ({
        studentId: student._id,
        status: records[student._id],
      }));

    if (marked.length === 0) {
      setError("Mark at least one student before saving.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await api.post(`/attendance/courses/${course._id}`, {
        date,
        records: marked,
      });

      setSaved(true);
    } catch (err: unknown) {
      setError(getMessage(err, "Unable to save attendance."));
    } finally {
      setSaving(false);
    }
  }

  /* -------------------------------------------------------
     RENDER
  ------------------------------------------------------- */

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* HEADER */}

        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
              <CalendarCheck size={19} />
            </div>

            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900">
                Mark attendance
              </h2>

              <p className="mt-0.5 truncate text-xs text-slate-500">
                {course.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={19} />
          </button>
        </div>

        {/* TOOLBAR */}

        <div className="space-y-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Date
              </label>

              <input
                type="date"
                value={date}
                max={todayISO()}
                onChange={(event) => event.target.value && setDate(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
              />
            </div>

            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search students..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                {counts.present} present
              </span>

              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">
                {counts.late} late
              </span>

              <span className="rounded-full bg-red-50 px-2.5 py-1 text-red-700">
                {counts.absent} absent
              </span>

              <span className="rounded-full bg-slate-200 px-2.5 py-1 text-slate-600">
                {counts.unmarked} not marked
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={markAllPresent}
                disabled={visibleStudents.length === 0}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Mark all present
              </button>

              <button
                type="button"
                onClick={clearAll}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        {/* MESSAGES */}

        {error && (
          <div className="mx-5 mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:mx-6">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss"
              className="shrink-0 text-red-500 hover:text-red-700"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {saved && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 sm:mx-6">
            <CheckCircle2 size={16} />
            Attendance saved.
          </div>
        )}

        {/* STUDENT LIST */}

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {loadingStudents || loadingRecords ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 size={18} className="animate-spin" />
              Loading students...
            </div>
          ) : students.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No students enrolled
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Assign students to this course to mark their attendance.
              </p>
            </div>
          ) : visibleStudents.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No students match your search.
            </p>
          ) : (
            <ul className="space-y-2">
              {visibleStudents.map((student) => {
                const current = records[student._id];

                return (
                  <li
                    key={student._id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700">
                        {student.name?.charAt(0)?.toUpperCase() || "?"}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {student.name}
                        </p>

                        {student.studentCode && (
                          <p className="text-xs text-slate-500">
                            {student.studentCode}
                          </p>
                        )}
                      </div>
                    </div>

                    <div
                      role="group"
                      aria-label={`Attendance for ${student.name}`}
                      className="flex shrink-0 gap-1.5"
                    >
                      {STATUS_OPTIONS.map((option) => {
                        const isActive = current === option.value;

                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setStatus(student._id, option.value)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                              isActive
                                ? option.active
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {option.icon}
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* FOOTER */}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loadingStudents || students.length === 0}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            Save attendance
          </button>
        </div>
      </div>
    </div>
  );
}