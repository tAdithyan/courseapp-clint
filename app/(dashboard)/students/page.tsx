
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/lib/axios";

import {
  Users,
  Plus,
  Search,
  Phone,
  Mail,
  MoreHorizontal,
  X,
  Pencil,
  Trash2,
  Eye,
  Loader2,
  RefreshCw,
  GraduationCap,
  CheckCircle,
  UserX,
  CalendarDays,
  CreditCard,
  IndianRupee,
  Receipt,
  BookOpen,
  ChevronRight,
  Clock,
  AlertCircle,
} from "lucide-react";

/* =========================================================
   TYPES
========================================================= */

type StudentStatus = "Active" | "Completed" | "Inactive";
type StudentType = "COMPANY" | "SCHOOL";

interface Student {
  _id: string;
  studentCode: string;
  name: string;
  email: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  schoolName: string;
  studentType?: StudentType;
  schoolId?: string | null;
  courseName: string;
  admissionDate: string;
  enrolledCourses: string[];
  status: StudentStatus;
  address: string;
  createdAt?: string;
}

interface StudentFormData {
  studentCode: string;
  name: string;
  email: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  schoolName: string;
  courseName: string;
  admissionDate: string;
  status: StudentStatus;
  address: string;
}

interface Course {
  _id: string;
  title: string;
  slug: string;
  description?: string;
  shortDescription?: string;
  level?: string;
  courseType?: string;
  status?: string;
  students?: string[];
  duration?: {
    value?: number;
    unit?: string;
  };
  price?: number;
  isFree?: boolean;
  certificateEnabled?: boolean;
  enrollmentLimit?: number | null;
  expectedCompletionDate?: string | null;
  completedDate?: string | null;
}

type StudentCourse = Course;

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message?: string;
}

interface AssignedCourse {
  _id: string;
  title: string;
}

interface AssignCoursesResponse {
  message?: string;
  assignedCourses?: AssignedCourse[];
  alreadyAssigned?: string[];
}

type PaymentMethod =
  | "CASH"
  | "UPI"
  | "CARD"
  | "BANK_TRANSFER"
  | "RAZORPAY"
  | "OTHER";

type InstallmentStatus =
  | "PAID"
  | "PENDING"
  | "PARTIAL"
  | "OVERDUE"
  | "FAILED"
  | "REFUNDED";

interface CourseInstallment {
  _id: string;
  courseId: string;
  installmentNumber: number;
  amount: number;
  paidAmount: number;
  pendingAmount: number;
  dueDate: string;
  paidDate?: string | null;
  paymentMethod?: PaymentMethod | null;
  transactionId?: string;
  notes?: string;
  status: InstallmentStatus;
}

interface CoursePaymentSummary {
  courseFee: number;
  totalPaid: number;
  pendingAmount: number;
  totalInstallments: number;
  paidInstallments: number;
  partialInstallments: number;
  pendingInstallments: number;
  overdueInstallments: number;
  paymentProgress: number;
}

interface StudentCoursePaymentResponse {
  message?: string;
  summary?: CoursePaymentSummary;
  installments?: CourseInstallment[];
}

/* =========================================================
   INITIAL VALUES
========================================================= */

const emptyForm: StudentFormData = {
  studentCode: "",
  name: "",
  email: "",
  phone: "",
  guardianName: "",
  guardianPhone: "",
  schoolName: "",
  courseName: "",
  admissionDate: "",
  status: "Active",
  address: "",
};

function buildEmptySummary(courseFee = 0): CoursePaymentSummary {
  return {
    courseFee,
    totalPaid: 0,
    pendingAmount: courseFee,
    totalInstallments: 0,
    paidInstallments: 0,
    partialInstallments: 0,
    pendingInstallments: 0,
    overdueInstallments: 0,
    paymentProgress: 0,
  };
}

/* =========================================================
   HELPERS
========================================================= */

type CompletionState =
  | "Completed"
  | "Overdue"
  | "On track"
  | "No target date";

function getCompletionState(
  expected?: string | null,
  completed?: string | null
): CompletionState {
  if (completed) return "Completed";
  if (!expected) return "No target date";

  const today = new Date().toISOString().split("T")[0];

  return expected.substring(0, 10) < today ? "Overdue" : "On track";
}

function getCompletionStateClass(state: CompletionState) {
  switch (state) {
    case "Completed":
      return "bg-emerald-50 text-emerald-700 ring-emerald-100";
    case "Overdue":
      return "bg-red-50 text-red-700 ring-red-100";
    case "On track":
      return "bg-blue-50 text-blue-700 ring-blue-100";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function getErrorMessage(error: unknown, fallback: string) {
  const apiError = error as ApiError;

  return apiError?.response?.data?.message || apiError?.message || fallback;
}

function formatDate(date?: string | null) {
  if (!date) return "-";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCurrency(amount?: number) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

function getInstallmentStatusClass(status?: InstallmentStatus) {
  switch (status) {
    case "PAID":
      return "bg-emerald-50 text-emerald-700";
    case "PARTIAL":
      return "bg-blue-50 text-blue-700";
    case "OVERDUE":
    case "FAILED":
      return "bg-red-50 text-red-700";
    case "REFUNDED":
      return "bg-slate-100 text-slate-700";
    default:
      return "bg-orange-50 text-orange-700";
  }
}

function getInstallmentStatusIcon(status?: InstallmentStatus) {
  switch (status) {
    case "PAID":
      return <CheckCircle className="h-3.5 w-3.5" />;
    case "OVERDUE":
    case "FAILED":
      return <AlertCircle className="h-3.5 w-3.5" />;
    default:
      return <Clock className="h-3.5 w-3.5" />;
  }
}

function getStudentType(student: Student): StudentType {
  return (
    student.studentType ||
    (student.schoolId || student.schoolName?.trim() ? "SCHOOL" : "COMPANY")
  );
}

/* =========================================================
   PREMIUM TEAL SHARED STYLES
========================================================= */

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition-all duration-200 hover:border-slate-300 focus:border-[#1A7A6E] focus:ring-4 focus:ring-[#1A7A6E]/10";

const labelClass =
  "mb-2 block text-xs font-semibold tracking-wide text-slate-600";

const thClass =
  "whitespace-nowrap px-6 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500";

const secondaryBtn =
  "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98]";

const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A7A6E] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#1A7A6E]/20 transition-all hover:-translate-y-0.5 hover:bg-[#14665C] hover:shadow-[#1A7A6E]/30 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50";

const modalOverlay =
  "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-5";

const modalPanel =
  "w-full overflow-hidden rounded-3xl border border-white/60 bg-white shadow-2xl shadow-slate-950/20";

const iconBox =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1A7A6E]/10 text-[#1A7A6E]";

/* =========================================================
   REUSABLE MODAL HEADER
========================================================= */

function ModalHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 bg-white px-6 py-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-slate-900">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close modal"
        className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

/* =========================================================
   INFO COMPONENTS
========================================================= */

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className={iconBox}>{icon}</div>

      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <p className="mt-1 break-words text-sm font-semibold text-slate-800">
          {value?.trim() ? value : "-"}
        </p>
      </div>
    </div>
  );
}

function DetailsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <h3 className="mb-5 text-sm font-bold text-slate-900">{title}</h3>

      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
        {children}
      </div>
    </section>
  );
}

/* =========================================================
   STUDENT DETAILS MODAL
========================================================= */

function StudentDetailsModal({
  student,
  courseNames,
  onClose,
  onEdit,
  onViewCourses,
}: {
  student: Student;
  courseNames: string[];
  onClose: () => void;
  onEdit: () => void;
  onViewCourses: () => void;
}) {
  const statusStyle =
    student.status === "Active"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : student.status === "Completed"
        ? "bg-blue-50 text-blue-700 ring-blue-200"
        : "bg-slate-100 text-slate-600 ring-slate-200";

  return (
    <div className={modalOverlay}>
      <div className={`${modalPanel} flex max-h-[92vh] max-w-3xl flex-col`}>
        <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#1A7A6E] via-[#176F64] to-[#14665C] px-6 pb-7 pt-6">
          <div className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 right-40 h-48 w-48 rounded-full bg-white/10 blur-2xl" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-white text-2xl font-bold text-[#1A7A6E] shadow-lg">
              {student.name?.charAt(0)?.toUpperCase() || "?"}
            </div>

            <div className="min-w-0 pr-10">
              <h2 className="truncate text-xl font-bold text-white">
                {student.name}
              </h2>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                  {student.studentCode || "No student code"}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyle}`}
                >
                  {student.status !== "Inactive" && (
                    <CheckCircle className="h-3.5 w-3.5" />
                  )}
                  {student.status}
                </span>
              </div>
            </div>
          </div>

          <div className="relative mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/90">
            {student.phone && (
              <span className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4 text-white/70" />
                {student.phone}
              </span>
            )}

            {student.email && (
              <span className="inline-flex items-center gap-2">
                <Mail className="h-4 w-4 text-white/70" />
                {student.email}
              </span>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#F7F8FC] p-5 sm:p-6">
          <DetailsSection title="School and admission">
            <InfoItem
              icon={<GraduationCap className="h-4 w-4" />}
              label="School"
              value={student.schoolName}
            />

            <InfoItem
              icon={<CalendarDays className="h-4 w-4" />}
              label="Admission date"
              value={formatDate(student.admissionDate)}
            />
          </DetailsSection>

          <DetailsSection title="Guardian information">
            <InfoItem
              icon={<Users className="h-4 w-4" />}
              label="Guardian name"
              value={student.guardianName}
            />

            <InfoItem
              icon={<Phone className="h-4 w-4" />}
              label="Guardian phone"
              value={student.guardianPhone}
            />
          </DetailsSection>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-900">Address</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {student.address?.trim() || "No address added."}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">
                Enrolled courses
                <span className="ml-2 rounded-full bg-[#1A7A6E]/10 px-2.5 py-1 text-xs font-bold text-[#1A7A6E]">
                  {courseNames.length}
                </span>
              </h3>

              <button
                type="button"
                onClick={onViewCourses}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1A7A6E] transition hover:text-[#14665C]"
              >
                Manage courses
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {courseNames.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {courseNames.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#1A7A6E]/15 bg-[#1A7A6E]/5 px-3 py-2 text-xs font-semibold text-[#1A7A6E]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Not enrolled in any course yet.
              </p>
            )}
          </section>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-100 bg-white px-6 py-4">
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Close
          </button>

          <button type="button" onClick={onEdit} className={primaryBtn}>
            <Pencil className="h-4 w-4" />
            Edit student
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   PAGE COMPONENT
========================================================= */

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | StudentType>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [pageError, setPageError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewOnly, setViewOnly] = useState(false);
  const [formData, setFormData] = useState<StudentFormData>(emptyForm);
  const [menuStudent, setMenuStudent] = useState<string | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);
  const [isAssignCourseModalOpen, setIsAssignCourseModalOpen] = useState(false);
  const [assigningStudent, setAssigningStudent] = useState<Student | null>(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [isAssigningCourse, setIsAssigningCourse] = useState(false);

  const [isViewCoursesModalOpen, setIsViewCoursesModalOpen] = useState(false);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [studentCourses, setStudentCourses] = useState<StudentCourse[]>([]);
  const [isLoadingStudentCourses, setIsLoadingStudentCourses] = useState(false);

  const [selectedCourse, setSelectedCourse] = useState<StudentCourse | null>(
    null
  );
  const [isCourseDetailsModalOpen, setIsCourseDetailsModalOpen] =
    useState(false);
  const [courseInstallments, setCourseInstallments] = useState<
    CourseInstallment[]
  >([]);
  const [coursePaymentSummary, setCoursePaymentSummary] =
    useState<CoursePaymentSummary>(buildEmptySummary());
  const [isLoadingCoursePayments, setIsLoadingCoursePayments] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [isSavingCompletion, setIsSavingCompletion] = useState(false);

  const [completionForm, setCompletionForm] = useState({
    expectedCompletionDate: "",
    completedDate: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    paymentDate: new Date().toISOString().split("T")[0],
    paymentMethod: "UPI" as PaymentMethod,
    transactionId: "",
    notes: "",
  });

  /* FETCH STUDENTS */

  const fetchStudents = useCallback(async () => {
    try {
      setIsLoading(true);
      setPageError("");

      const response = await api.get<Student[] | { students?: Student[] }>(
        "/students"
      );

      const data = response.data;

      setStudents(Array.isArray(data) ? data : data.students || []);
    } catch (error: unknown) {
      console.error("Fetch students error:", error);
      setPageError(getErrorMessage(error, "Unable to load students."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  /* FETCH COURSES */

  const fetchCourses = useCallback(async () => {
    try {
      setIsLoadingCourses(true);

      const response = await api.get<
        Course[] | { courses?: Course[]; data?: Course[] }
      >("/courses");

      const data = response.data;

      let courseData: Course[] = [];

      if (Array.isArray(data)) {
        courseData = data;
      } else if (Array.isArray(data.courses)) {
        courseData = data.courses;
      } else if (Array.isArray(data.data)) {
        courseData = data.data;
      }

      setCourses(courseData);
    } catch (error: unknown) {
      console.error("Fetch courses error:", error);
    } finally {
      setIsLoadingCourses(false);
    }
  }, []);

  useEffect(() => {
    fetchStudents();
    fetchCourses();
  }, [fetchStudents, fetchCourses]);

  /* FILTER STUDENTS */

  const filteredStudents = useMemo(() => {
    const query = search.toLowerCase().trim();

    return students.filter((student) => {
      if (typeFilter !== "ALL" && getStudentType(student) !== typeFilter) {
        return false;
      }

      if (!query) return true;

      return (
        student.name?.toLowerCase().includes(query) ||
        student.studentCode?.toLowerCase().includes(query) ||
        student.email?.toLowerCase().includes(query) ||
        student.phone?.toLowerCase().includes(query) ||
        student.schoolName?.toLowerCase().includes(query) ||
        student.courseName?.toLowerCase().includes(query)
      );
    });
  }, [students, search, typeFilter]);

  /* STUDENT STATISTICS */

  const studentStats = useMemo(() => {
    const total = students.length;

    const active = students.filter(
      (student) => student.status === "Active"
    ).length;

    const completed = students.filter(
      (student) => student.status === "Completed"
    ).length;

    const inactive = students.filter(
      (student) => student.status === "Inactive"
    ).length;

    const school = students.filter(
      (student) => getStudentType(student) === "SCHOOL"
    ).length;

    return {
      total,
      active,
      completed,
      inactive,
      school,
      company: total - school,
    };
  }, [students]);

  /* COURSE ASSIGNMENT CHECK */

  function isCourseAssignedToStudent(
    course: Course,
    student: Student | null
  ) {
    if (!student) return false;

    const enrolledCourses = student.enrolledCourses || [];

    const existsInStudent =
      enrolledCourses.includes(course._id) ||
      enrolledCourses.includes(course.title);

    const existsInCourse = course.students?.some(
      (studentId) => String(studentId) === String(student._id)
    );

    return existsInStudent || !!existsInCourse;
  }

  /* GET ASSIGNED COURSE NAMES */

  function getAssignedCourseNames(student: Student) {
    const names = new Set<string>();

    if (student.enrolledCourses?.length) {
      student.enrolledCourses.forEach((courseIdOrName) => {
        const course = courses.find((item) => item._id === courseIdOrName);

        if (course) {
          names.add(course.title);
        } else if (courseIdOrName) {
          names.add(courseIdOrName);
        }
      });
    }

    courses.forEach((course) => {
      const assigned = course.students?.some(
        (studentId) => String(studentId) === String(student._id)
      );

      if (assigned) names.add(course.title);
    });

    if (student.courseName?.trim()) {
      student.courseName
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
        .forEach((name) => names.add(name));
    }

    return Array.from(names);
  }

  /* OPEN ADD / EDIT / VIEW STUDENT */

  function studentToForm(student: Student): StudentFormData {
    return {
      studentCode: student.studentCode || "",
      name: student.name || "",
      email: student.email || "",
      phone: student.phone || "",
      guardianName: student.guardianName || "",
      guardianPhone: student.guardianPhone || "",
      schoolName: student.schoolName || "",
      courseName: student.courseName || "",
      admissionDate: student.admissionDate
        ? student.admissionDate.substring(0, 10)
        : "",
      status: student.status || "Active",
      address: student.address || "",
    };
  }

  function openAddStudentModal() {
    setEditingId(null);
    setViewOnly(false);
    setFormData({ ...emptyForm });
    setIsModalOpen(true);
    setMenuStudent(null);
  }

  function openEditStudent(student: Student) {
    setEditingId(student._id);
    setViewOnly(false);
    setFormData(studentToForm(student));
    setIsModalOpen(true);
    setMenuStudent(null);
  }

  function openViewStudent(student: Student) {
    setEditingId(student._id);
    setViewOnly(true);
    setFormData(studentToForm(student));
    setIsModalOpen(true);
    setMenuStudent(null);
  }

  function handleFormChange(field: keyof StudentFormData, value: string) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  /* SAVE STUDENT */

  async function handleSaveStudent() {
    if (!formData.name.trim()) {
      alert("Student name is required.");
      return;
    }

    if (!formData.phone.trim()) {
      alert("Phone number is required.");
      return;
    }

    setIsSaving(true);

    try {
      if (editingId) {
        await api.put(`/students/${editingId}`, formData);
        alert("Student updated successfully.");
      } else {
        await api.post("/students", formData);
        alert("Student added successfully.");
      }

      setIsModalOpen(false);
      setEditingId(null);
      setViewOnly(false);
      setFormData({ ...emptyForm });

      await fetchStudents();
    } catch (error: unknown) {
      console.error("Save student error:", error);
      alert(getErrorMessage(error, "Unable to save student."));
    } finally {
      setIsSaving(false);
    }
  }

  /* DELETE STUDENT */

  async function handleDeleteStudent(student: Student) {
    const confirmed = window.confirm(`Delete ${student.name}?`);

    if (!confirmed) return;

    setIsDeleting(true);

    try {
      await api.delete(`/students/${student._id}`);

      setStudents((previous) =>
        previous.filter((item) => item._id !== student._id)
      );

      setMenuStudent(null);

      alert("Student deleted successfully.");
    } catch (error: unknown) {
      console.error("Delete student error:", error);
      alert(getErrorMessage(error, "Unable to delete student."));
    } finally {
      setIsDeleting(false);
    }
  }

  /* ASSIGN COURSE MODAL */

  async function openAssignCourseModal(student: Student) {
    setAssigningStudent(student);
    setSelectedCourseIds([]);
    setCourseSearch("");
    setIsAssignCourseModalOpen(true);
    setMenuStudent(null);

    if (courses.length === 0) {
      await fetchCourses();
    }
  }

  const filteredCourses = useMemo(() => {
    const query = courseSearch.toLowerCase().trim();

    return courses.filter((course) => {
      const matchesSearch =
        !query ||
        course.title?.toLowerCase().includes(query) ||
        course.slug?.toLowerCase().includes(query) ||
        course.level?.toLowerCase().includes(query) ||
        course.courseType?.toLowerCase().includes(query);

      const alreadyAssigned = isCourseAssignedToStudent(
        course,
        assigningStudent
      );

      return matchesSearch && !alreadyAssigned;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courses, courseSearch, assigningStudent]);

  function toggleCourseSelection(courseId: string) {
    setSelectedCourseIds((previous) =>
      previous.includes(courseId)
        ? previous.filter((id) => id !== courseId)
        : [...previous, courseId]
    );
  }

  /* ASSIGN COURSES */

  async function handleAssignCourses() {
    if (!assigningStudent) return;

    if (selectedCourseIds.length === 0) {
      alert("Please select at least one course.");
      return;
    }

    setIsAssigningCourse(true);

    try {
      const response = await api.post<AssignCoursesResponse>(
        "/courses/add-student",
        {
          studentId: assigningStudent._id,
          courseIds: selectedCourseIds,
        }
      );

      const assignedCourses = response.data?.assignedCourses || [];
      const assignedCourseIds = assignedCourses.map((course) => course._id);

      setCourses((previous) =>
        previous.map((course) => {
          if (!assignedCourseIds.includes(course._id)) return course;

          const existingStudents = course.students || [];
          const exists = existingStudents.some(
            (id) => String(id) === String(assigningStudent._id)
          );

          return {
            ...course,
            students: exists
              ? existingStudents
              : [...existingStudents, assigningStudent._id],
          };
        })
      );

      setStudents((previous) =>
        previous.map((student) => {
          if (student._id !== assigningStudent._id) return student;

          const currentCourses = student.enrolledCourses || [];

          const newCourseIds = assignedCourseIds.filter(
            (courseId) => !currentCourses.includes(courseId)
          );

          return {
            ...student,
            enrolledCourses: [...currentCourses, ...newCourseIds],
          };
        })
      );

      setIsAssignCourseModalOpen(false);
      setSelectedCourseIds([]);

      alert(response.data?.message || "Course assigned successfully.");
    } catch (error: unknown) {
      console.error("Assign course error:", error);
      alert(getErrorMessage(error, "Unable to assign course."));
    } finally {
      setIsAssigningCourse(false);
    }
  }

  /* VIEW STUDENT COURSES */

  async function openViewCoursesModal(student: Student) {
    setViewingStudent(student);
    setStudentCourses([]);
    setMenuStudent(null);
    setIsViewCoursesModalOpen(true);
    setIsLoadingStudentCourses(true);

    try {
      const response = await api.get<StudentCourse[]>(
        `/students/${student._id}/courses`
      );

      setStudentCourses(Array.isArray(response.data) ? response.data : []);
    } catch (error: unknown) {
      console.error("Fetch student courses error:", error);
      alert(getErrorMessage(error, "Unable to load student courses."));
    } finally {
      setIsLoadingStudentCourses(false);
    }
  }

  /* LOAD COURSE PAYMENTS */

  async function loadCoursePayments(
    studentId: string,
    course: StudentCourse
  ) {
    setIsLoadingCoursePayments(true);

    try {
      const response = await api.get<StudentCoursePaymentResponse>(
        `/installments/${studentId}/courses/${course._id}/payments`
      );

      const data = response.data;

      setCourseInstallments(
        Array.isArray(data?.installments) ? data.installments : []
      );

      setCoursePaymentSummary(
        data?.summary || buildEmptySummary(Number(course.price || 0))
      );
    } catch (error: unknown) {
      console.error("Refresh course installments error:", error);
      alert(getErrorMessage(error, "Unable to refresh payments."));
    } finally {
      setIsLoadingCoursePayments(false);
    }
  }

  /* OPEN COURSE DETAILS */

  async function openCourseDetails(course: StudentCourse) {
    if (!viewingStudent) return;

    setSelectedCourse(course);

    setCompletionForm({
      expectedCompletionDate: course.expectedCompletionDate
        ? course.expectedCompletionDate.substring(0, 10)
        : "",
      completedDate: course.completedDate
        ? course.completedDate.substring(0, 10)
        : "",
    });

    setCourseInstallments([]);
    setCoursePaymentSummary(buildEmptySummary(Number(course.price || 0)));
    setIsCourseDetailsModalOpen(true);

    await loadCoursePayments(viewingStudent._id, course);
  }

  /* REMOVE STUDENT FROM COURSE */

  async function handleRemoveCourse(course: StudentCourse) {
    if (!viewingStudent) return;

    const confirmed = window.confirm(
      `Remove "${course.title}" from ${viewingStudent.name}?`
    );

    if (!confirmed) return;

    try {
      await api.delete(
        `/courses/${course._id}/students/${viewingStudent._id}`
      );

      setStudentCourses((previous) =>
        previous.filter((item) => item._id !== course._id)
      );

      setCourses((previous) =>
        previous.map((item) => {
          if (item._id !== course._id) return item;

          return {
            ...item,
            students: item.students?.filter(
              (studentId) => String(studentId) !== String(viewingStudent._id)
            ),
          };
        })
      );

      setStudents((previous) =>
        previous.map((student) => {
          if (student._id !== viewingStudent._id) return student;

          const updatedEnrolledCourses = (student.enrolledCourses || []).filter(
            (courseIdOrName) =>
              courseIdOrName !== course._id &&
              courseIdOrName !== course.title
          );

          const remainingCourseNames = getAssignedCourseNames({
            ...student,
            enrolledCourses: updatedEnrolledCourses,
          }).filter((name) => name !== course.title);

          return {
            ...student,
            enrolledCourses: updatedEnrolledCourses,
            courseName: remainingCourseNames.join(", "),
          };
        })
      );

      alert(`"${course.title}" removed successfully.`);
    } catch (error: unknown) {
      console.error("Remove course error:", error);
      alert(getErrorMessage(error, "Unable to remove course."));
    }
  }

  /* SAVE COURSE COMPLETION DATES */

  async function handleSaveCompletion() {
    if (!viewingStudent || !selectedCourse) return;

    const { expectedCompletionDate, completedDate } = completionForm;
    const today = new Date().toISOString().split("T")[0];

    if (completedDate && completedDate > today) {
      alert("Completed date cannot be in the future.");
      return;
    }

    setIsSavingCompletion(true);

    try {
      await api.put(
        `/students/${viewingStudent._id}/courses/${selectedCourse._id}/completion`,
        {
          expectedCompletionDate: expectedCompletionDate || null,
          completedDate: completedDate || null,
        }
      );

      const patch = {
        expectedCompletionDate: expectedCompletionDate || null,
        completedDate: completedDate || null,
      };

      setSelectedCourse((previous) =>
        previous ? { ...previous, ...patch } : previous
      );

      setStudentCourses((previous) =>
        previous.map((item) =>
          item._id === selectedCourse._id ? { ...item, ...patch } : item
        )
      );

      alert("Course dates saved successfully.");
    } catch (error: unknown) {
      console.error("Save completion dates error:", error);
      alert(getErrorMessage(error, "Unable to save course dates."));
    } finally {
      setIsSavingCompletion(false);
    }
  }

  /* ADD PAYMENT MODAL */

  function openAddPaymentModal() {
    setPaymentForm({
      amount: "",
      paymentDate: new Date().toISOString().split("T")[0],
      paymentMethod: "UPI",
      transactionId: "",
      notes: "",
    });

    setIsPaymentModalOpen(true);
  }

  /* ADD PAYMENT */

  async function handleAddPayment() {
    if (!viewingStudent || !selectedCourse) return;

    const amount = Number(paymentForm.amount);

    if (!amount || amount <= 0) {
      alert("Please enter a valid payment amount.");
      return;
    }

    if (amount > coursePaymentSummary.pendingAmount) {
      alert("Payment cannot be greater than the pending amount.");
      return;
    }

    if (!paymentForm.paymentDate) {
      alert("Payment date is required.");
      return;
    }

    setIsAddingPayment(true);

    try {
      const nextInstallmentNumber =
        coursePaymentSummary.totalInstallments + 1;

      await api.post(
        `/installments/${viewingStudent._id}/courses/${selectedCourse._id}/installments`,
        {
          installmentNumber: nextInstallmentNumber,
          amount,
          dueDate: paymentForm.paymentDate,
          paymentDate: paymentForm.paymentDate,
          paymentMethod: paymentForm.paymentMethod,
          transactionId: paymentForm.transactionId.trim(),
          notes: paymentForm.notes.trim(),
        }
      );

      setIsPaymentModalOpen(false);

      alert("Payment added successfully.");

      await loadCoursePayments(viewingStudent._id, selectedCourse);
    } catch (error: unknown) {
      console.error("Add payment error:", error);
      alert(getErrorMessage(error, "Unable to add payment."));
    } finally {
      setIsAddingPayment(false);
    }
  }

  /* REFRESH */

  async function handleRefresh() {
    await Promise.all([fetchStudents(), fetchCourses()]);
  }

  const detailsStudent =
    isModalOpen && viewOnly
      ? students.find((item) => item._id === editingId) || null
      : null;

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-slate-800">
      {/* PAGE HEADER */}

      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-[1600px] px-5 py-6 sm:px-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1A7A6E] to-[#14665C] shadow-lg shadow-[#1A7A6E]/20">
                <Users className="h-7 w-7 text-white" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Students
                  </h1>

                  <span className="rounded-full bg-[#1A7A6E]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#1A7A6E]">
                    Management
                  </span>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Manage student profiles, course enrollments and payments.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isLoading}
                className={secondaryBtn}
              >
                <RefreshCw
                  className={`mr-2 inline h-4 w-4 ${
                    isLoading ? "animate-spin" : ""
                  }`}
                />
                Refresh
              </button>

              <button
                type="button"
                onClick={openAddStudentModal}
                className={primaryBtn}
              >
                <Plus className="h-4 w-4" />
                Add Student
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}

      <main className="mx-auto max-w-[1600px] px-5 py-7 sm:px-8">
        {/* STATISTICS */}

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            {
              title: "Total Students",
              value: studentStats.total,
              icon: Users,
              color: "teal",
              description: "All registered students",
            },
            {
              title: "Active Students",
              value: studentStats.active,
              icon: CheckCircle,
              color: "emerald",
              description: "Currently learning",
            },
            {
              title: "Completed",
              value: studentStats.completed,
              icon: GraduationCap,
              color: "blue",
              description: "Completed students",
            },
            {
              title: "Company Students",
              value: studentStats.company,
              icon: BookOpen,
              color: "indigo",
              description: "Corporate enrollments",
            },
            {
              title: "School Students",
              value: studentStats.school,
              icon: GraduationCap,
              color: "amber",
              description: "School enrollments",
            },
          ].map((stat) => {
            const Icon = stat.icon;

            const colors = {
              teal: "bg-[#1A7A6E]/10 text-[#1A7A6E] ring-[#1A7A6E]/15",
              emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
              blue: "bg-blue-50 text-blue-600 ring-blue-100",
              indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
              amber: "bg-amber-50 text-amber-600 ring-amber-100",
            };

            return (
              <div
                key={stat.title}
                className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#1A7A6E]/30 hover:shadow-lg hover:shadow-[#1A7A6E]/10"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      {stat.title}
                    </p>

                    <h3 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                      {stat.value.toLocaleString("en-IN")}
                    </h3>
                  </div>

                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${
                      colors[stat.color as keyof typeof colors]
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>

                <p className="mt-3 text-[11px] font-medium text-slate-400">
                  {stat.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* ERROR */}

        {pageError && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {pageError}
            </div>

            <button
              type="button"
              onClick={fetchStudents}
              className="shrink-0 font-bold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* STUDENT DIRECTORY TOOLBAR */}

        <div className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Student Directory
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Browse and manage your registered students.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative sm:w-80">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, phone..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#1A7A6E] focus:bg-white focus:ring-4 focus:ring-[#1A7A6E]/10"
                />
              </div>

              <div className="flex rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { value: "ALL", label: "All" },
                    { value: "COMPANY", label: "Company" },
                    { value: "SCHOOL", label: "School" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTypeFilter(option.value)}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                      typeFilter === option.value
                        ? "bg-white text-[#1A7A6E] shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-500">
              Showing{" "}
              <span className="font-bold text-slate-800">
                {filteredStudents.length}
              </span>{" "}
              of {students.length} students
            </p>

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-xs font-semibold text-[#1A7A6E] hover:text-[#14665C]"
              >
                Clear search
              </button>
            )}
          </div>
        </div>

        {/* STUDENT TABLE */}

        {isLoading ? (
          <div className="flex min-h-[380px] items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-[#1A7A6E]" />
              Loading students...
            </div>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1A7A6E]/10 text-[#1A7A6E]">
              <Users className="h-8 w-8" />
            </div>

            <h3 className="mt-4 text-base font-bold text-slate-900">
              No students found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or add a new student.
            </p>

            {!search && (
              <button
                type="button"
                onClick={openAddStudentModal}
                className={`${primaryBtn} mt-5`}
              >
                <Plus className="h-4 w-4" />
                Add your first student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="max-h-[calc(100vh-330px)] min-h-[320px] overflow-auto">
              <table className="w-full min-w-[1100px]">
                <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className={thClass}>Student</th>
                    <th className={thClass}>Contact</th>
                    <th className={thClass}>School</th>
                    <th className={thClass}>Courses</th>
                    <th className={thClass}>Status</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => {
                    const assignedCourseNames =
                      getAssignedCourseNames(student);

                    const studentType = getStudentType(student);

                    return (
                      <tr
                        key={student._id}
                        className="group transition-colors duration-200 hover:bg-[#1A7A6E]/5"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1A7A6E]/10 to-[#1A7A6E]/20 text-sm font-bold text-[#1A7A6E] ring-1 ring-[#1A7A6E]/15">
                              {student.name?.charAt(0)?.toUpperCase() || "?"}
                            </div>

                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 transition group-hover:text-[#1A7A6E]">
                                {student.name}
                              </p>

                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-slate-400">
                                  {student.studentCode || "No code"}
                                </span>

                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                    studentType === "SCHOOL"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-[#1A7A6E]/10 text-[#1A7A6E]"
                                  }`}
                                >
                                  {studentType === "SCHOOL"
                                    ? "School"
                                    : "Company"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <div className="space-y-2">
                            {student.phone && (
                              <div className="flex items-center gap-2 text-xs text-slate-600">
                                <Phone className="h-3.5 w-3.5 text-slate-400" />
                                {student.phone}
                              </div>
                            )}

                            {student.email && (
                              <div className="flex max-w-[220px] items-center gap-2 truncate text-xs text-slate-600">
                                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate">
                                  {student.email}
                                </span>
                              </div>
                            )}

                            {!student.phone && !student.email && (
                              <span className="text-xs text-slate-400">-</span>
                            )}
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-sm text-slate-600">
                            <GraduationCap className="h-4 w-4 shrink-0 text-slate-400" />
                            <span>{student.schoolName || "-"}</span>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          {assignedCourseNames.length > 0 ? (
                            <div className="flex max-w-xs flex-wrap gap-1.5">
                              {assignedCourseNames.slice(0, 2).map((name) => (
                                <span
                                  key={name}
                                  className="rounded-lg border border-[#1A7A6E]/15 bg-[#1A7A6E]/5 px-2.5 py-1 text-xs font-semibold text-[#1A7A6E]"
                                >
                                  {name}
                                </span>
                              ))}

                              {assignedCourseNames.length > 2 && (
                                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                  +{assignedCourseNames.length - 2}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">
                              No courses
                            </span>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                              student.status === "Active"
                                ? "bg-emerald-50 text-emerald-700"
                                : student.status === "Completed"
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {(student.status === "Active" ||
                              student.status === "Completed") && (
                              <CheckCircle className="h-3.5 w-3.5" />
                            )}
                            {student.status}
                          </span>
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex justify-end">
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() =>
                                  setMenuStudent(
                                    menuStudent === student._id
                                      ? null
                                      : student._id
                                  )
                                }
                                className="rounded-xl p-2 text-slate-400 transition hover:bg-[#1A7A6E]/10 hover:text-[#1A7A6E]"
                              >
                                <MoreHorizontal className="h-5 w-5" />
                              </button>

                              {menuStudent === student._id && (
                                <div className="absolute right-0 top-11 z-30 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10">
                                  <button
                                    type="button"
                                    onClick={() => openViewStudent(student)}
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-[#1A7A6E]/5 hover:text-[#1A7A6E]"
                                  >
                                    <Eye className="h-4 w-4" />
                                    View Student
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openEditStudent(student)}
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-[#1A7A6E]/5 hover:text-[#1A7A6E]"
                                  >
                                    <Pencil className="h-4 w-4" />
                                    Edit Student
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openAssignCourseModal(student)
                                    }
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-[#1A7A6E]/5 hover:text-[#1A7A6E]"
                                  >
                                    <BookOpen className="h-4 w-4" />
                                    Assign Course
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openViewCoursesModal(student)
                                    }
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-[#1A7A6E]/5 hover:text-[#1A7A6E]"
                                  >
                                    <GraduationCap className="h-4 w-4" />
                                    View Courses
                                  </button>

                                  <div className="my-1 border-t border-slate-100" />

                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() =>
                                      handleDeleteStudent(student)
                                    }
                                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    Delete Student
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 bg-white px-6 py-3">
              <p className="text-xs text-slate-400">
                Showing {filteredStudents.length} student
                {filteredStudents.length !== 1 ? "s" : ""}
              </p>

              <p className="text-xs font-medium text-slate-500">
                Total: {students.length}
              </p>
            </div>
          </div>
        )}
      </main>

      {/* STUDENT DETAILS MODAL */}

      {detailsStudent && (
        <StudentDetailsModal
          student={detailsStudent}
          courseNames={getAssignedCourseNames(detailsStudent)}
          onClose={() => setIsModalOpen(false)}
          onEdit={() => openEditStudent(detailsStudent)}
          onViewCourses={() => {
            setIsModalOpen(false);
            openViewCoursesModal(detailsStudent);
          }}
        />
      )}

      {/* ADD / EDIT STUDENT MODAL */}

      {isModalOpen && !viewOnly && (
        <div className={modalOverlay}>
          <div className={`${modalPanel} max-w-3xl`}>
            <ModalHeader
              title={editingId ? "Edit Student" : "Add Student"}
              subtitle="Enter the student information below."
              onClose={() => setIsModalOpen(false)}
            />

            <div className="max-h-[75vh] overflow-y-auto bg-[#FAFAFD] p-6">
              <div className="mb-6 flex items-center gap-3 rounded-2xl border border-[#1A7A6E]/15 bg-[#1A7A6E]/5 p-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1A7A6E] shadow-sm">
                  <Users className="h-5 w-5" />
                </div>

                <div>
                  <p className="text-sm font-bold text-[#14665C]">
                    Student information
                  </p>
                  <p className="mt-0.5 text-xs text-[#1A7A6E]">
                    Fields marked as required must be completed.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>Student Code</label>
                  <input
                    type="text"
                    value={formData.studentCode}
                    onChange={(e) =>
                      handleFormChange("studentCode", e.target.value)
                    }
                    placeholder="Enter student code"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Student Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleFormChange("name", e.target.value)}
                    placeholder="Enter full name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleFormChange("email", e.target.value)}
                    placeholder="student@example.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => handleFormChange("phone", e.target.value)}
                    placeholder="Enter phone number"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Guardian Name</label>
                  <input
                    type="text"
                    value={formData.guardianName}
                    onChange={(e) =>
                      handleFormChange("guardianName", e.target.value)
                    }
                    placeholder="Enter guardian name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Guardian Phone</label>
                  <input
                    type="text"
                    value={formData.guardianPhone}
                    onChange={(e) =>
                      handleFormChange("guardianPhone", e.target.value)
                    }
                    placeholder="Enter guardian phone"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>School Name</label>
                  <input
                    type="text"
                    value={formData.schoolName}
                    onChange={(e) =>
                      handleFormChange("schoolName", e.target.value)
                    }
                    placeholder="Enter school name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Admission Date</label>
                  <input
                    type="date"
                    value={formData.admissionDate}
                    onChange={(e) =>
                      handleFormChange("admissionDate", e.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Student Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleFormChange("status", e.target.value)}
                    className={`${inputClass} bg-white`}
                  >
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Address</label>
                  <textarea
                    rows={3}
                    value={formData.address}
                    onChange={(e) =>
                      handleFormChange("address", e.target.value)
                    }
                    placeholder="Enter complete address"
                    className={`${inputClass} resize-none`}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className={secondaryBtn}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveStudent}
                className={primaryBtn}
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                {editingId ? "Update Student" : "Add Student"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ASSIGN COURSE MODAL */}

      {isAssignCourseModalOpen && (
        <div className={modalOverlay}>
          <div className={`${modalPanel} max-w-2xl`}>
            <ModalHeader
              title="Assign Courses"
              subtitle={assigningStudent?.name}
              onClose={() => setIsAssignCourseModalOpen(false)}
            />

            <div className="bg-[#FAFAFD] p-6">
              <div className="relative mb-5">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Search courses by name, level or type..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#1A7A6E] focus:ring-4 focus:ring-[#1A7A6E]/10"
                />
              </div>

              {isLoadingCourses ? (
                <div className="flex min-h-48 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1A7A6E]" />
                </div>
              ) : filteredCourses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
                  <BookOpen className="mx-auto h-9 w-9 text-slate-300" />
                  <p className="mt-3 text-sm font-bold text-slate-700">
                    No available courses
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    All matching courses may already be assigned.
                  </p>
                </div>
              ) : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {filteredCourses.map((course) => {
                    const selected = selectedCourseIds.includes(course._id);

                    return (
                      <button
                        key={course._id}
                        type="button"
                        onClick={() => toggleCourseSelection(course._id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
                          selected
                            ? "border-[#1A7A6E]/40 bg-[#1A7A6E]/5 shadow-sm"
                            : "border-slate-200 bg-white hover:border-[#1A7A6E]/30 hover:bg-[#1A7A6E]/5"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              selected
                                ? "bg-[#1A7A6E] text-white"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {selected ? (
                              <CheckCircle className="h-5 w-5" />
                            ) : (
                              <BookOpen className="h-5 w-5" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">
                              {course.title}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {course.level || "BEGINNER"} ·{" "}
                              {course.courseType || "ONLINE"}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 text-sm font-bold text-slate-800">
                          {course.isFree
                            ? "Free"
                            : formatCurrency(course.price)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 bg-white px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-medium text-slate-500">
                <span className="font-bold text-[#1A7A6E]">
                  {selectedCourseIds.length}
                </span>{" "}
                course{selectedCourseIds.length !== 1 ? "s" : ""} selected
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAssignCourseModalOpen(false)}
                  className={secondaryBtn}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={
                    isAssigningCourse || selectedCourseIds.length === 0
                  }
                  onClick={handleAssignCourses}
                  className={primaryBtn}
                >
                  {isAssigningCourse && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Assign Courses
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW COURSES MODAL */}

      {isViewCoursesModalOpen && (
        <div className={modalOverlay}>
          <div className={`${modalPanel} max-w-3xl`}>
            <ModalHeader
              title="Enrolled Courses"
              subtitle={viewingStudent?.name}
              onClose={() => setIsViewCoursesModalOpen(false)}
            />

            <div className="max-h-[70vh] overflow-y-auto bg-[#FAFAFD] p-6">
              {isLoadingStudentCourses ? (
                <div className="flex min-h-48 items-center justify-center">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin text-[#1A7A6E]" />
                    Loading courses...
                  </div>
                </div>
              ) : studentCourses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1A7A6E]/10 text-[#1A7A6E]">
                    <GraduationCap className="h-7 w-7" />
                  </div>

                  <h3 className="mt-4 text-sm font-bold text-slate-900">
                    No courses assigned
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    This student is not enrolled in any courses.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {studentCourses.map((course) => {
                    const completionState = getCompletionState(
                      course.expectedCompletionDate,
                      course.completedDate
                    );

                    return (
                      <div
                        key={course._id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#1A7A6E]/30 hover:shadow-md"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <button
                            type="button"
                            onClick={() => openCourseDetails(course)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1A7A6E]/10 text-[#1A7A6E]">
                              <BookOpen className="h-5 w-5" />
                            </div>

                            <div className="min-w-0 flex-1">
                              <h3 className="truncate font-bold text-slate-900">
                                {course.title}
                              </h3>

                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                {course.level && <span>{course.level}</span>}

                                {course.courseType && (
                                  <>
                                    <span>·</span>
                                    <span>{course.courseType}</span>
                                  </>
                                )}

                                {course.duration?.value && (
                                  <>
                                    <span>·</span>
                                    <span>
                                      {course.duration.value}{" "}
                                      {course.duration.unit}
                                    </span>
                                  </>
                                )}
                              </div>

                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ring-inset ${getCompletionStateClass(
                                    completionState
                                  )}`}
                                >
                                  {completionState}
                                </span>

                                {course.expectedCompletionDate && (
                                  <span className="text-[11px] text-slate-400">
                                    Expected{" "}
                                    {formatDate(course.expectedCompletionDate)}
                                  </span>
                                )}

                                {course.completedDate && (
                                  <span className="text-[11px] text-slate-400">
                                    Completed {formatDate(course.completedDate)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-slate-300" />
                          </button>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openCourseDetails(course)}
                              className="inline-flex items-center gap-2 rounded-xl border border-[#1A7A6E]/20 bg-[#1A7A6E]/5 px-3 py-2.5 text-xs font-bold text-[#1A7A6E] transition hover:bg-[#1A7A6E]/10"
                            >
                              <CreditCard className="h-4 w-4" />
                              Manage
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveCourse(course)}
                              className="inline-flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-600 transition hover:bg-red-100"
                            >
                              <UserX className="h-4 w-4" />
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setIsViewCoursesModalOpen(false)}
                className={secondaryBtn}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COURSE DETAILS / INSTALLMENTS MODAL */}

      {isCourseDetailsModalOpen && selectedCourse && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
          <div className={`${modalPanel} max-w-5xl`}>
            <div className="flex items-center justify-between border-b border-slate-100 bg-white px-6 py-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1A7A6E]/10 text-[#1A7A6E]">
                  <BookOpen className="h-5 w-5" />
                </div>

                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-900">
                    {selectedCourse.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {viewingStudent?.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsCourseDetailsModalOpen(false);
                  setSelectedCourse(null);
                }}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[78vh] space-y-6 overflow-y-auto bg-[#FAFAFD] p-5 sm:p-6">
              {/* COURSE INFORMATION */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1A7A6E]/10 text-[#1A7A6E]">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Course information
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
                  {[
                    {
                      label: "Level",
                      value: selectedCourse.level || "-",
                    },
                    {
                      label: "Course Type",
                      value: selectedCourse.courseType || "-",
                    },
                    {
                      label: "Duration",
                      value: selectedCourse.duration?.value
                        ? `${selectedCourse.duration.value} ${
                            selectedCourse.duration.unit || ""
                          }`
                        : "-",
                    },
                    {
                      label: "Certificate",
                      value: selectedCourse.certificateEnabled
                        ? "Enabled"
                        : "Disabled",
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <p className="text-xs font-medium text-slate-400">
                        {item.label}
                      </p>
                      <p className="mt-1.5 text-sm font-bold text-slate-800">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* COMPLETION DATES */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Course completion
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Set the target date and record when the student finished.
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset ${getCompletionStateClass(
                      getCompletionState(
                        completionForm.expectedCompletionDate,
                        completionForm.completedDate
                      )
                    )}`}
                  >
                    {getCompletionState(
                      completionForm.expectedCompletionDate,
                      completionForm.completedDate
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                  <div>
                    <label className={labelClass}>
                      Expected completion date
                    </label>
                    <input
                      type="date"
                      value={completionForm.expectedCompletionDate}
                      onChange={(e) =>
                        setCompletionForm((previous) => ({
                          ...previous,
                          expectedCompletionDate: e.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Completed date</label>
                    <input
                      type="date"
                      max={new Date().toISOString().split("T")[0]}
                      value={completionForm.completedDate}
                      onChange={(e) =>
                        setCompletionForm((previous) => ({
                          ...previous,
                          completedDate: e.target.value,
                        }))
                      }
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isSavingCompletion}
                    onClick={handleSaveCompletion}
                    className={primaryBtn}
                  >
                    {isSavingCompletion && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Save dates
                  </button>
                </div>
              </section>

              {/* PAYMENT SUMMARY */}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">
                      Course Fee
                    </p>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                      <IndianRupee className="h-4 w-4" />
                    </div>
                  </div>

                  <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                    {formatCurrency(coursePaymentSummary.courseFee)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Total course amount
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 shadow-sm transition hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-emerald-700">
                      Total Paid
                    </p>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-emerald-600">
                      <CheckCircle className="h-4 w-4" />
                    </div>
                  </div>

                  <p className="mt-3 text-2xl font-bold tracking-tight text-emerald-700">
                    {formatCurrency(coursePaymentSummary.totalPaid)}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-600/70">
                    Amount received
                  </p>
                </div>

                <div className="rounded-2xl border border-orange-100 bg-orange-50/70 p-5 shadow-sm transition hover:shadow-md">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-orange-700">
                      Pending
                    </p>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-orange-600">
                      <Receipt className="h-4 w-4" />
                    </div>
                  </div>

                  <p className="mt-3 text-2xl font-bold tracking-tight text-orange-700">
                    {formatCurrency(coursePaymentSummary.pendingAmount)}
                  </p>
                  <p className="mt-1 text-[11px] text-orange-600/70">
                    Remaining amount
                  </p>
                </div>
              </div>

              {/* INSTALLMENT COUNTS */}

              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                {[
                  {
                    label: "Installments",
                    value: coursePaymentSummary.totalInstallments,
                    style: "border-slate-200 bg-white text-slate-900",
                    labelStyle: "text-slate-400",
                  },
                  {
                    label: "Paid",
                    value: coursePaymentSummary.paidInstallments,
                    style:
                      "border-emerald-100 bg-emerald-50 text-emerald-700",
                    labelStyle: "text-emerald-600",
                  },
                  {
                    label: "Partial",
                    value: coursePaymentSummary.partialInstallments,
                    style: "border-blue-100 bg-blue-50 text-blue-700",
                    labelStyle: "text-blue-600",
                  },
                  {
                    label: "Pending",
                    value: coursePaymentSummary.pendingInstallments,
                    style:
                      "border-orange-100 bg-orange-50 text-orange-700",
                    labelStyle: "text-orange-600",
                  },
                  {
                    label: "Overdue",
                    value: coursePaymentSummary.overdueInstallments,
                    style: "border-red-100 bg-red-50 text-red-700",
                    labelStyle: "text-red-600",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-2xl border p-4 ${item.style}`}
                  >
                    <p
                      className={`text-[11px] font-semibold ${item.labelStyle}`}
                    >
                      {item.label}
                    </p>
                    <p className="mt-2 text-xl font-bold">{item.value}</p>
                  </div>
                ))}
              </div>

              {/* PAYMENT PROGRESS */}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Payment progress
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Overall course fee collection
                    </p>
                  </div>

                  <span className="text-lg font-bold text-[#1A7A6E]">
                    {coursePaymentSummary.paymentProgress}%
                  </span>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1A7A6E] to-[#14665C] transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          Number(coursePaymentSummary.paymentProgress || 0)
                        )
                      )}%`,
                    }}
                  />
                </div>

                <div className="mt-3 flex justify-between text-[11px] text-slate-400">
                  <span>
                    Paid: {formatCurrency(coursePaymentSummary.totalPaid)}
                  </span>
                  <span>
                    Fee: {formatCurrency(coursePaymentSummary.courseFee)}
                  </span>
                </div>
              </section>

              {/* INSTALLMENT HISTORY */}

              <section>
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Installment History
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      Installments and payment status for this course.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={openAddPaymentModal}
                    disabled={coursePaymentSummary.pendingAmount <= 0}
                    className={primaryBtn}
                  >
                    <Plus className="h-4 w-4" />
                    Add Payment
                  </button>
                </div>

                {isLoadingCoursePayments ? (
                  <div className="flex min-h-40 items-center justify-center rounded-2xl border border-slate-200 bg-white">
                    <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
                      <Loader2 className="h-5 w-5 animate-spin text-[#1A7A6E]" />
                      Loading installments...
                    </div>
                  </div>
                ) : courseInstallments.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1A7A6E]/10 text-[#1A7A6E]">
                      <CreditCard className="h-7 w-7" />
                    </div>

                    <p className="mt-4 text-sm font-bold text-slate-800">
                      No installments found
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      No installment has been recorded for this course yet.
                    </p>

                    {coursePaymentSummary.pendingAmount > 0 && (
                      <button
                        type="button"
                        onClick={openAddPaymentModal}
                        className={`${primaryBtn} mt-5`}
                      >
                        <Plus className="h-4 w-4" />
                        Add First Payment
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="max-h-[420px] overflow-auto">
                      <table className="w-full min-w-[900px] text-sm">
                        <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
                          <tr>
                            <th className="px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Installment
                            </th>
                            <th className="px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Amount
                            </th>
                            <th className="px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Paid
                            </th>
                            <th className="px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Due Date
                            </th>
                            <th className="px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Method
                            </th>
                            <th className="px-4 py-4 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Status
                            </th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {courseInstallments.map((installment) => (
                            <tr
                              key={installment._id}
                              className="transition hover:bg-[#1A7A6E]/5"
                            >
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1A7A6E]/10 text-xs font-bold text-[#1A7A6E]">
                                    #{installment.installmentNumber}
                                  </div>

                                  <div>
                                    <p className="text-sm font-bold text-slate-800">
                                      Installment{" "}
                                      {installment.installmentNumber}
                                    </p>

                                    {installment.notes && (
                                      <p className="mt-0.5 max-w-[180px] truncate text-xs text-slate-400">
                                        {installment.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3.5 font-semibold text-slate-800">
                                {formatCurrency(installment.amount)}
                              </td>

                              <td className="px-4 py-3.5 font-bold text-emerald-700">
                                {formatCurrency(installment.paidAmount)}
                              </td>

                              <td className="px-4 py-3.5 text-slate-600">
                                <div className="flex items-center gap-2">
                                  <CalendarDays className="h-4 w-4 text-slate-400" />
                                  {formatDate(installment.dueDate)}
                                </div>
                              </td>

                              <td className="px-4 py-3.5">
                                {installment.paymentMethod ? (
                                  <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600">
                                    {installment.paymentMethod}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    -
                                  </span>
                                )}
                              </td>

                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-bold ${getInstallmentStatusClass(
                                    installment.status
                                  )}`}
                                >
                                  {getInstallmentStatusIcon(
                                    installment.status
                                  )}
                                  {installment.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            </div>

            <div className="flex justify-end border-t border-slate-100 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setIsCourseDetailsModalOpen(false)}
                className={secondaryBtn}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD PAYMENT MODAL */}

      {isPaymentModalOpen && selectedCourse && viewingStudent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
          <div className={`${modalPanel} max-w-md`}>
            <ModalHeader
              title="Add Payment"
              subtitle={selectedCourse.title}
              onClose={() => setIsPaymentModalOpen(false)}
            />

            <div className="max-h-[75vh] space-y-4 overflow-y-auto bg-[#FAFAFD] p-5">
              <div>
                <label className={labelClass}>Student</label>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                  {viewingStudent.name}
                </div>
              </div>

              <div>
                <label className={labelClass}>Course</label>
                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
                  {selectedCourse.title}
                </div>
              </div>

              <div className="rounded-2xl border border-orange-100 bg-orange-50 px-4 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-orange-700">
                    Pending Amount
                  </span>
                  <span className="text-lg font-bold text-orange-700">
                    {formatCurrency(coursePaymentSummary.pendingAmount)}
                  </span>
                </div>
              </div>

              <div>
                <label className={labelClass}>Payment Amount</label>

                <div className="relative">
                  <IndianRupee className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    min="1"
                    max={coursePaymentSummary.pendingAmount}
                    value={paymentForm.amount}
                    onChange={(e) =>
                      setPaymentForm((previous) => ({
                        ...previous,
                        amount: e.target.value,
                      }))
                    }
                    placeholder="Enter amount"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Payment Date</label>
                <input
                  type="date"
                  value={paymentForm.paymentDate}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      paymentDate: e.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Payment Method</label>
                <select
                  value={paymentForm.paymentMethod}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      paymentMethod: e.target.value as PaymentMethod,
                    }))
                  }
                  className={`${inputClass} bg-white`}
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="RAZORPAY">Razorpay</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>
                  Transaction / Reference ID
                </label>
                <input
                  type="text"
                  value={paymentForm.transactionId}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      transactionId: e.target.value,
                    }))
                  }
                  placeholder="Optional reference ID"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Notes</label>
                <textarea
                  rows={3}
                  value={paymentForm.notes}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      notes: e.target.value,
                    }))
                  }
                  placeholder="Optional payment note"
                  className={`${inputClass} resize-none`}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 bg-white px-5 py-4">
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(false)}
                className={secondaryBtn}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isAddingPayment}
                onClick={handleAddPayment}
                className={primaryBtn}
              >
                {isAddingPayment && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Add Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
