"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Mail,
  Phone,
  Building2,
  Briefcase,
  IndianRupee,
  CalendarDays,
  MapPin,
  UserRound,
  BadgeCheck,
  Hash,
} from "lucide-react";

import {
  getEmployeeSession,
  formatDate,
  type EmployeeSession,
} from "@/lib/employeeSession";

export default function MyProfilePage() {
  const router = useRouter();
  const [employee, setEmployee] = useState<EmployeeSession | null>(null);

  useEffect(() => {
    const session = getEmployeeSession();

    if (!session) {
      router.replace("/login");
      return;
    }

    setEmployee(session);
  }, [router]);

  if (!employee) {
    return (
      <p className="p-6 text-sm text-gray-500">Loading profile...</p>
    );
  }

  const initials =
    employee.name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "E";

  const fields = [
    {
      label: "Email",
      value: employee.email || "Not provided",
      icon: Mail,
    },
    {
      label: "Phone",
      value: employee.phone || "Not provided",
      icon: Phone,
    },
    {
      label: "Department",
      value: employee.department || "Not provided",
      icon: Building2,
    },
    {
      label: "Job role",
      value: employee.role || "Not provided",
      icon: Briefcase,
    },
    {
      label: "Designation",
      value: employee.designation || "Not provided",
      icon: BadgeCheck,
    },
    {
      label: "Employee code",
      value: employee.employeeCode,
      icon: Hash,
    },
    {
      label: "Joining date",
      value: formatDate(employee.joiningDate),
      icon: CalendarDays,
    },
    {
      label: "Monthly salary",
      value:
        employee.salary !== undefined
          ? new Intl.NumberFormat("en-IN", {
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 0,
            }).format(Number(employee.salary || 0))
          : "Not provided",
      icon: IndianRupee,
    },
    {
      label: "Status",
      value: employee.status || "Active",
      icon: BadgeCheck,
    },
    {
      label: "Address",
      value: employee.address || "Not provided",
      icon: MapPin,
    },
  ];

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>

        <p className="mt-1 text-sm text-gray-500">
          Your employee details.
        </p>
      </div>

      <section className="rounded-xl border border-gray-100 bg-white p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-teal-500 text-xl font-bold text-white">
            {initials}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-gray-900">
              {employee.name}
            </h2>

            <p className="mt-0.5 text-sm text-gray-500">
              {[employee.designation || employee.role, employee.department]
                .filter(Boolean)
                .join(" · ") || "Employee"}
            </p>

            <p className="mt-1 text-xs text-gray-400">
              {employee.employeeCode}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {fields.map((field) => {
          const Icon = field.icon;

          return (
            <div
              key={field.label}
              className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-4"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <Icon size={17} />
              </div>

              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
                  {field.label}
                </p>

                <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                  {field.value}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <p className="flex items-center gap-2 text-xs text-gray-400">
        <UserRound size={13} />
        Ask your company admin to change these details.
      </p>
    </div>
  );
}
