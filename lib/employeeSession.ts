export type EmployeeSession = {
  _id: string;
  name: string;
  employeeCode: string;
  email?: string;
  phone?: string;
  department?: string;
  role?: string;
  designation?: string;
  salary?: number;
  joiningDate?: string;
  status?: string;
  address?: string;
};

// Read the employee saved by the employee login.
export const getEmployeeSession = (): EmployeeSession | null => {
  if (typeof window === "undefined") return null;

  try {
    const raw =
      localStorage.getItem("courseflow-employee") ||
      sessionStorage.getItem("courseflow-employee");

    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (!parsed || !parsed._id) return null;

    return parsed as EmployeeSession;
  } catch {
    return null;
  }
};

// Company name saved by the employee login.
export const getCompanyName = (): string => {
  if (typeof window === "undefined") return "";

  try {
    const raw =
      localStorage.getItem("courseflow-company") ||
      sessionStorage.getItem("courseflow-company");

    if (!raw) return "";

    const parsed = JSON.parse(raw);

    return parsed?.name || "";
  } catch {
    return "";
  }
};

export const todayString = () => {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
};

export const formatDate = (date?: string) => {
  if (!date) return "—";

  const parsed = new Date(`${date}T12:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const LEAVE_TYPES = [
  "CASUAL",
  "SICK",
  "EARNED",
  "ANNUAL",
  "MATERNITY",
  "PATERNITY",
  "UNPAID",
  "COMPENSATORY",
  "OTHER",
];
