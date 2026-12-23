
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";

import {
  User,
  Settings,
  Bell,
  CircleHelp,
  ChevronDown,
  Menu,
  LogOut,
  ShieldCheck,
  Crown,
  CalendarDays,
  CreditCard,
  Gift,
  Star,
  Gem,
} from "lucide-react";

export default function Topbar({
  setCollapsed,
  setMobileOpen,
  onLogout,
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [profileOpen, setProfileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [employee, setEmployee] = useState(null);

  const dropdownRef = useRef(null);

  // ==========================================
  // LOAD COMPANY AND USER DATA
  // ==========================================

  const loadProfileData = () => {
    try {
      const storedUser =
        localStorage.getItem("courseflow-user") ||
        sessionStorage.getItem("courseflow-user");

      const storedCompany =
        localStorage.getItem("courseflow-company") ||
        sessionStorage.getItem("courseflow-company");

      const storedEmployee =
        localStorage.getItem("courseflow-employee") ||
        sessionStorage.getItem("courseflow-employee");

      setUser(storedUser ? JSON.parse(storedUser) : null);
      setCompany(storedCompany ? JSON.parse(storedCompany) : null);
      setEmployee(storedEmployee ? JSON.parse(storedEmployee) : null);
    } catch (error) {
      console.error("Failed to load profile data:", error);
      setUser(null);
      setCompany(null);
      setEmployee(null);
    }
  };

  useEffect(() => {
    loadProfileData();

    const handleStorageChange = () => {
      loadProfileData();
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [pathname]);

  // ==========================================
  // INITIALS
  // ==========================================

  const getInitials = (name) => {
    return (
      name
        ?.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("") || "U"
    );
  };

  // ==========================================
  // COMPANY DETAILS
  // ==========================================

  // An employee session takes priority over the company session.
  const isEmployee = Boolean(employee);

  const employeeRole = isEmployee
    ? employee.designation || employee.role || "Employee"
    : "";

  const initials = getInitials(
    employee?.name || company?.name || user?.name || "User"
  );

  const displayName = isEmployee
    ? employee.name || "Employee"
    : company?.name || user?.name || "User";

  const displayEmail = isEmployee
    ? employee.email || employee.employeeCode || "No email available"
    : company?.email || user?.email || "No email available";

  const displayRole = isEmployee
    ? employeeRole.charAt(0).toUpperCase() +
      employeeRole.slice(1).toLowerCase()
    : "Company Admin";

  // ==========================================
  // SUBSCRIPTION DETAILS
  // ==========================================

  const subscription = company?.subscriptionPlan;

  const planName = subscription?.plan || "NO PLAN";

  const billingCycle = subscription?.billingCycle || "";

  const subscriptionStatus =
    subscription?.status || "NOT SUBSCRIBED";

  const paymentStatus =
    subscription?.paymentStatus || "PENDING";

  const subscriptionAmount = subscription?.amount;

  const subscriptionCurrency =
    subscription?.currency || "INR";

  const formattedAmount =
    subscriptionAmount !== undefined &&
    subscriptionAmount !== null
      ? new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: subscriptionCurrency,
          maximumFractionDigits: 2,
        }).format(subscriptionAmount)
      : "N/A";

  const formattedBillingCycle = billingCycle
    ? billingCycle.charAt(0) +
      billingCycle.slice(1).toLowerCase()
    : "Billing unavailable";

  // ==========================================
  // SUBSCRIPTION PLAN ICON CONFIGURATION
  // ==========================================

  const subscriptionConfig = {
    FREE: {
      icon: Gift,
      color: "text-gray-600",
      bg: "bg-gray-100",
      border: "border-gray-200",
      label: "Free Plan",
    },

    BASIC: {
      icon: Star,
      color: "text-blue-600",
      bg: "bg-blue-50",
      border: "border-blue-200",
      label: "Basic Plan",
    },

    PREMIUM: {
      icon: Crown,
      color: "text-amber-600",
      bg: "bg-amber-50",
      border: "border-amber-200",
      label: "Premium Plan",
    },
  };

  const currentPlan =
    subscriptionConfig[planName.toUpperCase()] || {
      icon: Gem,
      color: "text-purple-600",
      bg: "bg-purple-50",
      border: "border-purple-200",
      label: "No Plan",
    };

  const SubscriptionIcon = currentPlan.icon;

  // ==========================================
  // CLOSE DROPDOWN
  // ==========================================

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  // ==========================================
  // PROFILE MENU ITEMS
  // ==========================================

  // const menuItems = [
  //   {
  //     label: "My Profile",
  //     description: "View your profile information",
  //     icon: User,
  //     href: "/profile",
  //   },
  //   {
  //     label: "Account Settings",
  //     description: "Manage your account",
  //     icon: Settings,
  //     href: "/settings",
  //   },
  //   {
  //     label: "Notifications",
  //     description: "Manage notifications",
  //     icon: Bell,
  //     href: "/notifications",
  //   },
  //   ...(!isEmployee
  //     ? [
  //         {
  //           label: "Roles & Permissions",
  //           description: "Manage access permissions",
  //           icon: ShieldCheck,
  //           href: "/roles",
  //         },
  //       ]
  //     : []),
  //   {
  //     label: "Help & Support",
  //     description: "Get help and assistance",
  //     icon: CircleHelp,
  //     href: "/help",
  //   },
  // ];

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    setProfileOpen(false);

    localStorage.removeItem("courseflow-token");
    localStorage.removeItem("courseflow-user");
    localStorage.removeItem("courseflow-company");
    localStorage.removeItem("courseflow-employee");

    sessionStorage.removeItem("courseflow-token");
    sessionStorage.removeItem("courseflow-user");
    sessionStorage.removeItem("courseflow-company");
    sessionStorage.removeItem("courseflow-employee");

    setUser(null);
    setCompany(null);
    setEmployee(null);

    if (onLogout) {
      onLogout();
    } else {
      router.replace("/login");
    }
  };

  // ==========================================
  // COMPANY AVATAR
  // ==========================================

  const CompanyAvatar = ({ size = "h-9 w-9" }) => {
    return (
      <div
        className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-500 text-sm font-bold text-white`}
      >
        {company?.logo ? (
          <img
            src={company.logo}
            alt={`${company?.name || "Company"} logo`}
            className="h-full w-full object-cover"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          initials
        )}
      </div>
    );
  };

  // ==========================================
  // UI
  // ==========================================

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-gray-100 bg-white px-4 sm:px-6">

      {/* LEFT */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="hidden rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 lg:flex"
          title="Toggle sidebar"
        >
          <Menu size={21} />
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 lg:hidden"
          title="Open sidebar"
        >
          <Menu size={21} />
        </button>
      </div>

      {/* RIGHT */}
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="relative" ref={dropdownRef}>

          {/* PROFILE BUTTON */}
          <button
            type="button"
            onClick={() =>
              setProfileOpen((prev) => !prev)
            }
            aria-expanded={profileOpen}
            aria-haspopup="true"
            className={`flex items-center gap-3 rounded-xl p-1.5 transition ${
              profileOpen
                ? "bg-gray-100"
                : "hover:bg-gray-50"
            }`}
          >
            <CompanyAvatar />

            {/* COMPANY NAME */}
            <div className="hidden text-left sm:block">
              <p className="max-w-[150px] truncate text-xs font-semibold text-gray-800">
                {displayName}
              </p>

              <p className="text-[11px] text-gray-400">
                {displayRole}
              </p>
            </div>

            {/* SUBSCRIPTION BADGE (company only) */}
            {!isEmployee && (
              <div
                className={`hidden sm:flex flex-col items-start rounded-lg border ${currentPlan.border} ${currentPlan.bg} px-3 py-1.5`}
              >
                <div className="flex items-center gap-1.5">
                  <SubscriptionIcon
                    size={13}
                    className={currentPlan.color}
                  />

                  <span
                    className={`text-[11px] font-bold uppercase ${currentPlan.color}`}
                  >
                    {planName}
                  </span>
                </div>

                <span className="text-[10px] font-medium text-gray-500">
                  {billingCycle || "No Billing Cycle"}
                </span>
              </div>
            )}

            <ChevronDown
              size={15}
              className={`hidden text-gray-400 transition-transform sm:block ${
                profileOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* PROFILE DROPDOWN */}
          {profileOpen && (
            <div className="absolute right-0 top-full z-50 mt-3 w-[310px] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">

              {/* PROFILE HEADER */}
              <div className="border-b border-gray-100 bg-gray-50 p-4">
                <div className="flex items-center gap-3">
                  <CompanyAvatar size="h-12 w-12" />

                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-gray-900">
                      {displayName}
                    </h3>

                    <p className="truncate text-xs text-gray-500">
                      {displayEmail}
                    </p>

                    <span className="mt-1 inline-flex items-center rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                      {displayRole}
                    </span>
                  </div>
                </div>

                {/* WORKSPACE */}
                <div className="mt-4 border-t border-gray-200 pt-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                    Workspace
                  </p>

                  <p className="mt-1 truncate text-xs font-semibold text-gray-700">
                    {company?.name || "No workspace"}
                  </p>
                </div>

                {/* SUBSCRIPTION DETAILS (company only) */}
                {!isEmployee && (
                <div className="mt-4 border-t border-gray-200 pt-3">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                      Subscription
                    </p>

                    <span className="rounded-full bg-teal-50 px-2 py-1 text-[10px] font-semibold text-teal-700">
                      {subscriptionStatus}
                    </span>
                  </div>

                  {subscription ? (
                    <>
                      {/* PLAN DETAILS */}
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <SubscriptionIcon
                              size={17}
                              className={currentPlan.color}
                            />

                            <h4 className="text-sm font-bold text-gray-900">
                              {planName}
                            </h4>
                          </div>

                          <p className="mt-1 text-[11px] text-gray-500">
                            {formattedBillingCycle} Billing
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-bold text-gray-900">
                            {formattedAmount}
                          </p>

                          <p className="text-[10px] text-gray-400">
                            Subscription Amount
                          </p>
                        </div>
                      </div>

                      {/* PAYMENT STATUS */}
                      <div className="mt-3 flex items-center justify-between rounded-lg bg-white px-3 py-2">
                        <div className="flex items-center gap-2">
                          <CreditCard
                            size={14}
                            className="text-gray-400"
                          />

                          <span className="text-[11px] text-gray-500">
                            Payment
                          </span>
                        </div>

                        <span
                          className={`text-[11px] font-semibold ${
                            paymentStatus === "PAID"
                              ? "text-green-600"
                              : paymentStatus === "FAILED"
                              ? "text-red-600"
                              : "text-orange-500"
                          }`}
                        >
                          {paymentStatus}
                        </span>
                      </div>

                      {/* VALID UNTIL */}
                      {subscription.endDate && (
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CalendarDays
                              size={13}
                              className="text-gray-400"
                            />

                            <span className="text-[11px] text-gray-500">
                              Valid Until
                            </span>
                          </div>

                          <span className="text-[11px] font-medium text-gray-700">
                            {new Date(
                              subscription.endDate
                            ).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center gap-3 rounded-lg bg-white p-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100">
                        <Gift
                          size={18}
                          className="text-gray-500"
                        />
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-gray-700">
                          No subscription plan
                        </p>

                        <p className="text-[10px] text-gray-400">
                          No plan assigned to this workspace.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
                )}

                {/* EMPLOYEE DETAILS */}
                {isEmployee && (
                  <div className="mt-4 border-t border-gray-200 pt-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                      Employee code
                    </p>

                    <p className="mt-1 truncate text-xs font-semibold text-gray-700">
                      {employee.employeeCode || "Not provided"}
                    </p>

                    {employee.department && (
                      <p className="mt-1 truncate text-xs text-gray-500">
                        Department: {employee.department}
                      </p>
                    )}

                    {employee.phone && (
                      <p className="mt-0.5 truncate text-xs text-gray-500">
                        Phone: {employee.phone}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* MENU ITEMS */}
              {/* <div className="p-2">
                {menuItems.map((item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:bg-gray-50"
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-gray-600">
                        <Icon size={17} />
                      </div>

                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          {item.label}
                        </p>

                        <p className="text-[11px] text-gray-400">
                          {item.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div> */}

              {/* LOGOUT */}
              <div className="border-t border-gray-100 p-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-red-50"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-500">
                    <LogOut size={17} />
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-red-600">
                      Logout
                    </p>

                    <p className="text-[11px] text-gray-400">
                      Sign out of your account
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
