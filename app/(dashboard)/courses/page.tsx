"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import {
  Archive,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
  ListChecks
} from "lucide-react";

import api from "@/lib/axios";
import SyllabusModal from "../../../components/ui/SyllabusModal"; // adjust path


/* =========================================================
   TYPES
========================================================= */

type CourseStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

type CourseType = "ONLINE" | "OFFLINE" | "LIVE" | "HYBRID";

type DurationUnit = "HOURS" | "DAYS" | "WEEKS" | "MONTHS";

type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT";

type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";

interface CourseDuration {
  value: number;
  unit: DurationUnit;
}

interface Course {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  level: CourseLevel;
  courseType: CourseType;
  duration: CourseDuration;
  price: number;
  isFree: boolean;
  status: CourseStatus;
  certificateEnabled: boolean;
  enrollmentLimit?: number | null;
  classDays?: Weekday[];
  publishedAt?: string | null;
  students?: string[];
  createdAt?: string;
  updatedAt?: string;
}

interface CourseForm {
  title: string;
  slug: string;
  description: string;
  shortDescription: string;
  level: CourseLevel;
  courseType: CourseType;
  durationValue: number;
  durationUnit: DurationUnit;
  price: number;
  isFree: boolean;
  status: CourseStatus;
  certificateEnabled: boolean;
  enrollmentLimit: number | null;
  classDays: Weekday[];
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

/* =========================================================
   CONSTANTS
========================================================= */

const initialForm: CourseForm = {
  title: "",
  slug: "",
  description: "",
  shortDescription: "",
  level: "BEGINNER",
  courseType: "ONLINE",
  durationValue: 0,
  durationUnit: "HOURS",
  price: 0,
  isFree: false,
  status: "DRAFT",
  certificateEnabled: true,
  enrollmentLimit: null,
  classDays: [],
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

/* Week days, Monday first */
const WEEKDAYS: { value: Weekday; short: string; label: string }[] = [
  { value: "MON", short: "Mon", label: "Monday" },
  { value: "TUE", short: "Tue", label: "Tuesday" },
  { value: "WED", short: "Wed", label: "Wednesday" },
  { value: "THU", short: "Thu", label: "Thursday" },
  { value: "FRI", short: "Fri", label: "Friday" },
  { value: "SAT", short: "Sat", label: "Saturday" },
  { value: "SUN", short: "Sun", label: "Sunday" },
];

/* Attendance statuses: PRESENT | LATE | ABSENT */
const ATTENDANCE_OPTIONS: {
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

/* =========================================================
   HELPERS
========================================================= */

const generateSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

const capitalize = (value: string = "") =>
  value.charAt(0) + value.slice(1).toLowerCase();

const formatDuration = (duration?: CourseDuration) => {
  if (!duration?.value) return "—";

  return `${duration.value} ${duration.unit.toLowerCase()}`;
};

const getStatusClass = (status: CourseStatus) => {
  switch (status) {
    case "PUBLISHED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "DRAFT":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
};

const getLevelClass = (level: CourseLevel) => {
  switch (level) {
    case "BEGINNER":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "INTERMEDIATE":
      return "bg-violet-50 text-violet-700 border-violet-200";
    case "ADVANCED":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
};

const formatClassDays = (days?: Weekday[]) => {
  const selected = WEEKDAYS.filter((day) => days?.includes(day.value));

  if (selected.length === 0) return "";
  if (selected.length === 7) return "Every day";

  return selected.map((day) => day.short).join(", ");
};

const toISODate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

const todayISO = () => toISODate(new Date());

/* Most recent class day on or before today (today if no schedule is set) */
const getLatestClassDay = (days?: Weekday[]) => {
  const cursor = new Date();

  if (!days || days.length === 0) return toISODate(cursor);

  for (let i = 0; i < 7; i += 1) {
    if (days.includes(WEEKDAYS[(cursor.getDay() + 6) % 7].value)) {
      return toISODate(cursor);
    }

    cursor.setDate(cursor.getDate() - 1);
  }

  return todayISO();
};

/* Accepts "MON", "Mon", "Monday"... and returns Weekday codes */
const normalizeClassDays = (days?: string[]): Weekday[] => {
  if (!Array.isArray(days)) return [];

  const result = new Set<Weekday>();

  days.forEach((day) => {
    const code = String(day).trim().slice(0, 3).toUpperCase();
    const match = WEEKDAYS.find((item) => item.value === code);

    if (match) result.add(match.value);
  });

  return Array.from(result);
};

const getMessage = (error: unknown, fallback: string) => {
  const err = error as {
    response?: { data?: { message?: string } };
    message?: string;
  };

  return err?.response?.data?.message || err?.message || fallback;
};

/* =========================================================
   ATTENDANCE MODAL
========================================================= */

function AttendanceModal({
  course,
  initialDate,
  onClose,
  onSaved,
}: {
  course: Course;
  initialDate?: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const [students, setStudents] = useState<AttendanceStudent[]>([]);
  const [records, setRecords] = useState<Record<string, AttendanceStatus>>({});
  const [date, setDate] = useState(
    initialDate || getLatestClassDay(course.classDays)
  );
  const [search, setSearch] = useState("");

  const [loadingStudents, setLoadingStudents] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [dateError, setDateError] = useState("");

  /* Load enrolled students (course.students only holds ids) */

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
          : response.data?.students || [];

        const ids = new Set((course.students || []).map(String));

        const enrolled = all
          .filter(
            (student) =>
              ids.has(String(student._id)) ||
              (student.enrolledCourses || []).includes(course._id)
          )
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        if (!cancelled) setStudents(enrolled);
      } catch (err) {
        if (!cancelled) setError(getMessage(err, "Unable to load students."));
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    }

    loadStudents();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course._id]);

  /* Load attendance already saved for the selected date */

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

        if (!cancelled) setRecords(map);
      } catch {
        // Nothing saved for this date yet - start with a blank sheet.
      } finally {
        if (!cancelled) setLoadingRecords(false);
      }
    }

    loadRecords();

    return () => {
      cancelled = true;
    };
  }, [course._id, date]);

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

  /* Class schedule check (WEEKDAYS is Monday first, getDay() is Sunday first) */

  const classDays = course.classDays || [];
  const hasSchedule = classDays.length > 0;

  /* Attendance can only be marked on the course's class days */

  function handleDateChange(value: string) {
    if (!value) return;

    const weekday = weekdayOf(value);

    if (hasSchedule && !classDays.includes(weekday.value)) {
      setDateError(
        `Attendance is disabled on ${weekday.label}. Classes are held on ${formatClassDays(
          classDays
        )}.`
      );
      return;
    }

    setDateError("");
    setDate(value);
  }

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
    if (hasSchedule && !classDays.includes(weekdayOf(date).value)) {
      setError("Attendance can only be marked on class days.");
      return;
    }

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
      onSaved?.();
    } catch (err) {
      setError(getMessage(err, "Unable to save attendance."));
    } finally {
      setSaving(false);
    }
  }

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

        {/* CLASS SCHEDULE */}

        {hasSchedule && (
          <div className="px-5 pt-4 sm:px-6">
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs ${
                dateError
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {dateError ||
                `Classes are held on ${formatClassDays(
                  classDays
                )}. Attendance can only be marked on these days.`}
            </div>
          </div>
        )}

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
                      {ATTENDANCE_OPTIONS.map((option) => {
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






/* =========================================================
   ATTENDANCE CALENDAR MODAL
========================================================= */

interface AttendanceEntry {
  date: string;
  studentId: string;
  status: AttendanceStatus;
}

const STATUS_STYLES: Record<
  AttendanceStatus,
  { label: string; letter: string; badge: string; cell: string }
> = {
  PRESENT: {
    label: "Present",
    letter: "P",
    badge: "bg-emerald-50 text-emerald-700",
    cell: "bg-emerald-100 text-emerald-800",
  },
  LATE: {
    label: "Late",
    letter: "L",
    badge: "bg-amber-50 text-amber-700",
    cell: "bg-amber-100 text-amber-800",
  },
  ABSENT: {
    label: "Absent",
    letter: "A",
    badge: "bg-red-50 text-red-700",
    cell: "bg-red-100 text-red-800",
  },
};

const weekdayOf = (iso: string) =>
  WEEKDAYS[(new Date(`${iso}T00:00:00`).getDay() + 6) % 7];

function AttendanceCalendarModal({
  course,
  onClose,
}: {
  course: Course;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [students, setStudents] = useState<AttendanceStudent[]>([]);
  const [entries, setEntries] = useState<AttendanceEntry[]>([]);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [studentFilter, setStudentFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isMarking, setIsMarking] = useState(false);
  const [markDate, setMarkDate] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const classDays = course.classDays || [];
  const hasSchedule = classDays.length > 0;

  /* Enrolled students */

  useEffect(() => {
    let cancelled = false;

    async function loadStudents() {
      try {
        const response = await api.get<
          AttendanceStudent[] | { students?: AttendanceStudent[] }
        >("/students");

        const all = Array.isArray(response.data)
          ? response.data
          : response.data?.students || [];

        const ids = new Set((course.students || []).map(String));

        const enrolled = all
          .filter(
            (student) =>
              ids.has(String(student._id)) ||
              (student.enrolledCourses || []).includes(course._id)
          )
          .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        if (!cancelled) setStudents(enrolled);
      } catch (err) {
        if (!cancelled) setError(getMessage(err, "Unable to load students."));
      }
    }

    loadStudents();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course._id]);

  /* Attendance for the visible month */

  useEffect(() => {
    let cancelled = false;

  async function loadEntries() {
  setLoading(true);

  try {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();

    const from = toISODate(
      new Date(year, monthIndex, 1)
    );

    const to = toISODate(
      new Date(year, monthIndex + 1, 0)
    );

    const response = await api.get(
      `/attendance/courses/${course._id}`,
      {
        params: {
          from,
          to,
        },
      }
    );

    const data = response.data;

    const attendanceList = Array.isArray(data)
      ? data
      : data?.attendance || data?.records || [];

    const mapped: AttendanceEntry[] = attendanceList
      .filter(
        (record: any) =>
          record.date &&
          record.studentId &&
          record.status
      )
      .map((record: any) => ({
        date: String(record.date).substring(0, 10),

        studentId:
          typeof record.studentId === "object"
            ? String(record.studentId._id)
            : String(record.studentId),

        status: record.status,
      }));

    if (!cancelled) {
      setEntries(mapped);
      setError("");
    }
  } catch (err) {
    if (!cancelled) {
      setEntries([]);
      setError(
        getMessage(err, "Unable to load attendance.")
      );
    }
  } finally {
    if (!cancelled) {
      setLoading(false);
    }
  }
}

    loadEntries();

    return () => {
      cancelled = true;
    };
  }, [course._id, month, refreshKey]);

  /* date -> studentId -> status (enrolled students only) */

  const byDate = useMemo(() => {
    const ids = new Set(students.map((student) => student._id));
    const map: Record<string, Record<string, AttendanceStatus>> = {};

    entries.forEach((entry) => {
      if (ids.size > 0 && !ids.has(entry.studentId)) return;

      if (!map[entry.date]) map[entry.date] = {};

      map[entry.date][entry.studentId] = entry.status;
    });

    return map;
  }, [entries, students]);

  const cells = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();

    const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
    const total = new Date(year, monthIndex + 1, 0).getDate();

    const list: (string | null)[] = Array(offset).fill(null);

    for (let day = 1; day <= total; day += 1) {
      list.push(toISODate(new Date(year, monthIndex, day)));
    }

    return list;
  }, [month]);

  /* Totals for the month (respecting the student filter) */

  const monthTotals = useMemo(() => {
    const totals: Record<AttendanceStatus, number> = {
      PRESENT: 0,
      LATE: 0,
      ABSENT: 0,
    };

    Object.values(byDate).forEach((day) => {
      Object.entries(day).forEach(([studentId, status]) => {
        if (studentFilter === "ALL" || studentFilter === studentId) {
          totals[status] += 1;
        }
      });
    });

    return totals;
  }, [byDate, studentFilter]);

  function goToMonth(next: Date) {
    const today = new Date();

    setMonth(next);

    setSelectedDate(
      next.getFullYear() === today.getFullYear() &&
        next.getMonth() === today.getMonth()
        ? todayISO()
        : toISODate(next)
    );
  }

  const today = todayISO();

  const monthLabel = month.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const selectedLabel = new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
    "en-IN",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" }
  );

  const selectedDay = byDate[selectedDate] || {};

  const detailStudents =
    studentFilter === "ALL"
      ? students
      : students.filter((student) => student._id === studentFilter);

  const selectedIsClassDay =
    !hasSchedule || classDays.includes(weekdayOf(selectedDate).value);

  const canMarkSelected = selectedIsClassDay && selectedDate <= today;

  const markDisabledReason = !selectedIsClassDay
    ? "Attendance is disabled on non-class days."
    : selectedDate > today
    ? "Attendance can't be marked for a future date."
    : "";

  function openMarking() {
    setMarkDate(canMarkSelected ? selectedDate : getLatestClassDay(classDays));
    setIsMarking(true);
  }

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
        <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          {/* HEADER */}

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                <CalendarCheck size={19} />
              </div>

              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900">
                  Attendance calendar
                </h2>

                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {course.title}
                  {hasSchedule && `, ${formatClassDays(classDays)}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openMarking}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus size={16} />
                Mark attendance
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          {/* TOOLBAR */}

          <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  goToMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
                }
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              >
                <ChevronLeft size={17} />
              </button>

              <p className="min-w-40 text-center text-sm font-semibold text-slate-900">
                {monthLabel}
              </p>

              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  goToMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
                }
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              >
                <ChevronRight size={17} />
              </button>

              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  goToMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDate(todayISO());
                }}
                className="ml-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Today
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={studentFilter}
                onChange={(event) => setStudentFilter(event.target.value)}
                aria-label="Filter by student"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400"
              >
                <option value="ALL">All students</option>

                {students.map((student) => (
                  <option key={student._id} value={student._id}>
                    {student.name}
                  </option>
                ))}
              </select>

              <div className="flex gap-1.5 text-xs font-medium">
                {(Object.keys(STATUS_STYLES) as AttendanceStatus[]).map(
                  (status) => (
                    <span
                      key={status}
                      className={`rounded-full px-2.5 py-1 ${STATUS_STYLES[status].badge}`}
                    >
                      {monthTotals[status]} {STATUS_STYLES[status].label.toLowerCase()}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>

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

          {/* BODY */}

          <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 sm:p-6 lg:grid-cols-[1fr_20rem]">
            {/* CALENDAR */}

            <div className="relative">
              <div className="mb-2 grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day.value}
                    className="py-1 text-center text-xs font-medium text-slate-500"
                  >
                    {day.short}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {cells.map((iso, index) => {
                  if (!iso) return <div key={`blank-${index}`} />;

                  const dayNumber = Number(iso.slice(8));
                  const isClassDay =
                    !hasSchedule || classDays.includes(weekdayOf(iso).value);
                  const isSelected = iso === selectedDate;
                  const isToday = iso === today;
                  const day = byDate[iso] || {};

                  const counts: Record<AttendanceStatus, number> = {
                    PRESENT: 0,
                    LATE: 0,
                    ABSENT: 0,
                  };

                  Object.values(day).forEach((status) => {
                    counts[status] += 1;
                  });

                  const studentStatus =
                    studentFilter === "ALL" ? undefined : day[studentFilter];

                  const tone = studentStatus
                    ? STATUS_STYLES[studentStatus].cell
                    : isClassDay
                    ? "bg-white text-slate-900"
                    : "bg-slate-50 text-slate-400";

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedDate(iso)}
                      aria-label={iso}
                      aria-pressed={isSelected}
                      title={
                        isClassDay
                          ? undefined
                          : "Attendance is disabled on non-class days"
                      }
                      className={`flex h-16 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:h-20 ${tone} ${
                        isSelected
                          ? "border-slate-900 ring-1 ring-slate-900"
                          : isClassDay
                          ? "border-slate-200 hover:border-slate-400"
                          : "border-slate-200 opacity-70"
                      }`}
                    >
                      <span
                        className={`text-xs font-semibold ${
                          isToday
                            ? "flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white"
                            : ""
                        }`}
                      >
                        {dayNumber}
                      </span>

                      {!isClassDay ? (
                        <span className="text-[10px] font-medium text-slate-400">
                          Disabled
                        </span>
                      ) : studentFilter === "ALL" ? (
                        <span className="flex flex-wrap gap-1">
                          {(Object.keys(counts) as AttendanceStatus[])
                            .filter((status) => counts[status] > 0)
                            .map((status) => (
                              <span
                                key={status}
                                title={STATUS_STYLES[status].label}
                                className={`rounded px-1 text-[10px] font-bold leading-4 ${STATUS_STYLES[status].badge}`}
                              >
                                {STATUS_STYLES[status].letter}
                                {counts[status]}
                              </span>
                            ))}
                        </span>
                      ) : (
                        studentStatus && (
                          <span className="text-[11px] font-semibold">
                            {STATUS_STYLES[studentStatus].label}
                          </span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>

              {loading && (
                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
                  <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
                    <Loader2 size={15} className="animate-spin" />
                    Loading attendance...
                  </div>
                </div>
              )}
            </div>

            {/* DAY DETAILS */}

            <aside className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {selectedLabel}
              </h3>

              {hasSchedule && !selectedIsClassDay && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  Disabled: no class is scheduled on this day.
                </p>
              )}

              <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto">
                {detailStudents.length === 0 ? (
                  <li className="py-6 text-center text-xs text-slate-500">
                    No students enrolled.
                  </li>
                ) : (
                  detailStudents.map((student) => {
                    const status = selectedDay[student._id];

                    return (
                      <li
                        key={student._id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                      >
                        <span className="truncate text-sm text-slate-800">
                          {student.name}
                        </span>

                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                            status
                              ? STATUS_STYLES[status].badge
                              : "bg-slate-200 text-slate-500"
                          }`}
                        >
                          {status ? STATUS_STYLES[status].label : "Not marked"}
                        </span>
                      </li>
                    );
                  })
                )}
              </ul>

              <button
                type="button"
                disabled={!canMarkSelected}
                onClick={openMarking}
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white"
              >
                <Plus size={16} />
                Mark this day
              </button>

              {markDisabledReason && (
                <p className="mt-2 text-center text-xs text-slate-500">
                  {markDisabledReason}
                </p>
              )}
            </aside>
          </div>
        </div>
      </div>

      {isMarking && (
        <AttendanceModal
          course={course}
          initialDate={markDate}
          onClose={() => setIsMarking(false)}
          onSaved={() => setRefreshKey((key) => key + 1)}
        />
      )}
    </>
  );
}

/* =========================================================
   COURSE ROW
========================================================= */

function CourseRow({ course, onEdit, onDelete, onAttendance, onSyllabus }: {
  course: Course;
  onEdit: (course: Course) => void;
  onDelete: (course: Course) => void;
  onAttendance: (course: Course) => void;
  onSyllabus: (course: Course) => void;
}) {

  
  const pill =
    "rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600";

  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* LEFT */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100">
              <BookOpen size={19} className="text-slate-600" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                  {course.title}
                </h3>

                <span
                  className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusClass(
                    course.status
                  )}`}
                >
                  {capitalize(course.status)}
                </span>
              </div>

              <p className="mt-1 text-xs text-slate-500">/{course.slug}</p>

              {course.shortDescription && (
                <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-slate-600">
                  {course.shortDescription}
                </p>
              )}
            </div>
          </div>

          {/* META */}
          <div className="mt-4 flex flex-wrap gap-2 pl-0 lg:pl-14">
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-medium ${getLevelClass(
                course.level
              )}`}
            >
              {capitalize(course.level)}
            </span>

            <span className={pill}>{capitalize(course.courseType)}</span>

            <span className={pill}>{formatDuration(course.duration)}</span>

            <span className={pill}>
              {course.isFree
                ? "Free"
                : `₹${(course.price || 0).toLocaleString("en-IN")}`}
            </span>

            <span className={pill}>{course.students?.length || 0} students</span>

            {formatClassDays(course.classDays) && (
              <span className={pill}>{formatClassDays(course.classDays)}</span>
            )}
          </div>
        </div>

        {/* ACTIONS */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* SYLLABUS BUTTON */}
          <button
            type="button"
            onClick={() => onSyllabus(course)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-violet-200 bg-white px-3 text-sm font-medium text-violet-700 transition hover:border-violet-300 hover:bg-violet-50"
          >
            <ListChecks size={15} />
            <span>Syllabus</span>
          </button>
          <button
            type="button"
            onClick={() => onAttendance(course)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <CalendarCheck size={15} />
            <span>Attendance</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(course)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <Edit3 size={15} />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => onDelete(course)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-red-200 bg-white px-3 text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
            <Trash2 size={15} />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   STAT CARD
========================================================= */

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>

          <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          {icon}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   FORM FIELD / SECTION TITLE / TOGGLE
========================================================= */

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}

        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      {children}
    </div>
  );
}

function SectionTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>

      {description && (
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      )}
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
      <div>
        <p className="text-sm font-medium text-slate-700">{title}</p>

        <p className="mt-0.5 text-xs text-slate-500">{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative h-6 w-11 rounded-full transition ${
          checked ? "bg-slate-900" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </button>
    </div>
  );
}

/* =========================================================
   MAIN PAGE
========================================================= */

export default function CourseManagementPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | CourseStatus>("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [form, setForm] = useState<CourseForm>(initialForm);
const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

const [isSyllabusModalOpen, setIsSyllabusModalOpen] = useState(false);
  /* Attendance modal */
  const [attendanceCourse, setAttendanceCourse] = useState<Course | null>(null);

  /* =======================================================
     FETCH COURSES
  ======================================================= */



  
  const fetchCourses = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/courses");

      /* Supports { data: [...] }, { courses: [...] } and
         { data: { courses: [...] } } as well as a bare array. */

      const responseData = response.data;

      let courseData: Course[] = [];

      if (Array.isArray(responseData)) {
        courseData = responseData;
      } else if (Array.isArray(responseData?.data)) {
        courseData = responseData.data;
      } else if (Array.isArray(responseData?.courses)) {
        courseData = responseData.courses;
      } else if (Array.isArray(responseData?.data?.courses)) {
        courseData = responseData.data.courses;
      }

      setCourses(
        courseData.map((course) => ({
          ...course,
          classDays: normalizeClassDays(course.classDays),
        }))
      );
    } catch (err) {
      console.error("Failed to fetch courses:", err);

      setError(getMessage(err, "Failed to load courses."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  /* =======================================================
     FILTERED COURSES
  ======================================================= */

  const filteredCourses = useMemo(() => {
    const query = search.trim().toLowerCase();

    return courses.filter((course) => {
      const matchesSearch =
        !query ||
        course.title?.toLowerCase().includes(query) ||
        course.slug?.toLowerCase().includes(query) ||
        course.shortDescription?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || course.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [courses, search, statusFilter]);

  /* =======================================================
     STATS
  ======================================================= */

  const stats = useMemo(
    () => ({
      total: courses.length,
      published: courses.filter((c) => c.status === "PUBLISHED").length,
      draft: courses.filter((c) => c.status === "DRAFT").length,
      archived: courses.filter((c) => c.status === "ARCHIVED").length,
      students: courses.reduce(
        (total, course) => total + (course.students?.length || 0),
        0
      ),
    }),
    [courses]
  );

  /* =======================================================
     CREATE / EDIT / CLOSE MODAL
  ======================================================= */

  const openCreateModal = () => {
    setEditingCourse(null);
    setForm(initialForm);
    setError("");
    setIsModalOpen(true);
  };

  const openEditModal = (course: Course) => {
    setEditingCourse(course);

    setForm({
      title: course.title || "",
      slug: course.slug || "",
      description: course.description || "",
      shortDescription: course.shortDescription || "",
      level: course.level || "BEGINNER",
      courseType: course.courseType || "ONLINE",
      durationValue: course.duration?.value || 0,
      durationUnit: course.duration?.unit || "HOURS",
      price: course.price || 0,
      isFree: course.isFree || false,
      status: course.status || "DRAFT",
      certificateEnabled: course.certificateEnabled ?? true,
      enrollmentLimit: course.enrollmentLimit ?? null,
      classDays: course.classDays || [],
    });

    setError("");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setIsModalOpen(false);
    setEditingCourse(null);
    setForm(initialForm);
    setError("");
  };

  const updateForm = <K extends keyof CourseForm>(
    key: K,
    value: CourseForm[K]
  ) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  /* =======================================================
     CLASS DAYS
  ======================================================= */

  const toggleClassDay = (day: Weekday) => {
    setForm((previous) => ({
      ...previous,
      classDays: previous.classDays.includes(day)
        ? previous.classDays.filter((item) => item !== day)
        : [...previous.classDays, day],
    }));
  };

  const setClassDays = (days: Weekday[]) => updateForm("classDays", days);

  /* =======================================================
     SUBMIT
  ======================================================= */

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.title.trim()) {
      setError("Course title is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim() || generateSlug(form.title),
        description: form.description.trim(),
        shortDescription: form.shortDescription.trim(),
        level: form.level,
        courseType: form.courseType,
        duration: {
          value: Number(form.durationValue) || 0,
          unit: form.durationUnit,
        },
        price: form.isFree ? 0 : Number(form.price) || 0,
        isFree: form.isFree,
        status: form.status,
        certificateEnabled: form.certificateEnabled,
        enrollmentLimit: form.enrollmentLimit
          ? Number(form.enrollmentLimit)
          : null,
        classDays: WEEKDAYS.map((day) => day.value).filter((value) =>
          form.classDays.includes(value)
        ),
        publishedAt:
          form.status === "PUBLISHED"
            ? editingCourse?.publishedAt || new Date().toISOString()
            : null,
      };

      if (editingCourse) {
        const response = await api.put(
          `/courses/${editingCourse._id}`,
          payload
        );

        const updatedCourse =
          response.data?.data || response.data?.course || response.data;

        setCourses((previous) =>
          previous.map((course) =>
            course._id === editingCourse._id ? updatedCourse : course
          )
        );
      } else {
        const response = await api.post("/courses", payload);

        const newCourse =
          response.data?.data || response.data?.course || response.data;

        setCourses((previous) => [newCourse, ...previous]);
      }

      closeModal();
    } catch (err) {
      console.error("Failed to save course:", err);

      setError(getMessage(err, "Failed to save course."));
    } finally {
      setSaving(false);
    }
  };

  /* =======================================================
     DELETE COURSE
  ======================================================= */

  const handleDelete = async (course: Course) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${course.title}"?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(course._id);

      await api.delete(`/courses/${course._id}`);

      setCourses((previous) =>
        previous.filter((item) => item._id !== course._id)
      );
    } catch (err) {
      console.error("Failed to delete course:", err);

      setError(getMessage(err, "Failed to delete course."));
    } finally {
      setDeletingId(null);
    }
  };


  const handleSyllabus = (course: Course) => {
  setSelectedCourse(course);
  setIsSyllabusModalOpen(true);
};

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <BookOpen size={19} />
            </div>

            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Courses
              </h1>

              <p className="text-xs text-slate-500 sm:text-sm">
                Manage your courses, pricing and enrollment.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus size={17} />
            Add Course
          </button>
        </div>

        {/* ERROR */}

        {error && !isModalOpen && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0 text-red-500 hover:text-red-700"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* STATS */}

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard
            label="Total Courses"
            value={stats.total}
            icon={<BookOpen size={19} />}
          />

          <StatCard
            label="Published"
            value={stats.published}
            icon={<CheckCircle2 size={19} />}
          />

          <StatCard
            label="Draft"
            value={stats.draft}
            icon={<Clock3 size={19} />}
          />

          <StatCard
            label="Archived"
            value={stats.archived}
            icon={<Archive size={19} />}
          />

          <StatCard
            label="Students"
            value={stats.students}
            icon={<Users size={19} />}
          />
        </div>

        {/* SEARCH + FILTER */}

        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search courses..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as "ALL" | CourseStatus)
              }
              className={`${inputClass} md:w-48`}
            >
              <option value="ALL">All Status</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        {/* COURSE LIST */}

        {loading ? (
          <div className="flex min-h-60 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 size={18} className="animate-spin" />
              Loading courses...
            </div>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="flex min-h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
              <BookOpen size={20} className="text-slate-500" />
            </div>

            <h3 className="text-sm font-semibold text-slate-900">
              No courses found
            </h3>

            <p className="mt-1 max-w-md text-xs text-slate-500">
              {search || statusFilter !== "ALL"
                ? "Try changing your search or filter."
                : "Create your first course to get started."}
            </p>

            {!search && statusFilter === "ALL" && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus size={15} />
                Create Course
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCourses.map((course) => (
              <div key={course._id} className="relative">
                <CourseRow
                  course={course}
                  onEdit={openEditModal}
                  onDelete={handleDelete}
                  onAttendance={setAttendanceCourse}
                  onSyllabus={handleSyllabus}
                />

                {deletingId === course._id && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur-[1px]">
                    <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm">
                      <Loader2 size={15} className="animate-spin" />
                      Deleting...
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* RESULT COUNT */}

        {!loading && courses.length > 0 && (
          <div className="mt-4 text-xs text-slate-400">
            Showing {filteredCourses.length} of {courses.length} courses
          </div>
        )}
      </div>

      {/* ===================================================
          CREATE / EDIT MODAL
      =================================================== */}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* MODAL HEADER */}

            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingCourse ? "Edit Course" : "Create Course"}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  {editingCourse
                    ? "Update course details."
                    : "Add a new course to your platform."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={19} />
              </button>
            </div>

            {/* MODAL BODY */}

            <form onSubmit={handleSubmit} className="overflow-y-auto">
              <div className="space-y-7 p-5 sm:p-6">
                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                {/* BASIC INFORMATION */}
                <section>
                  <SectionTitle
                    title="Basic Information"
                    description="Enter the main details of the course."
                  />

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <FormField label="Course Title" required>
                        <input
                          type="text"
                          value={form.title}
                          onChange={(event) => {
                            const title = event.target.value;

                            updateForm("title", title);

                            if (!editingCourse) {
                              updateForm("slug", generateSlug(title));
                            }
                          }}
                          placeholder="e.g. Full Stack Web Development"
                          className={inputClass}
                        />
                      </FormField>
                    </div>

                    <FormField label="Slug" required>
                      <input
                        type="text"
                        value={form.slug}
                        onChange={(event) =>
                          updateForm("slug", generateSlug(event.target.value))
                        }
                        placeholder="full-stack-web-development"
                        className={inputClass}
                      />
                    </FormField>

                    <FormField label="Short Description">
                      <input
                        type="text"
                        value={form.shortDescription}
                        onChange={(event) =>
                          updateForm("shortDescription", event.target.value)
                        }
                        placeholder="Short course summary"
                        className={inputClass}
                      />
                    </FormField>

                    <div className="md:col-span-2">
                      <FormField label="Description">
                        <textarea
                          rows={5}
                          value={form.description}
                          onChange={(event) =>
                            updateForm("description", event.target.value)
                          }
                          placeholder="Describe what students will learn..."
                          className={`${inputClass} resize-none`}
                        />
                      </FormField>
                    </div>
                  </div>
                </section>

                {/* COURSE SETTINGS */}
                <section>
                  <SectionTitle
                    title="Course Settings"
                    description="Configure the course level, type and duration."
                  />

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <FormField label="Level">
                      <select
                        value={form.level}
                        onChange={(event) =>
                          updateForm("level", event.target.value as CourseLevel)
                        }
                        className={inputClass}
                      >
                        <option value="BEGINNER">Beginner</option>
                        <option value="INTERMEDIATE">Intermediate</option>
                        <option value="ADVANCED">Advanced</option>
                      </select>
                    </FormField>

                    <FormField label="Course Type">
                      <select
                        value={form.courseType}
                        onChange={(event) =>
                          updateForm("courseType", event.target.value as CourseType)
                        }
                        className={inputClass}
                      >
                        <option value="ONLINE">Online</option>
                        <option value="OFFLINE">Offline</option>
                        <option value="LIVE">Live</option>
                        <option value="HYBRID">Hybrid</option>
                      </select>
                    </FormField>

                    <FormField label="Duration">
                      <input
                        type="number"
                        min="0"
                        value={form.durationValue}
                        onChange={(event) =>
                          updateForm(
                            "durationValue",
                            Number(event.target.value)
                          )
                        }
                        placeholder="10"
                        className={inputClass}
                      />
                    </FormField>

                    <FormField label="Duration Unit">
                      <select
                        value={form.durationUnit}
                        onChange={(event) =>
                          updateForm("durationUnit", event.target.value as DurationUnit)
                        }
                        className={inputClass}
                      >
                        <option value="HOURS">Hours</option>
                        <option value="DAYS">Days</option>
                        <option value="WEEKS">Weeks</option>
                        <option value="MONTHS">Months</option>
                      </select>
                    </FormField>
                  </div>

                  {/* CLASS DAYS */}

                  <div className="mt-5">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-sm font-medium text-slate-700">
                        Class days
                      </label>

                      <div className="flex gap-3 text-xs font-medium text-slate-600">
                        <button
                          type="button"
                          onClick={() =>
                            setClassDays(["MON", "TUE", "WED", "THU", "FRI"])
                          }
                          className="hover:text-slate-900 hover:underline"
                        >
                          Weekdays
                        </button>

                        <button
                          type="button"
                          onClick={() => setClassDays(["SAT", "SUN"])}
                          className="hover:text-slate-900 hover:underline"
                        >
                          Weekends
                        </button>

                        <button
                          type="button"
                          onClick={() => setClassDays([])}
                          className="hover:text-slate-900 hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div
                      role="group"
                      aria-label="Class days"
                      className="flex flex-wrap gap-2"
                    >
                      {WEEKDAYS.map((day) => {
                        const selected = form.classDays.includes(day.value);

                        return (
                          <button
                            key={day.value}
                            type="button"
                            aria-pressed={selected}
                            title={day.label}
                            onClick={() => toggleClassDay(day.value)}
                            className={`h-10 min-w-[3.25rem] rounded-xl border px-3 text-sm font-medium transition ${
                              selected
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {day.short}
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      {form.classDays.length > 0
                        ? `Classes are held on ${formatClassDays(
                            form.classDays
                          )}.`
                        : "Select the days of the week when classes are held."}
                    </p>
                  </div>
                </section>

                {/* PRICING */}
                <section>
                  <SectionTitle
                    title="Pricing & Enrollment"
                    description="Set the course price and enrollment limits."
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="Price">
                      <input
                        type="number"
                        min="0"
                        value={form.price}
                        disabled={form.isFree}
                        onChange={(event) =>
                          updateForm("price", Number(event.target.value))
                        }
                        placeholder="999"
                        className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100`}
                      />
                    </FormField>

                    <FormField label="Enrollment Limit">
                      <input
                        type="number"
                        min="0"
                        value={form.enrollmentLimit ?? ""}
                        onChange={(event) => {
                          const value = event.target.value;

                          updateForm(
                            "enrollmentLimit",
                            value ? Number(value) : null
                          );
                        }}
                        placeholder="Leave empty for unlimited"
                        className={inputClass}
                      />
                    </FormField>

                    <ToggleRow
                      title="Free Course"
                      description="Allow students to enroll for free."
                      checked={form.isFree}
                      onChange={() => updateForm("isFree", !form.isFree)}
                    />

                    <ToggleRow
                      title="Certificate"
                      description="Enable certificate for this course."
                      checked={form.certificateEnabled}
                      onChange={() =>
                        updateForm(
                          "certificateEnabled",
                          !form.certificateEnabled
                        )
                      }
                    />
                  </div>
                </section>

                {/* STATUS */}
                <section>
                  <SectionTitle
                    title="Publishing"
                    description="Control the visibility of this course."
                  />

                  <div className="max-w-sm">
                    <FormField label="Status">
                      <select
                        value={form.status}
                        onChange={(event) =>
                          updateForm("status", event.target.value as CourseStatus)
                        }
                        className={inputClass}
                      >
                        <option value="DRAFT">Draft</option>
                        <option value="PUBLISHED">Published</option>
                        <option value="ARCHIVED">Archived</option>
                      </select>
                    </FormField>
                  </div>
                </section>
              </div>

              {/* MODAL FOOTER */}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}

                  {editingCourse
                    ? saving
                      ? "Updating..."
                      : "Update Course"
                    : saving
                    ? "Creating..."
                    : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================
          ATTENDANCE MODAL
      =================================================== */}
   


    {isSyllabusModalOpen && selectedCourse && (
        <SyllabusModal
          course={selectedCourse}
          onClose={() => {
            setIsSyllabusModalOpen(false);
            setSelectedCourse(null);
          }}
        />
      )}
      {attendanceCourse && (
        <AttendanceCalendarModal
          course={attendanceCourse}
          onClose={() => setAttendanceCourse(null)}
        />
      )}
    </div>
  );
}