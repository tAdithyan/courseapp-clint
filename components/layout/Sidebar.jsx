
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  School,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Award,
  Wallet,
  TrendingUp,
  Calculator,
  Receipt,
  ChartNoAxesCombined,
  ShieldCheck,
  Settings,
  ChevronRight,
  Layers,
  X,
  BriefcaseBusiness,
  CalendarOff,
  UserRound,
  Package,
  Tags,
  Truck,
  ShoppingCart,
  ShoppingBag,
  Warehouse,
  History,
  FileBarChart,
  Boxes,
} from "lucide-react";

// Read the company name and logo saved by the login.
const readCompany = () => {
  if (typeof window === "undefined") return null;

  try {
    const raw =
      localStorage.getItem("courseflow-company") ||
      sessionStorage.getItem("courseflow-company");

    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (!parsed || (!parsed.name && !parsed.logo)) return null;

    return parsed;
  } catch {
    return null;
  }
};

const companyInitials = (name) =>
  name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "CO";

const menuGroups = [
  {
    title: "OVERVIEW",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
      { label: "Event Management", icon: CalendarDays, path: "/events" },
    ],
  },

  {
    title: "BUSINESS MANAGEMENT",
    items: [
      { label: "Employees", icon: Users, path: "/employees" },
      { label: "Attendance", icon: ClipboardCheck, path: "/attendance" },
      { label: "Students", icon: GraduationCap, path: "/students" },
      { label: "Schools", icon: School, path: "/schools" },
      { label: "Courses", icon: BookOpen, path: "/courses" },
    
      // { label: "Course Providers", icon: Building2, path: "/providers" },
      // { label: "Batches & Timetable", icon: CalendarDays, path: "/batches" },
      // { label: "Event Finance Management", icon: Wallet, path: "/event-finance" },
    ],
  },
    {
    title: "INVENTORY",
    items: [
      { label: "Inventory Dashboard", icon: Boxes, path: "/inventory" },
      { label: "Our Products", icon: Package, path: "/products" },
      { label: "Categories", icon: Tags, path: "/categories" },
      { label: "Suppliers", icon: Truck, path: "/suppliers" },
      { label: "Customers", icon: Users, path: "/customers" },
      { label: "Purchases", icon: ShoppingCart, path: "/purchases" },
      { label: "Sales", icon: ShoppingBag, path: "/sales" },
      { label: "Stock Management", icon: Warehouse, path: "/stock" },
      { label: "Stock History", icon: History, path: "/stock/history" },
      { label: "Inventory Reports", icon: FileBarChart, path: "/inventory/reports" },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      { label: "Workshops", icon: CalendarDays, path: "/workshops" },
      { label: "Leaves Management", icon: CalendarOff, path: "/leaves" },
    ],
  },
  // {
  //   title: "FINANCIAL MANAGEMENT",
  //   items: [
  //     { label: "Financial Accounting", icon: Wallet, path: "/finance" },
  //     { label: "Revenue & Expenses", icon: TrendingUp, path: "/transactions" },
  //     { label: "Profit & ROI", icon: Calculator, path: "/profitability" },
  //     { label: "Invoices & Payments", icon: Receipt, path: "/invoices" },
  //     { label: "Reports & Analytics", icon: ChartNoAxesCombined, path: "/reports" },
  //   ],
  // },
  // {
  //   title: "ADMINISTRATION",
  //   items: [
  //     { label: "Roles & Permissions", icon: ShieldCheck, path: "/permissions" },
  //     { label: "Settings", icon: Settings, path: "/settings" },
  //   ],
  // },
];

// Menu for an employee login
const employeeMenuGroups = [
  {
    title: "OVERVIEW",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, path: "/my" },
      { label: "Event Management", icon: CalendarDays, path: "/my/events" },
    ],
  },
  {
    title: "MY WORKSPACE",
    items: [
      { label: "My Profile", icon: UserRound, path: "/my/profile" },
      { label: "Attendance", icon: ClipboardCheck, path: "/my/attendance" },
      { label: "Leaves", icon: CalendarOff, path: "/my/leaves" },
    ],
  },
];

export default function Sidebar({
  collapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const pathname = usePathname();
  const [isEmployee, setIsEmployee] = useState(false);
  const [company, setCompany] = useState(null);

  useEffect(() => {
    try {
      setIsEmployee(
        Boolean(
          localStorage.getItem("courseflow-employee") ||
            sessionStorage.getItem("courseflow-employee")
        )
      );
    } catch {
      setIsEmployee(false);
    }

    setCompany(readCompany());
  }, [pathname]);

  const groups = isEmployee ? employeeMenuGroups : menuGroups;

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed left-0 top-0 z-50 flex h-screen flex-col
          border-r border-gray-100 bg-white
          transition-all duration-300
          ${collapsed ? "w-[78px]" : "w-[260px]"}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
        `}
      >
        {/* Company logo and name */}
        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-gray-100 px-5">
          {company?.logo ? (
            <img
              src={company.logo}
              alt={`${company.name || "Company"} logo`}
              className="h-10 w-10 shrink-0 rounded-xl border border-gray-100 bg-white object-contain p-0.5"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-bold text-teal-600">
              {company?.name ? companyInitials(company.name) : <Layers size={23} />}
            </div>
          )}

          {!collapsed && (
            <div className="min-w-0">
              <h2
                title={company?.name || undefined}
                className="truncate text-lg font-extrabold tracking-tight text-gray-900"
              >
                {company?.name ? (
                  company.name
                ) : (
                  <>
                    COURSE<span className="text-teal-600">ERP</span>
                  </>
                )}
              </h2>

              <p className="mt-0.5 truncate text-[9px] tracking-[1.5px] text-gray-400">
                {company?.name
                  ? isEmployee
                    ? "EMPLOYEE PORTAL"
                    : "BUSINESS SYSTEM"
                  : "BUSINESS SYSTEM"}
              </p>
            </div>
          )}

          <button
            onClick={() => setMobileOpen(false)}
            className="ml-auto text-gray-500 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {groups.map((group) => (
            <div key={group.title}>
              {!collapsed && (
                <p className="mb-3 px-2 text-[10px] font-bold tracking-wider text-gray-400">
                  {group.title}
                </p>
              )}

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.path ||
                    (item.path !== "/dashboard" &&
                      item.path !== "/my" &&
                      pathname.startsWith(`${item.path}/`));

                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      title={collapsed ? item.label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={`
                        flex min-h-[42px] items-center gap-3 rounded-lg
                        px-3 text-[12px] font-medium transition-all
                        ${
                          active
                            ? "bg-teal-500 text-white shadow-sm"
                            : "text-gray-600 hover:bg-teal-50 hover:text-teal-700"
                        }
                        ${collapsed ? "justify-center" : ""}
                      `}
                    >
                      <Icon size={19} strokeWidth={1.8} />

                      {!collapsed && (
                        <>
                          <span className="flex-1 whitespace-nowrap">
                            {item.label}
                          </span>

                          {group.title !== "OVERVIEW" && (
                            <ChevronRight size={14} className="opacity-50" />
                          )}
                        </>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar footer */}
        {!collapsed && (
          <div className="border-t border-gray-100 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <BriefcaseBusiness size={18} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-gray-700">
                  {company?.name || "CourseERP"}
                </p>
                <p className="mt-1 text-[10px] text-gray-400">
                  {isEmployee ? "Employee Portal" : "Management Portal"}
                </p>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
