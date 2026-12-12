
"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Users, UserCheck, UserMinus, Wallet, Search, Plus, MoreHorizontal,
  Pencil, Trash2, X, CalendarDays, ChevronLeft, ChevronRight,
  Loader2, RefreshCw, Mail, Briefcase, Building2, IndianRupee,
  Clock, ClipboardCheck, MapPin, Eye, EyeOff,
} from "lucide-react";
import api from "@/lib/axios";

type EmployeeStatus = "Active" | "On Leave" | "Inactive";
type AttendanceStatus = "Present" | "Absent" | "Late" | "Leave";

type Employee = {
  _id: string;
  employeeCode: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  department: string;
  salary: number;
  joiningDate: string;
  status: EmployeeStatus;
  address: string;
};

type Attendance = {
  _id: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: AttendanceStatus;
  remarks: string;
};

type VisitStatus = "PLANNED" | "VISITED" | "NOT_VISITED";

type SchoolVisit = {
  _id: string;
  employeeId: string;
  schoolId: string;
  classId?: string | null;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: VisitStatus;
  remarks?: string;
  schoolName?: string;
  className?: string;
};

type VisitSchool = {
  _id: string;
  schoolName: string;
  schoolCode?: string;
  place?: string;
  status?: string;
  classes: { _id: string; className: string; section?: string }[];
};

const visitStatusStyle: Record<VisitStatus, string> = {
  VISITED: "bg-emerald-50 text-emerald-700",
  PLANNED: "bg-blue-50 text-blue-700",
  NOT_VISITED: "bg-red-50 text-red-700",
};

const visitStatusLabel: Record<VisitStatus, string> = {
  VISITED: "Visited",
  PLANNED: "Planned",
  NOT_VISITED: "Not visited",
};

/* First and last day of a month such as "2026-12" */
const monthRange = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();

  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
};

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  role: "",
  department: "",
  salary: "",
  joiningDate: "",
  status: "Active" as EmployeeStatus,
  address: "",
  password: "",
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);

const formatDate = (date: string) => {
  if (!date) return "Not provided";

  const parsed = new Date(`${date}T12:00:00`);

  if (Number.isNaN(parsed.getTime())) {
    return "Not provided";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const errorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

const employeeStatusStyle: Record<EmployeeStatus, string> = {
  Active: "bg-emerald-50 text-emerald-700",
  "On Leave": "bg-amber-50 text-amber-700",
  Inactive: "bg-gray-100 text-gray-600",
};

const attendanceStyle: Record<AttendanceStatus, string> = {
  Present: "bg-emerald-100 text-emerald-700",
  Absent: "bg-red-100 text-red-700",
  Late: "bg-amber-100 text-amber-700",
  Leave: "bg-blue-100 text-blue-700",
};

const attendanceDot: Record<AttendanceStatus, string> = {
  Present: "bg-emerald-500",
  Absent: "bg-red-500",
  Late: "bg-amber-500",
  Leave: "bg-blue-500",
};

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  const [attendanceEmployee, setAttendanceEmployee] = useState<Employee | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSaving, setAttendanceSaving] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [currentDate, setCurrentDate] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [calendarMonth, setCalendarMonth] = useState<Date | null>(null);

  const [attendanceForm, setAttendanceForm] = useState({
    date: "",
    checkIn: "09:00",
    checkOut: "17:00",
    status: "Present" as AttendanceStatus,
    remarks: "",
  });

  const [schools, setSchools] = useState<VisitSchool[]>([]);
  const [visitEmployee, setVisitEmployee] = useState<Employee | null>(null);
  const [visits, setVisits] = useState<SchoolVisit[]>([]);
  const [visitsLoading, setVisitsLoading] = useState(false);
  const [visitsSaving, setVisitsSaving] = useState(false);
  const [visitsError, setVisitsError] = useState("");
  const [visitMonth, setVisitMonth] = useState("");
  const [visitForm, setVisitForm] = useState({
    date: "",
    schoolId: "",
    classId: "",
    status: "VISITED" as VisitStatus,
    remarks: "",
  });

  // Read the current date only after the component mounts. This keeps
  // the server prerender deterministic and avoids Next.js prerender errors.
  useEffect(() => {
    const date = today();
    const now = new Date();

    setCurrentDate(date);
    setSelectedDate(date);
    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setAttendanceForm((previous) => ({ ...previous, date }));
    setVisitMonth(date.slice(0, 7));
    setVisitForm((previous) => ({ ...previous, date }));
  }, []);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const response = await api.get("/employees");
      setEmployees(response.data.employees || []);
    } catch (error) {
      setPageError(errorMessage(error, "Unable to load employees."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  // Schools are needed for the school visit log.
  useEffect(() => {
    api
      .get("/schools")
      .then((response) => setSchools(response.data?.schools || []))
      .catch(() => setSchools([]));
  }, []);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return employees;

    return employees.filter((e) =>
      [e.employeeCode, e.name, e.email, e.role, e.department, e.phone]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [employees, search]);

  const activeCount = employees.filter((e) => e.status === "Active").length;
  const leaveCount = employees.filter((e) => e.status === "On Leave").length;

  const payroll = employees
    .filter((e) => e.status !== "Inactive")
    .reduce((sum, e) => sum + Number(e.salary || 0), 0);

  const stats = [
    { label: "Total Employees", value: employees.length, icon: Users, color: "bg-blue-50 text-blue-600" },
    { label: "Active Employees", value: activeCount, icon: UserCheck, color: "bg-emerald-50 text-emerald-600" },
    { label: "On Leave", value: leaveCount, icon: UserMinus, color: "bg-amber-50 text-amber-600" },
    { label: "Monthly Payroll", value: formatCurrency(payroll), icon: Wallet, color: "bg-purple-50 text-purple-600" },
  ];

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowPassword(false);
    setModalOpen(true);
    setMenuId(null);
  };

  const openEdit = (employee: Employee) => {
    setEditing(employee);

    setForm({
      name: employee.name || "",
      email: employee.email || "",
      phone: employee.phone || "",
      role: employee.role || "",
      department: employee.department || "",
      salary: String(employee.salary ?? ""),
      joiningDate: employee.joiningDate || "",
      status: employee.status || "Active",
      address: employee.address || "",
      password: "",
    });

    setShowPassword(false);
    setModalOpen(true);
    setMenuId(null);
  };

  const closeForm = () => {
    if (saving) return;

    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };

  // Create includes joiningDate.
  // Update deliberately excludes joiningDate.
  const submitEmployee = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const salary = Number(form.salary);

    if (!Number.isFinite(salary) || salary < 0) {
      alert("Enter a valid salary.");
      return;
    }

    setSaving(true);

    try {
      if (editing) {
        if (form.password && form.password.length < 8) {
          alert("Password must contain at least 8 characters.");
          return;
        }

        const {
          joiningDate,
          password,
          ...updatePayload
        } = form;

        await api.put(`/employees/${editing._id}`, {
          ...updatePayload,
          salary,
          ...(password ? { password } : {}),
        });
      } else {
        if (form.password.length < 8) {
          alert("Password must contain at least 8 characters.");
          return;
        }

        await api.post("/employees", {
          ...form,
          salary,
        });
      }

      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);

      await fetchEmployees();
    } catch (error) {
      alert(errorMessage(error, "Unable to save employee."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);

    try {
      await api.delete(`/employees/${deleteTarget._id}`);
      setDeleteTarget(null);
      await fetchEmployees();
    } catch (error) {
      alert(errorMessage(error, "Unable to delete employee."));
    } finally {
      setDeleting(false);
    }
  };

  const { monthStart, monthEnd } = useMemo(() => {
    if (!calendarMonth) {
      return { monthStart: null, monthEnd: null };
    }

    return {
      monthStart: new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth(),
        1
      ),
      monthEnd: new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() + 1,
        0
      ),
    };
  }, [calendarMonth]);

  const fetchAttendance = useCallback(async () => {
    if (!attendanceEmployee || !monthStart || !monthEnd) return;

    setAttendanceLoading(true);
    setAttendanceError("");

    try {
      const response = await api.get(
        `/employees/${attendanceEmployee._id}/attendance`,
        { params: { from: monthStart, to: monthEnd } }
      );

      setAttendance(response.data.attendance || []);
    } catch (error) {
      setAttendanceError(errorMessage(error, "Unable to load attendance."));
    } finally {
      setAttendanceLoading(false);
    }
  }, [attendanceEmployee, monthStart, monthEnd]);

  useEffect(() => {
    if (attendanceEmployee && calendarMonth) fetchAttendance();
  }, [attendanceEmployee, calendarMonth, fetchAttendance]);

  const attendanceMap = useMemo(() => {
    const map: Record<string, Attendance> = {};

    attendance.forEach((item) => {
      map[item.date] = item;
    });

    return map;
  }, [attendance]);

  const counts = {
    Present: attendance.filter((a) => a.status === "Present").length,
    Absent: attendance.filter((a) => a.status === "Absent").length,
    Late: attendance.filter((a) => a.status === "Late").length,
    Leave: attendance.filter((a) => a.status === "Leave").length,
  };

  const calendarDays = useMemo(() => {
    if (!calendarMonth) return [];

    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days: (Date | null)[] = Array(firstDay).fill(null);

    for (let day = 1; day <= totalDays; day++) {
      days.push(new Date(year, month, day));
    }

    while (days.length % 7) {
      days.push(null);
    }

    return days;
  }, [calendarMonth]);

  const openAttendance = (employee: Employee) => {
    setAttendanceEmployee(employee);
    setAttendance([]);
    setCalendarMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    setSelectedDate(today());

    setAttendanceForm({
      date: today(),
      checkIn: "09:00",
      checkOut: "17:00",
      status: "Present",
      remarks: "",
    });

    setAttendanceError("");
    setMenuId(null);
  };

  // ==========================================
  // SCHOOL VISITS
  // ==========================================

  const loadVisits = useCallback(
    async (employeeId: string, month: string) => {
      const { from, to } = monthRange(month);

      setVisitsLoading(true);
      setVisitsError("");

      try {
        const response = await api.get("/school-visits", {
          params: { employeeId, from, to },
        });

        setVisits(response.data?.visits || []);
      } catch (error) {
        setVisitsError(
          errorMessage(error, "Unable to load school visits.")
        );
      } finally {
        setVisitsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (visitEmployee) loadVisits(visitEmployee._id, visitMonth);
  }, [visitEmployee, visitMonth, loadVisits]);

  const openVisits = (employee: Employee) => {
    const month = today().slice(0, 7);

    setVisitEmployee(employee);
    setVisits([]);
    setVisitsError("");
    setVisitMonth(month);

    setVisitForm({
      date: today(),
      schoolId: "",
      classId: "",
      status: "VISITED",
      remarks: "",
    });

    setMenuId(null);
  };

  const saveVisit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!visitEmployee) return;

    if (!visitForm.schoolId) {
      setVisitsError("Please select a school.");
      return;
    }

    setVisitsSaving(true);
    setVisitsError("");

    try {
      await api.post("/school-visits", {
        employeeId: visitEmployee._id,
        schoolId: visitForm.schoolId,
        classId: visitForm.classId || undefined,
        date: visitForm.date,
        status: visitForm.status,
        remarks: visitForm.remarks,
      });

      const month = visitForm.date.slice(0, 7);

      setVisitForm((previous) => ({
        ...previous,
        schoolId: "",
        classId: "",
        remarks: "",
      }));

      if (month !== visitMonth) setVisitMonth(month);
      else await loadVisits(visitEmployee._id, month);
    } catch (error) {
      setVisitsError(
        errorMessage(error, "Unable to save school visit.")
      );
    } finally {
      setVisitsSaving(false);
    }
  };

  const removeVisit = async (id: string) => {
    if (!visitEmployee) return;

    try {
      await api.delete(`/school-visits/${id}`);
      await loadVisits(visitEmployee._id, visitMonth);
    } catch (error) {
      setVisitsError(
        errorMessage(error, "Unable to delete school visit.")
      );
    }
  };

  const visitSchool = schools.find(
    (item) => item._id === visitForm.schoolId
  );

  const selectDate = (date: string) => {
    setSelectedDate(date);

    const record = attendanceMap[date];

    setAttendanceForm(
      record
        ? {
            date: record.date,
            checkIn: record.checkIn || "",
            checkOut: record.checkOut || "",
            status: record.status,
            remarks: record.remarks || "",
          }
        : {
            date,
            checkIn: "09:00",
            checkOut: "17:00",
            status: "Present",
            remarks: "",
          }
    );
  };

  const saveAttendance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!attendanceEmployee) return;

    if (
      ["Absent", "Leave"].includes(attendanceForm.status) &&
      (attendanceForm.checkIn || attendanceForm.checkOut)
    ) {
      alert("Absent or Leave cannot have check-in or check-out times.");
      return;
    }

    setAttendanceSaving(true);
    setAttendanceError("");

    try {
      await api.post(
        `/employees/${attendanceEmployee._id}/attendance`,
        attendanceForm
      );

      setSelectedDate(attendanceForm.date);
      await fetchAttendance();
    } catch (error) {
      setAttendanceError(errorMessage(error, "Unable to save attendance."));
    } finally {
      setAttendanceSaving(false);
    }
  };

  const changeAttendanceStatus = (status: AttendanceStatus) => {
    setAttendanceForm((previous) => ({
      ...previous,
      status,
      checkIn: status === "Absent" || status === "Leave" ? "" : "09:00",
      checkOut: status === "Absent" || status === "Leave" ? "" : "17:00",
    }));
  };

  const monthLabel = calendarMonth
    ? calendarMonth.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      })
    : "";

  // Joining Date is added to this list only in Add mode.
  // It cannot appear in the Edit Employee modal.
  const employeeFields = [
    { label: "Employee Name *", key: "name", required: true },
    { label: "Email Address", key: "email", type: "email" },
    { label: "Phone Number", key: "phone" },
    { label: "Job Role *", key: "role", required: true },
    { label: "Department *", key: "department", required: true },
    {
      label: "Monthly Salary (₹) *",
      key: "salary",
      type: "number",
      required: true,
    },
    ...(!editing
      ? [{ label: "Joining Date", key: "joiningDate", type: "date" }]
      : []),
    {
      label: editing ? "New Password" : "Login Password *",
      key: "password",
      type: "password",
      required: !editing,
    },
  ];

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your team, payroll and attendance.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchEmployees}
            className="rounded-lg border border-gray-200 bg-white p-2.5 text-gray-600 hover:bg-gray-50"
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>

          <button
            onClick={openAdd}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus size={17} />
            Add Employee
          </button>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {pageError}
          <button onClick={() => setPageError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
            >
              <div className={`rounded-lg p-2.5 ${item.color}`}>
                <Icon size={19} />
              </div>

              <div className="min-w-0">
                <p className="truncate text-xs text-gray-500">
                  {item.label}
                </p>
                <p className="mt-1 truncate text-lg font-bold text-gray-900">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Employee Directory */}
      <section className="overflow-visible rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">
              Employee Directory
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              {employees.length} team members
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
            <Search size={15} className="text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees..."
              className="w-44 bg-transparent text-sm outline-none sm:w-56"
            />
          </div>
        </div>

        <div className="overflow-x-auto min-h-[100vh]">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-5 py-3">Employee</th>
                <th className="px-4 py-3">Role / Department</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Salary</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Loader2 className="mx-auto animate-spin text-teal-600" />
                    <p className="mt-2 text-sm text-gray-500">
                      Loading employees...
                    </p>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-sm text-gray-500"
                  >
                    No employees found.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((employee) => (
                  <tr
                    key={employee._id}
                    className="transition hover:bg-gray-50/80"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-bold text-teal-700">
                          {initials(employee.name || "Employee")}
                        </div>

                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900">
                            {employee.name}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            {employee.employeeCode}
                            {employee.email ? ` · ${employee.email}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-800">
                        {employee.role || "—"}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {employee.department || "—"}
                      </p>
                    </td>

                    {/* Joining Date displayed in directory */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <CalendarDays
                          size={14}
                          className="shrink-0 text-gray-400"
                        />
                        <span className="whitespace-nowrap text-sm font-medium text-gray-700">
                          {formatDate(employee.joiningDate)}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-sm font-semibold text-gray-800">
                      {formatCurrency(employee.salary)}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          employeeStatusStyle[employee.status]
                        }`}
                      >
                        {employee.status}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openAttendance(employee)}
                          className="flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                        >
                          <CalendarDays size={14} />
                          Attendance
                        </button>

                        <button
                          onClick={() => openVisits(employee)}
                          className="flex items-center gap-1.5 rounded-lg bg-purple-50 px-2.5 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                        >
                          <MapPin size={14} />
                          Visits
                        </button>

                        <div className="relative">
                          <button
                            onClick={() =>
                              setMenuId(
                                menuId === employee._id
                                  ? null
                                  : employee._id
                              )
                            }
                            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                          >
                            <MoreHorizontal size={18} />
                          </button>

                          {menuId === employee._id && (
                            <div className="absolute right-0 top-9 z-30 w-36 rounded-lg border border-gray-100 bg-white py-1 shadow-lg">
                              <button
                                onClick={() => openEdit(employee)}
                                className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50"
                              >
                                <Pencil size={14} />
                                Edit
                              </button>

                              <button
                                onClick={() => {
                                  setDeleteTarget(employee);
                                  setMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
          Showing {filteredEmployees.length} of {employees.length} employees
        </div>
      </section>

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3"
          onMouseDown={(e) =>
            e.target === e.currentTarget && closeForm()
          }
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <div>
                <h2 className="font-bold text-gray-900">
                  {editing ? "Edit Employee" : "Add Employee"}
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Enter employee details.
                </p>
              </div>

              <button
                onClick={closeForm}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submitEmployee}>
              <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
                {employeeFields.map((field) => (
                  <div key={field.key}>
                    <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                      {field.label}
                    </label>

                    <div className="relative">
                      <input
                        type={
                          field.key === "password" && showPassword
                            ? "text"
                            : field.type || "text"
                        }
                        required={field.required}
                        min={field.type === "number" ? "0" : undefined}
                        minLength={field.key === "password" ? 8 : undefined}
                        value={form[field.key as keyof typeof form]}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            [field.key]: e.target.value,
                          })
                        }
                        className={`w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 ${
                          field.key === "password" ? "pr-10" : ""
                        }`}
                      />

                      {field.key === "password" && (
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          title={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Employment Status
                  </label>

                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as EmployeeStatus,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  >
                    <option>Active</option>
                    <option>On Leave</option>
                    <option>Inactive</option>
                  </select>
                </div>

                <p className="text-[11px] text-gray-500 sm:col-span-2">
                  {editing
                    ? "Leave the password blank to keep the current password."
                    : "The employee uses the email or employee code and this password to log in. Minimum 8 characters."}
                </p>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                    Address
                  </label>

                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        address: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm"
                >
                  Cancel
                </button>

                <button
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 size={15} className="animate-spin" />
                  )}
                  {editing ? "Update Employee" : "Save Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance Calendar */}
      {attendanceEmployee && calendarMonth && currentDate && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-2 sm:p-4"
          onMouseDown={(e) =>
            e.target === e.currentTarget &&
            setAttendanceEmployee(null)
          }
        >
          <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
              <div>
                <h2 className="font-bold text-gray-900">
                  Attendance Calendar
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  {attendanceEmployee.name} · {attendanceEmployee.employeeCode}
                </p>
              </div>

              <button
                onClick={() => setAttendanceEmployee(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5">
              {/* Attendance Summary */}
              <div className="mb-4 grid grid-cols-4 gap-2">
                {(
                  ["Present", "Absent", "Late", "Leave"] as AttendanceStatus[]
                ).map((status) => (
                  <div
                    key={status}
                    className={`rounded-lg px-3 py-2.5 ${attendanceStyle[status]}`}
                  >
                    <p className="text-[11px] font-medium">{status}</p>
                    <p className="mt-0.5 text-xl font-bold">
                      {counts[status]}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_0.8fr]">
                {/* Calendar */}
                <div className="rounded-xl border border-gray-100 p-3 sm:p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900">
                      {monthLabel}
                    </h3>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() =>
                          setCalendarMonth(
                            new Date(
                              calendarMonth.getFullYear(),
                              calendarMonth.getMonth() - 1,
                              1
                            )
                          )
                        }
                        className="rounded-md border border-gray-200 p-1.5 hover:bg-gray-50"
                      >
                        <ChevronLeft size={16} />
                      </button>

                      <button
                        onClick={() => {
                          setCalendarMonth(
                            new Date(
                              new Date().getFullYear(),
                              new Date().getMonth(),
                              1
                            )
                          );
                          selectDate(today());
                        }}
                        className="rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium hover:bg-gray-50"
                      >
                        Today
                      </button>

                      <button
                        onClick={() =>
                          setCalendarMonth(
                            new Date(
                              calendarMonth.getFullYear(),
                              calendarMonth.getMonth() + 1,
                              1
                            )
                          )
                        }
                        className="rounded-md border border-gray-200 p-1.5 hover:bg-gray-50"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>

                  {attendanceError && (
                    <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                      {attendanceError}
                    </p>
                  )}

                  {attendanceLoading && (
                    <p className="mb-2 flex items-center gap-2 text-xs text-teal-700">
                      <Loader2 size={13} className="animate-spin" />
                      Loading attendance...
                    </p>
                  )}

                  <div className="grid grid-cols-7 gap-1">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                      (day) => (
                        <div
                          key={day}
                          className="py-2 text-center text-[11px] font-semibold text-gray-400"
                        >
                          {day}
                        </div>
                      )
                    )}

                    {calendarDays.map((date, index) => {
                      if (!date) {
                        return (
                          <div
                            key={`empty-${index}`}
                            className="min-h-[52px] sm:min-h-[66px]"
                          />
                        );
                      }

                      const dateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

                      const record = attendanceMap[dateString];
                      const isSelected = selectedDate === dateString;
                      const isToday = currentDate === dateString;
                      const future = dateString > currentDate;

                      return (
                        <button
                          key={dateString}
                          disabled={future}
                          onClick={() => selectDate(dateString)}
                          className={`flex min-h-[52px] flex-col items-center rounded-lg border p-1.5 transition sm:min-h-[66px] ${
                            isSelected
                              ? "border-teal-500 bg-teal-50 ring-1 ring-teal-200"
                              : "border-gray-100 hover:border-gray-300 hover:bg-gray-50"
                          } ${future ? "cursor-not-allowed opacity-35" : ""}`}
                        >
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                              isToday
                                ? "bg-teal-600 text-white"
                                : "text-gray-700"
                            }`}
                          >
                            {date.getDate()}
                          </span>

                          {record && (
                            <span
                              className={`mt-1.5 h-2 w-2 rounded-full ${attendanceDot[record.status]}`}
                            />
                          )}

                          {record && (
                            <span className="mt-0.5 hidden text-[9px] text-gray-500 sm:block">
                              {record.status}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 border-t border-gray-100 pt-3">
                    {(
                      ["Present", "Absent", "Late", "Leave"] as AttendanceStatus[]
                    ).map((status) => (
                      <span
                        key={status}
                        className="flex items-center gap-1.5 text-[10px] text-gray-500"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${attendanceDot[status]}`}
                        />
                        {status}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Attendance Details */}
                <div className="rounded-xl border border-gray-100 p-4">
                  <h3 className="text-sm font-bold text-gray-900">
                    Attendance Details
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
                      "en-IN",
                      {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      }
                    )}
                  </p>

                  {attendanceMap[selectedDate] && (
                    <div className="mt-3 rounded-lg bg-gray-50 p-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                          attendanceStyle[attendanceMap[selectedDate].status]
                        }`}
                      >
                        {attendanceMap[selectedDate].status}
                      </span>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-[10px] text-gray-400">
                            Check In
                          </p>
                          <p className="mt-1 text-sm font-semibold">
                            {attendanceMap[selectedDate].checkIn || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] text-gray-400">
                            Check Out
                          </p>
                          <p className="mt-1 text-sm font-semibold">
                            {attendanceMap[selectedDate].checkOut || "—"}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <form
                    onSubmit={saveAttendance}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        Status
                      </label>

                      <select
                        value={attendanceForm.status}
                        onChange={(e) =>
                          changeAttendanceStatus(
                            e.target.value as AttendanceStatus
                          )
                        }
                        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                      >
                        <option value="Present">Present</option>
                        <option value="Late">Late</option>
                        <option value="Absent">Absent</option>
                        <option value="Leave">Leave</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-600">
                          Check In
                        </label>

                        <input
                          type="time"
                          disabled={["Absent", "Leave"].includes(
                            attendanceForm.status
                          )}
                          value={attendanceForm.checkIn}
                          onChange={(e) =>
                            setAttendanceForm({
                              ...attendanceForm,
                              checkIn: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-gray-200 px-2 py-2.5 text-sm disabled:bg-gray-50"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-600">
                          Check Out
                        </label>

                        <input
                          type="time"
                          disabled={["Absent", "Leave"].includes(
                            attendanceForm.status
                          )}
                          value={attendanceForm.checkOut}
                          onChange={(e) =>
                            setAttendanceForm({
                              ...attendanceForm,
                              checkOut: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-gray-200 px-2 py-2.5 text-sm disabled:bg-gray-50"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        Remarks
                      </label>

                      <textarea
                        rows={2}
                        value={attendanceForm.remarks}
                        onChange={(e) =>
                          setAttendanceForm({
                            ...attendanceForm,
                            remarks: e.target.value,
                          })
                        }
                        placeholder="Optional note..."
                        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                      />
                    </div>

                    {attendanceError && (
                      <p className="text-xs text-red-600">
                        {attendanceError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={
                        attendanceSaving || !currentDate || selectedDate > currentDate
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      {attendanceSaving ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <ClipboardCheck size={15} />
                      )}

                      {attendanceMap[selectedDate]
                        ? "Update Attendance"
                        : "Save Attendance"}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* School Visits */}
      {visitEmployee && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 p-2 sm:p-4"
          onMouseDown={(e) =>
            e.target === e.currentTarget && setVisitEmployee(null)
          }
        >
          <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3.5">
              <div>
                <h2 className="font-bold text-gray-900">School Visits</h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  {visitEmployee.name} · {visitEmployee.employeeCode}
                </p>
              </div>

              <button
                onClick={() => setVisitEmployee(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[0.9fr_1.1fr]">
              {/* Add visit */}
              <form
                onSubmit={saveVisit}
                className="space-y-3 rounded-xl border border-gray-100 p-4"
              >
                <h3 className="text-sm font-bold text-gray-900">
                  Add school visit
                </h3>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Date
                  </label>
                  <input
                    required
                    type="date"
                    max={currentDate}
                    value={visitForm.date}
                    onChange={(e) =>
                      setVisitForm({ ...visitForm, date: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    School
                  </label>
                  <select
                    required
                    value={visitForm.schoolId}
                    onChange={(e) =>
                      setVisitForm({
                        ...visitForm,
                        schoolId: e.target.value,
                        classId: "",
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  >
                    <option value="">Select a school</option>
                    {schools
                      .filter((item) => item.status !== "INACTIVE")
                      .map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.schoolName}
                          {item.place ? ` - ${item.place}` : ""}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Class
                  </label>
                  <select
                    value={visitForm.classId}
                    onChange={(e) =>
                      setVisitForm({ ...visitForm, classId: e.target.value })
                    }
                    disabled={!visitSchool || visitSchool.classes.length === 0}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 disabled:bg-gray-50"
                  >
                    <option value="">
                      {visitSchool && visitSchool.classes.length === 0
                        ? "No classes in this school"
                        : "No class"}
                    </option>
                    {visitSchool?.classes.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.className} {item.section}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Status
                  </label>
                  <select
                    value={visitForm.status}
                    onChange={(e) =>
                      setVisitForm({
                        ...visitForm,
                        status: e.target.value as VisitStatus,
                      })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
                  >
                    <option value="VISITED">Visited</option>
                    <option value="PLANNED">Planned</option>
                    <option value="NOT_VISITED">Not visited</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={visitForm.remarks}
                    onChange={(e) =>
                      setVisitForm({ ...visitForm, remarks: e.target.value })
                    }
                    placeholder="Optional note..."
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-500"
                  />
                </div>

                {visitsError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                    {visitsError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={visitsSaving}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {visitsSaving && (
                    <Loader2 size={15} className="animate-spin" />
                  )}
                  Save Visit
                </button>
              </form>

              {/* Visit list */}
              <div className="rounded-xl border border-gray-100 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-gray-900">
                    Visits
                  </h3>

                  <input
                    type="month"
                    value={visitMonth}
                    onChange={(e) => setVisitMonth(e.target.value)}
                    className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700"
                  />
                </div>

                {visitsLoading ? (
                  <p className="mt-4 flex items-center gap-2 text-xs text-teal-700">
                    <Loader2 size={13} className="animate-spin" />
                    Loading visits...
                  </p>
                ) : visits.length === 0 ? (
                  <p className="mt-4 text-sm text-gray-500">
                    No school visits in this month.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-gray-100">
                    {visits.map((visit) => (
                      <li
                        key={visit._id}
                        className="flex items-start justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gray-900">
                            <MapPin size={13} className="text-gray-400" />
                            {visit.schoolName || "School"}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                visitStatusStyle[visit.status]
                              }`}
                            >
                              {visitStatusLabel[visit.status]}
                            </span>
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            {formatDate(visit.date)}
                            {visit.className ? ` · ${visit.className}` : ""}
                          </p>

                          {visit.remarks && (
                            <p className="mt-1 text-xs text-gray-500">
                              {visit.remarks}
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => removeVisit(visit._id)}
                          title="Delete visit"
                          className="shrink-0 rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <Trash2 size={20} />
            </div>

            <h2 className="mt-3 font-bold text-gray-900">
              Delete Employee?
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Delete {deleteTarget.name}? Their attendance history will be preserved.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>

              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {deleting && (
                  <Loader2 size={14} className="animate-spin" />
                )}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
