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

  // Per-student enrollment dates (returned by /students/:id/courses)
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

/* =========================================================
   INSTALLMENT TYPES
========================================================= */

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

type CompletionState = "Completed" | "Overdue" | "On track" | "No target date";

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
      return "bg-emerald-100 text-emerald-700";
    case "Overdue":
      return "bg-red-100 text-red-700";
    case "On track":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

/* =========================================================
   SHARED STYLE STRINGS
========================================================= */

const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-violet-500";

const labelClass = "mb-1.5 block text-xs font-semibold text-gray-600";

const thClass =
  "px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";

const secondaryBtn =
  "rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50";

/* =========================================================
   HELPERS
========================================================= */

function getErrorMessage(error: unknown, fallback: string) {
  const apiError = error as ApiError;

  return apiError?.response?.data?.message || apiError?.message || fallback;
}

function formatDate(date?: string | null) {
  if (!date) {
    return "-";
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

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
      return "bg-emerald-100 text-emerald-700";
    case "PARTIAL":
      return "bg-blue-100 text-blue-700";
    case "OVERDUE":
    case "FAILED":
      return "bg-red-100 text-red-700";
    case "REFUNDED":
      return "bg-gray-100 text-gray-700";
    case "PENDING":
    default:
      return "bg-orange-100 text-orange-700";
  }
}

function getInstallmentStatusIcon(status?: InstallmentStatus) {
  switch (status) {
    case "PAID":
      return <CheckCircle className="h-3.5 w-3.5" />;
    case "OVERDUE":
      return <AlertCircle className="h-3.5 w-3.5" />;
    default:
      return <Clock className="h-3.5 w-3.5" />;
  }
}

/* =========================================================
   STUDENT DETAILS (VIEW) MODAL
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
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p className="mt-0.5 break-words text-sm font-medium text-gray-900">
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
    <section className="rounded-xl border border-gray-200 bg-white p-5">
      <h3 className="mb-4 text-sm font-semibold text-gray-900">{title}</h3>

      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {children}
      </div>
    </section>
  );
}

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
      : "bg-gray-100 text-gray-600 ring-gray-200";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* PROFILE HEADER */}

        <div className="relative shrink-0 bg-gradient-to-br from-violet-600 to-violet-800 px-6 pb-6 pt-5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-lg p-2 text-violet-100 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-violet-700 shadow-md">
              {student.name?.charAt(0)?.toUpperCase() || "?"}
            </div>

            <div className="min-w-0 pr-10">
              <h2 className="truncate text-xl font-bold text-white">
                {student.name}
              </h2>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-white/15 px-2 py-1 text-xs font-medium text-white">
                  {student.studentCode || "No code"}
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

          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-violet-50">
            {student.phone && (
              <span className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4 text-violet-200" />
                {student.phone}
              </span>
            )}

            {student.email && (
              <span className="inline-flex items-center gap-2">
                <Mail className="h-4 w-4 text-violet-200" />
                {student.email}
              </span>
            )}
          </div>
        </div>

        {/* BODY */}

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-gray-50 p-6">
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

          <DetailsSection title="Guardian">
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

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h3 className="mb-3 text-sm font-semibold text-gray-900">
              Address
            </h3>

            <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
              {student.address?.trim() || "No address added."}
            </p>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">
                Courses
                <span className="ml-2 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700">
                  {courseNames.length}
                </span>
              </h3>

              <button
                type="button"
                onClick={onViewCourses}
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700"
              >
                Manage courses
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {courseNames.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {courseNames.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-700"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                Not enrolled in any course yet.
              </p>
            )}
          </section>
        </div>

        {/* FOOTER */}

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-gray-200 bg-white px-6 py-4">
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Close
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
          >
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
  /* ---------- STUDENT STATES ---------- */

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

  /* ---------- COURSE STATES ---------- */

  const [courses, setCourses] = useState<Course[]>([]);
  const [isAssignCourseModalOpen, setIsAssignCourseModalOpen] = useState(false);
  const [assigningStudent, setAssigningStudent] = useState<Student | null>(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [isAssigningCourse, setIsAssigningCourse] = useState(false);

  /* ---------- VIEW COURSES ---------- */

  const [isViewCoursesModalOpen, setIsViewCoursesModalOpen] = useState(false);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [studentCourses, setStudentCourses] = useState<StudentCourse[]>([]);
  const [isLoadingStudentCourses, setIsLoadingStudentCourses] = useState(false);

  /* ---------- COURSE DETAILS / INSTALLMENTS ---------- */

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

  /* =======================================================
     FETCH STUDENTS
  ======================================================= */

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

  /* =======================================================
     FETCH COURSES
  ======================================================= */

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

  /* =======================================================
     FILTER STUDENTS
  ======================================================= */

  const filteredStudents = useMemo(() => {
    const query = search.toLowerCase().trim();

    return students.filter((student) => {
      const resolvedType: StudentType =
        student.studentType ||
        (student.schoolId || student.schoolName?.trim() ? "SCHOOL" : "COMPANY");

      if (typeFilter !== "ALL" && resolvedType !== typeFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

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

  /* =======================================================
     COURSE ASSIGNMENT CHECK
  ======================================================= */

  function isCourseAssignedToStudent(
    course: Course,
    student: Student | null
  ) {
    if (!student) {
      return false;
    }

    const enrolledCourses = student.enrolledCourses || [];

    const existsInStudent =
      enrolledCourses.includes(course._id) ||
      enrolledCourses.includes(course.title);

    const existsInCourse = course.students?.some(
      (studentId) => String(studentId) === String(student._id)
    );

    return existsInStudent || !!existsInCourse;
  }

  /* =======================================================
     GET ASSIGNED COURSE NAMES
  ======================================================= */

  function getAssignedCourseNames(student: Student) {
    const names = new Set<string>();

    if (student.enrolledCourses && student.enrolledCourses.length) {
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

      if (assigned) {
        names.add(course.title);
      }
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

  /* =======================================================
     OPEN ADD / EDIT / VIEW STUDENT
  ======================================================= */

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

  /* =======================================================
     FORM CHANGE
  ======================================================= */

  function handleFormChange(field: keyof StudentFormData, value: string) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  /* =======================================================
     SAVE STUDENT
  ======================================================= */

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

  /* =======================================================
     DELETE STUDENT
  ======================================================= */

  async function handleDeleteStudent(student: Student) {
    const confirmed = window.confirm(`Delete ${student.name}?`);

    if (!confirmed) {
      return;
    }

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

  /* =======================================================
     OPEN ASSIGN COURSE MODAL
  ======================================================= */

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

  /* =======================================================
     FILTER AVAILABLE COURSES
  ======================================================= */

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

  /* =======================================================
     TOGGLE COURSE
  ======================================================= */

  function toggleCourseSelection(courseId: string) {
    setSelectedCourseIds((previous) =>
      previous.includes(courseId)
        ? previous.filter((id) => id !== courseId)
        : [...previous, courseId]
    );
  }

  /* =======================================================
     ASSIGN COURSES
  ======================================================= */

  async function handleAssignCourses() {
    if (!assigningStudent) {
      return;
    }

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
          if (!assignedCourseIds.includes(course._id)) {
            return course;
          }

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
          if (student._id !== assigningStudent._id) {
            return student;
          }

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

  /* =======================================================
     VIEW STUDENT COURSES
  ======================================================= */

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

  /* =======================================================
     OPEN COURSE DETAILS
  ======================================================= */

  async function openCourseDetails(course: StudentCourse) {
    if (!viewingStudent) {
      return;
    }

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

  /* =======================================================
     REMOVE STUDENT FROM COURSE
  ======================================================= */

  async function handleRemoveCourse(course: StudentCourse) {
    if (!viewingStudent) {
      return;
    }

    const confirmed = window.confirm(
      `Remove "${course.title}" from ${viewingStudent.name}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(`/courses/${course._id}/students/${viewingStudent._id}`);

      setStudentCourses((previous) =>
        previous.filter((item) => item._id !== course._id)
      );

      setCourses((previous) =>
        previous.map((item) => {
          if (item._id !== course._id) {
            return item;
          }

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
          if (student._id !== viewingStudent._id) {
            return student;
          }

          const updatedEnrolledCourses = (student.enrolledCourses || []).filter(
            (courseIdOrName) =>
              courseIdOrName !== course._id && courseIdOrName !== course.title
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

  /* =======================================================
     OPEN ADD PAYMENT MODAL
  ======================================================= */

  /* =======================================================
     SAVE COURSE COMPLETION DATES

     PUT /students/:studentId/courses/:courseId/completion
     body: { expectedCompletionDate, completedDate }  (null clears)
  ======================================================= */

  async function handleSaveCompletion() {
    if (!viewingStudent || !selectedCourse) {
      return;
    }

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

  /* =======================================================
     LOAD COURSE INSTALLMENTS

     API RESPONSE:
     { message, summary: {...}, installments: [...] }
     There is NO `payments` property, so we read
     `data.installments`.
  ======================================================= */

  async function loadCoursePayments(studentId: string, course: StudentCourse) {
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

  /* =======================================================
     ADD PAYMENT / INSTALLMENT

     POST /installments/:studentId/courses/:courseId/installments
  ======================================================= */

  async function handleAddPayment() {
    if (!viewingStudent || !selectedCourse) {
      return;
    }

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

  /* =======================================================
     REFRESH EVERYTHING
  ======================================================= */

  async function handleRefresh() {
    await Promise.all([fetchStudents(), fetchCourses()]);
  }

  /* =======================================================
     DERIVED: student shown in the details (view) modal
  ======================================================= */

  const detailsStudent =
    isModalOpen && viewOnly
      ? students.find((item) => item._id === editingId) || null
      : null;

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <div className="min-h-screen bg-gray-50">
      {/* =================================================
          HEADER
      ================================================= */}

      <div className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100">
                <Users className="h-5 w-5 text-violet-600" />
              </div>

              <div>
                <h1 className="text-xl font-bold text-gray-900">Students</h1>

                <p className="text-sm text-gray-500">
                  Manage students, courses and payments
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>

              <button
                type="button"
                onClick={openAddStudentModal}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-violet-700"
              >
                <Plus className="h-4 w-4" />
                Add Student
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =================================================
          MAIN
      ================================================= */}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* ERROR */}

        {pageError && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{pageError}</span>

            <button
              type="button"
              onClick={fetchStudents}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* SEARCH + TYPE FILTER */}

        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search students..."
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
            />
          </div>

          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
            {(
              [
                { value: "ALL", label: "All" },
                { value: "COMPANY", label: "Company" },
                { value: "SCHOOL", label: "School" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  typeFilter === opt.value
                    ? "bg-violet-600 text-white shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* STUDENT TABLE */}

        {isLoading ? (
          <div className="flex min-h-[400px] items-center justify-center rounded-xl border border-gray-200 bg-white">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
              Loading students...
            </div>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center">
            <Users className="mx-auto h-10 w-10 text-gray-300" />

            <h3 className="mt-3 text-sm font-semibold text-gray-900">
              No students found
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Try changing your search or add a new student.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="h-screen overflow-x-auto">
              <table className="w-full min-w-[1100px]">
                <thead className="border-b border-gray-200 bg-gray-50">
                  <tr>
                    <th className={thClass}>Student</th>
                    <th className={thClass}>Contact</th>
                    <th className={thClass}>School</th>
                    <th className={thClass}>Courses</th>
                    <th className={thClass}>Status</th>
                    <th className={`${thClass} !text-right`}>Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredStudents.map((student) => {
                    const assignedCourseNames = getAssignedCourseNames(student);

                    return (
                      <tr key={student._id} className="hover:bg-gray-50/70">
                        {/* STUDENT */}

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
                              {student.name?.charAt(0)?.toUpperCase()}
                            </div>

                            <div>
                              <p className="font-semibold text-gray-900">
                                {student.name}
                              </p>

                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span className="text-xs text-gray-500">
                                  {student.studentCode}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    (student.studentType ||
                                      (student.schoolId || student.schoolName?.trim()
                                        ? "SCHOOL"
                                        : "COMPANY")) === "SCHOOL"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-violet-50 text-violet-700"
                                  }`}
                                >
                                  {(student.studentType ||
                                    (student.schoolId || student.schoolName?.trim()
                                      ? "SCHOOL"
                                      : "COMPANY")) === "SCHOOL"
                                    ? "School"
                                    : "Company"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* CONTACT */}

                        <td className="px-5 py-4">
                          <div className="space-y-1">
                            {student.phone && (
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <Phone className="h-3.5 w-3.5 text-gray-400" />
                                {student.phone}
                              </div>
                            )}

                            {student.email && (
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <Mail className="h-3.5 w-3.5 text-gray-400" />
                                {student.email}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* SCHOOL */}

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-sm text-gray-700">
                            <GraduationCap className="h-4 w-4 text-gray-400" />
                            {student.schoolName || "-"}
                          </div>
                        </td>

                        {/* COURSES */}

                        <td className="px-5 py-4">
                          {assignedCourseNames.length > 0 ? (
                            <div className="max-w-xs">
                              <div className="flex flex-wrap gap-1.5">
                                {assignedCourseNames.slice(0, 2).map((name) => (
                                  <span
                                    key={name}
                                    className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700"
                                  >
                                    {name}
                                  </span>
                                ))}

                                {assignedCourseNames.length > 2 && (
                                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                                    +{assignedCourseNames.length - 2}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">
                              No courses
                            </span>
                          )}
                        </td>

                        {/* STATUS */}

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              student.status === "Active"
                                ? "bg-emerald-50 text-emerald-700"
                                : student.status === "Completed"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {(student.status === "Active" ||
                              student.status === "Completed") && (
                              <CheckCircle className="h-3.5 w-3.5" />
                            )}

                            {student.status}
                          </span>
                        </td>

                        {/* ACTIONS */}

                        <td className="px-5 py-4">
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
                                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                              >
                                <MoreHorizontal className="h-5 w-5" />
                              </button>

                              {menuStudent === student._id && (
                                <div className="absolute right-0 top-10 z-20 w-52 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl">
                                  <button
                                    type="button"
                                    onClick={() => openViewStudent(student)}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                  >
                                    <Eye className="h-4 w-4" />
                                    View Student
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openEditStudent(student)}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                  >
                                    <Pencil className="h-4 w-4" />
                                    Edit Student
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openAssignCourseModal(student)
                                    }
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-violet-50 hover:text-violet-700"
                                  >
                                    <BookOpen className="h-4 w-4" />
                                    Assign Course
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openViewCoursesModal(student)
                                    }
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-violet-50 hover:text-violet-700"
                                  >
                                    <GraduationCap className="h-4 w-4" />
                                    View Courses
                                  </button>

                                  <div className="my-1 border-t border-gray-100" />

                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => handleDeleteStudent(student)}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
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
          </div>
        )}
      </main>

      {/* =====================================================
          STUDENT DETAILS (VIEW) MODAL  — NEW DESIGN
      ===================================================== */}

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

      {/* =====================================================
          ADD / EDIT STUDENT MODAL
      ===================================================== */}

      {isModalOpen && !viewOnly && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingId ? "Edit Student" : "Add Student"}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Enter student information below
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[75vh] overflow-y-auto p-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>Student Code</label>
                  <input
                    type="text"
                    value={formData.studentCode}
                    onChange={(e) =>
                      handleFormChange("studentCode", e.target.value)
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Name</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleFormChange("name", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleFormChange("email", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => handleFormChange("phone", e.target.value)}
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
                  <label className={labelClass}>Status</label>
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
                    className={`${inputClass} resize-none`}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-gray-200 px-6 py-4">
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
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}

                {editingId ? "Update Student" : "Add Student"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          ASSIGN COURSE MODAL
      ===================================================== */}

      {isAssignCourseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Assign Courses
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  {assigningStudent?.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsAssignCourseModalOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Search courses..."
                  className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-4 text-sm outline-none focus:border-violet-500"
                />
              </div>

              {isLoadingCourses ? (
                <div className="flex min-h-40 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-violet-600" />
                </div>
              ) : filteredCourses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 py-10 text-center">
                  <BookOpen className="mx-auto h-8 w-8 text-gray-300" />

                  <p className="mt-2 text-sm font-semibold text-gray-700">
                    No available courses
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    All matching courses may already be assigned.
                  </p>
                </div>
              ) : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto">
                  {filteredCourses.map((course) => {
                    const selected = selectedCourseIds.includes(course._id);

                    return (
                      <button
                        key={course._id}
                        type="button"
                        onClick={() => toggleCourseSelection(course._id)}
                        className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition ${
                          selected
                            ? "border-violet-400 bg-violet-50"
                            : "border-gray-200 hover:border-violet-200 hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                              selected
                                ? "bg-violet-600 text-white"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {selected ? (
                              <CheckCircle className="h-5 w-5" />
                            ) : (
                              <BookOpen className="h-5 w-5" />
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-gray-900">
                              {course.title}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              {course.level || "BEGINNER"} •{" "}
                              {course.courseType || "ONLINE"}
                            </p>
                          </div>
                        </div>

                        <span className="text-sm font-semibold text-gray-900">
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

            <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4">
              <p className="text-xs text-gray-500">
                {selectedCourseIds.length} course
                {selectedCourseIds.length !== 1 && "s"} selected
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
                  disabled={isAssigningCourse || selectedCourseIds.length === 0}
                  onClick={handleAssignCourses}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isAssigningCourse && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}

                  Assign Course
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          VIEW COURSES MODAL
      ===================================================== */}

      {isViewCoursesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Enrolled Courses
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  {viewingStudent?.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsViewCoursesModalOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-6">
              {isLoadingStudentCourses ? (
                <div className="flex min-h-48 items-center justify-center">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
                    Loading courses...
                  </div>
                </div>
              ) : studentCourses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 py-12 text-center">
                  <GraduationCap className="mx-auto h-10 w-10 text-gray-300" />

                  <h3 className="mt-3 text-sm font-semibold text-gray-900">
                    No courses assigned
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    This student is not enrolled in any courses.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {studentCourses.map((course) => (
                    <div
                      key={course._id}
                      className="rounded-xl border border-gray-200 bg-white p-4 transition hover:border-violet-200 hover:shadow-sm"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => openCourseDetails(course)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
                            <BookOpen className="h-5 w-5" />
                          </div>

                          <div className="min-w-0">
                            <h3 className="truncate font-semibold text-gray-900">
                              {course.title}
                            </h3>

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                              {course.level && <span>{course.level}</span>}

                              {course.courseType && (
                                <>
                                  <span>•</span>
                                  <span>{course.courseType}</span>
                                </>
                              )}

                              {course.duration?.value && (
                                <>
                                  <span>•</span>
                                  <span>
                                    {course.duration.value}{" "}
                                    {course.duration.unit}
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`rounded-full px-2 py-0.5 font-semibold ${getCompletionStateClass(
                                  getCompletionState(
                                    course.expectedCompletionDate,
                                    course.completedDate
                                  )
                                )}`}
                              >
                                {getCompletionState(
                                  course.expectedCompletionDate,
                                  course.completedDate
                                )}
                              </span>

                              {course.expectedCompletionDate && (
                                <span className="text-gray-500">
                                  Expected{" "}
                                  {formatDate(course.expectedCompletionDate)}
                                </span>
                              )}

                              {course.completedDate && (
                                <span className="text-gray-500">
                                  Completed {formatDate(course.completedDate)}
                                </span>
                              )}
                            </div>
                          </div>

                          <ChevronRight className="ml-auto h-5 w-5 shrink-0 text-gray-400" />
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCourseDetails(course)}
                            className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100"
                          >
                            <CreditCard className="h-4 w-4" />
                            Manage
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveCourse(course)}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100"
                          >
                            <UserX className="h-4 w-4" />
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-gray-200 px-6 py-4">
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

      {/* =====================================================
          COURSE DETAILS / INSTALLMENTS MODAL
      ===================================================== */}

      {isCourseDetailsModalOpen && selectedCourse && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100">
                  <BookOpen className="h-5 w-5 text-violet-600" />
                </div>

                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold text-gray-900">
                    {selectedCourse.title}
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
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
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* BODY */}

            <div className="max-h-[78vh] overflow-y-auto p-6">
              {/* COURSE INFO */}

              <div className="mb-6 rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div>
                    <p className="text-xs text-gray-500">Level</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {selectedCourse.level || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Course Type</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {selectedCourse.courseType || "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Duration</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {selectedCourse.duration?.value
                        ? `${selectedCourse.duration.value} ${
                            selectedCourse.duration.unit || ""
                          }`
                        : "-"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Certificate</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {selectedCourse.certificateEnabled
                        ? "Enabled"
                        : "Disabled"}
                    </p>
                  </div>
                </div>
              </div>

              {/* COMPLETION DATES */}

              <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">
                      Course completion
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      Set the target date and record when the student finished.
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getCompletionStateClass(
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
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSavingCompletion && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Save dates
                  </button>
                </div>
              </div>

              {/* PAYMENT SUMMARY */}

              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-gray-500">
                      Course Fee
                    </p>
                    <IndianRupee className="h-4 w-4 text-gray-400" />
                  </div>

                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {formatCurrency(coursePaymentSummary.courseFee)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-emerald-700">
                      Total Paid
                    </p>
                    <CheckCircle className="h-4 w-4 text-emerald-600" />
                  </div>

                  <p className="mt-2 text-2xl font-bold text-emerald-700">
                    {formatCurrency(coursePaymentSummary.totalPaid)}
                  </p>
                </div>

                <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-orange-700">
                      Pending
                    </p>
                    <Receipt className="h-4 w-4 text-orange-600" />
                  </div>

                  <p className="mt-2 text-2xl font-bold text-orange-700">
                    {formatCurrency(coursePaymentSummary.pendingAmount)}
                  </p>
                </div>
              </div>

              {/* EXTRA SUMMARY */}

              <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
                <div className="rounded-lg border border-gray-200 bg-white p-3">
                  <p className="text-[11px] font-medium text-gray-500">
                    Installments
                  </p>
                  <p className="mt-1 text-lg font-bold text-gray-900">
                    {coursePaymentSummary.totalInstallments}
                  </p>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-[11px] font-medium text-emerald-700">
                    Paid
                  </p>
                  <p className="mt-1 text-lg font-bold text-emerald-700">
                    {coursePaymentSummary.paidInstallments}
                  </p>
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                  <p className="text-[11px] font-medium text-blue-700">
                    Partial
                  </p>
                  <p className="mt-1 text-lg font-bold text-blue-700">
                    {coursePaymentSummary.partialInstallments}
                  </p>
                </div>

                <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
                  <p className="text-[11px] font-medium text-orange-700">
                    Pending
                  </p>
                  <p className="mt-1 text-lg font-bold text-orange-700">
                    {coursePaymentSummary.pendingInstallments}
                  </p>
                </div>

                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-[11px] font-medium text-red-700">
                    Overdue
                  </p>
                  <p className="mt-1 text-lg font-bold text-red-700">
                    {coursePaymentSummary.overdueInstallments}
                  </p>
                </div>
              </div>

              {/* PAYMENT PROGRESS */}

              <div className="mb-6">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-600">
                    Payment Progress
                  </span>

                  <span className="text-xs font-bold text-violet-600">
                    {coursePaymentSummary.paymentProgress}%
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full rounded-full bg-violet-600 transition-all"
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
              </div>

              {/* INSTALLMENTS HEADER */}

              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-gray-900">
                    Installment History
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Installments and payment status for this course
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openAddPaymentModal}
                  disabled={
                    coursePaymentSummary.totalPaid ===
                    coursePaymentSummary.courseFee
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  Add Payment
                </button>
              </div>

              {/* INSTALLMENTS LIST */}

              {isLoadingCoursePayments ? (
                <div className="flex min-h-40 items-center justify-center">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
                    Loading installments...
                  </div>
                </div>
              ) : courseInstallments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 py-12 text-center">
                  <CreditCard className="mx-auto h-9 w-9 text-gray-300" />

                  <p className="mt-3 text-sm font-semibold text-gray-800">
                    No installments found
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    No installment has been recorded for this course yet.
                  </p>

                  {coursePaymentSummary.pendingAmount > 0 && (
                    <button
                      type="button"
                      onClick={openAddPaymentModal}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                    >
                      <Plus className="h-4 w-4" />
                      Add First Payment
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-gray-200">
                  <div className="h-screen overflow-x-auto">
                    <table className="w-full min-w-[1000px] text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className={thClass.replace("px-5", "px-4")}>
                            Installment
                          </th>
                          <th className={thClass.replace("px-5", "px-4")}>
                            Amount
                          </th>
                          <th className={thClass.replace("px-5", "px-4")}>
                            Paid
                          </th>
                          <th className={thClass.replace("px-5", "px-4")}>
                            Paid Date
                          </th>
                          <th className={thClass.replace("px-5", "px-4")}>
                            Method
                          </th>
                          <th className={thClass.replace("px-5", "px-4")}>
                            Status
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {courseInstallments.map((installment) => (
                          <tr key={installment._id} className="hover:bg-gray-50">
                            {/* INSTALLMENT */}

                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-xs font-bold text-violet-700">
                                  #{installment.installmentNumber}
                                </div>

                                <div>
                                  <p className="text-sm font-semibold text-gray-900">
                                    Installment {installment.installmentNumber}
                                  </p>

                                  {installment.notes && (
                                    <p className="mt-0.5 max-w-[180px] truncate text-xs text-gray-400">
                                      {installment.notes}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* AMOUNT */}

                            <td className="px-4 py-3 font-semibold text-gray-900">
                              {formatCurrency(installment.amount)}
                            </td>

                            {/* PAID */}

                            <td className="px-4 py-3 font-semibold text-emerald-700">
                              {formatCurrency(installment.paidAmount)}
                            </td>

                            {/* DATE */}

                            <td className="px-4 py-3 text-gray-700">
                              <div className="flex items-center gap-2">
                                <CalendarDays className="h-4 w-4 text-gray-400" />
                                {formatDate(installment.dueDate)}
                              </div>
                            </td>

                            {/* METHOD */}

                            <td className="px-4 py-3">
                              {installment.paymentMethod ? (
                                <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">
                                  {installment.paymentMethod}
                                </span>
                              ) : (
                                <span className="text-xs text-gray-400">-</span>
                              )}
                            </td>

                            {/* STATUS */}

                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${getInstallmentStatusClass(
                                  installment.status
                                )}`}
                              >
                                {getInstallmentStatusIcon(installment.status)}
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
            </div>

            {/* FOOTER */}

            <div className="flex justify-end border-t border-gray-200 px-6 py-4">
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

      {/* =====================================================
          ADD PAYMENT MODAL
      ===================================================== */}

      {isPaymentModalOpen && selectedCourse && viewingStudent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="font-semibold text-gray-900">Add Payment</h2>

                <p className="mt-1 text-xs text-gray-500">
                  {selectedCourse.title}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {/* STUDENT */}

              <div>
                <label className={labelClass}>Student</label>

                <div className="rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
                  {viewingStudent.name}
                </div>
              </div>

              {/* COURSE */}

              <div>
                <label className={labelClass}>Course</label>

                <div className="rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
                  {selectedCourse.title}
                </div>
              </div>

              {/* PENDING */}

              <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-orange-700">
                    Pending Amount
                  </span>

                  <span className="text-sm font-bold text-orange-700">
                    {formatCurrency(coursePaymentSummary.pendingAmount)}
                  </span>
                </div>
              </div>

              {/* AMOUNT */}

              <div>
                <label className={labelClass}>Amount</label>

                <div className="relative">
                  <IndianRupee className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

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
                    className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                  />
                </div>
              </div>

              {/* DATE */}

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

              {/* METHOD */}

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

              {/* TRANSACTION ID */}

              <div>
                <label className={labelClass}>Transaction / Reference ID</label>

                <input
                  type="text"
                  value={paymentForm.transactionId}
                  onChange={(e) =>
                    setPaymentForm((previous) => ({
                      ...previous,
                      transactionId: e.target.value,
                    }))
                  }
                  placeholder="Optional"
                  className={inputClass}
                />
              </div>

              {/* NOTES */}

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

              {/* FOOTER */}

              <div className="flex justify-end gap-3 pt-2">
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
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isAddingPayment && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}

                  Add Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}