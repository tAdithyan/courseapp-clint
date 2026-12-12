
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  Building2,
  ArrowRight,
  GraduationCap,
  BookOpen,
  Users,
  BarChart3,
  Loader2,
  AlertCircle,
  Globe,
} from "lucide-react";

// The API address comes from the environment, so the deployed app
// talks to the deployed backend. Local development uses port 5000.
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE.replace(/\/api\/v1$/, "");

interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  company: {
    id: string;
    name: string;
    slug: string;
    email: string;
    phone?: string;
    logo?: string;
    status: string;
    subscriptionPlan?: string | null;
  };
}

export default function LoginPage() {
  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [showEmployeePassword, setShowEmployeePassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginMode, setLoginMode] = useState<"company" | "employee">(
    "company"
  );

  const [form, setForm] = useState({
    slug: "",
    email: "",
    password: "",
  });

  const [employeeForm, setEmployeeForm] = useState({
    slug: "",
    identifier: "",
    password: "",
  });

  const [error, setError] = useState("");

  // ========================================
  // UPDATE FORM FIELDS
  // ========================================

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));

    setError("");
  };

  const updateEmployeeField = (field: string, value: string) => {
    setEmployeeForm((prev) => ({
      ...prev,
      [field]: value,
    }));

    setError("");
  };

  const switchMode = (mode: "company" | "employee") => {
    setLoginMode(mode);
    setError("");
  };

  // Turn any login error into a short message.
  const loginErrorMessage = (err: unknown) => {
    if (axios.isAxiosError(err)) {
      if (err.response) {
        return err.response.data?.message || "Invalid login credentials.";
      }

      if (err.code === "ECONNABORTED") {
        return "Request timed out. Please try again.";
      }

      return "Unable to connect to the server. Please check that the backend is running.";
    }

    if (err instanceof Error) return err.message;

    return "Something went wrong. Please try again.";
  };

  // ========================================
  // SAVE AUTHENTICATION DETAILS
  // ========================================

  const saveAuthData = (data: LoginResponse) => {
    if (!data.token || !data.company) {
      throw new Error("Invalid login response from server.");
    }

    // Clear previous authentication
    localStorage.removeItem("courseflow-token");
    localStorage.removeItem("courseflow-company");
    localStorage.removeItem("courseflow-employee");

    sessionStorage.removeItem("courseflow-token");
    sessionStorage.removeItem("courseflow-company");
    sessionStorage.removeItem("courseflow-employee");

    // Remember me determines storage
    const storage = rememberMe ? localStorage : sessionStorage;

    storage.setItem("courseflow-token", data.token);

    storage.setItem(
      "courseflow-company",
      JSON.stringify(data.company)
    );
  };

  // ========================================
  // HANDLE LOGIN
  // ========================================

  const handleSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (isSubmitting) return;

    setError("");

    if (!form.slug.trim()) {
      setError("Please enter your company slug.");
      return;
    }

    if (!form.email.trim() || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await axios.post<LoginResponse>(
        `${API_ORIGIN}/api/companies/companylogin`,
        {
          slug: form.slug.trim().toLowerCase(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      const data = response.data;

      if (!data.success) {
        throw new Error(data.message || "Login failed.");
      }

      // Save company token and details
      saveAuthData(data);

      // Navigate to dashboard
      router.replace("/dashboard");
    } catch (err: unknown) {
      console.error("Company login error:", err);

      if (axios.isAxiosError(err)) {
        if (err.response) {
          setError(
            err.response.data?.message ||
              "Invalid login credentials."
          );
        } else if (err.code === "ECONNABORTED") {
          setError("Request timed out. Please try again.");
        } else {
          setError(
            "Unable to connect to the server. Please check that the backend is running."
          );
        }
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ========================================
  // HANDLE EMPLOYEE LOGIN
  // ========================================

  const handleEmployeeSubmit = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (isSubmitting) return;

    setError("");

    if (!employeeForm.slug.trim()) {
      setError("Please enter your company slug.");
      return;
    }

    if (!employeeForm.identifier.trim() || !employeeForm.password) {
      setError("Please enter your employee code or email and your password.");
      return;
    }

    try {
      setIsSubmitting(true);

      const response = await axios.post(
        `${API_BASE}/employees/login`,
        {
          companySlug: employeeForm.slug.trim().toLowerCase(),
          identifier: employeeForm.identifier.trim(),
          password: employeeForm.password,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      const data = response.data;

      if (!data.success || !data.token) {
        throw new Error(data.message || "Login failed.");
      }

      localStorage.removeItem("courseflow-token");
      localStorage.removeItem("courseflow-company");
      localStorage.removeItem("courseflow-employee");

      sessionStorage.removeItem("courseflow-token");
      sessionStorage.removeItem("courseflow-company");
      sessionStorage.removeItem("courseflow-employee");

      const storage = rememberMe ? localStorage : sessionStorage;

      storage.setItem("courseflow-token", data.token);
      storage.setItem("courseflow-company", JSON.stringify(data.company || {}));
      storage.setItem("courseflow-employee", JSON.stringify(data.employee || {}));

      router.replace("/my");
    } catch (err: unknown) {
      console.error("Employee login error:", err);
      setError(loginErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ========================================
  // INPUT STYLING
  // ========================================

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10";

  // ========================================
  // UI
  // ========================================

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f7f8] p-4 sm:p-8">
      <div className="grid w-full max-w-[1120px] overflow-hidden rounded-[28px] bg-white shadow-[0_25px_80px_-25px_rgba(15,40,50,0.2)] lg:min-h-[700px] lg:grid-cols-[0.95fr_1.05fr]">

        {/* LEFT PANEL */}

        <section className="relative hidden overflow-hidden bg-[#073f40] p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-32 -top-28 h-96 w-96 rounded-full border border-white/10" />
          <div className="absolute -right-20 -top-16 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-teal-400/10 blur-3xl" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-teal-800">
                <GraduationCap size={25} />
              </div>

              <span className="text-xl font-bold tracking-tight">
                CourseFlow
              </span>
            </div>

            <div className="mt-24 max-w-md">
              <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-teal-300">
                Your business. One platform.
              </p>

              <h1 className="text-4xl font-bold leading-[1.2] tracking-tight xl:text-5xl">
                Simplify the way you manage your{" "}
                <span className="text-teal-300">
                  learning business.
                </span>
              </h1>

              <p className="mt-6 max-w-sm text-sm leading-7 text-teal-100/75">
                Manage students, employees, schools, courses,
                finances and performance — all from one
                connected workspace.
              </p>
            </div>
          </div>

          {/* FEATURES */}

          <div className="relative z-10 space-y-4">
            {[
              {
                icon: Users,
                title: "People management",
                description:
                  "Keep students and employees organised.",
              },
              {
                icon: BookOpen,
                title: "Course operations",
                description:
                  "Manage schools, providers and courses.",
              },
              {
                icon: BarChart3,
                title: "Business insights",
                description:
                  "Track revenue, expenses and profitability.",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-400/15 text-teal-300">
                    <Icon size={20} />
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      {item.title}
                    </h3>

                    <p className="mt-1 text-xs text-teal-100/60">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="relative z-10 mt-8 text-xs text-teal-100/40">
            © 2026 CourseFlow. All rights reserved.
          </p>
        </section>

        {/* RIGHT PANEL */}

        <section className="flex items-center justify-center px-6 py-10 sm:px-12 lg:px-14">
          <div className="w-full max-w-[390px]">

            {/* MOBILE BRAND */}

            <div className="mb-9 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white">
                <GraduationCap size={25} />
              </div>

              <span className="text-xl font-bold text-slate-900">
                CourseFlow
              </span>
            </div>

            {/* LOGIN MODE */}

            <div className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchMode("company")}
                className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                  loginMode === "company"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Company login
              </button>

              <button
                type="button"
                onClick={() => switchMode("employee")}
                className={`rounded-lg py-2.5 text-sm font-semibold transition ${
                  loginMode === "employee"
                    ? "bg-white text-teal-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Employee login
              </button>
            </div>

            {/* HEADING */}

            <div className="mb-8">
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Welcome back!
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                {loginMode === "company"
                  ? "Sign in to access your company workspace."
                  : "Sign in with your employee code or email."}
              </p>
            </div>

            {/* LOGIN FORM */}

            <form
              onSubmit={handleSubmit}
              className={loginMode === "company" ? "space-y-5" : "hidden"}
            >

              {/* COMPANY SLUG */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Company slug
                </label>

                <div className="relative">
                  <Globe
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />

                  <input
                    type="text"
                    placeholder="Enter your company slug"
                    value={form.slug}
                    onChange={(e) =>
                      updateField("slug", e.target.value)
                    }
                    className={inputClass}
                    autoComplete="organization"
                    required
                  />
                </div>
              </div>

              {/* EMAIL */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Email address
                </label>

                <div className="relative">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />

                  <input
                    type="email"
                    placeholder="you@company.com"
                    value={form.email}
                    onChange={(e) =>
                      updateField("email", e.target.value)
                    }
                    className={inputClass}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              {/* PASSWORD */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />

                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={(e) =>
                      updateField("password", e.target.value)
                    }
                    className={`${inputClass} pr-12`}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* REMEMBER ME */}

              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) =>
                      setRememberMe(e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-teal-600"
                  />
                  Remember me
                </label>
              </div>

              {/* ERROR MESSAGE */}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                >
                  <AlertCircle
                    size={17}
                    className="mt-0.5 shrink-0"
                  />

                  <span>{error}</span>
                </div>
              )}

              {/* SUBMIT BUTTON */}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-700/15 transition hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-xl active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      size={18}
                      className="animate-spin"
                    />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In to Dashboard

                    <ArrowRight
                      size={18}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </>
                )}
              </button>
            </form>

            {/* EMPLOYEE LOGIN FORM */}

            <form
              onSubmit={handleEmployeeSubmit}
              className={loginMode === "employee" ? "space-y-5" : "hidden"}
            >
              {/* COMPANY SLUG */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Company slug
                </label>

                <div className="relative">
                  <Globe
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />

                  <input
                    type="text"
                    placeholder="Enter your company slug"
                    value={employeeForm.slug}
                    onChange={(e) =>
                      updateEmployeeField("slug", e.target.value)
                    }
                    className={inputClass}
                    autoComplete="organization"
                    required={loginMode === "employee"}
                  />
                </div>
              </div>

              {/* EMPLOYEE CODE OR EMAIL */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Employee code or email
                </label>

                <div className="relative">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />

                  <input
                    type="text"
                    placeholder="EMP-1234 or you@company.com"
                    value={employeeForm.identifier}
                    onChange={(e) =>
                      updateEmployeeField("identifier", e.target.value)
                    }
                    className={inputClass}
                    autoComplete="username"
                    required={loginMode === "employee"}
                  />
                </div>
              </div>

              {/* PASSWORD */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    size={18}
                  />

                  <input
                    type={showEmployeePassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={employeeForm.password}
                    onChange={(e) =>
                      updateEmployeeField("password", e.target.value)
                    }
                    className={`${inputClass} pr-12`}
                    autoComplete="current-password"
                    required={loginMode === "employee"}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowEmployeePassword(!showEmployeePassword)
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showEmployeePassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* REMEMBER ME */}

              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) =>
                      setRememberMe(e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-teal-600"
                  />
                  Remember me
                </label>
              </div>

              {/* ERROR MESSAGE */}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
                >
                  <AlertCircle
                    size={17}
                    className="mt-0.5 shrink-0"
                  />

                  <span>{error}</span>
                </div>
              )}

              {/* SUBMIT BUTTON */}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-700/15 transition hover:-translate-y-0.5 hover:bg-teal-800 hover:shadow-xl active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      size={18}
                      className="animate-spin"
                    />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In as Employee

                    <ArrowRight
                      size={18}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </>
                )}
              </button>
            </form>

            {/* FOOTER */}

            <p className="mt-8 text-center text-xs leading-5 text-slate-400">
              By continuing, you agree to our{" "}
              <a
                href="/terms"
                className="font-medium text-slate-600 hover:text-teal-700"
              >
                Terms
              </a>{" "}
              and{" "}
              <a
                href="/privacy"
                className="font-medium text-slate-600 hover:text-teal-700"
              >
                Privacy Policy
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
