
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/lib/axios";
import { jsPDF } from "jspdf";

import {
  School as SchoolIcon,
  Users,
  BookOpen,
  Wallet,
  Plus,
  Search,
  MapPin,
  Phone,
  Mail,
  Pencil,
  Trash2,
  X,
  CalendarDays,
  Loader2,
  RefreshCw,
  IndianRupee,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  ListChecks,
  Download,
  CalendarCheck,
  Clock3,
  XCircle,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type Course = {
  _id: string;
  title: string;
  status?: string;
};

type Employee = {
  _id: string;
  name: string;
  employeeCode?: string;
  role?: string;
  department?: string;
  status?: string;
};

type SchoolClass = {
  _id: string;
  className: string;
  section?: string;
  studentCount: number;
  status: string;
  instructorId?: string | null;
  startDate?: string;
  endDate?: string;
  remarks?: string;
  coursefee?: number;
  courseId?: string | { _id: string; title: string } | null;
  installments?: ClassInstallment[];
};

type Fee = {
  _id: string;
  amount: number;
  collectedDate: string;
  paymentMethod: string;
  receiptNumber?: string;
  transactionReference?: string;
  remarks?: string;
  classId?: string;
};


type ClassInstallment = {
  _id: string;
  courseId?: string;
  installmentNumber: number;
  amount: number;
  dueDate: string;
  paidAmount: number;
  status: string;
  paidDate?: string | null;
  paymentMethod?: string;
  transactionId?: string;
};

type ClassFeeDetails = {
  schoolId: string;
  schoolName: string;
  classId: string;
  className: string;
  section?: string;
  coursefee: number;
  installments: ClassInstallment[];
  totalInstallmentAmount: number;
  totalPaid: number;
  totalBalance: number;
};

type School = {
  _id: string;
  schoolName: string;
  schoolCode: string;
  place: string;
  address?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  status: string;
  remarks?: string;
  classes: SchoolClass[];
  feeCollections: Fee[];
  totalStudents?: number;
  totalClasses?: number;
  totalFeesCollected?: number;
};

type SchoolVisit = {
  _id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  date: string;
  className?: string;
  status: string;
  remarks?: string;
};

/* First and last day of a month such as "2026-12" */
const monthBounds = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();

  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
};

type DailyTopic = {
  _id: string;
  schoolId: string;
  classId: string;
  instructorId?: string;
  instructorName?: string;
  instructorCode?: string;
  date: string;
  topicsCovered: string[];
  completionStatus: string;
  remarks?: string;
};

const getSchoolCollectedFees = (school: School) => {
  const directCollections = (school.feeCollections || []).reduce(
    (sum, fee) => sum + Number(fee.amount || 0),
    0
  );
  const installmentPayments = (school.classes || []).reduce(
    (schoolSum, schoolClass) =>
      schoolSum +
      (schoolClass.installments || []).reduce(
        (classSum, installment) =>
          classSum + getRecordedPaidAmount(installment),
        0
      ),
    0
  );

  return directCollections + installmentPayments;
};

type Tab = "schools" | "classes" | "topics" | "fees";

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getError = (error: any, fallback: string) =>
  error?.response?.data?.message || fallback;

const formatDate = (date?: string) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const currency = (amount = 0) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

/* Returns the course id whether the class holds an id or a populated object */
const getCourseId = (courseId: SchoolClass["courseId"]) => {
  if (!courseId) return "";
  return typeof courseId === "object" ? courseId._id : courseId;
};

/* Returns the course title, or "" when no course is assigned */
const getCourseTitle = (
  courseId: SchoolClass["courseId"],
  courses: Course[]
) => {
  if (!courseId) return "";
  if (typeof courseId === "object") return courseId.title;
  return courses.find((course) => course._id === courseId)?.title || "";
};

const getRecordedPaidAmount = (installment: ClassInstallment) =>
  Math.min(
    Number(installment.amount || 0),
    Math.max(0, Number(installment.paidAmount || 0))
  );

const getCompanyPrimaryColor = (value?: string) =>
  /^#[0-9a-f]{6}$/i.test(value || "") ? value! : "#0f766e";

const getContrastColor = (hex: string) => {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16)
  );
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000;
  return brightness > 160 ? "#111827" : "#ffffff";
};

const emptyClassForm = {
  className: "",
  section: "",
  studentCount: "0",
  startDate: "",
  endDate: "",
  status: "ACTIVE",
  remarks: "",
  courseId: "",
  coursefee: "0",
};

// =====================================================
// MAIN PAGE
// =====================================================

export default function SchoolsPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("schools");
  const [classFeeDetails, setClassFeeDetails] =
    useState<ClassFeeDetails | null>(null);
  const [classFeeLoading, setClassFeeLoading] = useState(false);
  const [classFeeModal, setClassFeeModal] = useState(false);
  const [selectedClassForFees, setSelectedClassForFees] =
    useState<SchoolClass | null>(null);
  const [showAddInstallment, setShowAddInstallment] = useState(false);
  const [installmentForm, setInstallmentForm] = useState({
    installmentNumber: "1",
    amount: "",
    dueDate: today(),
    notes: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [schoolModal, setSchoolModal] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);

  const [classModal, setClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [studentsClass, setStudentsClass] = useState<SchoolClass | null>(null);


  const [schoolForm, setSchoolForm] = useState({
    schoolName: "",
    schoolCode: "",
    place: "",
    address: "",
    contactPerson: "",
    phone: "",
    email: "",
    status: "ACTIVE",
    remarks: "",
  });

  const [classForm, setClassForm] = useState(emptyClassForm);

  const selectedSchool = schools.find(
    (school) => school._id === selectedSchoolId
  );
  const totalPaidFromInstallments = useMemo(
    () =>
      (classFeeDetails?.installments || []).reduce(
        (sum, installment) => sum + getRecordedPaidAmount(installment),
        0
      ),
    [classFeeDetails]
  );
  const balanceFromInstallments = Math.max(
    0,
    Number(classFeeDetails?.coursefee || 0) - totalPaidFromInstallments
  );

  useEffect(() => {
    const classes = selectedSchool?.classes || [];
    setSelectedClassId((current) =>
      current && classes.some((item) => item._id === current)
        ? current
        : classes[0]?._id || ""
    );
  }, [selectedSchoolId, schools]);

  // =====================================================
  // LOAD SCHOOLS
  // =====================================================

  const loadSchools = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/schools");
      const list = response.data?.schools || [];

      setSchools(list);

      setSelectedSchoolId((current) => {
        if (current && list.some((s: School) => s._id === current)) {
          return current;
        }
        return list[0]?._id || "";
      });
    } catch (err) {
      setError(getError(err, "Unable to load schools."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchools();
  }, [loadSchools]);

  // =====================================================
  // LOAD COURSES
  // =====================================================

  const loadCourses = useCallback(async () => {
    try {
      const data = (await api.get("/courses")).data;

      let list: Course[] = [];

      if (Array.isArray(data)) list = data;
      else if (Array.isArray(data?.data)) list = data.data;
      else if (Array.isArray(data?.courses)) list = data.courses;
      else if (Array.isArray(data?.data?.courses)) list = data.data.courses;

      setCourses(list.filter((course) => course.status !== "ARCHIVED"));
    } catch {
      setCourses([]);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  /* Load syllabus for the courses assigned to the selected school's classes */

  useEffect(() => {
    const school = schools.find((item) => item._id === selectedSchoolId);

    const ids = new Set(
      (school?.classes || [])
        .map((item) => getCourseId(item.courseId))
        .filter(Boolean)
    );

    ids.forEach((id) => {
      fetchCourseSyllabus(id).catch(() => undefined);
    });
  }, [schools, selectedSchoolId]);

  // =====================================================
  // SCHOOL CRUD
  // =====================================================

  const openCreateSchool = () => {
    setEditingSchool(null);
    setSchoolForm({
      schoolName: "",
      schoolCode: "",
      place: "",
      address: "",
      contactPerson: "",
      phone: "",
      email: "",
      status: "ACTIVE",
      remarks: "",
    });
    setSchoolModal(true);
  };

  const openEditSchool = (school: School) => {
    setEditingSchool(school);
    setSchoolForm({
      schoolName: school.schoolName || "",
      schoolCode: school.schoolCode || "",
      place: school.place || "",
      address: school.address || "",
      contactPerson: school.contactPerson || "",
      phone: school.phone || "",
      email: school.email || "",
      status: school.status || "ACTIVE",
      remarks: school.remarks || "",
    });
    setSchoolModal(true);
  };

  const saveSchool = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingSchool) {
        await api.put(`/schools/${editingSchool._id}`, schoolForm);
        setSuccess("School updated successfully.");
      } else {
        const response = await api.post("/schools", schoolForm);
        setSuccess("School created successfully.");

        if (response.data?.school?._id) {
          setSelectedSchoolId(response.data.school._id);
        }
      }

      setSchoolModal(false);
      await loadSchools();
    } catch (err) {
      setError(getError(err, "Unable to save school."));
    } finally {
      setSaving(false);
    }
  };

  const deleteSchool = async (school: School) => {
    if (!window.confirm(`Delete ${school.schoolName}?`)) return;

    try {
      setError("");
      await api.delete(`/schools/${school._id}`);

      setSuccess("School deleted successfully.");
      await loadSchools();
    } catch (err) {
      setError(getError(err, "Unable to delete school."));
    }
  };

  // =====================================================
  // CLASS MANAGEMENT
  // =====================================================

  const openCreateClass = () => {
    setEditingClass(null);
    setClassForm(emptyClassForm);
    setClassModal(true);
  };

  const openEditClass = (item: SchoolClass) => {
    setEditingClass(item);

    setClassForm({
      className: item.className || "",
      section: item.section || "",
      studentCount: String(item.studentCount ?? 0),
      startDate: item.startDate ? item.startDate.substring(0, 10) : "",
      endDate: item.endDate ? item.endDate.substring(0, 10) : "",
      status: item.status || "ACTIVE",
      remarks: item.remarks || "",
      courseId: getCourseId(item.courseId),
      coursefee: String(item.coursefee ?? 0),
    });

    setClassModal(true);
  };

  const saveClass = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedSchool) return;

    try {
      setSaving(true);
      setError("");

      const payload = {
        ...classForm,
        studentCount: Number(classForm.studentCount),
        courseId: classForm.courseId || null,
        coursefee: Number(classForm.coursefee) || 0,
      };

      if (editingClass) {
        await api.put(
          `/schools/${selectedSchool._id}/classes/${editingClass._id}`,
          payload
        );
        setSuccess("Class updated successfully.");
      } else {
        await api.post(`/schools/${selectedSchool._id}/classes`, payload);
        setSuccess("Class added successfully.");
      }

      setClassModal(false);
      await loadSchools();
    } catch (err) {
      setError(getError(err, "Unable to save class."));
    } finally {
      setSaving(false);
    }
  };

  const deleteClass = async (item: SchoolClass) => {
    if (!selectedSchool) return;

    if (!window.confirm(`Delete ${item.className}?`)) return;

    try {
      setError("");

      await api.delete(`/schools/${selectedSchool._id}/classes/${item._id}`);

      setSuccess("Class deleted successfully.");
      await loadSchools();
    } catch (err) {
      setError(getError(err, "Unable to delete class."));
    }
  };

  // =====================================================
  // CLASS FEE DETAILS
  // =====================================================

  /*
   * Fetch one class's fee configuration and installment summary.
   * Loads the selected school's selected class fee and installments.
   */
  const loadClassFees = useCallback(
    async (schoolId: string, classId: string) => {
      if (!schoolId || !classId) {
        setClassFeeDetails(null);
        return;
      }

      try {
        setClassFeeLoading(true);
        setError("");

        const response = await api.get(
          `/schools/${schoolId}/classes/${classId}/fees`
        );

        const details = response.data?.data ?? response.data;
        setClassFeeDetails(details || null);
      } catch (err) {
        setClassFeeDetails(null);
        setError(getError(err, "Unable to load class fee details."));
      } finally {
        setClassFeeLoading(false);
      }
    },
    []
  );

  const openClassFees = async (item: SchoolClass) => {
    if (!selectedSchool) return;

    setSelectedClassForFees(item);
    setClassFeeDetails(null);
    setClassFeeModal(true);
    await loadClassFees(selectedSchool._id, item._id);
  };

  const closeClassFeeModal = () => {
    setClassFeeModal(false);
    setSelectedClassForFees(null);
    setClassFeeDetails(null);
  };


  const openAddInstallment = () => {
    const nextNumber = (classFeeDetails?.installments?.length || 0) + 1;
    setInstallmentForm({
      installmentNumber: String(nextNumber),
      amount: "",
      dueDate: today(),
      notes: "",
    });
    setShowAddInstallment(true);
  };


const addInstallment = async (e: React.FormEvent) => {
  e.preventDefault();

  if (!selectedSchool || !selectedClassForFees) return;

  const amount = Number(installmentForm.amount);
  const installmentNumber = Number(installmentForm.installmentNumber);

  if (!Number.isFinite(amount) || amount <= 0) {
    setError("Enter a valid installment amount.");
    return;
  }

  if (!Number.isInteger(installmentNumber) || installmentNumber < 1) {
    setError("Enter a valid installment number.");
    return;
  }

  if (!installmentForm.dueDate) {
    setError("Select an installment due date.");
    return;
  }

  try {
    setSaving(true);
    setError("");

    const response = await api.post(
      `/schools/${selectedSchool._id}/classes/${selectedClassForFees._id}/fees/installments`,
      {
        installments: [
          {
            installmentNumber,
            amount,
            dueDate: new Date(
              `${installmentForm.dueDate}T12:00:00`
            ).toISOString(),
            notes: installmentForm.notes.trim(),
          },
        ],
      }
    );

    setSuccess(
      response.data?.message || "Installment added successfully."
    );

    setShowAddInstallment(false);

    await loadClassFees(
      selectedSchool._id,
      selectedClassForFees._id
    );

  } catch (err) {
    console.error("Add installment error:", err);
    setError(getError(err, "Unable to add installment."));
  } finally {
    setSaving(false);
  }
};


  // =====================================================
  // FEE MANAGEMENT
  // =====================================================

  const loadFees = useCallback(
    async (schoolId: string, classId: string) => {
      if (!schoolId || !classId) {
        setClassFeeDetails(null);
        return;
      }

      try {
        setClassFeeLoading(true);
        setError("");

        const response = await api.get(
          `/schools/${schoolId}/classes/${classId}/fees`
        );

        const details = response.data?.data ?? response.data;
        setClassFeeDetails(details || null);
      } catch (err) {
        setClassFeeDetails(null);
        setError(getError(err, "Unable to load class fee details."));
      } finally {
        setClassFeeLoading(false);
      }
    },
    []
  );





  
  useEffect(() => {
    if (activeTab === "fees" && selectedSchoolId && selectedClassId) {
      loadFees(selectedSchoolId, selectedClassId);
    } else if (activeTab === "fees") {
      setClassFeeDetails(null);
    }
  }, [activeTab, selectedSchoolId, selectedClassId, loadFees]);

  const downloadReceipt = () => {
    if (!classFeeDetails) return;

    const escapeHtml = (value: string | number) =>
      String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#039;");

    let companyName = "Schools Management";
    let companyLogo = "";
    let primaryColor = "#0f766e";

    try {
      const company = JSON.parse(localStorage.getItem("courseflow-company") || "{}");
      companyName = company?.name || companyName;
      companyLogo = /^https?:\/\//i.test(company?.logo || "")
        ? company.logo
        : "";
      primaryColor = getCompanyPrimaryColor(company?.primarycolor);
    } catch {
      // A receipt can still be downloaded when no company profile is saved.
    }

    const installments = classFeeDetails.installments || [];
    const receiptTotalPaid = installments.reduce(
      (sum, installment) => sum + getRecordedPaidAmount(installment),
      0
    );
    const receiptBalance = Math.max(
      0,
      Number(classFeeDetails.coursefee || 0) - receiptTotalPaid
    );
    let remainingCourseBalance = Number(classFeeDetails.coursefee || 0);
    const rows = installments.length
      ? [...installments]
          .sort((a, b) => a.installmentNumber - b.installmentNumber)
          .map((installment) => {
            remainingCourseBalance = Math.max(
              0,
              remainingCourseBalance - Number(installment.amount || 0)
            );

            return `<tr>
              <td>#${escapeHtml(installment.installmentNumber)}</td>
              <td>${escapeHtml(formatDate(installment.dueDate))}</td>
              <td>${escapeHtml(currency(installment.amount || 0))}</td>
              <td>${escapeHtml(currency(remainingCourseBalance))}</td>
            </tr>`;
          })
          .join("")
      : '<tr><td colspan="4">No installments configured</td></tr>';

    const receipt = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Fee Receipt - ${escapeHtml(classFeeDetails.schoolName)}</title>
    <style>
      body { color: #1f2937; font-family: Arial, sans-serif; margin: 40px; }
      .receipt { border: 1px solid #d1d5db; border-radius: 12px; margin: auto; max-width: 850px; overflow: hidden; }
      header { align-items: center; background: ${primaryColor}; color: ${getContrastColor(primaryColor)}; display: flex; gap: 16px; padding: 24px 32px; }
      .logo { background: white; border-radius: 10px; height: 56px; object-fit: contain; padding: 4px; width: 56px; }
      h1 { font-size: 26px; margin: 0; } h2 { font-size: 18px; margin: 4px 0 0; font-weight: normal; }
      .content { padding: 28px 32px; } .meta { color: #6b7280; margin: 5px 0; }
      .summary { display: flex; gap: 12px; margin: 24px 0; } .card { background: #f3f4f6; border-radius: 8px; flex: 1; padding: 14px; }
      .card strong { display: block; font-size: 20px; margin-top: 6px; } table { border-collapse: collapse; margin-top: 18px; width: 100%; }
      th { background: #f3f4f6; } td, th { border: 1px solid #d1d5db; padding: 10px; text-align: left; }
      footer { border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 12px; padding: 18px 32px; }
    </style>
  </head>
  <body>
    <main class="receipt">
      <header>
        ${companyLogo ? `<img class="logo" src="${escapeHtml(companyLogo)}" alt="${escapeHtml(companyName)} logo" />` : ""}
        <div><h1>Fee Receipt</h1><h2>${escapeHtml(companyName)}</h2></div>
      </header>
      <div class="content">
        <p class="meta"><strong>Class:</strong> ${escapeHtml(classFeeDetails.className)}${classFeeDetails.section ? ` - ${escapeHtml(classFeeDetails.section)}` : ""}</p>
        <p class="meta"><strong>Generated:</strong> ${escapeHtml(formatDate(new Date().toISOString()))}</p>
        <div class="summary">
          <div class="card">Course Fee<strong>${escapeHtml(currency(classFeeDetails.coursefee || 0))}</strong></div>
          <div class="card">Total Paid<strong>${escapeHtml(currency(receiptTotalPaid))}</strong></div>
          <div class="card">Outstanding Balance<strong>${escapeHtml(currency(receiptBalance))}</strong></div>
        </div>
        <h2>Installment Details</h2>
        <table><thead><tr><th>Installment</th><th>Due Date</th><th>Amount</th><th>Amount Due</th></tr></thead><tbody>${rows}</tbody></table>
      </div>
      <footer>This receipt was generated by ${escapeHtml(companyName)}.</footer>
    </main>
  </body>
</html>`;

    const blob = new Blob([receipt], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = `${classFeeDetails.schoolName}-${classFeeDetails.className}`
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase();

    link.href = url;
    link.download = `${safeName || "fee"}-receipt.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const downloadInstallmentReceipt = async (installment: ClassInstallment) => {
    if (!classFeeDetails) return;

    let companyName = "Schools Management";
    let companyLogo = "";
    let primaryColor = "#0f766e";
    try {
      const company = JSON.parse(localStorage.getItem("courseflow-company") || "{}");
      companyName = company?.name || companyName;
      companyLogo = /^https?:\/\//i.test(company?.logo || "")
        ? company.logo
        : "";
      primaryColor = getCompanyPrimaryColor(company?.primarycolor);
    } catch {
      // Use the fallback name when no company profile is saved.
    }

    const orderedInstallments = [...(classFeeDetails.installments || [])].sort(
      (a, b) => a.installmentNumber - b.installmentNumber
    );
    const amountDue = orderedInstallments
      .filter((item) => item.installmentNumber <= installment.installmentNumber)
      .reduce(
        (remaining, item) => Math.max(0, remaining - Number(item.amount || 0)),
        Number(classFeeDetails.coursefee || 0)
      );
    const pdfCurrency = (amount: number) =>
      currency(amount).replace("₹", "INR ");
    const pdf = new jsPDF({ unit: "mm", format: "a4" });

    pdf.setFillColor(primaryColor);
    pdf.rect(0, 0, 210, 42, "F");

    let hasLogo = false;
    if (companyLogo) {
      try {
        const response = await fetch(companyLogo);
        if (!response.ok) throw new Error("Unable to load company logo");
        const logoBlob = await response.blob();
        const logoData = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(logoBlob);
        });
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(14, 10, 22, 22, 3, 3, "F");
        pdf.addImage(
          logoData,
          logoBlob.type.includes("png") ? "PNG" : "JPEG",
          16,
          12,
          18,
          18
        );
        hasLogo = true;
      } catch {
        // Keep the branded text header when the remote logo cannot be loaded.
      }
    }

    pdf.setTextColor(getContrastColor(primaryColor));
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(19);
    pdf.text("Installment Receipt", hasLogo ? 42 : 14, 20);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    pdf.text(companyName, hasLogo ? 42 : 14, 28);

    pdf.setTextColor(31, 41, 55);
    pdf.setFontSize(12);
    pdf.text(`School: ${classFeeDetails.schoolName}`, 14, 57);
    pdf.text(
      `Class: ${classFeeDetails.className}${classFeeDetails.section ? ` - ${classFeeDetails.section}` : ""}`,
      14,
      65
    );
    pdf.setDrawColor(229, 231, 235);
    pdf.line(14, 72, 196, 72);

    const details = [
      ["Installment", `#${installment.installmentNumber}`],
      ["Due Date", formatDate(installment.dueDate)],
      ["Installment Amount", pdfCurrency(Number(installment.amount || 0))],
      ["Amount Due", pdfCurrency(amountDue)],
    ];
    details.forEach(([label, value], index) => {
      const y = 82 + index * 19;
      pdf.setFillColor(248, 250, 252);
      pdf.roundedRect(14, y - 7, 182, 14, 2, 2, "F");
      pdf.setTextColor(75, 85, 99);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(label, 19, y + 1);
      pdf.setTextColor(17, 24, 39);
      pdf.setFont("helvetica", "bold");
      pdf.text(value, 191, y + 1, { align: "right" });
    });

    pdf.setTextColor(107, 114, 128);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(`Generated on ${formatDate(new Date().toISOString())}`, 14, 278);
    pdf.text(`Generated by ${companyName}`, 196, 278, { align: "right" });
    pdf.save(`installment-${installment.installmentNumber}-receipt.pdf`);
  };

  // =====================================================
  // SUMMARY
  // =====================================================

  const totalStudents = useMemo(
    () =>
      schools.reduce(
        (sum, school) =>
          sum +
          (school.totalStudents ??
            school.classes?.reduce(
              (classSum, item) => classSum + (item.studentCount || 0),
              0
            ) ??
            0),
        0
      ),
    [schools]
  );

  const totalClasses = useMemo(
    () =>
      schools.reduce(
        (sum, school) =>
          sum + (school.totalClasses ?? school.classes?.length ?? 0),
        0
      ),
    [schools]
  );

  const totalFees = useMemo(
    () =>
      schools.reduce(
        (sum, school) => sum + getSchoolCollectedFees(school),
        0
      ),
    [schools]
  );

  const filteredSchools = schools.filter((school) => {
    const value = search.toLowerCase();

    return (
      (school.schoolName || "").toLowerCase().includes(value) ||
      (school.schoolCode || "").toLowerCase().includes(value) ||
      (school.place || "").toLowerCase().includes(value)
    );
  });

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "schools", label: "Schools", icon: SchoolIcon },
    { id: "classes", label: "Classes", icon: Users },
    { id: "topics", label: "Daily Topics", icon: BookOpen },
    { id: "fees", label: "Fee Collection", icon: Wallet },
  ];

  // =====================================================
  // REUSABLE UI
  // =====================================================

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

  const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

  const closeModals = () => {
    setSchoolModal(false);
    setClassModal(false);
    setClassFeeModal(false);
    setSelectedClassForFees(null);
    setClassFeeDetails(null);
  };

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-teal-50/30 to-slate-50 text-gray-800">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* HEADER */}

        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-teal-800 via-teal-700 to-emerald-700 p-8 shadow-lg">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/5 blur-3xl" />
            <div className="absolute -bottom-16 left-1/4 h-48 w-96 rounded-full bg-teal-500/10 blur-3xl" />
          </div>
          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-teal-200/70">
                <SchoolIcon size={12} />
                Management
                <ChevronRight size={10} />
                Schools
              </div>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Schools Management
              </h1>
              <p className="mt-1.5 text-sm text-teal-100/70">
                Manage schools, classes, daily topics and fee collections.
              </p>
            </div>
            <button
              onClick={openCreateSchool}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/15 px-5 py-3 text-sm font-semibold text-white shadow-lg backdrop-blur-sm transition hover:bg-white/25 active:scale-95"
            >
              <Plus size={17} />
              Add School
            </button>
          </div>
        </div>

                {/* ALERTS */}

        {error && (
          <div className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-medium text-red-700 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
              {error}
            </div>
            <button onClick={() => setError("")} className="ml-4 rounded-lg p-1 transition hover:bg-red-100">
              <X size={16} />
            </button>
          </div>
        )}

        {success && (
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-medium text-emerald-700 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              {success}
            </div>
            <button onClick={() => setSuccess("")} className="ml-4 rounded-lg p-1 transition hover:bg-emerald-100">
              <X size={16} />
            </button>
          </div>
        )}

                {/* STATISTICS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            title="Total Schools"
            value={schools.length}
            icon={<SchoolIcon size={22} />}
            accent="teal"
          />
          <StatCard
            title="Total Students"
            value={totalStudents}
            icon={<Users size={22} />}
            accent="blue"
          />
          <StatCard
            title="Total Classes"
            value={totalClasses}
            icon={<BookOpen size={22} />}
            accent="violet"
          />
        </div>

                {/* TABS */}

        <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-gray-200/80 bg-white/80 p-1.5 shadow-sm backdrop-blur-sm">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-md shadow-teal-200/50"
                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
                }`}
              >
                <Icon size={16} className={isActive ? "opacity-100" : "opacity-60"} />
                {tab.label}
              </button>
            );
          })}
        </div>

                {/* SCHOOL SELECTOR */}

        {activeTab !== "schools" && (
          <div className="rounded-2xl border border-gray-200/80 bg-white/80 p-4 shadow-sm backdrop-blur-sm">
            <label className={labelClass}>Select School</label>

            <select
              value={selectedSchoolId}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className={inputClass}
            >
              <option value="">Select a school</option>
              {schools.map((school) => (
                <option key={school._id} value={school._id}>
                  {school.schoolName} ({school.schoolCode})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* SCHOOLS TAB */}

        {activeTab === "schools" && (
          <section className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white/80 shadow-sm backdrop-blur-sm">
            {/* ── Header ── */}
            <div className="flex flex-col gap-3 border-b border-gray-100 bg-gradient-to-r from-teal-50/60 to-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-teal-800 text-white shadow-sm">
                  <SchoolIcon size={20} />
                </div>
                <div>
                  <h2 className="font-semibold text-gray-900">Registered Schools</h2>
                  <p className="text-xs text-gray-500">
                    {filteredSchools.length} school{filteredSchools.length !== 1 ? "s" : ""} found
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1 sm:w-64">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search schools…"
                    className={`${inputClass} pl-9`}
                  />
                </div>
                <button
                  onClick={loadSchools}
                  className="rounded-xl border border-gray-200 p-2.5 text-gray-500 transition hover:bg-gray-50 hover:text-teal-700"
                  title="Refresh"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>

            {/* ── Body ── */}
            {loading ? (
              <Loading />
            ) : filteredSchools.length === 0 ? (
              <EmptyState
                title="No schools found"
                description="Add your first school to get started."
                onClick={openCreateSchool}
              />
            ) : (
              <ul className="divide-y divide-gray-100">
                {filteredSchools.map((school, idx) => {
                  const initials = school.schoolName
                    .split(" ")
                    .slice(0, 2)
                    .map((w: string) => w[0])
                    .join("")
                    .toUpperCase();
                  const avatarColors = [
                    "from-teal-500 to-teal-700",
                    "from-blue-500 to-blue-700",
                    "from-violet-500 to-violet-700",
                    "from-amber-500 to-amber-700",
                    "from-rose-500 to-rose-700",
                  ];
                  const color = avatarColors[idx % avatarColors.length];
                  const students =
                    school.totalStudents ??
                    school.classes?.reduce((s: number, c: { studentCount: number }) => s + c.studentCount, 0) ??
                    0;
                  const classes = school.totalClasses ?? school.classes?.length ?? 0;
                  const fees = currency(getSchoolCollectedFees(school));

                  return (
                    <li
                      key={school._id}
                      className="group flex flex-col gap-4 px-6 py-5 transition hover:bg-teal-50/30 sm:flex-row sm:items-center"
                    >
                      {/* Avatar */}
                      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${color} text-sm font-bold text-white shadow-sm`}>
                        {initials}
                      </div>

                      {/* Name + meta */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-gray-900 group-hover:text-teal-800">
                            {school.schoolName}
                          </h3>
                          <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                            {school.schoolCode}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              school.status === "ACTIVE"
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {school.status === "ACTIVE" ? "● Active" : "○ Inactive"}
                          </span>
                        </div>

                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                          {school.place && (
                            <span className="flex items-center gap-1">
                              <MapPin size={12} className="text-gray-400" />
                              {school.place}
                            </span>
                          )}
                          {school.phone && (
                            <span className="flex items-center gap-1">
                              <Phone size={12} className="text-gray-400" />
                              {school.phone}
                            </span>
                          )}
                          {school.email && (
                            <span className="flex items-center gap-1">
                              <Mail size={12} className="text-gray-400" />
                              {school.email}
                            </span>
                          )}
                        </div>
                      </div>

                    

                      {/* Actions */}
                      <div className="flex shrink-0 items-center gap-1">
                    


                          <button
                     onClick={() => {
                            setSelectedSchoolId(school._id);
                            setActiveTab("classes");
                          }}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-teal-800 hover:to-teal-700 active:scale-95"
                  >
                   Manage
                                             <ChevronRight size={13} />

                  </button>
                        <IconButton title="Edit school" onClick={() => openEditSchool(school)}>
                          <Pencil size={15} />
                        </IconButton>
                        <IconButton title="Delete school" onClick={() => deleteSchool(school)} danger>
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* CLASSES TAB */}

        {activeTab === "classes" && (
          <section className="rounded-2xl border border-gray-200/80 bg-white/80 shadow-sm backdrop-blur-sm">
            <SectionHeader
              title="School Classes"
              description={
                selectedSchool
                  ? `Classes at ${selectedSchool.schoolName}`
                  : "Select a school to manage its classes."
              }
              action={
                selectedSchool ? (
                  <button
                    onClick={openCreateClass}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-teal-800 hover:to-teal-700 active:scale-95"
                  >
                    <Plus size={17} />
                    Add Class
                  </button>
                ) : null
              }
            />

            {!selectedSchool ? (
              <EmptyState
                title="Select a school"
                description="Choose a school above to view its classes."
              />
            ) : selectedSchool.classes?.length === 0 ? (
              <EmptyState
                title="No classes added"
                description="Add the first class for this school."
                onClick={openCreateClass}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-gradient-to-r from-teal-50 to-emerald-50 text-xs uppercase tracking-wider text-teal-800">
                    <tr>
                      <th className="px-5 py-4">Class</th>
                      <th className="px-5 py-4">Course</th>
                      <th className="px-5 py-4">Students</th>
                      <th className="px-5 py-4">Start Date</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {selectedSchool.classes?.map((item) => {
                      const courseTitle = getCourseTitle(
                        item.courseId,
                        courses
                      );

                      return (
                        <tr key={item._id} className="transition hover:bg-teal-50/30">
                          <td className="px-5 py-4">
                            <p className="font-medium text-gray-900">
                              {item.className}
                            </p>
                            {item.section && (
                              <p className="text-xs text-gray-500">
                                Section {item.section}
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            {courseTitle ? (
                              <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700">
                                {courseTitle}
                              </span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <button
                              type="button"
                              onClick={() => setStudentsClass(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold text-gray-800 hover:bg-gray-100"
                            >
                              <Users size={13} />
                              {item.studentCount} Students
                            </button>
                          </td>

                          <td className="px-5 py-4">
                            {formatDate(item.startDate)}
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={item.status} />
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              <IconButton
                                title="Manage class students"
                                onClick={() => setStudentsClass(item)}
                              >
                                <Users size={16} />
                              </IconButton>

                              <IconButton
                                title="View class fees and installments"
                                onClick={() => openClassFees(item)}
                              >
                                <Wallet size={16} />
                              </IconButton>

                              <IconButton
                                title="Edit class"
                                onClick={() => openEditClass(item)}
                              >
                                <Pencil size={16} />
                              </IconButton>

                              <IconButton
                                title="Delete class"
                                danger
                                onClick={() => deleteClass(item)}
                              >
                                <Trash2 size={16} />
                              </IconButton>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* DAILY TOPICS TAB */}

        {activeTab === "topics" && (
          <DailyTopicsPanel
            school={selectedSchool}
            courses={courses}
            onError={setError}
            onSuccess={setSuccess}
          />
        )}

        {/* CLASS FEE / INSTALLMENTS TAB */}

        {activeTab === "fees" && (
          <section className="rounded-2xl border border-gray-200/80 bg-white/80 shadow-sm backdrop-blur-sm">
            <SectionHeader
              title="Class Fees & Installments"
              description="View the course fee, installment schedule, paid amount and outstanding balance for a class."
              action={
                selectedSchool && selectedClassId ? (
                  <div className="flex items-center gap-2">
                    {classFeeDetails && (
                      <button
                        type="button"
                        onClick={downloadReceipt}
                        className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-700"
                      >
                        <Download size={16} />
                        Download Receipt
                      </button>
                    )}
                    <button
                      onClick={() => loadFees(selectedSchool._id, selectedClassId)}
                      disabled={classFeeLoading}
                      className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <RefreshCw size={16} className={classFeeLoading ? "animate-spin" : ""} />
                      Refresh
                    </button>
                  </div>
                ) : null
              }
            />

            {!selectedSchool ? (
              <EmptyState
                title="Select a school"
                description="Choose a school to view its class installments."
              />
            ) : selectedSchool.classes?.length === 0 ? (
              <EmptyState
                title="No classes available"
                description="Add a class to this school before viewing installments."
              />
            ) : (
              <div className="space-y-5 p-5">
                <div>
                  <label className={labelClass}>Select Class</label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select a class</option>
                    {selectedSchool.classes?.map((item) => (
                      <option key={item._id} value={item._id}>
                        {item.className}{item.section ? ` - ${item.section}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedClassId ? (
                  <EmptyState
                    title="Select a class"
                    description="Choose a class to load its fee and installment details."
                  />
                ) : classFeeLoading ? (
                  <Loading />
                ) : !classFeeDetails ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    Unable to load fee details. Check the API route and try refreshing.
                    <button
                      type="button"
                      onClick={() => loadFees(selectedSchool._id, selectedClassId)}
                      className="ml-2 font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-xl bg-gradient-to-br from-teal-50 to-teal-100/80 p-4 shadow-sm">
                        <p className="text-sm text-teal-700">Course Fee</p>
                        <p className="mt-2 text-xl font-bold text-teal-900">
                          {currency(classFeeDetails.coursefee || 0)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-gradient-to-br from-gray-50 to-gray-100/80 p-4 shadow-sm">
                        <p className="text-sm text-gray-600">Total Installments</p>
                        <p className="mt-2 text-xl font-bold text-gray-900">
                          {currency(classFeeDetails.totalInstallmentAmount || 0)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-gradient-to-br from-green-50 to-green-100/80 p-4 shadow-sm">
                        <p className="text-sm text-green-700">Total Paid</p>
                        <p className="mt-2 text-xl font-bold text-green-900">
                          {currency(totalPaidFromInstallments)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-gradient-to-br from-amber-50 to-amber-100/80 p-4 shadow-sm">
                        <p className="text-sm text-amber-700">Balance</p>
                        <p className="mt-2 text-xl font-bold text-amber-900">
                          {currency(balanceFromInstallments)}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-gray-200">
                      <div className="border-b border-gray-100 px-5 py-4">
                        <h3 className="font-semibold text-gray-900">
                          {classFeeDetails.className}
                          {classFeeDetails.section ? ` - ${classFeeDetails.section}` : ""} Installment Schedule
                        </h3>
                        <p className="mt-1 text-sm text-gray-500">
                          {classFeeDetails.schoolName}
                        </p>
                      </div>

                      {classFeeDetails.installments?.length ? (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[760px] text-left text-sm">
                            <thead className="bg-gradient-to-r from-teal-50 to-emerald-50 text-xs uppercase tracking-wider text-teal-800">
                              <tr>
                                <th className="px-5 py-4">Installment</th>
                                <th className="px-5 py-4">Due Date</th>
                                <th className="px-5 py-4">Amount</th>
                                <th className="px-5 py-4">Status</th>
                                <th className="px-5 py-4 text-right">Receipt</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {classFeeDetails.installments.map((installment) => {
                                return (
                                  <tr key={installment._id} className="hover:bg-gray-50">
                                    <td className="px-5 py-4 font-medium text-gray-900">
                                      #{installment.installmentNumber}
                                    </td>
                                    <td className="px-5 py-4">{formatDate(installment.dueDate)}</td>
                                    <td className="px-5 py-4">{currency(installment.amount)}</td>
                                    <td className="px-5 py-4">
                                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                        installment.status === "PAID"
                                          ? "bg-green-50 text-green-700"
                                          : installment.status === "PARTIAL"
                                          ? "bg-sky-50 text-sky-700"
                                          : installment.status === "OVERDUE"
                                          ? "bg-red-50 text-red-700"
                                          : "bg-amber-50 text-amber-700"
                                      }`}>
                                        {installment.status}
                                      </span>
                                    </td>
                                    <td className="px-5 py-4 text-right">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          downloadInstallmentReceipt(installment)
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                                      >
                                        <Download size={14} />
                                        PDF
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <EmptyState
                          title="No installments configured"
                          description="No installment schedule has been added for this class yet."
                        />
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {/* SCHOOL MODAL */}

      {schoolModal && (
        <Modal
          title={editingSchool ? "Edit School" : "Add New School"}
          onClose={closeModals}
        >
          <form onSubmit={saveSchool} className="space-y-4">
            <div>
              <label className={labelClass}>School Name *</label>
              <input
                required
                value={schoolForm.schoolName}
                onChange={(e) =>
                  setSchoolForm({
                    ...schoolForm,
                    schoolName: e.target.value,
                  })
                }
                className={inputClass}
                placeholder="Enter school name"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>School Code *</label>
                <input
                  required
                  value={schoolForm.schoolCode}
                  onChange={(e) =>
                    setSchoolForm({
                      ...schoolForm,
                      schoolCode: e.target.value.toUpperCase(),
                    })
                  }
                  className={inputClass}
                  placeholder="ABC001"
                />
              </div>

              <div>
                <label className={labelClass}>Place *</label>
                <input
                  required
                  value={schoolForm.place}
                  onChange={(e) =>
                    setSchoolForm({
                      ...schoolForm,
                      place: e.target.value,
                    })
                  }
                  className={inputClass}
                  placeholder="Thrissur"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Address</label>
              <textarea
                value={schoolForm.address}
                onChange={(e) =>
                  setSchoolForm({
                    ...schoolForm,
                    address: e.target.value,
                  })
                }
                className={inputClass}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Contact Person</label>
                <input
                  value={schoolForm.contactPerson}
                  onChange={(e) =>
                    setSchoolForm({
                      ...schoolForm,
                      contactPerson: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Phone</label>
                <input
                  value={schoolForm.phone}
                  onChange={(e) =>
                    setSchoolForm({
                      ...schoolForm,
                      phone: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={schoolForm.email}
                onChange={(e) =>
                  setSchoolForm({
                    ...schoolForm,
                    email: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            {editingSchool && (
              <div>
                <label className={labelClass}>Status</label>
                <select
                  value={schoolForm.status}
                  onChange={(e) =>
                    setSchoolForm({
                      ...schoolForm,
                      status: e.target.value,
                    })
                  }
                  className={inputClass}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            )}

            <div>
              <label className={labelClass}>Remarks</label>
              <textarea
                value={schoolForm.remarks}
                onChange={(e) =>
                  setSchoolForm({
                    ...schoolForm,
                    remarks: e.target.value,
                  })
                }
                className={inputClass}
                rows={2}
              />
            </div>

            <ModalActions
              saving={saving}
              onCancel={closeModals}
              submitLabel={editingSchool ? "Update School" : "Create School"}
            />
          </form>
        </Modal>
      )}

      {/* CLASS MODAL */}

      {classModal && selectedSchool && (
        <Modal
          title={editingClass ? "Edit Class" : "Add Class"}
          onClose={closeModals}
        >
          <form onSubmit={saveClass} className="space-y-4">
            <div>
              <label className={labelClass}>Class Name *</label>
              <input
                required
                value={classForm.className}
                onChange={(e) =>
                  setClassForm({
                    ...classForm,
                    className: e.target.value,
                  })
                }
                className={inputClass}
                placeholder="Class 8"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Section</label>
                <input
                  value={classForm.section}
                  onChange={(e) =>
                    setClassForm({
                      ...classForm,
                      section: e.target.value,
                    })
                  }
                  className={inputClass}
                  placeholder="A"
                />
              </div>

              <div>
                <label className={labelClass}>Number of Students</label>
                <input
                  type="number"
                  min="0"
                  value={classForm.studentCount}
                  onChange={(e) =>
                    setClassForm({
                      ...classForm,
                      studentCount: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {/* COURSE */}

            <div>
              <label className={labelClass}>Course</label>
              <select
                value={classForm.courseId}
                onChange={(e) =>
                  setClassForm({
                    ...classForm,
                    courseId: e.target.value,
                  })
                }
                className={inputClass}
              >
                <option value="">No course assigned</option>
                {courses.map((course) => (
                  <option key={course._id} value={course._id}>
                    {course.title}
                  </option>
                ))}
              </select>

              {courses.length === 0 && (
                <p className="mt-1 text-xs text-gray-500">
                  No courses found. Create one on the Courses page first.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Start Date</label>
                <input
                  type="date"
                  value={classForm.startDate}
                  onChange={(e) =>
                    setClassForm({
                      ...classForm,
                      startDate: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>End Date</label>
                <input
                  type="date"
                  value={classForm.endDate}
                  onChange={(e) =>
                    setClassForm({
                      ...classForm,
                      endDate: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {editingClass && (
              <div>
                <label className={labelClass}>Status</label>
                <select
                  value={classForm.status}
                  onChange={(e) =>
                    setClassForm({
                      ...classForm,
                      status: e.target.value,
                    })
                  }
                  className={inputClass}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            )}

            <div>
              <label className={labelClass}>Remarks</label>
              <textarea
                value={classForm.remarks}
                onChange={(e) =>
                  setClassForm({
                    ...classForm,
                    remarks: e.target.value,
                  })
                }
                className={inputClass}
                rows={2}
              />
            </div>

            <ModalActions
              saving={saving}
              onCancel={closeModals}
              submitLabel={editingClass ? "Update Class" : "Add Class"}
            />
          </form>
        </Modal>
      )}

      {/* CLASS FEE DETAILS MODAL */}

      {classFeeModal && selectedSchool && selectedClassForFees && (
        <Modal
          title={`${selectedClassForFees.className}${
            selectedClassForFees.section
              ? ` - Section ${selectedClassForFees.section}`
              : ""
          } Fee Details`}
          onClose={closeClassFeeModal}
          size="wide"
        >
          <div className="space-y-5">
            {classFeeLoading ? (
              <Loading />
            ) : !classFeeDetails ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                Fee details could not be loaded. Close this window and try
                again.
                <button
                  type="button"
                  onClick={() =>
                    loadClassFees(selectedSchool._id, selectedClassForFees._id)
                  }
                  className="ml-2 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    {classFeeDetails.schoolName}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-gray-900">
                    {classFeeDetails.className}
                    {classFeeDetails.section
                      ? ` - Section ${classFeeDetails.section}`
                      : ""}
                  </h3>
                  <div className="mt-3 flex items-center justify-between border-t border-gray-200 pt-3">
                    <span className="text-sm text-gray-600">Course fee</span>
                    <span className="text-lg font-bold text-gray-900">
                      {currency(classFeeDetails.coursefee || 0)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-teal-100 bg-teal-50 p-4">
                    <p className="text-xs font-medium text-teal-700">
                      Installment Total
                    </p>
                    <p className="mt-2 text-lg font-bold text-teal-900">
                      {currency(classFeeDetails.totalInstallmentAmount || 0)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-green-100 bg-green-50 p-4">
                    <p className="text-xs font-medium text-green-700">
                      Total Paid
                    </p>
                    <p className="mt-2 text-lg font-bold text-green-900">
                      {currency(totalPaidFromInstallments)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
                    <p className="text-xs font-medium text-amber-700">
                      Balance
                    </p>
                    <p className="mt-2 text-lg font-bold text-amber-900">
                      {currency(balanceFromInstallments)}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-gray-900">
                      Installment Schedule
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={downloadReceipt}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        <Download size={14} />
                        Download Receipt
                      </button>
                      <button
                        type="button"
                        onClick={openAddInstallment}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <Plus size={14} />
                        Add Installment
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          loadClassFees(selectedSchool._id, selectedClassForFees._id)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50"
                      >
                        <RefreshCw size={14} />
                        Refresh
                      </button>
                    </div>
                  </div>

                  {showAddInstallment && (
                    <form
                      onSubmit={addInstallment}
                      className="mb-4 space-y-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-gray-900">Add New Installment</h4>
                        <button type="button" onClick={() => setShowAddInstallment(false)} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Close add installment form">
                          <X size={16} />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className={labelClass}>Installment Number</label>
                          <input type="number" min="1" required value={installmentForm.installmentNumber} onChange={(e) => setInstallmentForm((v) => ({ ...v, installmentNumber: e.target.value }))} className={inputClass} />
                        </div>
                        <div>
                          <label className={labelClass}>Amount (₹)</label>
                          <input type="number" min="0.01" step="0.01" required value={installmentForm.amount} onChange={(e) => setInstallmentForm((v) => ({ ...v, amount: e.target.value }))} className={inputClass} placeholder="Enter amount" />
                        </div>
                        <div>
                          <label className={labelClass}>Due Date</label>
                          <input type="date" required value={installmentForm.dueDate} onChange={(e) => setInstallmentForm((v) => ({ ...v, dueDate: e.target.value }))} className={inputClass} />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Notes (optional)</label>
                        <input value={installmentForm.notes} onChange={(e) => setInstallmentForm((v) => ({ ...v, notes: e.target.value }))} className={inputClass} placeholder="Add a note" />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setShowAddInstallment(false)} className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700">Cancel</button>
                        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                          {saving ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                          {saving ? "Saving..." : "Save Installment"}
                        </button>
                      </div>
                    </form>
                  )}

                  {classFeeDetails.installments?.length ? (
                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead className="bg-gradient-to-r from-teal-50 to-emerald-50 text-xs uppercase tracking-wider text-teal-800">
                          <tr>
                            <th className="px-4 py-3">Installment</th>
                            <th className="px-4 py-3">Due Date</th>
                            <th className="px-4 py-3">Amount</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {classFeeDetails.installments.map((installment) => {
                            return (
                              <tr key={installment._id}>
                                <td className="px-4 py-3 font-medium text-gray-900">
                                  #{installment.installmentNumber}
                                </td>
                                <td className="px-4 py-3 text-gray-600">
                                  {formatDate(installment.dueDate)}
                                </td>
                                <td className="px-4 py-3 font-medium text-gray-900">
                                  {currency(installment.amount || 0)}
                                </td>
                                <td className="px-4 py-3">
                                  <StatusBadge
                                    status={installment.status || "PENDING"}
                                  />
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      downloadInstallmentReceipt(installment)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                                  >
                                    <Download size={14} />
                                    PDF
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center">
                      <Wallet className="mx-auto text-gray-400" size={25} />
                      <p className="mt-2 text-sm font-medium text-gray-700">
                        No installments configured
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        This class has a course fee, but no installment
                        schedule is available.
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            <div className="flex justify-end border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={closeClassFeeModal}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {studentsClass && selectedSchool && (
        <ClassStudentsModal
          school={selectedSchool}
          schoolClass={studentsClass}
          onClose={() => setStudentsClass(null)}
          onChanged={() => {
            void loadSchools();
          }}
        />
      )}

    </div>
  );
}

// =====================================================
// CLASS STUDENTS MODAL (ADD / EDIT / REMOVE / DELETE)
// =====================================================

type ClassStudent = {
  _id: string;
  studentCode: string;
  name: string;
  email?: string;
  phone?: string;
  guardianName?: string;
  guardianPhone?: string;
  schoolName?: string;
  courseName?: string;
  courseFee?: number;
  admissionDate?: string;
  status: "Active" | "Completed" | "Inactive";
  address?: string;
};

type ClassStudentForm = {
  studentCode: string;
  name: string;
  email: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  courseFee: string;
  admissionDate: string;
  status: "Active" | "Completed" | "Inactive";
  address: string;
};

const emptyClassStudentForm: ClassStudentForm = {
  studentCode: "",
  name: "",
  email: "",
  phone: "",
  guardianName: "",
  guardianPhone: "",
  courseFee: "0",
  admissionDate: "",
  status: "Active",
  address: "",
};

type StudentInstallmentItem = {
  _id: string;
  installmentNumber: number;
  amount: number;
  paidAmount: number;
  dueDate: string;
  paidDate?: string | null;
  paymentMethod?: string | null;
  transactionId?: string;
  notes?: string;
  status: string;
};

type StudentInstallmentSummary = {
  courseFee: number;
  totalPaid: number;
  pendingAmount: number;
  totalInstallments: number;
  paymentProgress: number;
};

function ClassStudentsModal({
  school,
  schoolClass,
  onClose,
  onChanged,
}: {
  school: School;
  schoolClass: SchoolClass;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [students, setStudents] = useState<ClassStudent[]>([]);
  const [allStudents, setAllStudents] = useState<ClassStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [mode, setMode] = useState<"create" | "existing">("create");
  const [selectedExistingId, setSelectedExistingId] = useState("");
  const [editingStudent, setEditingStudent] = useState<ClassStudent | null>(null);
  const [form, setForm] = useState<ClassStudentForm>(emptyClassStudentForm);

  // Per-student installments state
  const [installmentStudent, setInstallmentStudent] = useState<ClassStudent | null>(null);
  const [installments, setInstallments] = useState<StudentInstallmentItem[]>([]);
  const [summary, setSummary] = useState<StudentInstallmentSummary>({
    courseFee: 0,
    totalPaid: 0,
    pendingAmount: 0,
    totalInstallments: 0,
    paymentProgress: 0,
  });
  const [loadingInstallments, setLoadingInstallments] = useState(false);
  const [feeInput, setFeeInput] = useState("0");
  const [savingFee, setSavingFee] = useState(false);
  const [addingPayment, setAddingPayment] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    paymentDate: new Date().toISOString().split("T")[0],
    paymentMethod: "UPI",
    transactionId: "",
    notes: "",
  });

  // Class & per-student attendance state
  type SchoolAttendanceStatus = "PRESENT" | "LATE" | "ABSENT";
  const [classAttendanceOpen, setClassAttendanceOpen] = useState(false);
  const [attendanceDate, setAttendanceDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [classRecords, setClassRecords] = useState<
    Record<string, SchoolAttendanceStatus>
  >({});
  const [loadingClassAtt, setLoadingClassAtt] = useState(false);
  const [savingClassAtt, setSavingClassAtt] = useState(false);
  const [attSavedMsg, setAttSavedMsg] = useState("");

  const [attendanceStudent, setAttendanceStudent] = useState<ClassStudent | null>(
    null
  );
  const [studentAttHistory, setStudentAttHistory] = useState<
    { _id: string; date: string; status: SchoolAttendanceStatus }[]
  >([]);
  const [loadingStudentAtt, setLoadingStudentAtt] = useState(false);
  const [studentMarkDate, setStudentMarkDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [studentCalMonth, setStudentCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [savingStudentAtt, setSavingStudentAtt] = useState(false);

  const studentAttByDate = useMemo(() => {
    const map: Record<string, SchoolAttendanceStatus> = {};
    studentAttHistory.forEach((rec) => {
      const iso = String(rec.date).substring(0, 10);
      if (iso) map[iso] = rec.status;
    });
    return map;
  }, [studentAttHistory]);

  const studentCalCells = useMemo(() => {
    const year = studentCalMonth.getFullYear();
    const monthIndex = studentCalMonth.getMonth();
    const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
    const total = new Date(year, monthIndex + 1, 0).getDate();
    const cells: (string | null)[] = Array(offset).fill(null);
    for (let day = 1; day <= total; day += 1) {
      cells.push(
        `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      );
    }
    return cells;
  }, [studentCalMonth]);

  const effectiveCourseId = getCourseId(schoolClass.courseId) || schoolClass._id;

  const loadClassAttendanceForDate = useCallback(
    async (dateStr: string) => {
      try {
        setLoadingClassAtt(true);
        setAttSavedMsg("");
        setError("");
        const res = await api.get<{
          attendance?: {
            studentId: string | { _id: string };
            status: SchoolAttendanceStatus;
          }[];
          records?: {
            studentId: string | { _id: string };
            status: SchoolAttendanceStatus;
          }[];
        }>(`/attendance/courses/${effectiveCourseId}`, {
          params: { date: dateStr },
        });
        const list = res.data?.attendance || res.data?.records || [];
        const map: Record<string, SchoolAttendanceStatus> = {};
        list.forEach((rec) => {
          const sid =
            typeof rec.studentId === "object"
              ? rec.studentId?._id
              : rec.studentId;
          if (sid && rec.status) {
            map[String(sid)] = rec.status;
          }
        });
        setClassRecords(map);
      } catch {
        setClassRecords({});
      } finally {
        setLoadingClassAtt(false);
      }
    },
    [effectiveCourseId]
  );

  const openClassAttendance = () => {
    setClassAttendanceOpen(true);
    void loadClassAttendanceForDate(attendanceDate);
  };

  const handleSaveClassAttendance = async () => {
    const marked = students
      .filter((s) => classRecords[s._id])
      .map((s) => ({
        studentId: s._id,
        status: classRecords[s._id],
      }));

    if (marked.length === 0) {
      setError("Mark at least one student before saving.");
      return;
    }

    try {
      setSavingClassAtt(true);
      setError("");
      await api.post(`/attendance/courses/${effectiveCourseId}`, {
        date: attendanceDate,
        records: marked,
      });
      setAttSavedMsg("Attendance saved successfully.");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to save attendance";
      setError(msg);
    } finally {
      setSavingClassAtt(false);
    }
  };

  const loadStudentAttendanceHistory = useCallback(
    async (student: ClassStudent) => {
      try {
        setLoadingStudentAtt(true);
        setError("");
        const res = await api.get<
          { _id: string; date: string; status: SchoolAttendanceStatus }[]
        >(`/attendance/student/${student._id}/course/${effectiveCourseId}`);
        const list = Array.isArray(res.data) ? res.data : [];
        list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        setStudentAttHistory(list);
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } }; message?: string })
            ?.response?.data?.message ||
          (err as { message?: string })?.message ||
          "Unable to load student attendance";
        setError(msg);
      } finally {
        setLoadingStudentAtt(false);
      }
    },
    [effectiveCourseId]
  );

  const openStudentAttendance = (student: ClassStudent) => {
    setAttendanceStudent(student);
    setAttSavedMsg("");
    void loadStudentAttendanceHistory(student);
  };

  const handleMarkSingleStudent = async (status: SchoolAttendanceStatus) => {
    if (!attendanceStudent) return;
    try {
      setSavingStudentAtt(true);
      setError("");
      setAttSavedMsg("");
      await api.post(`/attendance/courses/${effectiveCourseId}`, {
        date: studentMarkDate,
        records: [{ studentId: attendanceStudent._id, status }],
      });
      setAttSavedMsg(`Marked ${status.toLowerCase()} for ${formatDate(studentMarkDate)}.`);
      await loadStudentAttendanceHistory(attendanceStudent);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to mark attendance";
      setError(msg);
    } finally {
      setSavingStudentAtt(false);
    }
  };

  const loadStudentInstallments = useCallback(
    async (student: ClassStudent) => {
      try {
        setLoadingInstallments(true);
        setError("");
        const res = await api.get<{
          summary?: StudentInstallmentSummary;
          installments?: StudentInstallmentItem[];
        }>(`/installments/${student._id}/courses/${effectiveCourseId}/payments`);
        const loadedSummary = res.data?.summary || {
          courseFee: Number(student.courseFee || 0),
          totalPaid: 0,
          pendingAmount: Number(student.courseFee || 0),
          totalInstallments: 0,
          paymentProgress: 0,
        };
        setSummary(loadedSummary);
        setFeeInput(String(loadedSummary.courseFee ?? student.courseFee ?? 0));
        setInstallments(res.data?.installments || []);
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } }; message?: string })
            ?.response?.data?.message ||
          (err as { message?: string })?.message ||
          "Failed to load installments";
        setError(msg);
      } finally {
        setLoadingInstallments(false);
      }
    },
    [effectiveCourseId]
  );

  const openStudentInstallments = (student: ClassStudent) => {
    setInstallmentStudent(student);
    setFeeInput(String(student.courseFee ?? 0));
    setPaymentForm({
      amount: "",
      paymentDate: new Date().toISOString().split("T")[0],
      paymentMethod: "UPI",
      transactionId: "",
      notes: "",
    });
    void loadStudentInstallments(student);
  };

  const handleSaveStudentFee = async () => {
    if (!installmentStudent) return;
    const fee = Number(feeInput);
    if (!Number.isFinite(fee) || fee < 0) {
      setError("Please enter a valid course fee.");
      return;
    }

    try {
      setSavingFee(true);
      setError("");
      await api.put(
        `/schools/${school._id}/classes/${schoolClass._id}/students/${installmentStudent._id}`,
        { courseFee: fee }
      );
      const updated = { ...installmentStudent, courseFee: fee };
      setInstallmentStudent(updated);
      setStudents((prev) =>
        prev.map((s) => (s._id === updated._id ? { ...s, courseFee: fee } : s))
      );
      await loadStudentInstallments(updated);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to update course fee";
      setError(msg);
    } finally {
      setSavingFee(false);
    }
  };

  const handleAddStudentPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!installmentStudent) return;
    const amt = Number(paymentForm.amount);
    if (!amt || amt <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }
    if (summary.courseFee > 0 && amt > summary.pendingAmount) {
      setError("Payment cannot exceed pending amount.");
      return;
    }

    try {
      setAddingPayment(true);
      setError("");
      await api.post(
        `/installments/${installmentStudent._id}/courses/${effectiveCourseId}/installments`,
        {
          installmentNumber: summary.totalInstallments + 1,
          amount: amt,
          dueDate: paymentForm.paymentDate,
          paymentDate: paymentForm.paymentDate,
          paymentMethod: paymentForm.paymentMethod,
          transactionId: paymentForm.transactionId.trim(),
          notes: paymentForm.notes.trim(),
        }
      );
      setPaymentForm({
        amount: "",
        paymentDate: new Date().toISOString().split("T")[0],
        paymentMethod: "UPI",
        transactionId: "",
        notes: "",
      });
      await loadStudentInstallments(installmentStudent);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to add payment";
      setError(msg);
    } finally {
      setAddingPayment(false);
    }
  };

  const loadClassStudents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get<{ students?: ClassStudent[] }>(
        `/schools/${school._id}/classes/${schoolClass._id}/students`
      );
      setStudents(res.data?.students || []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Failed to load class students";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [school._id, schoolClass._id]);

  useEffect(() => {
    void loadClassStudents();
  }, [loadClassStudents]);

  const openCreateForm = async () => {
    setEditingStudent(null);
    setMode("create");
    setSelectedExistingId("");
    setForm(emptyClassStudentForm);
    setFormOpen(true);

    if (allStudents.length === 0) {
      try {
        const res = await api.get<ClassStudent[] | { students?: ClassStudent[] }>(
          "/students"
        );
        const list = Array.isArray(res.data)
          ? res.data
          : res.data?.students || [];
        setAllStudents(list);
      } catch {
        // optional existing-student list
      }
    }
  };

  const openEditForm = (student: ClassStudent) => {
    setEditingStudent(student);
    setMode("create");
    setForm({
      studentCode: student.studentCode || "",
      name: student.name || "",
      email: student.email || "",
      phone: student.phone || "",
      guardianName: student.guardianName || "",
      guardianPhone: student.guardianPhone || "",
      courseFee: String(student.courseFee ?? 0),
      admissionDate: student.admissionDate
        ? student.admissionDate.substring(0, 10)
        : "",
      status: student.status || "Active",
      address: student.address || "",
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      setSaving(true);
      if (editingStudent) {
        await api.put(
          `/schools/${school._id}/classes/${schoolClass._id}/students/${editingStudent._id}`,
          { ...form, courseFee: Number(form.courseFee) || 0 }
        );
      } else if (mode === "existing") {
        if (!selectedExistingId) {
          setError("Please select a student to enroll.");
          setSaving(false);
          return;
        }
        await api.post(
          `/schools/${school._id}/classes/${schoolClass._id}/students`,
          { studentId: selectedExistingId }
        );
      } else {
        if (!form.name.trim()) {
          setError("Student name is required.");
          setSaving(false);
          return;
        }
        await api.post(
          `/schools/${school._id}/classes/${schoolClass._id}/students`,
          { ...form, courseFee: Number(form.courseFee) || 0 }
        );
      }

      setFormOpen(false);
      setEditingStudent(null);
      await loadClassStudents();
      onChanged();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to save student";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (student: ClassStudent, deleteForever: boolean) => {
    const confirmed = window.confirm(
      deleteForever
        ? `Permanently delete ${student.name}?`
        : `Remove ${student.name} from ${schoolClass.className}?`
    );
    if (!confirmed) return;

    try {
      setError("");
      await api.delete(
        `/schools/${school._id}/classes/${schoolClass._id}/students/${student._id}${
          deleteForever ? "?deleteStudent=true" : ""
        }`
      );
      await loadClassStudents();
      onChanged();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (err as { message?: string })?.message ||
        "Unable to remove student";
      setError(msg);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name?.toLowerCase().includes(q) ||
        s.studentCode?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q)
    );
  }, [students, search]);

  const enrolledIds = new Set(students.map((s) => s._id));
  const availableExisting = allStudents.filter((s) => !enrolledIds.has(s._id));

  return (
    <Modal
      title={`${schoolClass.className}${
        schoolClass.section ? ` (${schoolClass.section})` : ""
      } — Students (${students.length})`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {attendanceStudent ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <p className="font-semibold text-gray-900">
                  {attendanceStudent.name}
                </p>
                <p className="text-xs text-gray-500">
                  {attendanceStudent.studentCode} · Attendance
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAttendanceStudent(null);
                  setAttSavedMsg("");
                }}
                className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Back to Students
              </button>
            </div>

            {attSavedMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                {attSavedMsg}
              </div>
            )}

            {/* Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs text-emerald-700">Present</p>
                <p className="mt-1 text-base font-bold text-emerald-700">
                  {studentAttHistory.filter((r) => r.status === "PRESENT").length}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs text-amber-700">Late</p>
                <p className="mt-1 text-base font-bold text-amber-700">
                  {studentAttHistory.filter((r) => r.status === "LATE").length}
                </p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50 p-3">
                <p className="text-xs text-red-700">Absent</p>
                <p className="mt-1 text-base font-bold text-red-700">
                  {studentAttHistory.filter((r) => r.status === "ABSENT").length}
                </p>
              </div>
            </div>

            {/* Calendar View */}
            <div className="rounded-xl border border-gray-200 bg-white p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setStudentCalMonth(
                        new Date(
                          studentCalMonth.getFullYear(),
                          studentCalMonth.getMonth() - 1,
                          1
                        )
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <span className="min-w-32 text-center text-sm font-semibold text-gray-900">
                    {studentCalMonth.toLocaleDateString("en-IN", {
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setStudentCalMonth(
                        new Date(
                          studentCalMonth.getFullYear(),
                          studentCalMonth.getMonth() + 1,
                          1
                        )
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setStudentCalMonth(
                      new Date(now.getFullYear(), now.getMonth(), 1)
                    );
                    setStudentMarkDate(now.toISOString().split("T")[0]);
                  }}
                  className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Today
                </button>
              </div>

              <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-gray-500">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              {loadingStudentAtt ? (
                <div className="flex items-center justify-center py-8 text-sm text-gray-500">
                  <Loader2 size={16} className="mr-2 animate-spin" />
                  Loading calendar...
                </div>
              ) : (
                <div className="grid grid-cols-7 gap-1">
                  {studentCalCells.map((iso, idx) => {
                    if (!iso) return <div key={`blank-${idx}`} />;
                    const st = studentAttByDate[iso];
                    const isSelected = iso === studentMarkDate;
                    const dayNum = Number(iso.slice(8));
                    const tone =
                      st === "PRESENT"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                        : st === "LATE"
                          ? "bg-amber-100 text-amber-800 border-amber-200"
                          : st === "ABSENT"
                            ? "bg-red-100 text-red-800 border-red-200"
                            : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100";

                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setStudentMarkDate(iso)}
                        className={`flex h-11 flex-col items-center justify-between rounded-lg border p-1 text-xs transition ${tone} ${
                          isSelected ? "ring-2 ring-teal-700" : ""
                        }`}
                      >
                        <span className="font-semibold leading-none">
                          {dayNum}
                        </span>
                        <span className="text-[10px] font-bold leading-none">
                          {st === "PRESENT"
                            ? "P"
                            : st === "LATE"
                              ? "L"
                              : st === "ABSENT"
                                ? "A"
                                : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Mark */}
            <div className="space-y-2.5 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label className="text-xs font-semibold text-gray-600">
                  Mark Attendance Date
                </label>
                <input
                  type="date"
                  value={studentMarkDate}
                  onChange={(e) => setStudentMarkDate(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-teal-600"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    {
                      value: "PRESENT" as const,
                      label: "Present",
                      icon: <CheckCircle2 size={14} />,
                      cls: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                    },
                    {
                      value: "LATE" as const,
                      label: "Late",
                      icon: <Clock3 size={14} />,
                      cls: "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100",
                    },
                    {
                      value: "ABSENT" as const,
                      label: "Absent",
                      icon: <XCircle size={14} />,
                      cls: "border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
                    },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={savingStudentAtt}
                    onClick={() => handleMarkSingleStudent(opt.value)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${opt.cls}`}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* History */}
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {loadingStudentAtt ? (
                <div className="flex items-center justify-center py-6 text-sm text-gray-500">
                  <Loader2 size={16} className="mr-2 animate-spin" />
                  Loading attendance...
                </div>
              ) : studentAttHistory.length === 0 ? (
                <p className="py-6 text-center text-xs text-gray-500">
                  No attendance records yet for this student.
                </p>
              ) : (
                studentAttHistory.map((rec) => (
                  <div
                    key={rec._id}
                    className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-gray-800">
                      {formatDate(rec.date)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        rec.status === "PRESENT"
                          ? "bg-emerald-50 text-emerald-700"
                          : rec.status === "LATE"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : classAttendanceOpen ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 border-b border-gray-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-gray-900">
                  Mark Class Attendance
                </p>
                <p className="text-xs text-gray-500">
                  {schoolClass.className} · {students.length} students
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setAttendanceDate(nextDate);
                    if (nextDate) void loadClassAttendanceForDate(nextDate);
                  }}
                  className="rounded-xl border border-gray-200 px-3 py-1.5 text-sm outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    setClassAttendanceOpen(false);
                    setAttSavedMsg("");
                  }}
                  className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Back
                </button>
              </div>
            </div>

            {attSavedMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                {attSavedMsg}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2 text-xs font-semibold">
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                  {
                    students.filter((s) => classRecords[s._id] === "PRESENT")
                      .length
                  }{" "}
                  present
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-700">
                  {students.filter((s) => classRecords[s._id] === "LATE").length}{" "}
                  late
                </span>
                <span className="rounded-full bg-red-50 px-2.5 py-1 text-red-700">
                  {
                    students.filter((s) => classRecords[s._id] === "ABSENT")
                      .length
                  }{" "}
                  absent
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, SchoolAttendanceStatus> = {};
                    students.forEach((s) => {
                      next[s._id] = "PRESENT";
                    });
                    setClassRecords(next);
                    setAttSavedMsg("");
                  }}
                  className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Mark all present
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClassRecords({});
                    setAttSavedMsg("");
                  }}
                  className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Clear
                </button>
              </div>
            </div>

            {loadingClassAtt ? (
              <div className="flex items-center justify-center py-8 text-sm text-gray-500">
                <Loader2 size={18} className="mr-2 animate-spin" />
                Loading attendance...
              </div>
            ) : students.length === 0 ? (
              <p className="py-8 text-center text-xs text-gray-500">
                No students in this class yet.
              </p>
            ) : (
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {students.map((student) => {
                  const current = classRecords[student._id];
                  return (
                    <div
                      key={student._id}
                      className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {student.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {student.studentCode}
                        </p>
                      </div>

                      <div className="flex shrink-0 gap-1.5">
                        {(
                          [
                            {
                              value: "PRESENT" as const,
                              label: "Present",
                              active: "border-emerald-500 bg-emerald-500 text-white",
                            },
                            {
                              value: "LATE" as const,
                              label: "Late",
                              active: "border-amber-500 bg-amber-500 text-white",
                            },
                            {
                              value: "ABSENT" as const,
                              label: "Absent",
                              active: "border-red-500 bg-red-500 text-white",
                            },
                          ]
                        ).map((opt) => {
                          const isActive = current === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setAttSavedMsg("");
                                setClassRecords((prev) => {
                                  if (prev[student._id] === opt.value) {
                                    const next = { ...prev };
                                    delete next[student._id];
                                    return next;
                                  }
                                  return { ...prev, [student._id]: opt.value };
                                });
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                isActive
                                  ? opt.active
                                  : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={handleSaveClassAttendance}
                disabled={savingClassAtt || students.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingClassAtt && (
                  <Loader2 size={15} className="animate-spin" />
                )}
                Save Attendance
              </button>
            </div>
          </div>
        ) : installmentStudent ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <p className="font-semibold text-gray-900">
                  {installmentStudent.name}
                </p>
                <p className="text-xs text-gray-500">
                  {installmentStudent.studentCode} · Installments & Course Fee
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInstallmentStudent(null)}
                className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Back to Students
              </button>
            </div>

            {/* Course Fee Editor */}
            <div className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-semibold text-gray-600">
                  Student Course Fee (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <button
                type="button"
                disabled={savingFee}
                onClick={handleSaveStudentFee}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingFee && <Loader2 size={14} className="animate-spin" />}
                Save Fee
              </button>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-gray-200 bg-white p-3">
                <p className="text-xs text-gray-500">Course Fee</p>
                <p className="mt-1 text-base font-bold text-gray-900">
                  {currency(summary.courseFee)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="text-xs text-emerald-700">Total Paid</p>
                <p className="mt-1 text-base font-bold text-emerald-700">
                  {currency(summary.totalPaid)}
                </p>
              </div>
              <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
                <p className="text-xs text-orange-700">Pending</p>
                <p className="mt-1 text-base font-bold text-orange-700">
                  {currency(summary.pendingAmount)}
                </p>
              </div>
            </div>

            {/* Add Payment Form */}
            <form
              onSubmit={handleAddStudentPayment}
              className="space-y-3 rounded-xl border border-gray-200 p-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Add Installment Payment
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={paymentForm.amount}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    placeholder="Amount"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentForm.paymentDate}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        paymentDate: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Method
                  </label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        paymentMethod: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                  >
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="RAZORPAY">Razorpay</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={paymentForm.transactionId}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      transactionId: e.target.value,
                    })
                  }
                  placeholder="Transaction / Reference ID (optional)"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
                <input
                  value={paymentForm.notes}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, notes: e.target.value })
                  }
                  placeholder="Notes (optional)"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addingPayment}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {addingPayment && <Loader2 size={14} className="animate-spin" />}
                  Add Payment
                </button>
              </div>
            </form>

            {/* Installment History */}
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {loadingInstallments ? (
                <div className="flex items-center justify-center py-6 text-sm text-gray-500">
                  <Loader2 size={16} className="mr-2 animate-spin" />
                  Loading installments...
                </div>
              ) : installments.length === 0 ? (
                <p className="py-4 text-center text-xs text-gray-500">
                  No installments recorded for this student yet.
                </p>
              ) : (
                installments.map((inst) => (
                  <div
                    key={inst._id}
                    className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-gray-900">
                        Installment #{inst.installmentNumber} ·{" "}
                        {currency(inst.paidAmount || inst.amount)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDate(inst.paidDate || inst.dueDate)}
                        {inst.paymentMethod ? ` · ${inst.paymentMethod}` : ""}
                        {inst.transactionId ? ` · Ref: ${inst.transactionId}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      {inst.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : !formOpen ? (
          <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search class students..."
                  className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-teal-600"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={openClassAttendance}
                  disabled={students.length === 0}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <CalendarCheck size={16} />
                  Attendance
                </button>

                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
                >
                  <Plus size={16} />
                  Add Student
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-10 text-sm text-gray-500">
                <Loader2 size={18} className="mr-2 animate-spin" />
                Loading students...
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-10 text-center">
                <Users size={28} className="mx-auto text-gray-300" />
                <p className="mt-2 text-sm font-semibold text-gray-800">
                  No students in this class
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Click Add Student to create or enroll a student.
                </p>
              </div>
            ) : (
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {filtered.map((student) => (
                  <div
                    key={student._id}
                    className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-gray-900">
                          {student.name}
                        </p>
                        <span className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                          {student.studentCode}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {[
                          `Fee: ${currency(student.courseFee ?? 0)}`,
                          student.phone,
                          student.email,
                          student.status,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openStudentAttendance(student)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CalendarCheck size={13} />
                        Attendance
                      </button>
                      <button
                        type="button"
                        onClick={() => openStudentInstallments(student)}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                      >
                        <Wallet size={13} />
                        Installments
                      </button>
                      <IconButton
                        title="Edit student"
                        onClick={() => openEditForm(student)}
                      >
                        <Pencil size={15} />
                      </IconButton>
                      <button
                        type="button"
                        onClick={() => handleRemove(student, false)}
                        className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                      >
                        Remove
                      </button>
                      <IconButton
                        title="Delete student permanently"
                        danger
                        onClick={() => handleRemove(student, true)}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {!editingStudent && (
              <div className="flex gap-2 rounded-xl bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => setMode("create")}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                    mode === "create"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600"
                  }`}
                >
                  New Student
                </button>
                <button
                  type="button"
                  onClick={() => setMode("existing")}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                    mode === "existing"
                      ? "bg-white text-gray-900 shadow-sm"
                      : "text-gray-600"
                  }`}
                >
                  Enroll Existing
                </button>
              </div>
            )}

            {mode === "existing" && !editingStudent ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-600">
                  Select Student
                </label>
                <select
                  value={selectedExistingId}
                  onChange={(e) => setSelectedExistingId(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-600"
                >
                  <option value="">Choose a student...</option>
                  {availableExisting.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Name *
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Student Code (optional)
                  </label>
                  <input
                    value={form.studentCode}
                    onChange={(e) =>
                      setForm({ ...form, studentCode: e.target.value })
                    }
                    placeholder="Auto-generated if blank"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Phone
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Guardian Name
                  </label>
                  <input
                    value={form.guardianName}
                    onChange={(e) =>
                      setForm({ ...form, guardianName: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Guardian Phone
                  </label>
                  <input
                    value={form.guardianPhone}
                    onChange={(e) =>
                      setForm({ ...form, guardianPhone: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Course Fee (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.courseFee}
                    onChange={(e) =>
                      setForm({ ...form, courseFee: e.target.value })
                    }
                    placeholder="0"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Admission Date
                  </label>
                  <input
                    type="date"
                    value={form.admissionDate}
                    onChange={(e) =>
                      setForm({ ...form, admissionDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as "Active" | "Completed" | "Inactive",
                      })
                    }
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                  >
                    <option value="Active">Active</option>
                    <option value="Completed">Completed</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-gray-600">
                    Address
                  </label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingStudent(null);
                }}
                className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {saving && <Loader2 size={15} className="animate-spin" />}
                {editingStudent ? "Update Student" : "Save Student"}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}

// =====================================================
// REUSABLE COMPONENTS
// =====================================================

function StatCard({
  title,
  value,
  icon,
  accent = "teal",
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  accent?: "teal" | "blue" | "violet";
}) {
  const palette: Record<string, { card: string; icon: string; iconText: string; value: string }> = {
    teal:   { card: "from-teal-50/80 to-white border-teal-100",   icon: "from-teal-500 to-teal-700",   iconText: "text-white", value: "text-teal-900"   },
    blue:   { card: "from-blue-50/80 to-white border-blue-100",   icon: "from-blue-500 to-blue-700",   iconText: "text-white", value: "text-blue-900"   },
    violet: { card: "from-violet-50/80 to-white border-violet-100", icon: "from-violet-500 to-violet-700", iconText: "text-white", value: "text-violet-900" },
  };
  const p = palette[accent];
  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${p.card} p-5 shadow-sm transition hover:shadow-md`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className={`rounded-xl bg-gradient-to-br ${p.icon} p-2.5 shadow-sm`}>
          {icon}
        </div>
      </div>
      <p className={`mt-4 text-2xl font-bold ${p.value}`}>{value}</p>
    </div>
  );
}

function MiniStat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-gray-900">
        {value}
      </p>
    </div>
  );
}

function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 border-b border-gray-100/80 bg-gradient-to-r from-white to-gray-50/50 p-5 sm:flex-row sm:items-center">
      <div>
        <h2 className="font-semibold text-gray-900">{title}</h2>
        <p className="mt-1 text-sm text-gray-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ACTIVE: "bg-green-50 text-green-700",
    COMPLETED: "bg-sky-50 text-sky-700",
    PARTIALLY_COMPLETED: "bg-amber-50 text-amber-700",
    NOT_CONDUCTED: "bg-red-50 text-red-700",
    INACTIVE: "bg-gray-100 text-gray-600",
  };

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] || "bg-gray-100 text-gray-600"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

function IconButton({
  children,
  onClick,
  title,
  danger = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg border p-2 transition ${
        danger
          ? "border-red-100 text-red-600 hover:bg-red-50"
          : "border-gray-200 text-gray-600 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );
}

function Loading() {
  return (
    <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-gray-500">
      <Loader2 size={20} className="animate-spin" />
      Loading...
    </div>
  );
}

function EmptyState({
  title,
  description,
  onClick,
}: {
  title: string;
  description: string;
  onClick?: () => void;
}) {
  return (
    <div className="flex min-h-56 flex-col items-center justify-center px-5 py-10 text-center">
      <div className="rounded-2xl bg-gradient-to-br from-gray-100 to-gray-200/60 p-4 text-gray-400 shadow-inner">
        <SchoolIcon size={27} />
      </div>

      <h3 className="mt-4 font-semibold text-gray-900">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">{description}</p>

      {onClick && (
        <button
          onClick={onClick}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-teal-800 hover:to-teal-700 active:scale-95"
        >
          <Plus size={16} />
          Add New
        </button>
      )}
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
  size = "default",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  size?: "default" | "wide";
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md">
      <div
        className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 ${
          size === "wide" ? "max-w-6xl" : "max-w-6xl"
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-gradient-to-r from-white to-gray-50/80 px-5 py-4">
          <h2 className="font-semibold text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function ModalActions({
  saving,
  onCancel,
  submitLabel,
}: {
  saving: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
        className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
      >
        {saving && <Loader2 size={16} className="animate-spin" />}
        {submitLabel}
      </button>
    </div>
  );
}

// =====================================================
// DAILY TOPICS PANEL
// =====================================================

type SyllabusTopic = { key: string; title: string; module: string };

const panelInputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100";

const panelLabelClass = "mb-1.5 block text-sm font-medium text-gray-700";

const topicKey = (title: string) => title.trim().toLowerCase();

const topicTitle = (item: any): string =>
  typeof item === "string"
    ? item
    : item?.title ||
      item?.name ||
      item?.topic ||
      item?.moduleName ||
      item?.chapterName ||
      "";

const CHILD_KEYS = [
  "topics",
  "lessons",
  "chapters",
  "items",
  "subtopics",
  "units",
  "sections",
  "content",
  "points",
];

const normalizeSyllabus = (raw: any): SyllabusTopic[] => {
  const source = Array.isArray(raw)
    ? raw
    : raw?.modules ||
      raw?.topics ||
      raw?.items ||
      raw?.chapters ||
      raw?.syllabus ||
      [];

  if (!Array.isArray(source)) return [];

  const result: SyllabusTopic[] = [];
  const seen = new Set<string>();

  const add = (title: string, module: string) => {
    const clean = title.trim();
    const key = topicKey(clean);

    if (!clean || seen.has(key)) return;

    seen.add(key);
    result.push({ key, title: clean, module });
  };

  source.forEach((item: any) => {
    const title = topicTitle(item);

    const children =
      item && typeof item === "object"
        ? CHILD_KEYS.map((key) => item[key]).find(
            (value) => Array.isArray(value) && value.length > 0
          )
        : undefined;

    if (children) {
      children.forEach((child: any) => add(topicTitle(child), title));
    } else {
      const module =
        item && typeof item === "object"
          ? String(item.module || item.moduleName || item.chapter || "")
          : "";

      add(title, module);
    }
  });

  return result;
};

// =====================================================
// SYLLABUS FETCHING WITH CACHE
// =====================================================

const SYLLABUS_URLS = (courseId: string) => [
  `/courses/course/${courseId}`,
];

const SYLLABUS_TTL = 5 * 60 * 1000;

type SyllabusResult = { topics: SyllabusTopic[]; tried: string[] };

const syllabusCache = new Map<
  string,
  { time: number; promise: Promise<SyllabusResult> }
>();

const clearSyllabusCache = (courseId?: string) => {
  if (courseId) syllabusCache.delete(courseId);
  else syllabusCache.clear();
};

const fetchCourseSyllabus = (
  courseId: string,
  force = false
): Promise<SyllabusResult> => {
  const cached = syllabusCache.get(courseId);

  if (!force && cached && Date.now() - cached.time < SYLLABUS_TTL) {
    return cached.promise;
  }

  const promise = (async (): Promise<SyllabusResult> => {
    const tried: string[] = [];

    for (const url of SYLLABUS_URLS(courseId)) {
      try {
        const response = await api.get(url);
        const payload = response.data?.data ?? response.data;

        const raw =
          payload?.syllabus ??
          payload?.modules ??
          payload?.curriculum ??
          payload;

        const topics = normalizeSyllabus(raw);

        if (topics.length > 0) {
          console.log("[Syllabus] loaded from", url, payload);
          return { topics, tried };
        }

        tried.push(`GET ${url} -> ${response.status}, no topics found`);
      } catch (err: any) {
        tried.push(`GET ${url} -> ${err?.response?.status || "failed"}`);
      }
    }

    syllabusCache.delete(courseId);

    return { topics: [], tried };
  })();

  syllabusCache.set(courseId, { time: Date.now(), promise });

  return promise;
};

// =====================================================
// DAILY TOPICS PANEL
// =====================================================

function DailyTopicsPanel({
  school,
  courses,
  onError,
  onSuccess,
}: {
  school?: School;
  courses: Course[];
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
}) {
  const [classId, setClassId] = useState("");
  const [reports, setReports] = useState<DailyTopic[]>([]);
  const [loading, setLoading] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState("");

  const [schoolVisits, setSchoolVisits] = useState<SchoolVisit[]>([]);
  const [visitsMonth, setVisitsMonth] = useState(today().slice(0, 7));
  const [visitsLoading, setVisitsLoading] = useState(false);

  const [syllabus, setSyllabus] = useState<SyllabusTopic[]>([]);
  const [syllabusLoading, setSyllabusLoading] = useState(false);
  const [syllabusSearch, setSyllabusSearch] = useState("");
  const [syllabusInfo, setSyllabusInfo] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyTopic | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");

  const [form, setForm] = useState({
    date: today(),
    instructorId: "",
    selected: [] as string[],
    customText: "",
    completionStatus: "COMPLETED",
    remarks: "",
  });

  const classes = school?.classes || [];
  const selectedClass = classes.find((item) => item._id === classId);
  const courseId = getCourseId(selectedClass?.courseId);
  const courseTitle = getCourseTitle(selectedClass?.courseId, courses);

  useEffect(() => {
    setClassId((previous) =>
      (school?.classes || []).some((item) => item._id === previous)
        ? previous
        : school?.classes?.[0]?._id || ""
    );
  }, [school]);

  // LOAD EMPLOYEES

  const loadEmployees = useCallback(async () => {
    try {
      const response = await api.get("/employees");
      setEmployees(response.data?.employees || []);
    } catch {
      setEmployees([]);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  // Employee name for a report

  const employeeLabel = useCallback(
    (id?: string) => {
      const found = employees.find((item) => item._id === id);

      if (!found) return "";

      return found.employeeCode
        ? `${found.name} (${found.employeeCode})`
        : found.name;
    },
    [employees]
  );

  // LOAD SCHOOL VISITS OF THIS SCHOOL

  useEffect(() => {
    if (!school?._id) {
      setSchoolVisits([]);
      return;
    }

    let cancelled = false;

    const { from, to } = monthBounds(visitsMonth);

    setVisitsLoading(true);

    api
      .get("/school-visits", {
        params: { schoolId: school._id, from, to },
      })
      .then((response) => {
        if (!cancelled) setSchoolVisits(response.data?.visits || []);
      })
      .catch(() => {
        if (!cancelled) setSchoolVisits([]);
      })
      .finally(() => {
        if (!cancelled) setVisitsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [school?._id, visitsMonth]);

  // Visits grouped by employee

  const visitsByEmployee = useMemo(() => {
    const map = new Map<
      string,
      { name: string; dates: string[]; classes: string[] }
    >();

    schoolVisits.forEach((visit) => {
      const entry = map.get(visit.employeeId) || {
        name:
          visit.employeeName ||
          employeeLabel(visit.employeeId) ||
          "Employee",
        dates: [],
        classes: [],
      };

      if (!entry.dates.includes(visit.date)) entry.dates.push(visit.date);

      if (visit.className && !entry.classes.includes(visit.className)) {
        entry.classes.push(visit.className);
      }

      map.set(visit.employeeId, entry);
    });

    return Array.from(map.entries());
  }, [schoolVisits, employeeLabel]);

  // LOAD REPORTS

  const loadReports = useCallback(async () => {
    if (!school?._id) {
      setReports([]);
      return;
    }

    try {
      setLoading(true);

      const response = await api.get("/schools/daily-topics", {
        params: { schoolId: school._id },
      });

      setReports(response.data?.dailyTopics || []);
    } catch (err) {
      onError(getError(err, "Unable to load daily topics."));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school?._id]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  // LOAD SYLLABUS

  useEffect(() => {
    let cancelled = false;

    setSyllabusInfo("");

    if (!courseId) {
      setSyllabus([]);
      return;
    }

    setSyllabusLoading(true);

    fetchCourseSyllabus(courseId)
      .then(({ topics, tried }) => {
        if (cancelled) return;
        setSyllabus(topics);
        setSyllabusInfo(topics.length === 0 ? tried.join("\n") : "");
      })
      .catch(() => {
        if (!cancelled) setSyllabus([]);
      })
      .finally(() => {
        if (!cancelled) setSyllabusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId]);

  // REPORTS FOR SELECTED CLASS

  const classReports = useMemo(
    () =>
      reports
        .filter((report) => report.classId === classId)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [reports, classId]
  );

  // Reports of the selected employee

  const visibleReports = useMemo(
    () =>
      employeeFilter
        ? classReports.filter(
            (report) => report.instructorId === employeeFilter
          )
        : classReports,
    [classReports, employeeFilter]
  );

  // Employees who wrote a report for this class

  const reportEmployees = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();

    classReports.forEach((report) => {
      if (!report.instructorId) return;

      const entry = map.get(report.instructorId) || {
        name:
          report.instructorName ||
          employeeLabel(report.instructorId) ||
          "Unknown employee",
        count: 0,
      };

      entry.count += 1;
      map.set(report.instructorId, entry);
    });

    return map;
  }, [classReports, employeeLabel]);

  // TOPICS COVERED

  const covered = useMemo(() => {
    const map = new Map<string, string>();

    [...classReports].reverse().forEach((report) => {
      if (report.completionStatus === "NOT_CONDUCTED") return;

      (report.topicsCovered || []).forEach((title) => {
        const key = topicKey(title);
        if (!map.has(key)) map.set(key, report.date);
      });
    });

    return map;
  }, [classReports]);

  const coveredByOthers = useMemo(() => {
    const keys = new Set<string>();

    classReports.forEach((report) => {
      if (report._id === editing?._id) return;
      if (report.completionStatus === "NOT_CONDUCTED") return;

      (report.topicsCovered || []).forEach((title) =>
        keys.add(topicKey(title))
      );
    });

    return keys;
  }, [classReports, editing]);

  const doneCount = syllabus.filter((topic) => covered.has(topic.key)).length;
  const progress = syllabus.length
    ? Math.round((doneCount / syllabus.length) * 100)
    : 0;

  const visibleSyllabus = useMemo(() => {
    const query = syllabusSearch.trim().toLowerCase();

    return syllabus.filter(
      (topic) =>
        !query ||
        topic.title.toLowerCase().includes(query) ||
        topic.module.toLowerCase().includes(query)
    );
  }, [syllabus, syllabusSearch]);

  const groups = useMemo(() => {
    const list: { module: string; topics: SyllabusTopic[] }[] = [];

    visibleSyllabus.forEach((topic) => {
      const last = list[list.length - 1];

      if (last && last.module === topic.module) last.topics.push(topic);
      else list.push({ module: topic.module, topics: [topic] });
    });

    return list;
  }, [visibleSyllabus]);

  const modules = useMemo(
    () =>
      Array.from(
        new Set(syllabus.map((topic) => topic.module).filter(Boolean))
      ),
    [syllabus]
  );

  const moduleStats = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();

    syllabus.forEach((topic) => {
      if (!topic.module) return;

      const entry = map.get(topic.module) || { total: 0, done: 0 };

      entry.total += 1;
      if (covered.has(topic.key)) entry.done += 1;

      map.set(topic.module, entry);
    });

    return map;
  }, [syllabus, covered]);

  const completedModules = modules.filter((name) => {
    const entry = moduleStats.get(name);
    return !!entry && entry.total > 0 && entry.done === entry.total;
  });

  const modalTopics = useMemo(
    () =>
      moduleFilter
        ? syllabus.filter((topic) => topic.module === moduleFilter)
        : syllabus,
    [syllabus, moduleFilter]
  );

  const allModuleSelected =
    modalTopics.length > 0 &&
    modalTopics.every((topic) => form.selected.includes(topic.title));

  const toggleModule = () => {
    const titles = modalTopics.map((topic) => topic.title);

    setForm((previous) => ({
      ...previous,
      selected: allModuleSelected
        ? previous.selected.filter((title) => !titles.includes(title))
        : Array.from(new Set([...previous.selected, ...titles])),
    }));
  };

  // CREATE REPORT

  const openCreate = (preselect?: string) => {
    setEditing(null);
    setFormError("");

    setModuleFilter(
      preselect
        ? syllabus.find((topic) => topic.title === preselect)?.module || ""
        : ""
    );

    setForm({
      date: today(),
      instructorId:
        classes.find((item) => item._id === classId)?.instructorId || "",
      selected: preselect ? [preselect] : [],
      customText: "",
      completionStatus: "COMPLETED",
      remarks: "",
    });

    setModalOpen(true);
  };

  // EDIT REPORT

  const openEdit = (report: DailyTopic) => {
    const selected: string[] = [];
    const custom: string[] = [];

    (report.topicsCovered || []).forEach((title) => {
      const match = syllabus.find((topic) => topic.key === topicKey(title));

      if (match) selected.push(match.title);
      else custom.push(title);
    });

    setEditing(report);
    setFormError("");
    setModuleFilter("");

    setForm({
      date: String(report.date).substring(0, 10),
      instructorId: report.instructorId || "",
      selected,
      customText: custom.join("\n"),
      completionStatus: report.completionStatus || "COMPLETED",
      remarks: report.remarks || "",
    });

    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditing(null);
  };

  const toggleSelected = (title: string) => {
    setForm((previous) => ({
      ...previous,
      selected: previous.selected.includes(title)
        ? previous.selected.filter((item) => item !== title)
        : [...previous.selected, title],
    }));
  };

  // SAVE REPORT

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!school || !classId) {
      setFormError("Please select a class.");
      return;
    }

    if (!form.instructorId) {
      setFormError("Please select the employee who covered the topic.");
      return;
    }

    const custom = form.customText
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);

    const topicsCovered = Array.from(new Set([...form.selected, ...custom]));

    if (topicsCovered.length === 0) {
      setFormError("Select or enter at least one topic.");
      return;
    }

    const payload = {
      schoolId: school._id,
      classId,
      instructorId: form.instructorId,
      date: form.date,
      topicsCovered,
      completionStatus: form.completionStatus,
      remarks: form.remarks,
    };

    try {
      setSaving(true);
      setFormError("");

      if (editing) {
        await api.put(`/schools/daily-topics/${editing._id}`, payload);
        onSuccess("Daily report updated.");
      } else {
        await api.post("/schools/daily-topics", payload);
        onSuccess("Daily report saved.");
      }

      setModalOpen(false);
      setEditing(null);
      await loadReports();
    } catch (err) {
      setFormError(getError(err, "Unable to save daily report."));
    } finally {
      setSaving(false);
    }
  };

  // DELETE REPORT

  const handleDelete = async (report: DailyTopic) => {
    if (!window.confirm(`Delete the report for ${formatDate(report.date)}?`))
      return;

    try {
      await api.delete(`/schools/daily-topics/${report._id}`);
      onSuccess("Daily report deleted.");
      await loadReports();
    } catch (err) {
      onError(getError(err, "Unable to delete daily report."));
    }
  };

  // RENDER

  return (
    <section className="rounded-2xl border border-gray-200 bg-white">
      <SectionHeader
        title="Daily Topics"
        description="Follow the course syllabus and record what was covered each day."
        action={
          school && classId ? (
            <button
              onClick={() => openCreate()}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              <Plus size={17} />
              Add Daily Report
            </button>
          ) : null
        }
      />

      {!school ? (
        <EmptyState
          title="Select a school"
          description="Choose a school to view its daily reports."
        />
      ) : classes.length === 0 ? (
        <EmptyState
          title="No classes added"
          description="Add a class to this school before recording daily topics."
        />
      ) : (
        <div className="space-y-5 p-5">
          {/* CLASS SELECTOR */}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={panelLabelClass}>Class</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className={panelInputClass}
              >
                {classes.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.className} {item.section}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={panelLabelClass}>Course</label>
              <div className="flex h-[42px] items-center rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700">
                {courseTitle || (
                  <span className="text-gray-400">No course assigned</span>
                )}
              </div>
            </div>
          </div>

          {/* WHO VISITED THIS SCHOOL */}

          <div className="rounded-2xl border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                <MapPin size={16} className="text-teal-600" />
                Employees who visited this school
              </h3>

              <input
                type="month"
                value={visitsMonth}
                onChange={(e) => setVisitsMonth(e.target.value)}
                className="rounded-xl border border-gray-200 px-3 py-2 text-xs text-gray-700"
              />
            </div>

            {visitsLoading ? (
              <Loading />
            ) : visitsByEmployee.length === 0 ? (
              <p className="p-4 text-sm text-gray-500">
                No employee visits recorded in this month. Add one from the
                Employees page, or save a daily report.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {visitsByEmployee.map(([id, entry]) => (
                  <li
                    key={id}
                    className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900">
                        {entry.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {entry.classes.length > 0
                          ? entry.classes.join(", ")
                          : "No class noted"}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {entry.dates
                        .slice()
                        .sort()
                        .reverse()
                        .map((date) => (
                          <span
                            key={date}
                            className="rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-700"
                          >
                            {formatDate(date)}
                          </span>
                        ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            {/* SYLLABUS */}

            <div className="rounded-2xl border border-gray-200 lg:col-span-2">
              <div className="border-b border-gray-100 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                    <ListChecks size={16} className="text-teal-600" />
                    Syllabus
                  </h3>

                  {syllabus.length > 0 && (
                    <span className="text-xs font-medium text-gray-500">
                      {doneCount} of {syllabus.length} covered
                    </span>
                  )}
                </div>

                {syllabus.length > 0 && (
                  <>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <p className="mt-1.5 text-xs text-gray-500">
                      {progress}% complete
                    </p>

                    <div className="relative mt-3">
                      <Search
                        size={15}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                      />
                      <input
                        value={syllabusSearch}
                        onChange={(e) => setSyllabusSearch(e.target.value)}
                        placeholder="Search syllabus..."
                        className={`${panelInputClass} pl-9`}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="max-h-[32rem] overflow-y-auto">
                {!courseId ? (
                  <p className="p-6 text-center text-sm text-gray-500">
                    No course is assigned to this class. Assign one from the
                    Classes tab to see its syllabus.
                  </p>
                ) : syllabusLoading ? (
                  <Loading />
                ) : syllabus.length === 0 ? (
                  <p className="p-6 text-center text-sm text-gray-500">
                    This course has no syllabus topics yet. Add them with the
                    Syllabus button on the Courses page.
                  </p>
                ) : visibleSyllabus.length === 0 ? (
                  <p className="p-6 text-center text-sm text-gray-500">
                    No topics match your search.
                  </p>
                ) : (
                  groups.map((group, index) => (
                    <div key={`${group.module}-${index}`}>
                      {group.module && (
                        <div className="flex items-center justify-between gap-2 bg-gray-50 px-4 py-2 text-xs font-semibold text-gray-600">
                          <span>{group.module}</span>

                          {(() => {
                            const stat = moduleStats.get(group.module);
                            if (!stat) return null;

                            return stat.done === stat.total ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700">
                                <CheckCircle2 size={13} />
                                Completed
                              </span>
                            ) : (
                              <span className="font-medium text-gray-500">
                                {stat.done}/{stat.total}
                              </span>
                            );
                          })()}
                        </div>
                      )}

                      <ul className="divide-y divide-gray-100">
                        {group.topics.map((topic) => {
                          const doneOn = covered.get(topic.key);

                          return (
                            <li
                              key={topic.key}
                              className="flex items-center justify-between gap-3 px-4 py-2.5"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {doneOn ? (
                                  <CheckCircle2
                                    size={17}
                                    className="shrink-0 text-emerald-500"
                                  />
                                ) : (
                                  <Circle
                                    size={17}
                                    className="shrink-0 text-gray-300"
                                  />
                                )}

                                <span
                                  className={`text-sm ${
                                    doneOn
                                      ? "text-gray-500 line-through"
                                      : "text-gray-800"
                                  }`}
                                >
                                  {topic.title}
                                </span>
                              </div>

                              {doneOn ? (
                                <span className="shrink-0 text-xs text-emerald-700">
                                  {formatDate(doneOn)}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openCreate(topic.title)}
                                  className="shrink-0 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                >
                                  Mark done
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* DAILY REPORTS */}

            <div className="rounded-2xl border border-gray-200 lg:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <CalendarDays size={16} className="text-teal-600" />
                  Daily reports
                </h3>

                {reportEmployees.size > 0 && (
                  <select
                    value={employeeFilter}
                    onChange={(e) => setEmployeeFilter(e.target.value)}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-700"
                    title="Filter reports by employee"
                  >
                    <option value="">
                      All employees ({classReports.length})
                    </option>

                    {Array.from(reportEmployees.entries()).map(
                      ([id, entry]) => (
                        <option key={id} value={id}>
                          {entry.name} ({entry.count})
                        </option>
                      )
                    )}
                  </select>
                )}
              </div>

              {loading ? (
                <Loading />
              ) : classReports.length === 0 ? (
                <EmptyState
                  title="No daily reports"
                  description="Add a report to record the topics covered in this class."
                  onClick={() => openCreate()}
                />
              ) : visibleReports.length === 0 ? (
                <EmptyState
                  title="No reports for this employee"
                  description="Choose another employee, or add a report for this one."
                />
              ) : (
                <div className="divide-y divide-gray-100">
                  {visibleReports.map((report) => (
                    <div
                      key={report._id}
                      className="flex flex-col justify-between gap-4 p-4 sm:flex-row"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                            <CalendarDays size={14} className="text-gray-400" />
                            {formatDate(report.date)}
                          </p>

                          <StatusBadge status={report.completionStatus} />

                          {report.instructorId && (
                            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                              {report.instructorName ||
                                employeeLabel(report.instructorId) ||
                                "Employee"}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {report.topicsCovered?.map((item, index) => (
                            <span
                              key={index}
                              className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800"
                            >
                              {item}
                            </span>
                          ))}
                        </div>

                        {report.remarks && (
                          <p className="mt-3 text-sm text-gray-500">
                            {report.remarks}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-start gap-2">
                        <IconButton
                          title="Edit report"
                          onClick={() => openEdit(report)}
                        >
                          <Pencil size={16} />
                        </IconButton>

                        <IconButton
                          title="Delete report"
                          danger
                          onClick={() => handleDelete(report)}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT MODAL */}

      {modalOpen && (
        <Modal
          title={editing ? "Edit Daily Report" : "Add Daily Report"}
          onClose={closeModal}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            <div className="rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-700">
              {selectedClass?.className} {selectedClass?.section}
              {courseTitle && (
                <span className="text-gray-500">, {courseTitle}</span>
              )}
            </div>

            <div>
              <label className={panelLabelClass}>
                Employee who covered the topic *
              </label>
              <select
                required
                value={form.instructorId}
                onChange={(e) =>
                  setForm({ ...form, instructorId: e.target.value })
                }
                className={panelInputClass}
              >
                <option value="">Select an employee</option>

                {form.instructorId &&
                  !employees.some(
                    (item) => item._id === form.instructorId
                  ) && (
                    <option value={form.instructorId}>
                      {editing?.instructorName ||
                        employeeLabel(form.instructorId) ||
                        "Current employee"}
                    </option>
                  )}

                {employees
                  .filter((item) => item.status !== "Inactive")
                  .map((item) => (
                    <option key={item._id} value={item._id}>
                      {item.name}
                      {item.employeeCode ? ` (${item.employeeCode})` : ""}
                      {item.role ? ` - ${item.role}` : ""}
                    </option>
                  ))}
              </select>

              {employees.length === 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  No employees found. Add employees on the Employees page.
                </p>
              )}
            </div>

            <div>
              <label className={panelLabelClass}>Date *</label>
              <input
                required
                type="date"
                max={today()}
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={panelInputClass}
              />
            </div>

            {syllabus.length === 0 && (
              <div className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                <p>
                  {syllabusLoading
                    ? "Loading syllabus..."
                    : courseId
                    ? "No syllabus topics were loaded for this course, so there is no module list. Enter topics below."
                    : "No course is assigned to this class, so there is no module list. Assign one from the Classes tab."}
                </p>

                {syllabusInfo && !syllabusLoading && (
                  <pre className="mt-1.5 whitespace-pre-wrap text-[11px] opacity-80">
                    {syllabusInfo}
                  </pre>
                )}
              </div>
            )}

            {syllabus.length > 0 && (
              <div className="space-y-3">
                <div>
                  <label className={panelLabelClass}>Module</label>
                  <select
                    value={moduleFilter}
                    onChange={(e) => setModuleFilter(e.target.value)}
                    disabled={modules.length === 0}
                    className={`${panelInputClass} disabled:cursor-not-allowed disabled:bg-gray-100`}
                  >
                    <option value="">
                      {modules.length === 0
                        ? "No modules in this syllabus"
                        : "All modules"}
                    </option>

                    {modules.map((module) => {
                      const stat = moduleStats.get(module);
                      const complete = !!stat && stat.done === stat.total;

                      return (
                        <option key={module} value={module}>
                          {complete ? "✓ " : ""}
                          {module} ({stat?.done ?? 0}/{stat?.total ?? 0})
                        </option>
                      );
                    })}
                  </select>

                  {completedModules.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-gray-500">Completed:</span>

                      {completedModules.map((name) => (
                        <span
                          key={name}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
                        >
                          <CheckCircle2 size={12} />
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-sm font-medium text-gray-700">
                      Syllabus topics covered
                    </label>

                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500">
                        {form.selected.length} selected
                      </span>

                      <button
                        type="button"
                        onClick={toggleModule}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                      >
                        {allModuleSelected
                          ? "Clear"
                          : moduleFilter
                          ? "Select module"
                          : "Select all"}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-56 overflow-y-auto rounded-xl border border-gray-200">
                    {modalTopics.map((topic) => {
                      const checked = form.selected.includes(topic.title);

                      return (
                        <label
                          key={topic.key}
                          className="flex cursor-pointer items-start gap-2.5 border-b border-gray-100 px-3 py-2 last:border-b-0 hover:bg-gray-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelected(topic.title)}
                            className="mt-0.5 h-4 w-4 rounded border-gray-300"
                          />

                          <span className="min-w-0 flex-1 text-sm text-gray-800">
                            {topic.title}
                            {topic.module && !moduleFilter && (
                              <span className="block text-xs text-gray-400">
                                {topic.module}
                              </span>
                            )}
                          </span>

                          {coveredByOthers.has(topic.key) && (
                            <span className="shrink-0 text-xs text-emerald-700">
                              Covered earlier
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className={panelLabelClass}>
                {syllabus.length > 0 ? "Other topics" : "Topics covered *"}
              </label>
              <textarea
                rows={3}
                value={form.customText}
                onChange={(e) =>
                  setForm({ ...form, customText: e.target.value })
                }
                className={panelInputClass}
                placeholder={"Revision of previous class\nPractical exercises"}
              />
              <p className="mt-1 text-xs text-gray-500">
                One topic per line. Use this for topics outside the syllabus.
              </p>
            </div>

            <div>
              <label className={panelLabelClass}>Completion Status</label>
              <select
                value={form.completionStatus}
                onChange={(e) =>
                  setForm({ ...form, completionStatus: e.target.value })
                }
                className={panelInputClass}
              >
                <option value="COMPLETED">Completed</option>
                <option value="PARTIALLY_COMPLETED">Partially Completed</option>
                <option value="NOT_CONDUCTED">Not Conducted</option>
              </select>
            </div>

            <div>
              <label className={panelLabelClass}>Remarks</label>
              <textarea
                rows={2}
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className={panelInputClass}
              />
            </div>

            <ModalActions
              saving={saving}
              onCancel={closeModal}
              submitLabel={editing ? "Update Report" : "Save Daily Report"}
            />
          </form>
        </Modal>
      )}
    </section>
  );
}
